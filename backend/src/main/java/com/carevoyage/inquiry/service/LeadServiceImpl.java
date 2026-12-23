package com.carevoyage.inquiry.service;

import com.carevoyage.audit.service.AuditService;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.persistence.PagedQuery;
import com.carevoyage.common.persistence.Rows;
import com.carevoyage.common.persistence.SqlFilter;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.inquiry.dto.LeadDtos.LeadRequest;
import com.carevoyage.inquiry.dto.LeadDtos.LeadUpdateRequest;
import com.carevoyage.inquiry.dto.LeadDtos.LeadView;
import com.carevoyage.inquiry.entity.Lead;
import com.carevoyage.inquiry.entity.LeadStatus;
import com.carevoyage.inquiry.entity.LeadType;
import com.carevoyage.inquiry.repository.LeadRepository;
import com.carevoyage.notification.entity.NotificationType;
import com.carevoyage.notification.service.NotificationService;
import com.carevoyage.pricing.entity.Country;
import com.carevoyage.pricing.repository.CountryRepository;
import com.carevoyage.treatment.entity.Treatment;
import com.carevoyage.treatment.repository.TreatmentRepository;
import com.carevoyage.user.entity.RoleCode;
import com.carevoyage.user.entity.User;
import com.carevoyage.user.repository.UserRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class LeadServiceImpl implements LeadService {
    private static final String SELECT = "SELECT l.*, c.name AS country_name, t.name AS treatment_name, u.full_name AS handled_by_name";
    private static final String FROM = " FROM leads l LEFT JOIN countries c ON c.id = l.country_id LEFT JOIN treatments t ON t.id = l.treatment_id LEFT JOIN users u ON u.id = l.handled_by";

    private final JdbcClient jdbc;
    private final PagedQuery paged;
    private final LeadRepository leads;
    private final CountryRepository countries;
    private final TreatmentRepository treatments;
    private final UserRepository users;
    private final NotificationService notifications;
    private final AuditService audit;

    @Override
    @Transactional
    public void submit(LeadRequest r) {
        if (StringUtils.hasText(r.website())) {
            return;
        }
        Lead lead = new Lead();
        lead.setLeadType(r.type());
        lead.setFullName(r.fullName().trim());
        lead.setEmail(r.email().trim());
        lead.setPhone(StringUtils.hasText(r.phone()) ? r.phone().trim() : null);
        lead.setCountryId(StringUtils.hasText(r.countryCode()) ? countries.findByIsoCodeAndActiveTrue(r.countryCode().toUpperCase(Locale.ROOT)).map(Country::getId).orElse(null) : null);
        lead.setTreatmentId(StringUtils.hasText(r.treatmentSlug()) ? treatments.findBySlug(r.treatmentSlug()).map(Treatment::getId).orElse(null) : null);
        lead.setPreferredLanguage(r.preferredLanguage());
        lead.setMessage(r.message().trim());
        leads.saveAndFlush(lead);
        List<User> staff = users.findActiveByRole(RoleCode.AGENCY_COORDINATOR);
        notifications.notifyAll(staff.isEmpty() ? users.findActiveByRole(RoleCode.SUPER_ADMIN) : staff, NotificationType.STAFF_LEAD, "/coordinator/leads", lead.getFullName());
        audit.record(null, "LEAD_RECEIVED", "lead", lead.getId(), null, r.type() + " enquiry from the website");
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<LeadView> search(LeadStatus status, String q, int page, int size) {
        SqlFilter filter = new SqlFilter().and("l.status = :status", "status", status).and("(l.full_name ILIKE '%' || :q || '%' OR l.email ILIKE '%' || :q || '%')", "q", q);
        return paged.run(SELECT, FROM, filter, "(l.status = 'NEW') DESC, l.created_at DESC", page, size, LeadServiceImpl::view);
    }

    @Override
    @Transactional
    public LeadView update(UUID id, LeadUpdateRequest r, AuthUser actor) {
        Lead lead = leads.findById(id).orElseThrow(() -> ApiException.notFound("The enquiry"));
        lead.setStatus(r.status());
        lead.setStaffNote(r.staffNote());
        lead.setHandledBy(actor.id());
        leads.saveAndFlush(lead);
        audit.record(actor, "LEAD_UPDATED", "lead", id, null, "Enquiry marked " + r.status());
        return jdbc.sql(SELECT + FROM + " WHERE l.id = :id").param("id", id).query(LeadServiceImpl::view).single();
    }

    private static LeadView view(ResultSet rs, int n) throws SQLException {
        return new LeadView(Rows.uuid(rs, "id"), Rows.enumeration(rs, "lead_type", LeadType.class), rs.getString("full_name"), rs.getString("email"),
                rs.getString("phone"), rs.getString("country_name"), rs.getString("treatment_name"), rs.getString("preferred_language"), rs.getString("message"),
                Rows.enumeration(rs, "status", LeadStatus.class), rs.getString("staff_note"), rs.getString("handled_by_name"), Rows.instant(rs, "created_at"));
    }
}
