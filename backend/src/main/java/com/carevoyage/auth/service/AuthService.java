package com.carevoyage.auth.service;

import com.carevoyage.auth.dto.AuthDtos.AccountView;
import com.carevoyage.auth.dto.AuthDtos.AuthResult;
import com.carevoyage.auth.dto.AuthDtos.ChangePasswordRequest;
import com.carevoyage.auth.dto.AuthDtos.LoginRequest;
import com.carevoyage.auth.dto.AuthDtos.MfaDisableRequest;
import com.carevoyage.auth.dto.AuthDtos.MfaEnableRequest;
import com.carevoyage.auth.dto.AuthDtos.MfaSetupResponse;
import com.carevoyage.auth.dto.AuthDtos.MfaVerifyRequest;
import com.carevoyage.auth.dto.AuthDtos.RegisterRequest;
import com.carevoyage.auth.dto.AuthDtos.ResetPasswordRequest;
import com.carevoyage.auth.dto.AuthDtos.SessionView;
import com.carevoyage.auth.dto.AuthDtos.VerifyEmailRequest;
import com.carevoyage.auth.service.TokenService.ClientInfo;
import com.carevoyage.auth.service.TokenService.IssuedSession;
import com.carevoyage.common.security.AuthUser;

import java.util.List;
import java.util.UUID;

public interface AuthService {
    /** session is null until the sign-in is complete. */
    record LoginOutcome(AuthResult result, IssuedSession session) {
    }

    record MfaOutcome(List<String> recoveryCodes, LoginOutcome login) {
    }

    void register(RegisterRequest request, ClientInfo client);

    LoginOutcome verifyEmail(VerifyEmailRequest request, ClientInfo client);

    void resendCode(String email);

    LoginOutcome login(LoginRequest request, ClientInfo client);

    LoginOutcome verifyMfa(MfaVerifyRequest request, ClientInfo client);

    MfaSetupResponse setupMfa(AuthUser me, String setupToken);

    MfaOutcome enableMfa(AuthUser me, MfaEnableRequest request, ClientInfo client);

    void disableMfa(AuthUser me, MfaDisableRequest request);

    LoginOutcome refresh(String refreshToken, ClientInfo client);

    void forgotPassword(String email);

    void resetPassword(ResetPasswordRequest request);

    void changePassword(AuthUser me, ChangePasswordRequest request);

    AccountView account(UUID userId);

    List<SessionView> sessions(AuthUser me);
}
