package com.carevoyage.travel.web;

import com.carevoyage.accommodation.dto.AccommodationDtos.AccommodationRequest;
import com.carevoyage.accommodation.dto.AccommodationDtos.AccommodationView;
import com.carevoyage.accommodation.entity.StayType;
import com.carevoyage.accommodation.service.AccommodationService;
import com.carevoyage.common.security.AccessPolicy;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.Me;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.travel.dto.MapDtos.NearbyHotel;
import com.carevoyage.travel.dto.TravelDtos.BookingStatusRequest;
import com.carevoyage.travel.dto.TravelDtos.DriverRequest;
import com.carevoyage.travel.dto.TravelDtos.ItineraryView;
import com.carevoyage.travel.dto.TravelDtos.PartnerBooking;
import com.carevoyage.travel.dto.TravelDtos.PartnerView;
import com.carevoyage.travel.dto.TravelDtos.PlanRequest;
import com.carevoyage.travel.dto.TravelDtos.ServiceBookingRequest;
import com.carevoyage.travel.dto.TravelDtos.StayRequest;
import com.carevoyage.travel.dto.TravelDtos.TransportRequest;
import com.carevoyage.travel.dto.TravelDtos.TravelBoardRow;
import com.carevoyage.travel.dto.TravelDtos.TravelRequest;
import com.carevoyage.travel.entity.BookingKind;
import com.carevoyage.travel.entity.BookingStatus;
import com.carevoyage.travel.service.ItineraryService;
import com.carevoyage.travel.service.MapService;
import com.carevoyage.travel.service.PartnerBookingService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
@io.swagger.v3.oas.annotations.tags.Tag(name = "Travel")
public class TravelController {
    private final ItineraryService itineraries;
    private final PartnerBookingService partnerBookings;
    private final MapService map;
    private final AccommodationService accommodations;
    private final AccessPolicy policy;

    @GetMapping("/patient/travel")
    @PreAuthorize("hasAuthority('patient.self')")
    ItineraryView mine(@Me AuthUser me) {
        return itineraries.ofPatient(me.patientId());
    }

    @PostMapping("/patient/travel/requests")
    @PreAuthorize("hasAuthority('patient.self')")
    @ResponseStatus(HttpStatus.CREATED)
    ItineraryView request(@Valid @RequestBody TravelRequest request, @Me AuthUser me) {
        return itineraries.request(me, request);
    }

    @PostMapping("/patient/travel/requests/{kind}/{id}/cancel")
    @PreAuthorize("hasAuthority('patient.self')")
    ItineraryView cancelRequest(@PathVariable BookingKind kind, @PathVariable UUID id, @Me AuthUser me) {
        return itineraries.cancelRequest(me, kind, id);
    }

    @GetMapping("/patient/accommodations")
    @PreAuthorize("hasAuthority('patient.self')")
    List<AccommodationView> stays(@RequestParam(required = false) String city, @RequestParam(required = false) UUID nearHospitalId, @RequestParam(required = false) StayType type,
                                  @RequestParam(required = false) Integer guests, @RequestParam(defaultValue = "false") boolean stepFree) {
        return accommodations.search(city, nearHospitalId, type, guests, stepFree, false);
    }

    @GetMapping("/agency/patients/{patientId}/itinerary")
    @PreAuthorize("hasAuthority('travel.manage')")
    ItineraryView ofPatient(@PathVariable UUID patientId, @Me AuthUser me) {
        policy.requirePatientAccess(me, patientId);
        return itineraries.ofPatient(patientId);
    }

    @PutMapping("/agency/patients/{patientId}/itinerary")
    @PreAuthorize("hasAuthority('travel.manage')")
    ItineraryView plan(@PathVariable UUID patientId, @Valid @RequestBody PlanRequest request, @Me AuthUser me) {
        return itineraries.savePlan(me, patientId, request);
    }

    @PostMapping("/agency/patients/{patientId}/bookings")
    @PreAuthorize("hasAuthority('travel.manage')")
    @ResponseStatus(HttpStatus.CREATED)
    ItineraryView addService(@PathVariable UUID patientId, @Valid @RequestBody ServiceBookingRequest request, @Me AuthUser me) {
        return itineraries.saveService(me, patientId, null, request);
    }

    @PutMapping("/agency/patients/{patientId}/bookings/{id}")
    @PreAuthorize("hasAuthority('travel.manage')")
    ItineraryView changeService(@PathVariable UUID patientId, @PathVariable UUID id, @Valid @RequestBody ServiceBookingRequest request, @Me AuthUser me) {
        return itineraries.saveService(me, patientId, id, request);
    }

