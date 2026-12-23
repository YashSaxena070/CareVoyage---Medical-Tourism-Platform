package com.carevoyage.auth.service;

import com.carevoyage.audit.service.AuditService;
import com.carevoyage.auth.dto.AuthDtos.AccountView;
import com.carevoyage.auth.dto.AuthDtos.AuthResult;
import com.carevoyage.auth.dto.AuthDtos.AuthStatus;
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
import com.carevoyage.auth.entity.OneTimeCode;
import com.carevoyage.auth.repository.RefreshTokenRepository;
import com.carevoyage.auth.service.AuthService.LoginOutcome;
import com.carevoyage.auth.service.AuthService.MfaOutcome;
import com.carevoyage.auth.service.TokenService.ClientInfo;
import com.carevoyage.auth.service.TokenService.IssuedSession;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.security.AuthUserLoader;
import com.carevoyage.common.util.Zones;
import com.carevoyage.config.CareVoyageProperties;
import com.carevoyage.consent.service.ConsentService;
import com.carevoyage.notification.entity.NotificationType;
import com.carevoyage.notification.service.NotificationService;
import com.carevoyage.patient.dto.PatientDtos.NewPatient;
import com.carevoyage.patient.service.PatientService;
import com.carevoyage.user.entity.RoleCode;
import com.carevoyage.user.entity.User;
import com.carevoyage.user.entity.UserStatus;
import com.carevoyage.user.repository.RoleRepository;
import com.carevoyage.user.repository.UserRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AuthServiceImpl implements AuthService {
    private static final String MFA = "mfa";
    private static final String MFA_SETUP = "mfa-setup";
    private static final int MAX_FAILED_LOGINS = 5;
    private static final Duration LOCK_TIME = Duration.ofMinutes(15);

    private final UserRepository users;
    private final RoleRepository roles;
    private final RefreshTokenRepository refreshTokens;
    private final PasswordEncoder passwords;
    private final OneTimeCodeService codes;
    private final TokenService tokens;
    private final MfaService mfa;
    private final PatientService patients;
    private final ConsentService consents;
    private final NotificationService notifications;
    private final AuthUserLoader loader;
    private final AuditService audit;
    private final CareVoyageProperties properties;
    private final Clock clock;

    @Override
    @Transactional
    public void register(RegisterRequest r, ClientInfo client) {
        if (r.dateOfBirth().isAfter(LocalDate.now(clock).minusYears(18))) {
            throw ApiException.badRequest("ADULT_REQUIRED", "The account holder must be 18 or older. A parent or guardian can register and submit an inquiry for a child.");
        }
        Optional<User> existing = users.findByEmail(r.email());
        if (existing.isPresent()) {
            // Same answer as for a new address, so that nobody can test which emails have an account
            passwords.encode(r.password());
            if (existing.get().getStatus() == UserStatus.PENDING_EMAIL) {
                codes.sendEmailVerification(existing.get());
            } else {
                notifications.notify(existing.get(), NotificationType.ACCOUNT_EXISTS, "/login");
            }
            return;
        }
        User user = new User();
        user.setEmail(r.email().trim().toLowerCase(Locale.ROOT));
        user.setFullName(r.fullName().trim());
        user.setPhone(r.phone().trim());
        user.setPasswordHash(passwords.encode(r.password()));
        user.setRole(roles.findByCode(RoleCode.PATIENT).orElseThrow());
        user.setPreferredLanguage(r.preferredLanguage());
        user.setTimeZone(Zones.normalize(r.timeZone()));
        user.setWhatsappOptIn(r.whatsappOptIn());
        users.saveAndFlush(user);
        UUID patientId = patients.createProfile(user, new NewPatient(r.countryCode(), r.dateOfBirth(), r.emergencyContactName(),
                r.emergencyContactPhone(), r.emergencyContactRelation()));
        consents.grantAtRegistration(patientId, r.whatsappOptIn());
        codes.sendEmailVerification(user);
        audit.record(null, "PATIENT_REGISTERED", "user", user.getId(), patientId, "New patient account from " + r.countryCode());
    }

    @Override
    @Transactional(noRollbackFor = ApiException.class)
    public LoginOutcome verifyEmail(VerifyEmailRequest request, ClientInfo client) {
        User user = users.findByEmail(request.email())
                .orElseThrow(() -> ApiException.badRequest("INVALID_CODE", "The code is wrong or has expired. Request a new one."));
        if (user.getStatus() != UserStatus.PENDING_EMAIL) {
            throw ApiException.conflict("ALREADY_VERIFIED", "This email is already verified. Please sign in.");
        }
        codes.consume(user, OneTimeCode.Purpose.VERIFY_EMAIL, request.code());
        user.setStatus(UserStatus.ACTIVE);
        user.setEmailVerifiedAt(clock.instant());
        user.setLastLoginAt(clock.instant());
        users.flush();
        loader.evict(user.getId());
        patients.onEmailVerified(user.getId());
        notifications.notify(user, NotificationType.WELCOME, "/patient/verification", user.getFullName());
        return authenticated(user, client);
    }

    @Override
    @Transactional
    public void resendCode(String email) {
        users.findByEmail(email).filter(u -> u.getStatus() == UserStatus.PENDING_EMAIL).ifPresent(codes::sendEmailVerification);
    }

    @Override
    @Transactional(noRollbackFor = ApiException.class)
    public LoginOutcome login(LoginRequest request, ClientInfo client) {
        ApiException invalid = ApiException.unauthorized("INVALID_CREDENTIALS", "The email or password is not correct.");
        User user = users.findByEmail(request.email()).orElse(null);
        if (user == null) {
            passwords.encode(request.password());
            throw invalid;
        }
        Instant now = clock.instant();
        if (user.getLockedUntil() != null && user.getLockedUntil().isAfter(now)) {
            throw new ApiException(HttpStatus.LOCKED, "ACCOUNT_LOCKED", "Too many failed attempts. Try again in 15 minutes or reset your password.");
        }
        if (!passwords.matches(request.password(), user.getPasswordHash())) {
            user.setFailedLoginAttempts(user.getFailedLoginAttempts() + 1);
            if (user.getFailedLoginAttempts() >= MAX_FAILED_LOGINS) {
                user.setLockedUntil(now.plus(LOCK_TIME));
                user.setFailedLoginAttempts(0);
                audit.record(null, "ACCOUNT_LOCKED", "user", user.getId(), null, "Locked after repeated failed sign-ins");
            }
            throw invalid;
        }
        if (user.getStatus() == UserStatus.PENDING_EMAIL) {
            throw ApiException.forbidden("Confirm your email address first.").withCode("EMAIL_NOT_VERIFIED");
        }
        if (user.getStatus() != UserStatus.ACTIVE) {
            throw ApiException.forbidden("This account is not active. Contact support.").withCode("ACCOUNT_INACTIVE");
        }
        user.setFailedLoginAttempts(0);
        user.setLockedUntil(null);
        if (user.isMfaEnabled()) {
            return new LoginOutcome(new AuthResult(AuthStatus.MFA_REQUIRED, null, null, null, tokens.challenge(user, MFA, Duration.ofMinutes(5))), null);
        }
        if (user.getRole().isMfaRequired() && properties.security().mfaEnforced()) {
            return new LoginOutcome(new AuthResult(AuthStatus.MFA_SETUP_REQUIRED, null, null, null, tokens.challenge(user, MFA_SETUP, Duration.ofMinutes(15))), null);
        }
        return completeLogin(user, client);
    }

    @Override
    @Transactional(noRollbackFor = ApiException.class)
    public LoginOutcome verifyMfa(MfaVerifyRequest request, ClientInfo client) {
        User user = require(tokens.readChallenge(request.mfaToken(), MFA));
        if (!mfa.verify(user, request.code())) {
            audit.record(null, "MFA_FAILED", "user", user.getId(), null, "Wrong second factor");
            throw ApiException.unauthorized("INVALID_CODE", "The code is not correct.");
        }
        return completeLogin(user, client);
    }

    private LoginOutcome completeLogin(User user, ClientInfo client) {
        user.setLastLoginAt(clock.instant());
        if (user.getRole().getCode() != RoleCode.PATIENT) {
            audit.record(null, "STAFF_SIGNED_IN", "user", user.getId(), null, user.getRole().getCode() + " signed in: " + user.getEmail());
        }
        return authenticated(user, client);
    }

    @Override
    @Transactional
    public MfaSetupResponse setupMfa(AuthUser me, String setupToken) {
        return mfa.beginSetup(resolve(me, setupToken));
    }

    @Override
    @Transactional
    public MfaOutcome enableMfa(AuthUser me, MfaEnableRequest request, ClientInfo client) {
        User user = resolve(me, request.setupToken());
        List<String> recovery = mfa.enable(user, request.code());
        audit.record(me, "MFA_ENABLED", "user", user.getId(), null, "Two-step verification switched on");
        return new MfaOutcome(recovery, me == null ? completeLogin(user, client) : null);
    }

    @Override
    @Transactional
    public void disableMfa(AuthUser me, MfaDisableRequest request) {
        User user = require(me.id());
        if (mfaMandatory(user)) {
            throw ApiException.forbidden("Two-step verification is mandatory for staff accounts.");
        }
        if (!passwords.matches(request.password(), user.getPasswordHash()) || !mfa.verify(user, request.code())) {
            throw ApiException.badRequest("INVALID_CODE", "The password or code is not correct.");
        }
        mfa.disable(user);
        audit.record(me, "MFA_DISABLED", "user", user.getId(), null, "Two-step verification switched off");
    }

    private User resolve(AuthUser me, String setupToken) {
        if (me != null) {
            return require(me.id());
        }
        if (!StringUtils.hasText(setupToken)) {
            throw ApiException.unauthorized("NOT_AUTHENTICATED", "Please sign in to continue.");
        }
        return require(tokens.readChallenge(setupToken, MFA_SETUP));
    }

    @Override
    public LoginOutcome refresh(String refreshToken, ClientInfo client) {
        IssuedSession session = tokens.rotate(refreshToken, client);
        return new LoginOutcome(toResult(session), session);
    }

    @Override
    @Transactional
    public void forgotPassword(String email) {
        users.findByEmail(email).filter(u -> u.getStatus() == UserStatus.ACTIVE).ifPresent(codes::sendPasswordReset);
    }

    @Override
    @Transactional(noRollbackFor = ApiException.class)
    public void resetPassword(ResetPasswordRequest request) {
        User user = users.findByEmail(request.email()).filter(u -> u.getStatus() == UserStatus.ACTIVE)
                .orElseThrow(() -> ApiException.badRequest("INVALID_CODE", "The code is wrong or has expired. Request a new one."));
        codes.consume(user, OneTimeCode.Purpose.RESET_PASSWORD, request.code());
        if (user.getEmailVerifiedAt() == null) {
            // The code of an invitation proves that the address belongs to the new member of staff
            user.setEmailVerifiedAt(clock.instant());
        }
        setPassword(user, request.newPassword());
        audit.record(null, "PASSWORD_RESET", "user", user.getId(), null, "Password set with an emailed code");
    }

    @Override
    @Transactional
    public void changePassword(AuthUser me, ChangePasswordRequest request) {
        User user = require(me.id());
        if (!passwords.matches(request.currentPassword(), user.getPasswordHash())) {
            throw ApiException.badRequest("WRONG_PASSWORD", "The current password is not correct.");
        }
        setPassword(user, request.newPassword());
        audit.record(me, "PASSWORD_CHANGED", "user", user.getId(), null, "Password changed. Other sessions were ended.");
    }

    private void setPassword(User user, String password) {
        user.setPasswordHash(passwords.encode(password));
        user.setPasswordChangedAt(clock.instant());
        user.setFailedLoginAttempts(0);
        user.setLockedUntil(null);
        users.flush();
        tokens.revokeAll(user.getId(), "PASSWORD_CHANGED");
        notifications.notify(user, NotificationType.PASSWORD_CHANGED, "/login");
    }

    @Override
    @Transactional(readOnly = true)
    public AccountView account(UUID userId) {
        return toAccount(require(userId));
    }

    @Override
    @Transactional(readOnly = true)
    public List<SessionView> sessions(AuthUser me) {
        return refreshTokens.findActive(me.id(), clock.instant()).stream()
                .map(t -> new SessionView(t.getFamilyId(), t.getCreatedAt(), t.getExpiresAt(), t.getUserAgent(), t.getIpAddress(),
                        t.getFamilyId().equals(me.sessionId()))).toList();
    }

    private LoginOutcome authenticated(User user, ClientInfo client) {
        IssuedSession session = tokens.startSession(user, client);
        return new LoginOutcome(toResult(session), session);
    }

    private AuthResult toResult(IssuedSession session) {
        return new AuthResult(AuthStatus.AUTHENTICATED, session.accessToken(), session.expiresInSeconds(), toAccount(session.user()), null);
    }

    private boolean mfaMandatory(User user) {
        return user.getRole().isMfaRequired() && properties.security().mfaEnforced();
    }

    private AccountView toAccount(User user) {
        List<String> permissions = loader.load(user.getId()).map(a -> a.permissions().stream().sorted().toList()).orElse(List.of());
        return new AccountView(user.getId(), user.getEmail(), user.getFullName(), user.getRole().getCode(), permissions,
                user.isMfaEnabled(), mfaMandatory(user), user.getPreferredLanguage(), user.getTimeZone());
    }

    private User require(UUID id) {
        return users.findById(id).filter(u -> u.getStatus() == UserStatus.ACTIVE)
                .orElseThrow(() -> ApiException.unauthorized("ACCOUNT_INACTIVE", "This account is not active."));
    }
}
