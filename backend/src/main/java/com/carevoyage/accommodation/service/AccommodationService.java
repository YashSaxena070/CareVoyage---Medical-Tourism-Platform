package com.carevoyage.accommodation.service;

import com.carevoyage.accommodation.dto.AccommodationDtos.AccommodationRequest;
import com.carevoyage.accommodation.dto.AccommodationDtos.AccommodationView;
import com.carevoyage.accommodation.entity.StayType;
import com.carevoyage.common.security.AuthUser;

import java.util.List;
import java.util.UUID;

public interface AccommodationService {
    List<AccommodationView> search(String city, UUID nearHospitalId, StayType type, Integer guests, boolean stepFree, boolean includeInactive);

    AccommodationView save(AuthUser me, UUID id, AccommodationRequest request);
}
