package com.carevoyage.common.security;

import com.carevoyage.user.entity.RoleCode;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/** Loads account, permissions and linked records. Cached briefly, so a suspension takes effect within 30 seconds. */
@Component
@RequiredArgsConstructor
public class AuthUserLoader {
    private final JdbcClient jdbc;
    private final Cache<UUID, Optional<AuthUser>> cache =
            Caffeine.newBuilder().expireAfterWrite(Duration.ofSeconds(30)).maximumSize(20_000).build();

    public Optional<AuthUser> load(UUID userId) {
        return cache.get(userId, this::query);
    }

    public void evict(UUID userId) {
        cache.invalidate(userId);
    }

    public void evictAll() {
        cache.invalidateAll();
    }

    private Optional<AuthUser> query(UUID userId) {
        return jdbc.sql("""
                        SELECT u.id, u.email, u.full_name, r.code AS role_code, pp.id AS patient_id,
                               COALESCE(hs.hospital_id, d.hospital_id) AS hospital_id, d.id AS doctor_id,
                               c.id AS coordinator_id, tp.id AS travel_partner_id,
                               ARRAY(SELECT p.code FROM role_permissions rp JOIN permissions p ON p.id = rp.permission_id
                                     WHERE rp.role_id = r.id) AS permissions
                        FROM users u JOIN roles r ON r.id = u.role_id
                        LEFT JOIN patient_profiles pp ON pp.user_id = u.id
                        LEFT JOIN hospital_staff hs ON hs.user_id = u.id
                        LEFT JOIN doctors d ON d.user_id = u.id
                        LEFT JOIN coordinators c ON c.user_id = u.id
                        LEFT JOIN travel_partners tp ON tp.user_id = u.id
                        WHERE u.id = :id AND u.status = 'ACTIVE'""")
                .param("id", userId)
                .query((rs, n) -> new AuthUser(rs.getObject("id", UUID.class), rs.getString("email"), rs.getString("full_name"),
                        RoleCode.valueOf(rs.getString("role_code")), Set.of((String[]) rs.getArray("permissions").getArray()),
                        rs.getObject("patient_id", UUID.class), rs.getObject("hospital_id", UUID.class),
                        rs.getObject("doctor_id", UUID.class), rs.getObject("coordinator_id", UUID.class),
                        rs.getObject("travel_partner_id", UUID.class), null))
                .optional();
    }
}
