package com.carevoyage.travel.service;

import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.PageResponse;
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

import java.util.List;
import java.util.UUID;

public interface ItineraryService {
    ItineraryView ofPatient(UUID patientId);

    ItineraryView request(AuthUser me, TravelRequest request);

    ItineraryView cancelRequest(AuthUser me, BookingKind kind, UUID id);

    ItineraryView savePlan(AuthUser me, UUID patientId, PlanRequest request);

    /** id is null for a new booking. */
    ItineraryView saveService(AuthUser me, UUID patientId, UUID id, ServiceBookingRequest request);

    ItineraryView saveTransport(AuthUser me, UUID patientId, UUID id, TransportRequest request);

    ItineraryView saveStay(AuthUser me, UUID patientId, UUID id, StayRequest request);

    PageResponse<TravelBoardRow> board(AuthUser me, BookingStatus status, int page, int size);

    List<PartnerView> partners();
}
