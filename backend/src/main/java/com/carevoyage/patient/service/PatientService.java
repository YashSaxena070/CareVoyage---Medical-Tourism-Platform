package com.carevoyage.patient.service;

import com.carevoyage.common.security.AuthUser;
import com.carevoyage.patient.dto.PatientDtos.NewPatient;
import com.carevoyage.patient.dto.PatientDtos.PatientDashboard;
import com.carevoyage.patient.dto.PatientDtos.PatientProfileView;
import com.carevoyage.patient.dto.PatientDtos.UpdateProfileRequest;
import com.carevoyage.user.entity.User;

import java.util.UUID;

public interface PatientService {
    UUID createProfile(User user, NewPatient details);

    void onEmailVerified(UUID userId);

    PatientProfileView profile(UUID patientId);

    PatientProfileView updateProfile(AuthUser me, UpdateProfileRequest request);

    PatientDashboard dashboard(AuthUser me);
}
