package com.carevoyage.travel.service;

import com.carevoyage.accommodation.entity.AccommodationBooking;
import com.carevoyage.accommodation.repository.AccommodationBookingRepository;
import com.carevoyage.audit.service.AuditService;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.persistence.Rows;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.util.States;
import com.carevoyage.coordinator.service.CareTeam;
import com.carevoyage.notification.entity.NotificationType;
import com.carevoyage.notification.service.LocalizedName;
import com.carevoyage.notification.service.NotificationService;
import com.carevoyage.patient.entity.PatientProfile;
import com.carevoyage.patient.repository.PatientProfileRepository;
import com.carevoyage.travel.dto.TravelDtos.BookingStatusRequest;
import com.carevoyage.travel.dto.TravelDtos.DriverRequest;
import com.carevoyage.travel.dto.TravelDtos.PartnerBooking;
import com.carevoyage.travel.entity.BookingKind;
import com.carevoyage.travel.entity.BookingStatus;
import com.carevoyage.travel.entity.TransportBooking;
import com.carevoyage.travel.entity.TravelBooking;
import com.carevoyage.travel.entity.TravelPartner;
import com.carevoyage.travel.entity.TravelServiceType;
import com.carevoyage.travel.repository.TransportBookingRepository;
import com.carevoyage.travel.repository.TravelBookingRepository;
import com.carevoyage.travel.repository.TravelPartnerRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class PartnerBookingServiceImpl implements PartnerBookingService {
    private static final Map<BookingStatus, Set<BookingStatus>> ALLOWED = Map.of(BookingStatus.REQUESTED, Set.of(BookingStatus.CONFIRMED, BookingStatus.CANCELLED),
            BookingStatus.CONFIRMED, Set.of(BookingStatus.IN_PROGRESS, BookingStatus.COMPLETED, BookingStatus.CANCELLED), BookingStatus.IN_PROGRESS, Set.of(BookingStatus.COMPLETED));

    private final TravelBookingRepository services;
    private final TransportBookingRepository transports;
    private final AccommodationBookingRepository stays;
    private final TravelPartnerRepository partners;
    private final PatientProfileRepository patients;
    private final CareTeam careTeam;
    private final NotificationService notifications;
    private final AuditService audit;
    private final JdbcClient jdbc;

    @Override
    @Transactional(readOnly = true)
    public List<PartnerBooking> bookings(AuthUser me, boolean open) {
        return jdbc.sql("""
                        SELECT e.*, u.full_name, u.phone FROM (
                            SELECT 'SERVICE' AS kind, id, booking_type AS type, status, patient_id, starts_at, ends_at, NULL::date AS check_in, NULL::date AS check_out, from_place, to_place,
                                   NULL AS flight_number, NULL::int AS guests, false AS wheelchair, detail, NULL AS driver_name, NULL AS driver_phone, NULL AS vehicle, confirmation_code, amount_inr,
                                   COALESCE(starts_at, created_at) AS sort_at FROM travel_bookings WHERE partner_id = :partner
                            UNION ALL
                            SELECT 'TRANSPORT', id, transport_type, status, patient_id, pickup_at, NULL, NULL, NULL, pickup_place, drop_place, flight_number, passengers, wheelchair, NULL,
                                   driver_name, driver_phone, vehicle, NULL, amount_inr, pickup_at FROM transport_bookings WHERE partner_id = :partner
                            UNION ALL
                            SELECT 'STAY', s.id, 'STAY', s.status, s.patient_id, NULL, NULL, s.check_in, s.check_out, NULL, a.name || ', ' || a.address || ', ' || a.city, NULL, s.guests,
                                   a.wheelchair_accessible, NULL, NULL, NULL, NULL, s.confirmation_code, s.amount_inr, s.check_in::timestamptz
                            FROM accommodation_bookings s JOIN accommodations a ON a.id = s.accommodation_id WHERE s.partner_id = :partner
                        ) e JOIN patient_profiles pp ON pp.id = e.patient_id JOIN users u ON u.id = pp.user_id
                        WHERE NOT :open OR e.status IN ('REQUESTED', 'CONFIRMED', 'IN_PROGRESS') ORDER BY e.sort_at LIMIT 200""")
                .param("partner", me.travelPartnerId()).param("open", open).query((rs, n) -> new PartnerBooking(Rows.enumeration(rs, "kind", BookingKind.class), Rows.uuid(rs, "id"),
                        Rows.enumeration(rs, "type", TravelServiceType.class).getLabel(), Rows.enumeration(rs, "status", BookingStatus.class), rs.getString("full_name"), rs.getString("phone"),
                        Rows.instant(rs, "starts_at"), Rows.instant(rs, "ends_at"), Rows.date(rs, "check_in"), Rows.date(rs, "check_out"), rs.getString("from_place"), rs.getString("to_place"),
                        rs.getString("flight_number"), Rows.integer(rs, "guests"), rs.getBoolean("wheelchair"), rs.getString("detail"), rs.getString("driver_name"), rs.getString("driver_phone"),
                        rs.getString("vehicle"), rs.getString("confirmation_code"), rs.getBigDecimal("amount_inr"))).list();
    }

    @Override
    @Transactional
    public void changeStatus(AuthUser me, BookingKind kind, UUID id, BookingStatusRequest r) {
        if (r.status() == BookingStatus.CANCELLED && !StringUtils.hasText(r.note())) {
            throw ApiException.badRequest("REASON_REQUIRED", "Say why, so that the agency can look for another solution.");
        }
        String code = StringUtils.hasText(r.confirmationCode()) ? r.confirmationCode().trim() : null;
        switch (kind) {
            case SERVICE -> {
                TravelBooking b = services.findById(id).filter(x -> own(me, x.getPartnerId())).orElseThrow(() -> ApiException.notFound("The booking"));
                requireNext(b.getStatus(), r.status());
                b.setStatus(r.status());
                b.setConfirmationCode(code == null ? b.getConfirmationCode() : code);
                services.saveAndFlush(b);
                tell(me, b.getPatientId(), id, b.getTitle(), b.getTitle(), r);
            }
            case TRANSPORT -> {
                TransportBooking t = transports.findById(id).filter(x -> own(me, x.getPartnerId())).orElseThrow(() -> ApiException.notFound("The transfer"));
                requireNext(t.getStatus(), r.status());
                t.setStatus(r.status());
                transports.saveAndFlush(t);
                tell(me, t.getPatientId(), id, t.getTransportType().getLabel(), LocalizedName.of(t.getTransportType()), r);
            }
            case STAY -> {
                AccommodationBooking s = stays.findById(id).filter(x -> own(me, x.getPartnerId())).orElseThrow(() -> ApiException.notFound("The stay"));
                requireNext(s.getStatus(), r.status());
                s.setStatus(r.status());
                s.setConfirmationCode(code == null ? s.getConfirmationCode() : code);
                stays.saveAndFlush(s);
                tell(me, s.getPatientId(), id, TravelServiceType.STAY.getLabel(), LocalizedName.of(TravelServiceType.STAY), r);
            }
        }
    }

    @Override
    @Transactional
    public void assignDriver(AuthUser me, UUID transportId, DriverRequest r) {
        TransportBooking t = transports.findById(transportId).filter(x -> own(me, x.getPartnerId())).orElseThrow(() -> ApiException.notFound("The transfer"));
        States.require(t.getStatus(), BookingStatus.REQUESTED, BookingStatus.CONFIRMED);
        t.setDriverName(r.driverName().trim());
        t.setDriverPhone(r.driverPhone().trim());
        t.setVehicle(r.vehicle().trim());
        t.setStatus(BookingStatus.CONFIRMED);
        transports.saveAndFlush(t);
        audit.record(me, "DRIVER_ASSIGNED", "travel_booking", transportId, t.getPatientId(), t.getDriverName() + ", " + t.getVehicle());
        notifications.notify(patients.findDetailed(t.getPatientId()).orElseThrow().getUser(), NotificationType.DRIVER_ASSIGNED, "/patient/travel", t.getDriverName(), t.getVehicle());
    }

    private static boolean own(AuthUser me, UUID partnerId) {
        return partnerId != null && partnerId.equals(me.travelPartnerId());
    }

    private static void requireNext(BookingStatus current, BookingStatus next) {
        if (!ALLOWED.getOrDefault(current, Set.of()).contains(next)) {
            throw ApiException.conflict("INVALID_STATUS", "A booking that is " + States.label(current) + " cannot become " + States.label(next) + ".");
        }
    }

    /** title is for the agency, name for the patient. */
    private void tell(AuthUser me, UUID patientId, UUID bookingId, String title, Object name, BookingStatusRequest r) {
        PatientProfile patient = patients.findDetailed(patientId).orElseThrow();
        String company = partners.findById(me.travelPartnerId()).map(TravelPartner::getCompanyName).orElse(me.fullName());
        String note = StringUtils.hasText(r.note()) ? ". " + r.note().trim() : "";
        audit.record(me, "PARTNER_STATUS", "travel_booking", bookingId, patientId, title + ": " + r.status() + note);
        notifications.notifyAll(careTeam.responsibleFor(patientId), NotificationType.STAFF_TRAVEL_REQUEST, "/coordinator/patients/" + patientId + "?tab=travel", patient.getUser().getFullName(),
                company + ": " + title + " is " + States.label(r.status()) + note);
        // The agency tells the patient about cancellations together with the replacement
        if (r.status() == BookingStatus.CONFIRMED) {
            notifications.notify(patient.getUser(), NotificationType.BOOKING_UPDATED, "/patient/travel", name, LocalizedName.of(r.status()));
        }
    }
}
