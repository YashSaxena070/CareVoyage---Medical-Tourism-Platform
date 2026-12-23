package com.carevoyage.payment.service;

import com.carevoyage.audit.service.AuditService;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.pdf.PdfBuilder;
import com.carevoyage.common.pdf.PdfFile;
import com.carevoyage.common.persistence.PagedQuery;
import com.carevoyage.common.persistence.Rows;
import com.carevoyage.common.persistence.SqlFilter;
import com.carevoyage.common.security.AccessPolicy;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.settings.SettingsService;
import com.carevoyage.common.util.Money;
import com.carevoyage.common.util.ReferenceGenerator;
import com.carevoyage.common.util.States;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.hospital.entity.Hospital;
import com.carevoyage.hospital.repository.HospitalRepository;
import com.carevoyage.notification.entity.NotificationType;
import com.carevoyage.notification.service.NotificationService;
import com.carevoyage.patient.entity.PatientProfile;
import com.carevoyage.patient.repository.PatientProfileRepository;
import com.carevoyage.payment.dto.PaymentDtos.InvoiceItemRequest;
import com.carevoyage.payment.dto.PaymentDtos.InvoiceLine;
import com.carevoyage.payment.dto.PaymentDtos.InvoiceRequest;
import com.carevoyage.payment.dto.PaymentDtos.InvoiceView;
import com.carevoyage.payment.entity.Invoice;
import com.carevoyage.payment.entity.InvoiceItem;
import com.carevoyage.payment.entity.InvoiceStatus;
import com.carevoyage.payment.entity.InvoiceType;
import com.carevoyage.payment.repository.InvoiceRepository;
import com.carevoyage.pricing.dto.PricingDtos.RateView;
import com.carevoyage.pricing.service.ExchangeRateService;
import com.carevoyage.quotation.entity.Quotation;
import com.carevoyage.quotation.repository.QuotationRepository;
import com.carevoyage.quotation.service.QuotationAccepted;
import com.carevoyage.user.entity.RoleCode;
import com.carevoyage.user.entity.User;

