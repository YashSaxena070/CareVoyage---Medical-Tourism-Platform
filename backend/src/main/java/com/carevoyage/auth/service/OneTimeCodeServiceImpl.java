package com.carevoyage.auth.service;

import com.carevoyage.auth.entity.OneTimeCode;
import com.carevoyage.auth.repository.OneTimeCodeRepository;
import com.carevoyage.common.crypto.Hashing;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.config.CareVoyageProperties;
import com.carevoyage.notification.entity.NotificationType;
import com.carevoyage.notification.service.NotificationService;
import com.carevoyage.user.entity.User;

import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;

@Service
@RequiredArgsConstructor
public class OneTimeCodeServiceImpl implements OneTimeCodeService {
    private static final int MAX_ATTEMPTS = 5;

    private final OneTimeCodeRepository codes;
    private final NotificationService notifications;
    private final CareVoyageProperties properties;
    private final Clock clock;

    @Override
    @Transactional
    public void sendEmailVerification(User user) {
        notifications.sendCode(user, NotificationType.EMAIL_CODE, create(user, OneTimeCode.Purpose.VERIFY_EMAIL, Duration.ofMinutes(15)), "/verify-email");
    }

    @Override
    @Transactional
    public void sendPasswordReset(User user) {
        notifications.sendCode(user, NotificationType.RESET_CODE, create(user, OneTimeCode.Purpose.RESET_PASSWORD, Duration.ofMinutes(15)), "/reset-password");
    }

    @Override
    @Transactional
    public void sendInvitation(User user) {
        notifications.sendCode(user, NotificationType.STAFF_INVITATION, create(user, OneTimeCode.Purpose.RESET_PASSWORD, Duration.ofHours(48)), "/reset-password");
    }

    private String create(User user, OneTimeCode.Purpose purpose, Duration ttl) {
        codes.invalidate(user.getId(), purpose, clock.instant());
        String code = Hashing.numericCode(6);
        OneTimeCode entity = new OneTimeCode();
        entity.setUser(user);
        entity.setPurpose(purpose);
        entity.setCodeHash(hash(user, purpose, code));
        entity.setExpiresAt(clock.instant().plus(ttl));
        codes.save(entity);
        return code;
    }

    @Override
    @Transactional(noRollbackFor = ApiException.class)
    public void consume(User user, OneTimeCode.Purpose purpose, String code) {
        ApiException invalid = ApiException.badRequest("INVALID_CODE", "The code is wrong or has expired. Request a new one.");
        OneTimeCode entity = codes.findFirstByUserIdAndPurposeAndConsumedAtIsNullOrderByCreatedAtDesc(user.getId(), purpose)
                .orElseThrow(() -> invalid);
        if (entity.getExpiresAt().isBefore(clock.instant()) || entity.getAttempts() >= MAX_ATTEMPTS) {
            throw invalid;
        }
        entity.setAttempts(entity.getAttempts() + 1);
        if (!Hashing.constantTimeEquals(entity.getCodeHash(), hash(user, purpose, code))) {
            throw invalid;
        }
        entity.setConsumedAt(clock.instant());
    }

    /** Keyed hash: a six-digit code could be guessed from a plain hash. */
    private String hash(User user, OneTimeCode.Purpose purpose, String code) {
        return Hashing.hmacSha256Hex(properties.security().encryptionKey(),
                (user.getId() + ":" + purpose + ":" + code).getBytes(StandardCharsets.UTF_8));
    }

    @Scheduled(cron = "0 25 3 * * *")
    @Transactional
    public void removeExpired() {
        codes.deleteExpired(clock.instant().minus(Duration.ofDays(30)));
    }
}