    @PostMapping("/agency/patients/{patientId}/transport")
    @PreAuthorize("hasAuthority('travel.manage')")
    @ResponseStatus(HttpStatus.CREATED)
    ItineraryView addTransport(@PathVariable UUID patientId, @Valid @RequestBody TransportRequest request, @Me AuthUser me) {
        return itineraries.saveTransport(me, patientId, null, request);
    }

    @PutMapping("/agency/patients/{patientId}/transport/{id}")
    @PreAuthorize("hasAuthority('travel.manage')")
    ItineraryView changeTransport(@PathVariable UUID patientId, @PathVariable UUID id, @Valid @RequestBody TransportRequest request, @Me AuthUser me) {
        return itineraries.saveTransport(me, patientId, id, request);
    }

    @PostMapping("/agency/patients/{patientId}/stays")
    @PreAuthorize("hasAuthority('travel.manage')")
    @ResponseStatus(HttpStatus.CREATED)
    ItineraryView addStay(@PathVariable UUID patientId, @Valid @RequestBody StayRequest request, @Me AuthUser me) {
        return itineraries.saveStay(me, patientId, null, request);
    }

    @PutMapping("/agency/patients/{patientId}/stays/{id}")
    @PreAuthorize("hasAuthority('travel.manage')")
    ItineraryView changeStay(@PathVariable UUID patientId, @PathVariable UUID id, @Valid @RequestBody StayRequest request, @Me AuthUser me) {
        return itineraries.saveStay(me, patientId, id, request);
    }

    @GetMapping("/agency/travel")
    @PreAuthorize("hasAuthority('travel.manage')")
    PageResponse<TravelBoardRow> board(@RequestParam(required = false) BookingStatus status, @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size, @Me AuthUser me) {
        return itineraries.board(me, status, page, size);
    }

    @GetMapping("/agency/travel-partners")
    @PreAuthorize("hasAuthority('travel.manage')")
    List<PartnerView> partners() {
        return itineraries.partners();
    }

    @GetMapping("/agency/accommodations")
    @PreAuthorize("hasAuthority('travel.manage')")
    List<AccommodationView> accommodations(@RequestParam(required = false) String city, @RequestParam(required = false) UUID nearHospitalId, @RequestParam(required = false) StayType type,
                                           @RequestParam(required = false) Integer guests, @RequestParam(defaultValue = "false") boolean stepFree) {
        return accommodations.search(city, nearHospitalId, type, guests, stepFree, true);
    }

    @GetMapping("/agency/hospitals/{hospitalId}/nearby-hotels")
    @PreAuthorize("hasAuthority('travel.manage')")
    List<NearbyHotel> nearbyHotels(@PathVariable UUID hospitalId) {
        return map.hotelsNear(hospitalId);
    }

    @PostMapping("/agency/accommodations")
    @PreAuthorize("hasAuthority('travel.manage')")
    @ResponseStatus(HttpStatus.CREATED)
    AccommodationView addAccommodation(@Valid @RequestBody AccommodationRequest request, @Me AuthUser me) {
        return accommodations.save(me, null, request);
    }

    @PutMapping("/agency/accommodations/{id}")
    @PreAuthorize("hasAuthority('travel.manage')")
    AccommodationView changeAccommodation(@PathVariable UUID id, @Valid @RequestBody AccommodationRequest request, @Me AuthUser me) {
        return accommodations.save(me, id, request);
    }

    @GetMapping("/travel-partner/bookings")
    @PreAuthorize("hasAuthority('travel.fulfil')")
    List<PartnerBooking> partnerBookings(@RequestParam(defaultValue = "false") boolean open, @Me AuthUser me) {
        return partnerBookings.bookings(me, open);
    }

    @PutMapping("/travel-partner/bookings/{kind}/{id}/status")
    @PreAuthorize("hasAuthority('travel.fulfil')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void partnerStatus(@PathVariable BookingKind kind, @PathVariable UUID id, @Valid @RequestBody BookingStatusRequest request, @Me AuthUser me) {
        partnerBookings.changeStatus(me, kind, id, request);
    }

    @PutMapping("/travel-partner/transport/{id}/driver")
    @PreAuthorize("hasAuthority('travel.fulfil')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void driver(@PathVariable UUID id, @Valid @RequestBody DriverRequest request, @Me AuthUser me) {
        partnerBookings.assignDriver(me, id, request);
    }
}