import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.time.format.FormatStyle;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class InvoiceServiceImpl implements InvoiceService {
    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("d MMMM yyyy", Locale.ENGLISH);

    private final InvoiceRepository invoices;
    private final PatientProfileRepository patients;
    private final HospitalRepository hospitals;
    private final QuotationRepository quotations;
    private final ExchangeRateService rates;
    private final SettingsService settings;
    private final ReferenceGenerator references;
    private final NotificationService notifications;
    private final AccessPolicy policy;
    private final AuditService audit;
    private final PagedQuery paged;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    @Override
    @Transactional
    public InvoiceView create(AuthUser me, InvoiceRequest r) {
        policy.requirePatientAccess(me, r.patientId());
        Invoice i = new Invoice();
        i.setInvoiceNumber(references.invoice());
        i.setPatientId(r.patientId());
        i.setCreatedBy(me.id());
        apply(i, r);
        audit.record(me, "INVOICE_DRAFTED", "invoice", i.getId(), i.getPatientId(), i.getInvoiceNumber() + ", " + Money.inr(i.getTotalInr()));
        return view(i);
    }

    @Override
    @Transactional
    public InvoiceView update(AuthUser me, UUID id, InvoiceRequest r) {
        Invoice i = lock(me, id);
        States.require(i.getStatus(), InvoiceStatus.DRAFT);
        if (!i.getPatientId().equals(r.patientId())) {
            throw ApiException.badRequest("PATIENT_FIXED", "An invoice cannot be moved to another patient.");
        }
        apply(i, r);
        audit.record(me, "INVOICE_CHANGED", "invoice", id, i.getPatientId(), i.getInvoiceNumber() + ", " + Money.inr(i.getTotalInr()));
        return view(i);
    }

    private void apply(Invoice i, InvoiceRequest r) {
        if (r.type() == InvoiceType.HOSPITAL && (r.hospitalId() == null || !hospitals.existsById(r.hospitalId()))) {
            throw ApiException.badRequest("HOSPITAL_REQUIRED", "Choose the hospital that charges this amount.");
        }
        i.setInvoiceType(r.type());
        i.setHospitalId(r.type() == InvoiceType.AGENCY_SERVICE ? null : r.hospitalId());
        i.setDueDate(r.dueDate());
        i.setNote(StringUtils.hasText(r.note()) ? r.note().trim() : null);
        BigDecimal percent = r.type() == InvoiceType.AGENCY_SERVICE ? settings.number("pricing.agency_tax_percent") : r.taxPercent() == null ? BigDecimal.ZERO : r.taxPercent();
        setItems(i, r.items(), percent);
        invoices.saveAndFlush(i);
    }

    private static void setItems(Invoice i, List<InvoiceItemRequest> lines, BigDecimal taxPercent) {
        i.getItems().clear();
        BigDecimal subtotal = BigDecimal.ZERO;
        int position = 0;
        for (InvoiceItemRequest line : lines) {
            InvoiceItem item = new InvoiceItem();
            item.setInvoice(i);
            item.setDescription(line.description().trim());
            item.setQuantity(line.quantity());
            item.setUnitAmountInr(Money.rounded(line.unitAmountInr()));
            item.setAmountInr(Money.rounded(line.unitAmountInr().multiply(BigDecimal.valueOf(line.quantity()))));
            item.setSortOrder(position++);
            i.getItems().add(item);
            subtotal = subtotal.add(item.getAmountInr());
        }
        if (subtotal.signum() == 0) {
            throw ApiException.badRequest("EMPTY_INVOICE", "The total must be greater than zero.");
        }
        i.setSubtotalInr(subtotal);
        i.setTaxInr(Money.rounded(subtotal.multiply(taxPercent).movePointLeft(2)));
        i.setTotalInr(subtotal.add(i.getTaxInr()));
    }

    /** Prepares the agency's own fee. A coordinator checks it before the patient sees it. */
    @EventListener
    @Transactional
    public void onQuotationAccepted(QuotationAccepted event) {
        BigDecimal fee = Money.rounded(event.totalInr().multiply(settings.number("pricing.agency_fee_percent")).movePointLeft(2))
                .max(settings.number("pricing.agency_fee_min_inr")).min(settings.number("pricing.agency_fee_max_inr"));
        Invoice i = new Invoice();
        i.setInvoiceNumber(references.invoice());
        i.setPatientId(event.patientId());
        i.setQuotationId(event.quotationId());
        i.setInvoiceType(InvoiceType.AGENCY_SERVICE);
        i.setDueDate(LocalDate.now(clock).plusDays(14));
        i.setNote("Fee for coordination by the agency. It is separate from all hospital charges.");
        setItems(i, List.of(new InvoiceItemRequest("Medical travel coordination for quotation " + event.reference(), 1, fee)), settings.number("pricing.agency_tax_percent"));
        invoices.saveAndFlush(i);
        audit.record(null, "INVOICE_DRAFTED", "invoice", i.getId(), i.getPatientId(), i.getInvoiceNumber() + ", " + Money.inr(i.getTotalInr()) + " for " + event.reference());
    }

    @Override
    @Transactional
    public InvoiceView issue(AuthUser me, UUID id) {
        Invoice i = lock(me, id);
        States.require(i.getStatus(), InvoiceStatus.DRAFT);
        if (i.getDueDate().isBefore(LocalDate.now(clock))) {
            throw ApiException.badRequest("INVALID_DATE", "The due date has passed. Choose a later one.");
        }
        i.setStatus(InvoiceStatus.ISSUED);
        i.setIssuedAt(clock.instant());
        invoices.saveAndFlush(i);
        audit.record(me, "INVOICE_ISSUED", "invoice", id, i.getPatientId(), i.getInvoiceNumber() + ", " + Money.inr(i.getTotalInr()));
        User user = patient(i.getPatientId()).getUser();
        notifications.notify(user, NotificationType.INVOICE_ISSUED, "/patient/invoices", i.getInvoiceNumber(), DateTimeFormatter.ofLocalizedDate(FormatStyle.LONG).withLocale(user.locale()).format(i.getDueDate()));
        events.publishEvent(new InvoiceDraftFinished(i.getPatientId(), i.getInvoiceType()));
        return view(i);
    }

    @Override
    @Transactional
    public InvoiceView cancel(AuthUser me, UUID id, String reason) {
        Invoice i = lock(me, id);
        States.require(i.getStatus(), InvoiceStatus.DRAFT, InvoiceStatus.ISSUED);
        i.setStatus(InvoiceStatus.VOID);
        invoices.saveAndFlush(i);
        audit.record(me, "INVOICE_VOIDED", "invoice", id, i.getPatientId(), i.getInvoiceNumber() + ": " + reason.trim());
        events.publishEvent(new InvoiceDraftFinished(i.getPatientId(), i.getInvoiceType()));
        return view(i);
    }

    @Override
    @Transactional(readOnly = true)
    public InvoiceView detail(AuthUser user, UUID id) {
        return view(requireReadable(user, id));
    }

    private Invoice requireReadable(AuthUser user, UUID id) {
        return invoices.findById(id).filter(i -> policy.canAccessPatient(user, i.getPatientId()) && (!user.is(RoleCode.PATIENT) || i.getStatus() != InvoiceStatus.DRAFT))
                .orElseThrow(() -> ApiException.notFound("The invoice"));
    }

    private Invoice lock(AuthUser me, UUID id) {
        return invoices.findForUpdate(id).filter(i -> policy.canAccessPatient(me, i.getPatientId())).orElseThrow(() -> ApiException.notFound("The invoice"));
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<InvoiceView> search(AuthUser me, InvoiceStatus status, InvoiceType type, UUID patientId, boolean overdue, int page, int size) {
        SqlFilter filter = new SqlFilter().and("i.status = :status", "status", status).and("i.invoice_type = :type", "type", type).and("i.patient_id = :patient", "patient", patientId);
        if (overdue) {
            filter.and("i.status IN ('ISSUED', 'PARTIALLY_PAID') AND i.due_date < CURRENT_DATE");
        }
        switch (me.role()) {
            case PATIENT -> filter.and("i.status <> 'DRAFT' AND i.patient_id = :own").param("own", me.patientId());
            case AGENCY_COORDINATOR -> filter.and("EXISTS (SELECT 1 FROM patient_assignments a WHERE a.patient_id = i.patient_id AND a.ended_at IS NULL AND a.coordinator_id = :own)").param("own", me.coordinatorId());
            case SUPER_ADMIN -> {
            }
            default -> filter.and("false");
        }
        PageResponse<UUID> ids = paged.run("SELECT i.id", " FROM invoices i", filter, "COALESCE(i.issued_at, i.created_at) DESC", page, size, (rs, n) -> Rows.uuid(rs, "id"));
        return new PageResponse<>(ids.items().stream().map(x -> view(invoices.findById(x).orElseThrow())).toList(), ids.page(), ids.size(), ids.totalItems(), ids.totalPages());
    }

    @Override
    @Transactional
    public PdfFile pdf(AuthUser user, UUID id) {
        InvoiceView v = view(requireReadable(user, id));
        audit.record(user, "INVOICE_DOWNLOADED", "invoice", id, v.patientId(), v.number());
        PdfBuilder pdf = new PdfBuilder(v.type() == InvoiceType.HOSPITAL ? "Hospital charges statement" : "Invoice", v.number(),
                settings.text("agency.name") + ", " + settings.text("agency.address") + ", " + settings.text("agency.tax_id"));
        switch (v.status()) {
            case DRAFT -> pdf.notice("DRAFT. Not issued.");
            case VOID -> pdf.notice("VOID. Nothing has to be paid.");
            case PAID -> pdf.notice("PAID in full. Thank you.");
            default -> {
                if (v.type() == InvoiceType.HOSPITAL) {
                    pdf.notice("These charges are paid directly to the hospital. CareVoyage only keeps track of them.");
                }
            }
        }
        Map<String, String> facts = new LinkedHashMap<>();
        facts.put("Patient", PdfBuilder.printable(v.patientName()) ? v.patientName() : "Patient " + v.patientNumber());
        facts.put("Issued by", v.type() == InvoiceType.HOSPITAL ? v.hospitalName() : settings.text("agency.name"));
        facts.put("Patient number", v.patientNumber());
        facts.put("Type", v.typeLabel());
        facts.put("Issued", v.issuedAt() == null ? "-" : DATE.withZone(ZoneOffset.UTC).format(v.issuedAt()));
        facts.put("Due", DATE.format(v.dueDate()));
        pdf.facts(facts);
        pdf.table(new float[]{5, 0.8f, 2, 2}, List.of("Description", "Qty", "Unit price", "Amount"), v.items().stream()
                .map(x -> List.of(x.description(), String.valueOf(x.quantity()), Money.inr(x.unitAmountInr()), Money.inr(x.amountInr()))).toList(), 1);
        pdf.total("Subtotal", Money.inr(v.subtotalInr()), false).total("Tax", Money.inr(v.taxInr()), false).total("Total", Money.inr(v.totalInr()), true);
        if (v.paidInr().signum() > 0) {
            pdf.total("Paid", Money.inr(v.paidInr()), false).total("Outstanding", Money.inr(v.outstandingInr()), true);
        }
        if (v.note() != null) {
            pdf.paragraph(v.note());
        }
        return new PdfFile(v.number() + ".pdf", pdf.build());
    }

    private PatientProfile patient(UUID id) {
        return patients.findDetailed(id).orElseThrow(() -> ApiException.notFound("The patient"));
    }

    private InvoiceView view(Invoice i) {
        PatientProfile patient = patient(i.getPatientId());
        RateView rate = rates.latest(patient.getPreferredCurrency());
        String hospital = i.getHospitalId() == null ? null : hospitals.findById(i.getHospitalId()).map(Hospital::getName).orElse(null);
        String quotation = i.getQuotationId() == null ? null : quotations.findById(i.getQuotationId()).map(Quotation::getReference).orElse(null);
        boolean open = i.getStatus() == InvoiceStatus.ISSUED || i.getStatus() == InvoiceStatus.PARTIALLY_PAID;
        return new InvoiceView(i.getId(), i.getInvoiceNumber(), i.getInvoiceType(), i.getInvoiceType().getLabel(), i.getStatus(), patient.getId(), patient.getUser().getFullName(), patient.getPatientNumber(),
                i.getHospitalId(), hospital, quotation, i.getSubtotalInr(), i.getTaxInr(), i.getTotalInr(), i.getPaidInr(), i.getOutstandingInr(), rate, rates.fromInr(i.getTotalInr(), rate),
                rates.fromInr(i.getOutstandingInr(), rate), i.getDueDate(), open && i.getDueDate().isBefore(LocalDate.now(clock)), i.getIssuedAt(), i.getNote(), open && i.getInvoiceType().isPayableOnline(),
                i.getItems().stream().map(x -> new InvoiceLine(x.getDescription(), x.getQuantity(), x.getUnitAmountInr(), x.getAmountInr())).toList(), i.getCreatedAt());
    }
}
