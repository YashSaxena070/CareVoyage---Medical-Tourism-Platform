package com.carevoyage.auth.service;

import com.carevoyage.auth.dto.AuthDtos.MfaSetupResponse;
import com.carevoyage.user.entity.User;

import java.util.List;

public interface MfaService {
    MfaSetupResponse beginSetup(User user);

    /** Confirms the first code, switches MFA on and returns one-time recovery codes. */
    List<String> enable(User user, String code);

    void disable(User user);

    /** Accepts an authenticator code or an unused recovery code. */
    boolean verify(User user, String code);
}
