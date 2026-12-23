package com.carevoyage.audit.service;

import com.carevoyage.audit.service.AuditService.AuditEntry;
import com.carevoyage.audit.service.AuditService.AuditFilter;
import com.carevoyage.common.persistence.PagedQuery;
import com.carevoyage.common.persistence.SqlFilter;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.util.Ids;
import com.carevoyage.common.web.PageResponse;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.sql.Timestamp;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AuditServiceImpl implements AuditService {
    private final JdbcClient jdbc;
    private final PagedQuery paged;

    @Override
    public void record(AuthUser actor, String action, String entityType, UUID entityId, UUID patientId, String summary) {
        String ip = RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attributes
                ? attributes.getRequest().getRemoteAddr() : null;
        jdbc.sql("""
                        INSERT INTO audit_logs (id, actor_user_id, actor_role, action, entity_type, entity_id, patient_id, summary, ip_address)
                        VALUES (:id, :actor, :role, :action, :type, :entity, :patient, :summary, :ip)""")
                .param("id", Ids.next()).param("actor", actor == null ? null : actor.id())
                .param("role", actor == null ? "SYSTEM" : actor.role().name()).param("action", action)
                .param("type", entityType).param("entity", entityId).param("patient", patientId)
                .param("summary", summary.length() > 600 ? summary.substring(0, 600) : summary).param("ip", ip).update();
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<AuditEntry> search(AuditFilter f, int page, int size) {
        SqlFilter filter = new SqlFilter()
                .and("(a.summary ILIKE '%' || :text || '%' OR a.action ILIKE '%' || :text || '%' OR u.full_name ILIKE '%' || :text || '%')", "text", f.text())
                .and("a.action = :action", "action", f.action()).and("a.entity_type = :type", "type", f.entityType()).and("a.patient_id = :patient", "patient", f.patientId())
                .and("a.created_at >= :from", "from", f.from() == null ? null : Timestamp.from(f.from().atStartOfDay(f.zone()).toInstant()))
                .and("a.created_at < :to", "to", f.to() == null ? null : Timestamp.from(f.to().plusDays(1).atStartOfDay(f.zone()).toInstant()));
        return paged.run("SELECT a.*, u.full_name", "FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_user_id", filter, "a.created_at DESC, a.id DESC", page, size,
                (rs, n) -> new AuditEntry(rs.getObject("id", UUID.class), rs.getTimestamp("created_at").toInstant(), rs.getString("action"), rs.getString("entity_type"),
                        rs.getObject("entity_id", UUID.class), rs.getObject("patient_id", UUID.class), rs.getString("summary"), rs.getString("full_name"),
                        rs.getString("actor_role"), rs.getString("ip_address")));
    }
}
