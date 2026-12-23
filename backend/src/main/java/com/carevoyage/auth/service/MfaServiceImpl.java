package com.carevoyage.auth.service;

import com.carevoyage.auth.dto.AuthDtos.MfaSetupResponse;
import com.carevoyage.auth.entity.MfaRecoveryCode;
import com.carevoyage.auth.repository.MfaRecoveryCodeRepository;
import com.carevoyage.common.cache.EphemeralStore;
import com.carevoyage.common.crypto.Hashing;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.user.entity.User;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class MfaServiceImpl implements MfaService {
    private static final int MAX_FAILED_CODES = 5;
    private static final Duration LOCK_TIME = Duration.ofMinutes(15);

    private final MfaRecoveryCodeRepository recoveryCodes;
    private final EphemeralStore store;
    private final Clock clock;

    @Override
    @Transactional
    public MfaSetupResponse beginSetup(User user) {
        if (user.isMfaEnabled()) {
            throw ApiException.conflict("MFA_ALREADY_ENABLED", "Two-step verification is already on.");
        }
        String secret = Totp.newSecret();
        user.setMfaSecret(secret);
        String label = URLEncoder.encode("CareVoyage:" + user.getEmail(), StandardCharsets.UTF_8).replace("+", "%20");
        return new MfaSetupResponse(secret, "otpauth://totp/" + label + "?secret=" + secret + "&issuer=CareVoyage&digits=6&period=30");
    }

    @Override
    @Transactional
    public List<String> enable(User user, String code) {
        if (user.getMfaSecret() == null) {
            throw ApiException.badRequest("MFA_NOT_STARTED", "Start the setup first.");
        }
        if (!verifyTotp(user, code)) {
            throw ApiException.badRequest("INVALID_CODE", "The code is not correct. Check the time on your phone and try again.");
        }
        user.setMfaEnabled(true);
        recoveryCodes.deleteForUser(user.getId());
        List<String> codes = new ArrayList<>();
        for (int i = 0; i < 8; i++) {
            String raw = Hashing.randomToken(8).replaceAll("[-_]", "x").substring(0, 10).toLowerCase(Locale.ROOT);
            MfaRecoveryCode entity = new MfaRecoveryCode();
            entity.setUserId(user.getId());
            entity.setCodeHash(Hashing.sha256Hex(raw));
            recoveryCodes.save(entity);
            codes.add(raw);
        }
        return codes;
    }

    @Override
    @Transactional
    public void disable(User user) {
        user.setMfaEnabled(false);
        user.setMfaSecret(null);
        recoveryCodes.deleteForUser(user.getId());
    }

    @Override
    @Transactional(noRollbackFor = ApiException.class)
    public boolean verify(User user, String code) {
        // The limit per network address does not stop somebody who knows the password and has many addresses
        String failures = "mfa-failed:" + user.getId();
        if (store.get(failures).map(Integer::parseInt).orElse(0) >= MAX_FAILED_CODES) {
            throw new ApiException(HttpStatus.LOCKED, "ACCOUNT_LOCKED", "Too many failed attempts. Try again in 15 minutes.");
        }
        boolean correct = matches(user, code.trim().toLowerCase(Locale.ROOT));
        if (correct) {
            store.remove(failures);
        } else {
            store.increment(failures, LOCK_TIME);
        }
        return correct;
    }

    private boolean matches(User user, String cleaned) {
        if (cleaned.matches("\\d{6}")) {
            return verifyTotp(user, cleaned);
        }
        Optional<MfaRecoveryCode> recovery = recoveryCodes.findByUserIdAndCodeHashAndUsedAtIsNull(user.getId(), Hashing.sha256Hex(cleaned));
        recovery.ifPresent(r -> r.setUsedAt(clock.instant()));
        return recovery.isPresent();
    }

    private boolean verifyTotp(User user, String code) {
        long step = Totp.matchingStep(user.getMfaSecret(), code, clock.instant());
        // Each code works once, even inside its time window
        return step >= 0 && store.increment("totp:" + user.getId() + ":" + step, Duration.ofMinutes(3)) == 1;
    }
}
