package com.carevoyage.auth.web;

import com.carevoyage.auth.dto.AuthDtos.AccountView;
import com.carevoyage.auth.dto.AuthDtos.AuthResult;
import com.carevoyage.auth.dto.AuthDtos.ChangePasswordRequest;
import com.carevoyage.auth.dto.AuthDtos.EmailRequest;
import com.carevoyage.auth.dto.AuthDtos.LoginRequest;
import com.carevoyage.auth.dto.AuthDtos.MessageResponse;
import com.carevoyage.auth.dto.AuthDtos.MfaDisableRequest;
import com.carevoyage.auth.dto.AuthDtos.MfaEnableRequest;
import com.carevoyage.auth.dto.AuthDtos.MfaEnableResponse;
import com.carevoyage.auth.dto.AuthDtos.MfaSetupRequest;
import com.carevoyage.auth.dto.AuthDtos.MfaSetupResponse;
import com.carevoyage.auth.dto.AuthDtos.MfaVerifyRequest;
import com.carevoyage.auth.dto.AuthDtos.RegisterRequest;
import com.carevoyage.auth.dto.AuthDtos.ResetPasswordRequest;
import com.carevoyage.auth.dto.AuthDtos.SessionView;
import com.carevoyage.auth.dto.AuthDtos.VerifyEmailRequest;
import com.carevoyage.auth.service.AuthService;
import com.carevoyage.auth.service.TokenService.ClientInfo;
import com.carevoyage.auth.service.TokenService;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.Me;

import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
@Tag(name = "Authentication")
public class AuthController {
    private final AuthService auth;
    private final TokenService tokens;
    private final SessionCookies cookies;

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.ACCEPTED)
    MessageResponse register(@Valid @RequestBody RegisterRequest request, HttpServletRequest http) {
        auth.register(request, client(http));
        return new MessageResponse("We sent a six-digit code to your email address.");
    }

    @PostMapping("/verify-email")
    ResponseEntity<AuthResult> verifyEmail(@Valid @RequestBody VerifyEmailRequest request, HttpServletRequest http) {
        return respond(auth.verifyEmail(request, client(http)));
    }

    @PostMapping("/resend-code")
    @ResponseStatus(HttpStatus.ACCEPTED)
    MessageResponse resend(@Valid @RequestBody EmailRequest request) {
        auth.resendCode(request.email());
        return new MessageResponse("If the address needs confirmation, a new code is on its way.");
    }

    @PostMapping("/login")
    ResponseEntity<AuthResult> login(@Valid @RequestBody LoginRequest request, HttpServletRequest http) {
        return respond(auth.login(request, client(http)));
    }

    @PostMapping("/mfa/verify")
    ResponseEntity<AuthResult> verifyMfa(@Valid @RequestBody MfaVerifyRequest request, HttpServletRequest http) {
        return respond(auth.verifyMfa(request, client(http)));
    }

    @PostMapping("/mfa/setup")
    MfaSetupResponse setupMfa(@RequestBody MfaSetupRequest request, @Me AuthUser me) {
        return auth.setupMfa(me, request.setupToken());
    }

    @PostMapping("/mfa/enable")
    ResponseEntity<MfaEnableResponse> enableMfa(@Valid @RequestBody MfaEnableRequest request, @Me AuthUser me, HttpServletRequest http) {
        AuthService.MfaOutcome outcome = auth.enableMfa(me, request, client(http));
        if (outcome.login() == null) {
            return ResponseEntity.ok(new MfaEnableResponse(outcome.recoveryCodes(), null));
        }
        return ResponseEntity.ok().headers(cookies.start(outcome.login().session()))
                .body(new MfaEnableResponse(outcome.recoveryCodes(), outcome.login().result()));
    }

    @PostMapping("/mfa/disable")
    MessageResponse disableMfa(@Valid @RequestBody MfaDisableRequest request, @Me AuthUser me) {
        auth.disableMfa(me, request);
        return new MessageResponse("Two-step verification is off.");
    }

    @PostMapping("/refresh")
    ResponseEntity<AuthResult> refresh(@CookieValue(name = SessionCookies.REFRESH, required = false) String token, HttpServletRequest http,
                                       HttpServletResponse response) {
        try {
            if (token == null || token.isBlank()) {
                throw ApiException.unauthorized("SESSION_EXPIRED", "Please sign in again.");
            }
            return respond(auth.refresh(token, client(http)));
        } catch (ApiException e) {
            // A dead session leaves no cookies behind, otherwise the website would keep trying
            cookies.clear().forEach((name, values) -> values.forEach(value -> response.addHeader(name, value)));
            throw e;
        }
    }

    @PostMapping("/logout")
    ResponseEntity<Void> logout(@CookieValue(name = SessionCookies.REFRESH, required = false) String token) {
        if (token != null && !token.isBlank()) {
            tokens.revokeByToken(token, "SIGNED_OUT");
        }
        return ResponseEntity.noContent().headers(cookies.clear()).build();
    }

    @PostMapping("/logout-all")
    ResponseEntity<Void> logoutAll(@Me AuthUser me) {
        tokens.revokeAll(me.id(), "SIGNED_OUT_EVERYWHERE");
        return ResponseEntity.noContent().headers(cookies.clear()).build();
    }

    @GetMapping("/sessions")
    List<SessionView> sessions(@Me AuthUser me) {
        return auth.sessions(me);
    }

    @DeleteMapping("/sessions/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void revokeSession(@PathVariable UUID id, @Me AuthUser me) {
        tokens.revokeSession(me.id(), id, "REVOKED_BY_USER");
    }

    @PostMapping("/forgot-password")
    @ResponseStatus(HttpStatus.ACCEPTED)
    MessageResponse forgot(@Valid @RequestBody EmailRequest request) {
        auth.forgotPassword(request.email());
        return new MessageResponse("If an account exists for this address, a code is on its way.");
    }

    @PostMapping("/reset-password")
    MessageResponse reset(@Valid @RequestBody ResetPasswordRequest request) {
        auth.resetPassword(request);
        return new MessageResponse("Your password was changed. Please sign in.");
    }

    @PostMapping("/change-password")
    ResponseEntity<MessageResponse> change(@Valid @RequestBody ChangePasswordRequest request, @Me AuthUser me) {
        auth.changePassword(me, request);
        return ResponseEntity.ok().headers(cookies.clear()).body(new MessageResponse("Your password was changed. Please sign in again."));
    }

    @GetMapping("/me")
    AccountView me(@Me AuthUser me) {
        return auth.account(me.id());
    }

    private ResponseEntity<AuthResult> respond(AuthService.LoginOutcome outcome) {
        if (outcome.session() == null) {
            return ResponseEntity.ok(outcome.result());
        }
        return ResponseEntity.ok().headers(cookies.start(outcome.session())).body(outcome.result());
    }

    private static ClientInfo client(HttpServletRequest request) {
        return new ClientInfo(request.getHeader(HttpHeaders.USER_AGENT), request.getRemoteAddr());
    }
}
