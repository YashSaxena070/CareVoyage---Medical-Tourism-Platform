package com.carevoyage.payment.service;

import com.carevoyage.common.crypto.Hashing;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.persistence.PagedQuery;
import com.carevoyage.common.persistence.Rows;
import com.carevoyage.common.persistence.SqlFilter;
import com.carevoyage.common.util.Ids;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.notification.entity.NotificationType;
import com.carevoyage.notification.service.NotificationService;
import com.carevoyage.payment.dto.PaymentDtos.WebhookEventView;
import com.carevoyage.payment.gateway.GatewayEvent;
import com.carevoyage.payment.gateway.GatewayEventType;
import com.carevoyage.payment.gateway.PaymentGateway;
import com.carevoyage.user.entity.RoleCode;
import com.carevoyage.user.repository.UserRepository;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

@Slf4j
@Service
@RequiredArgsConstructor
public class WebhookServiceImpl implements WebhookService {
    private final PaymentGateway gateway;
    private final PaymentService payments;
    private final UserRepository users;
    private final NotificationService notifications;
    private final TransactionTemplate transactions;
    private final PagedQuery paged;
    private final JdbcClient jdbc;

    @Override
    public String receive(String provider, byte[] body, String signature, String eventId) {
        if (!gateway.provider().name().equalsIgnoreCase(provider)) {
            throw ApiException.notFound("The payment provider");
        }
        GatewayEvent event = gateway.verifyAndParse(body, signature, eventId);
        String hash = Hashing.sha256Hex(body);
        try {
            // Event row and its effect are one transaction. If the effect breaks, the gateway delivers again.
            return transactions.execute(status -> {
                if (!claim(event, hash, "PROCESSED")) {
                    return "duplicate";
                }
                String outcome = payments.apply(event);
                complete(event, event.type() == GatewayEventType.OTHER ? "IGNORED" : "PROCESSED", outcome);
                return outcome;
            });
        } catch (ApiException rejected) {
            // The event is authentic but contradicts our records. Repeating it would not help, a person has to look.
            log.error("Payment event {} ({}) was not applied: {}", event.eventId(), event.rawType(), rejected.getMessage());
            transactions.executeWithoutResult(status -> {
                if (claim(event, hash, "FAILED")) {
                    complete(event, "FAILED", rejected.getMessage());
                    notifications.notifyAll(users.findActiveByRole(RoleCode.SUPER_ADMIN), NotificationType.STAFF_APPROVAL_WAITING, "/admin/payments", "Payment event " + event.rawType(), rejected.getMessage());
                }
            });
            return "rejected";
        }
    }

    private boolean claim(GatewayEvent e, String hash, String status) {
        return jdbc.sql("""
                        INSERT INTO payment_webhook_events (id, provider, event_id, event_type, payload_hash, status) VALUES (:id, :provider, :event, :type, :hash, :status)
                        ON CONFLICT (provider, event_id) DO NOTHING""").param("id", Ids.next()).param("provider", gateway.provider().name()).param("event", e.eventId())
                .param("type", e.rawType().isEmpty() ? "unknown" : e.rawType()).param("hash", hash).param("status", status).update() == 1;
    }

    private void complete(GatewayEvent e, String status, String detail) {
        jdbc.sql("""
                        UPDATE payment_webhook_events SET status = :status, detail = :detail, updated_at = now(),
                            payment_id = (SELECT id FROM payments WHERE provider_order_id = :order OR provider_payment_id = :payment LIMIT 1)
                        WHERE provider = :provider AND event_id = :event""").param("status", status).param("detail", detail.length() > 400 ? detail.substring(0, 400) : detail)
                .param("order", e.orderId(), java.sql.Types.VARCHAR).param("payment", e.paymentId(), java.sql.Types.VARCHAR).param("provider", gateway.provider().name()).param("event", e.eventId()).update();
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<WebhookEventView> events(String status, int page, int size) {
        return paged.run("SELECT e.*, p.reference", " FROM payment_webhook_events e LEFT JOIN payments p ON p.id = e.payment_id", new SqlFilter().and("e.status = :status", "status", status), "e.created_at DESC",
                page, size, (rs, n) -> new WebhookEventView(Rows.uuid(rs, "id"), rs.getString("provider"), rs.getString("event_id"), rs.getString("event_type"), rs.getString("reference"), rs.getString("status"),
                        rs.getString("detail"), Rows.instant(rs, "created_at")));
    }
}
