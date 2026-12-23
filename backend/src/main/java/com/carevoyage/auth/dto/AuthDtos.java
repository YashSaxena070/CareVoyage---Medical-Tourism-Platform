package com.carevoyage.auth.dto;

import com.carevoyage.auth.validation.StrongPassword;
import com.carevoyage.user.entity.RoleCode;

import org.jspecify.annotations.Nullable;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class AuthDtos {
    private AuthDtos() {
    }

    public static final String PHONE = "^\\+?[0-9 ()-]{6,30}$";

    public record RegisterRequest(
            @NotBlank @Size(max = 160) String fullName,
            @NotBlank @Email @Size(max = 254) String email,
            @StrongPassword String password,
            @NotBlank @jakarta.validation.constraints.Pattern(regexp = PHONE, message = "Enter a valid phone number") String phone,
            @NotBlank @Size(min = 2, max = 2) String countryCode,
            @NotBlank @jakarta.validation.constraints.Pattern(regexp = "en|fr|de|ar", message = "Choose a supported language") String preferredLanguage,
            @Size(max = 64) String timeZone,
            @NotNull @Past LocalDate dateOfBirth,
            @NotBlank @Size(max = 160) String emergencyContactName,
            @NotBlank @jakarta.validation.constraints.Pattern(regexp = PHONE, message = "Enter a valid phone number") String emergencyContactPhone,
            @NotBlank @Size(max = 60) String emergencyContactRelation,
            @AssertTrue(message = "Accept the terms to continue") boolean acceptTerms,
            @AssertTrue(message = "Accept the privacy policy to continue") boolean acceptPrivacy,
            boolean whatsappOptIn) {
    }

    public record EmailRequest(@NotBlank @Email String email) {
    }

    public record VerifyEmailRequest(@NotBlank @Email String email, @NotBlank @Size(min = 6, max = 6) String code) {
    }

    public record LoginRequest(@NotBlank @Email String email, @NotBlank @Size(max = 128) String password) {
    }

    public record MfaVerifyRequest(@NotBlank String mfaToken, @NotBlank @Size(max = 20) String code) {
    }

    public record MfaSetupRequest(String setupToken) {
    }

    public record MfaEnableRequest(String setupToken, @NotBlank @Size(min = 6, max = 6) String code) {
    }

    public record MfaDisableRequest(@NotBlank String password, @NotBlank String code) {
    }

    public record MfaSetupResponse(String secret, String otpauthUri) {
    }

    public record MfaEnableResponse(List<String> recoveryCodes, @Nullable AuthResult session) {
    }

    public record ResetPasswordRequest(@NotBlank @Email String email, @NotBlank @Size(min = 6, max = 6) String code,
                                       @StrongPassword String newPassword) {
    }

    public record ChangePasswordRequest(@NotBlank String currentPassword, @StrongPassword String newPassword) {
    }

    /** mfaMandatory: the role always needs the second step, so the person cannot switch it off. */
    public record AccountView(UUID id, String email, String fullName, RoleCode role, List<String> permissions,
                              boolean mfaEnabled, boolean mfaMandatory, String preferredLanguage, String timeZone) {
    }

    public enum AuthStatus {
        AUTHENTICATED, MFA_REQUIRED, MFA_SETUP_REQUIRED
    }

    public record AuthResult(AuthStatus status, @Nullable String accessToken, Long expiresInSeconds, @Nullable AccountView account, @Nullable String challengeToken) {
    }

    public record SessionView(UUID id, Instant signedInAt, Instant expiresAt, @Nullable String userAgent, @Nullable String ipAddress, boolean current) {
    }

    public record MessageResponse(String message) {
    }
}
