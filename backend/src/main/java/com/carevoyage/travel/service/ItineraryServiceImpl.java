package com.carevoyage.travel.service;

import com.carevoyage.accommodation.entity.Accommodation;
import com.carevoyage.accommodation.entity.AccommodationBooking;
import com.carevoyage.accommodation.repository.AccommodationBookingRepository;
import com.carevoyage.accommodation.repository.AccommodationRepository;
import com.carevoyage.audit.service.AuditService;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.persistence.PagedQuery;
import com.carevoyage.common.persistence.Rows;
import com.carevoyage.common.persistence.SqlFilter;
import com.carevoyage.common.security.AccessPolicy;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.util.Money;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.coordinator.service.CareTeam;
import com.carevoyage.medicaldocument.entity.DocumentCategory;
import com.carevoyage.medicaldocument.service.DocumentService;
import com.carevoyage.notification.entity.NotificationType;
import com.carevoyage.notification.service.LocalizedName;
import com.carevoyage.notification.service.NotificationService;
import com.carevoyage.patient.entity.JourneyStage;
import com.carevoyage.patient.entity.PatientProfile;
import com.carevoyage.patient.repository.PatientProfileRepository;
import com.carevoyage.patient.service.JourneyService;
import com.carevoyage.travel.connector.BookingConnector;
import com.carevoyage.travel.dto.TravelDtos.ItineraryEntry;
import com.carevoyage.travel.dto.TravelDtos.ItineraryView;
import com.carevoyage.travel.dto.TravelDtos.PartnerView;
import com.carevoyage.travel.dto.TravelDtos.PlanRequest;
import com.carevoyage.travel.dto.TravelDtos.ServiceBookingRequest;
import com.carevoyage.travel.dto.TravelDtos.StayRequest;
import com.carevoyage.travel.dto.TravelDtos.TransportRequest;
import com.carevoyage.travel.dto.TravelDtos.TravelBoardRow;
import com.carevoyage.travel.dto.TravelDtos.TravelRequest;
import com.carevoyage.travel.entity.BookingKind;
import com.carevoyage.travel.entity.BookingStatus;
import com.carevoyage.travel.entity.ItineraryStatus;
import com.carevoyage.travel.entity.TransportBooking;
import com.carevoyage.travel.entity.TravelBooking;
import com.carevoyage.travel.entity.TravelItinerary;
import com.carevoyage.travel.entity.TravelPartner;
import com.carevoyage.travel.entity.TravelServiceType;
import com.carevoyage.travel.repository.TransportBookingRepository;
import com.carevoyage.travel.repository.TravelBookingRepository;
import com.carevoyage.travel.repository.TravelItineraryRepository;
import com.carevoyage.travel.repository.TravelPartnerRepository;
import com.carevoyage.user.repository.UserRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Clock;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ItineraryServiceImpl implements ItineraryService {
    private static final String ENTRIES = """
            SELECT * FROM (
                SELECT 'SERVICE' AS kind, b.id, b.booking_type AS type, b.status, b.title, b.detail, b.starts_at, b.ends_at, NULL::date AS check_in, NULL::date AS check_out,
                       b.from_place, b.to_place, b.flight_number, NULL::int AS passengers, false AS wheelchair, NULL AS driver_name, NULL AS driver_phone, NULL AS vehicle,
                       b.provider_name, b.confirmation_code, b.amount_inr, b.requested_by_patient, b.partner_id, NULL::uuid AS accommodation_id, NULL AS address, NULL::int AS guests, false AS attendant,
                       NULL::numeric AS latitude, NULL::numeric AS longitude, (SELECT d.id FROM medical_documents d WHERE d.id = b.document_id AND d.deleted_at IS NULL) AS document_id, NULL AS room_type,
                       COALESCE(b.starts_at, b.created_at + interval '100 years') AS sort_at
                FROM travel_bookings b WHERE b.patient_id = :id
                UNION ALL
                SELECT 'TRANSPORT', t.id, t.transport_type, t.status, t.pickup_place || ' to ' || t.drop_place, NULL, t.pickup_at, NULL, NULL, NULL, t.pickup_place, t.drop_place, t.flight_number,
                       t.passengers, t.wheelchair, t.driver_name, t.driver_phone, t.vehicle, NULL, NULL, t.amount_inr, t.requested_by_patient, t.partner_id, NULL, NULL, NULL, false, t.latitude, t.longitude, NULL, NULL, t.pickup_at
                FROM transport_bookings t WHERE t.patient_id = :id
                UNION ALL
                SELECT 'STAY', s.id, 'STAY', s.status, a.name, a.city, NULL, NULL, s.check_in, s.check_out, NULL, NULL, NULL, NULL, a.wheelchair_accessible, NULL, NULL, NULL, a.name,
                       s.confirmation_code, s.amount_inr, s.requested_by_patient, s.partner_id, a.id, a.address || ', ' || a.city, s.guests, s.attendant, a.latitude, a.longitude, NULL, s.room_type,
                       (s.check_in + time '14:00') AT TIME ZONE 'Asia/Kolkata'
                FROM accommodation_bookings s JOIN accommodations a ON a.id = s.accommodation_id WHERE s.patient_id = :id
            ) e LEFT JOIN travel_partners p ON p.id = e.partner_id ORDER BY (e.status = 'CANCELLED'), e.sort_at""";

    private final TravelItineraryRepository itineraries;
    private final TravelBookingRepository services;
    private final TransportBookingRepository transports;
    private final AccommodationBookingRepository stays;
    private final AccommodationRepository accommodations;
    private final TravelPartnerRepository partners;
    private final PatientProfileRepository patients;
    private final UserRepository users;
    private final List<BookingConnector> connectors;
    private final MapService map;
    private final DocumentService documents;
    private final JourneyService journey;
    private final CareTeam careTeam;
    private final AccessPolicy policy;
    private final NotificationService notifications;
    private final AuditService audit;
    private final PagedQuery paged;
    private final ApplicationEventPublisher events;
    private final JdbcClient jdbc;
    private final Clock clock;

    @Override
    @Transactional(readOnly = true)
    public ItineraryView ofPatient(UUID patientId) {
        TravelItinerary i = itineraries.findByPatientId(patientId).orElseGet(TravelItinerary::new);
        List<ItineraryEntry> entries = jdbc.sql(ENTRIES).param("id", patientId).query(ItineraryServiceImpl::entry).list();
        BigDecimal total = entries.stream().filter(e -> e.status() != BookingStatus.REQUESTED && e.status() != BookingStatus.CANCELLED).map(ItineraryEntry::amountInr).reduce(BigDecimal.ZERO, BigDecimal::add);
        return new ItineraryView(patientId, i.getArrivalDate(), i.getDepartureDate(), i.getDestinationCity(), i.getCompanions(), i.getStatus(), i.getNote(), entries, total, tourismCleared(patientId), map.ofJourney(patientId));
    }

    /** Tours are possible only after a doctor allowed them in an assessment. */
    private boolean tourismCleared(UUID patientId) {
        return jdbc.sql("SELECT EXISTS (SELECT 1 FROM treatment_assessments WHERE patient_id = :id AND tourism_clearance)").param("id", patientId).query(Boolean.class).single();
    }

    @Override
    @Transactional
    public ItineraryView request(AuthUser me, TravelRequest r) {
        UUID patientId = me.patientId();
        UUID itineraryId = itinerary(patientId).getId();
        String note = StringUtils.hasText(r.note()) ? r.note().trim() : null;
        switch (r.type().getKind()) {
            case SERVICE -> {
                if (r.type() == TravelServiceType.TOURISM && !tourismCleared(patientId)) {
                    throw ApiException.conflict("NO_MEDICAL_CLEARANCE", "Tours can be arranged after your doctor has confirmed that you are fit for them.");
                }
                TravelBooking b = new TravelBooking();
                b.setItineraryId(itineraryId);
                b.setPatientId(patientId);
                b.setBookingType(r.type());
                b.setTitle(r.type().getLabel());
                b.setDetail(note);
                b.setStartsAt(r.startsAt());
                b.setFromPlace(r.fromPlace());
                b.setToPlace(r.toPlace());
                b.setRequestedByPatient(true);
                services.saveAndFlush(b);
            }
            case TRANSPORT -> {
                if (r.startsAt() == null || r.startsAt().isBefore(clock.instant()) || !StringUtils.hasText(r.fromPlace()) || !StringUtils.hasText(r.toPlace())) {
                    throw ApiException.badRequest("DETAILS_MISSING", "Enter a future pickup time, the pickup place and the destination.");
                }
                TransportBooking t = new TransportBooking();
                t.setItineraryId(itineraryId);
                t.setPatientId(patientId);
                t.setTransportType(r.type());
                t.setPickupAt(r.startsAt());
                t.setPickupPlace(r.fromPlace().trim());
                t.setDropPlace(r.toPlace().trim());
                t.setFlightNumber(flight(r.flightNumber()));
                t.setPassengers(r.passengers() == null ? 1 : r.passengers());
                t.setWheelchair(r.wheelchair());
                t.setRequestedByPatient(true);
                transports.saveAndFlush(t);
            }
            case STAY -> {
                AccommodationBooking s = new AccommodationBooking();
                s.setItineraryId(itineraryId);
                s.setPatientId(patientId);
                s.setRequestedByPatient(true);
                applyStay(s, r.accommodationId(), r.checkIn(), r.checkOut(), r.passengers() == null ? 1 : r.passengers(), r.attendant(), null);
                if (r.checkIn().isBefore(LocalDate.now(clock))) {
                    throw ApiException.badRequest("INVALID_DATE", "The arrival date cannot be in the past.");
                }
                stays.saveAndFlush(s);
            }
        }
        audit.record(me, "TRAVEL_REQUESTED", "travel_itinerary", itineraryId, patientId, r.type().getLabel());
        notifications.notifyAll(careTeam.responsibleFor(patientId), NotificationType.STAFF_TRAVEL_REQUEST, "/coordinator/patients/" + patientId + "?tab=travel", me.fullName(), r.type().getLabel());
        return ofPatient(patientId);
    }

    @Override
    @Transactional
    public ItineraryView cancelRequest(AuthUser me, BookingKind kind, UUID id) {
        String label = switch (kind) {
            case SERVICE -> {
                TravelBooking b = services.findById(id).filter(x -> x.getPatientId().equals(me.patientId())).orElseThrow(() -> ApiException.notFound("The request"));
                requireRequested(b.getStatus());
                b.setStatus(BookingStatus.CANCELLED);
                yield b.getBookingType().getLabel();
            }
            case TRANSPORT -> {
                TransportBooking t = transports.findById(id).filter(x -> x.getPatientId().equals(me.patientId())).orElseThrow(() -> ApiException.notFound("The request"));
                requireRequested(t.getStatus());
                t.setStatus(BookingStatus.CANCELLED);
                yield t.getTransportType().getLabel();
            }
            case STAY -> {
                AccommodationBooking s = stays.findById(id).filter(x -> x.getPatientId().equals(me.patientId())).orElseThrow(() -> ApiException.notFound("The request"));
                requireRequested(s.getStatus());
                s.setStatus(BookingStatus.CANCELLED);
                yield TravelServiceType.STAY.getLabel();
            }
        };
        audit.record(me, "TRAVEL_REQUEST_CANCELLED", "travel_booking", id, me.patientId(), label);
        notifications.notifyAll(careTeam.responsibleFor(me.patientId()), NotificationType.STAFF_TRAVEL_REQUEST, "/coordinator/patients/" + me.patientId() + "?tab=travel", me.fullName(), label + " cancelled");
        services.flush();
        return ofPatient(me.patientId());
    }

    private static void requireRequested(BookingStatus status) {
        if (status != BookingStatus.REQUESTED) {
            throw ApiException.conflict("ALREADY_BOOKED", "This is already booked. Ask your coordinator to change it.");
        }
    }

    @Override
    @Transactional
    public ItineraryView savePlan(AuthUser me, UUID patientId, PlanRequest r) {
        policy.requirePatientAccess(me, patientId);
        if (r.arrivalDate() != null && r.departureDate() != null && r.departureDate().isBefore(r.arrivalDate())) {
            throw ApiException.badRequest("INVALID_DATE", "The departure must be after the arrival.");
        }
        TravelItinerary i = itinerary(patientId);
        ItineraryStatus previous = i.getStatus();
        i.setArrivalDate(r.arrivalDate());
        i.setDepartureDate(r.departureDate());
        i.setDestinationCity(StringUtils.hasText(r.destinationCity()) ? r.destinationCity().trim() : null);
        i.setCompanions(r.companions());
        i.setStatus(r.status());
        i.setNote(StringUtils.hasText(r.note()) ? r.note().trim() : null);
        itineraries.saveAndFlush(i);
        PatientProfile patient = patient(patientId);
        // Early planning must not skip the medical steps in the patient's timeline
        journey.planTravel(patientId, r.arrivalDate(), r.departureDate());
        if (!JourneyStage.PAYMENT.isAfter(journey.stageOf(patientId))) {
            journey.advance(me, patient, r.status() == ItineraryStatus.ARRIVED || r.status() == ItineraryStatus.COMPLETED ? JourneyStage.ARRIVAL : JourneyStage.TRAVEL_PLANNING,
                    r.status() == ItineraryStatus.ARRIVED ? "Arrived in " + (i.getDestinationCity() == null ? "India" : i.getDestinationCity()) : "Your coordinator is planning the journey");
        }
        audit.record(me, "ITINERARY_SAVED", "travel_itinerary", i.getId(), patientId, previous + " -> " + r.status() + ", arrival " + r.arrivalDate() + ", departure " + r.departureDate());
        notifications.notify(patient.getUser(), NotificationType.ITINERARY_UPDATED, "/patient/travel");
        if (r.status() != ItineraryStatus.PLANNING) {
            events.publishEvent(new JourneyPlanned(patientId));
        }
        return ofPatient(patientId);
    }

    @Override
    @Transactional
    public ItineraryView saveService(AuthUser me, UUID patientId, UUID id, ServiceBookingRequest r) {
        requireKind(r.type(), BookingKind.SERVICE);
        policy.requirePatientAccess(me, patientId);
        if (r.type() == TravelServiceType.TOURISM && r.status() != BookingStatus.CANCELLED && !tourismCleared(patientId)) {
            throw ApiException.conflict("NO_MEDICAL_CLEARANCE", "A doctor has not cleared this patient for tours yet.");
        }
        TravelBooking b = id == null ? new TravelBooking() : services.findById(id).filter(x -> x.getPatientId().equals(patientId)).orElseThrow(() -> ApiException.notFound("The booking"));
        UUID previousPartner = b.getPartnerId();
        b.setItineraryId(itinerary(patientId).getId());
        b.setPatientId(patientId);
        b.setBookingType(r.type());
        b.setTitle(r.title().trim());
        b.setDetail(r.detail());
        b.setProviderName(r.providerName());
        b.setConfirmationCode(r.confirmationCode());
        b.setStartsAt(r.startsAt());
        b.setEndsAt(r.endsAt());
        b.setFromPlace(r.fromPlace());
        b.setToPlace(r.toPlace());
        b.setAmountInr(r.amountInr());
        b.setPartnerId(activePartner(r.partnerId()));
        b.setFlightNumber(flight(r.flightNumber()));
        b.setDocumentId(travelDocument(patientId, r.documentId()));
        if (r.status() == BookingStatus.CONFIRMED && b.getStatus() != BookingStatus.CONFIRMED) {
            BookingConnector.Reservation reservation = connectors.stream().filter(c -> c.supports(r.type())).findFirst().orElseThrow().reserve(b);
            b.setSource(reservation.source());
            b.setConfirmationCode(reservation.confirmationCode());
        }
        b.setStatus(r.status());
        services.saveAndFlush(b);
        changed(me, patientId, b.getId(), b.getTitle(), b.getTitle(), r.status(), previousPartner, b.getPartnerId());
        return ofPatient(patientId);
    }

    @Override
    @Transactional
    public ItineraryView saveTransport(AuthUser me, UUID patientId, UUID id, TransportRequest r) {
        requireKind(r.type(), BookingKind.TRANSPORT);
        policy.requirePatientAccess(me, patientId);
        TransportBooking t = id == null ? new TransportBooking() : transports.findById(id).filter(x -> x.getPatientId().equals(patientId)).orElseThrow(() -> ApiException.notFound("The transfer"));
        UUID previousPartner = t.getPartnerId();
        if (!r.pickupAt().equals(t.getPickupAt())) {
            t.setReminderSentAt(null);
        }
        t.setItineraryId(itinerary(patientId).getId());
        t.setPatientId(patientId);
        t.setTransportType(r.type());
        t.setStatus(r.status());
        t.setPickupAt(r.pickupAt());
        t.setPickupPlace(r.pickupPlace().trim());
        t.setPosition(r.position());
        t.setDropPlace(r.dropPlace().trim());
        t.setFlightNumber(flight(r.flightNumber()));
        t.setPassengers(r.passengers());
        t.setWheelchair(r.wheelchair());
        t.setDriverName(r.driverName());
        t.setDriverPhone(r.driverPhone());
        t.setVehicle(r.vehicle());
        t.setAmountInr(r.amountInr());
        t.setPartnerId(activePartner(r.partnerId()));
        transports.saveAndFlush(t);
        changed(me, patientId, t.getId(), r.type().getLabel(), LocalizedName.of(r.type()), r.status(), previousPartner, t.getPartnerId());
        return ofPatient(patientId);
    }

    @Override
    @Transactional
    public ItineraryView saveStay(AuthUser me, UUID patientId, UUID id, StayRequest r) {
        policy.requirePatientAccess(me, patientId);
        AccommodationBooking s = id == null ? new AccommodationBooking() : stays.findById(id).filter(x -> x.getPatientId().equals(patientId)).orElseThrow(() -> ApiException.notFound("The stay"));
        UUID previousPartner = s.getPartnerId();
        s.setItineraryId(itinerary(patientId).getId());
        s.setPatientId(patientId);
        applyStay(s, r.accommodationId(), r.checkIn(), r.checkOut(), r.guests(), r.attendant(), r.nightlyRateInr());
        s.setStatus(r.status());
        s.setConfirmationCode(r.confirmationCode());
        s.setRoomType(StringUtils.hasText(r.roomType()) ? r.roomType().trim() : null);
        s.setPartnerId(activePartner(r.partnerId()));
        stays.saveAndFlush(s);
        String name = accommodations.findById(s.getAccommodationId()).orElseThrow().getName();
        changed(me, patientId, s.getId(), name, name, r.status(), previousPartner, s.getPartnerId());
        return ofPatient(patientId);
    }

    private void applyStay(AccommodationBooking s, UUID accommodationId, LocalDate checkIn, LocalDate checkOut, int guests, boolean attendant, BigDecimal nightlyRate) {
        if (accommodationId == null || checkIn == null || checkOut == null || !checkOut.isAfter(checkIn) || checkIn.plusDays(180).isBefore(checkOut)) {
            throw ApiException.badRequest("DETAILS_MISSING", "Choose a place to stay with a check-in date and a later check-out date.");
        }
        Accommodation a = accommodations.findById(accommodationId).filter(x -> x.isActive() || accommodationId.equals(s.getAccommodationId())).orElseThrow(() -> ApiException.notFound("The accommodation"));
        if (guests > a.getMaxGuests()) {
            throw ApiException.badRequest("TOO_MANY_GUESTS", a.getName() + " takes at most " + a.getMaxGuests() + " guests.");
        }
        BigDecimal rate = nightlyRate == null ? a.getNightlyRateInr() : nightlyRate;
        s.setAccommodationId(accommodationId);
        s.setCheckIn(checkIn);
        s.setCheckOut(checkOut);
        s.setGuests(guests);
        s.setAttendant(attendant);
        s.setNightlyRateInr(rate);
        s.setAmountInr(Money.rounded(rate.multiply(BigDecimal.valueOf(ChronoUnit.DAYS.between(checkIn, checkOut)))));
    }

    /** title is for the agency, name for the patient. */
    private void changed(AuthUser me, UUID patientId, UUID bookingId, String title, Object name, BookingStatus status, UUID previousPartner, UUID partner) {
        audit.record(me, "TRAVEL_BOOKING_SAVED", "travel_booking", bookingId, patientId, title + ": " + status);
        notifications.notify(patient(patientId).getUser(), NotificationType.BOOKING_UPDATED, "/patient/travel", name, LocalizedName.of(status));
        if (partner != null && !partner.equals(previousPartner)) {
            users.findById(partners.findById(partner).orElseThrow().getUserId()).ifPresent(u -> notifications.notify(u, NotificationType.STAFF_BOOKING_ASSIGNED, "/travel-partner", title));
        }
    }

    private static String flight(String number) {
        return StringUtils.hasText(number) ? number.trim().toUpperCase(Locale.ROOT) : null;
    }

    private UUID travelDocument(UUID patientId, UUID documentId) {
        if (documentId != null && documents.ofPatient(patientId, DocumentCategory.TRAVEL).stream().noneMatch(d -> d.id().equals(documentId))) {
            throw ApiException.badRequest("UNKNOWN_DOCUMENT", "Choose a travel document of this patient.");
        }
        return documentId;
    }

    private UUID activePartner(UUID partnerId) {
        if (partnerId != null && partners.findById(partnerId).filter(TravelPartner::isActive).isEmpty()) {
            throw ApiException.badRequest("UNKNOWN_PARTNER", "Choose an active travel partner.");
        }
        return partnerId;
    }

    private static void requireKind(TravelServiceType type, BookingKind kind) {
        if (type.getKind() != kind) {
            throw ApiException.badRequest("WRONG_TYPE", "\"" + type.getLabel() + "\" belongs to another part of the itinerary.");
        }
    }

    private TravelItinerary itinerary(UUID patientId) {
        return itineraries.findByPatientId(patientId).orElseGet(() -> {
            TravelItinerary created = new TravelItinerary();
            created.setPatientId(patientId);
            return itineraries.saveAndFlush(created);
        });
    }

    private PatientProfile patient(UUID id) {
        return patients.findDetailed(id).orElseThrow(() -> ApiException.notFound("The patient"));
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<TravelBoardRow> board(AuthUser me, BookingStatus status, int page, int size) {
        SqlFilter filter = new SqlFilter().and("b.status = :status", "status", status);
        if (!me.isAdmin()) {
            filter.and("EXISTS (SELECT 1 FROM patient_assignments a WHERE a.patient_id = b.patient_id AND a.ended_at IS NULL AND a.coordinator_id = :me)").param("me", me.coordinatorId());
        }
        return paged.run("SELECT b.*, u.full_name, p.company_name", """
                 FROM (
                    SELECT 'SERVICE' AS kind, id, booking_type AS type, status, patient_id, starts_at, NULL::date AS check_in, COALESCE(to_place, provider_name) AS place, partner_id, requested_by_patient,
                           COALESCE(starts_at, created_at) AS sort_at FROM travel_bookings
                    UNION ALL
                    SELECT 'TRANSPORT', id, transport_type, status, patient_id, pickup_at, NULL, pickup_place || ' to ' || drop_place, partner_id, requested_by_patient, pickup_at FROM transport_bookings
                    UNION ALL
                    SELECT 'STAY', s.id, 'STAY', s.status, s.patient_id, NULL, s.check_in, a.name || ', ' || a.city, s.partner_id, s.requested_by_patient, s.check_in::timestamptz
                    FROM accommodation_bookings s JOIN accommodations a ON a.id = s.accommodation_id
                 ) b JOIN patient_profiles pp ON pp.id = b.patient_id JOIN users u ON u.id = pp.user_id LEFT JOIN travel_partners p ON p.id = b.partner_id""",
                filter, "array_position(ARRAY['REQUESTED','CONFIRMED','IN_PROGRESS','COMPLETED','CANCELLED'], b.status::text), b.sort_at", page, size,
                (rs, n) -> new TravelBoardRow(Rows.enumeration(rs, "kind", BookingKind.class), Rows.uuid(rs, "id"), Rows.enumeration(rs, "type", TravelServiceType.class).getLabel(),
                        Rows.enumeration(rs, "status", BookingStatus.class), Rows.uuid(rs, "patient_id"), rs.getString("full_name"), Rows.instant(rs, "starts_at"), Rows.date(rs, "check_in"),
                        rs.getString("place"), rs.getString("company_name"), rs.getBoolean("requested_by_patient")));
    }

    @Override
    @Transactional(readOnly = true)
    public List<PartnerView> partners() {
        return jdbc.sql("""
                        SELECT p.*, u.full_name, (SELECT count(*) FROM transport_bookings t WHERE t.partner_id = p.id AND t.status IN ('REQUESTED', 'CONFIRMED', 'IN_PROGRESS'))
                             + (SELECT count(*) FROM travel_bookings b WHERE b.partner_id = p.id AND b.status IN ('REQUESTED', 'CONFIRMED', 'IN_PROGRESS'))
                             + (SELECT count(*) FROM accommodation_bookings s WHERE s.partner_id = p.id AND s.status IN ('REQUESTED', 'CONFIRMED', 'IN_PROGRESS')) AS open_bookings
                        FROM travel_partners p JOIN users u ON u.id = p.user_id ORDER BY p.company_name""")
                .query((rs, n) -> new PartnerView(Rows.uuid(rs, "id"), rs.getString("company_name"), rs.getString("full_name"), Rows.strings(rs, "cities"), Rows.strings(rs, "services"),
                        rs.getBoolean("active"), rs.getInt("open_bookings"))).list();
    }

    private static ItineraryEntry entry(ResultSet rs, int n) throws SQLException {
        TravelServiceType type = Rows.enumeration(rs, "type", TravelServiceType.class);
        return new ItineraryEntry(Rows.enumeration(rs, "kind", BookingKind.class), Rows.uuid(rs, "id"), type, type.getLabel(), Rows.enumeration(rs, "status", BookingStatus.class), rs.getString("title"),
                rs.getString("detail"), Rows.instant(rs, "starts_at"), Rows.instant(rs, "ends_at"), Rows.date(rs, "check_in"), Rows.date(rs, "check_out"), rs.getString("from_place"), rs.getString("to_place"),
                rs.getString("flight_number"), Rows.integer(rs, "passengers"), rs.getBoolean("wheelchair"), rs.getString("driver_name"), rs.getString("driver_phone"), rs.getString("vehicle"),
                rs.getString("provider_name"), rs.getString("confirmation_code"), rs.getBigDecimal("amount_inr"), rs.getBoolean("requested_by_patient"), Rows.uuid(rs, "partner_id"),
                rs.getString("company_name"), Rows.uuid(rs, "accommodation_id"), rs.getString("address"), Rows.integer(rs, "guests"), rs.getBoolean("attendant"), Rows.position(rs), Rows.uuid(rs, "document_id"),
                rs.getString("room_type"));
    }
}
