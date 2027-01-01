package com.carevoyage.demo;

import com.carevoyage.common.security.AuthUserLoader;
import com.carevoyage.config.CareVoyageProperties;
import com.carevoyage.user.dto.UserDtos.CreateStaffRequest;
import com.carevoyage.user.entity.RoleCode;
import com.carevoyage.user.entity.User;
import com.carevoyage.user.repository.UserRepository;
import com.carevoyage.user.service.UserService;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.List;
import java.util.UUID;

/**
 * Fictional staff logins for local development. Never active in production: the production profile excludes it and
 * ProductionReadinessCheck refuses to start with demo data switched on.
 */
@Slf4j
@Component
@Order(10)
@Profile("!prod")
@ConditionalOnProperty("carevoyage.demo.enabled")
@RequiredArgsConstructor
public class DemoAccounts implements ApplicationRunner {
    static final String DOMAIN = "@carevoyage.example";

    private final CareVoyageProperties properties;
    private final UserRepository users;
    private final UserService service;
    private final PasswordEncoder passwords;
    private final AuthUserLoader loader;
    private final JdbcClient jdbc;
    private final TransactionTemplate transactions;

    @Override
    public void run(ApplicationArguments args) {
        User admin = users.findByEmail("admin" + DOMAIN).orElse(null);
        if (admin != null) {
            followPassword(admin, properties.demo().password());
            return;
        }
        String hash = passwords.encode(properties.demo().password());
        transactions.executeWithoutResult(status -> {
            create(hash, request("Kavita Srinivasan", "admin", RoleCode.SUPER_ADMIN));
            create(hash, coordinator("Meera Thakkar", "coordinator", "en", "de", "hi"));
            create(hash, coordinator("Yasmin Al Nadi", "coordinator.arabic", "en", "ar"));
            create(hash, coordinator("Rahul Fernandes", "coordinator.french", "en", "fr"));
            create(hash, partner("Suresh Pillai", "travel", "Malabar Line Transfers (demo)", List.of("Kochi", "Chennai", "Bengaluru"), List.of("TRANSPORT", "STAY")));
            create(hash, partner("Anita Rawat", "travel.north", "Northway Stays and Cars (demo)", List.of("Gurugram", "Jaipur", "Mumbai", "Pune", "Hyderabad"), List.of("TRANSPORT", "STAY", "SIM_CARD")));
            jdbc.sql("SELECT id, slug, name FROM hospitals WHERE is_demo ORDER BY slug").query((rs, n) -> {
                String shortName = rs.getString("slug").split("-")[0];
                create(hash, new CreateStaffRequest("International desk, " + rs.getString("name").split(" ")[0], "desk." + shortName + DOMAIN, "+91 00000 00000", RoleCode.HOSPITAL_ADMIN,
                        rs.getObject("id", UUID.class), null, null, null, null, null, null));
                return n;
            }).list();
            jdbc.sql("SELECT id, slug, full_name FROM doctors WHERE is_demo AND user_id IS NULL ORDER BY slug").query((rs, n) -> {
                String[] parts = rs.getString("slug").split("-");
                create(hash, new CreateStaffRequest(rs.getString("full_name"), "dr." + parts[parts.length - 1] + DOMAIN, "+91 00000 00000", RoleCode.DOCTOR, null, rs.getObject("id", UUID.class),
                        null, null, null, null, null));
                return n;
            }).list();
            jdbc.sql("DELETE FROM notifications WHERE recipient LIKE '%' || :domain AND status = 'QUEUED'").param("domain", DOMAIN).update();
        });
        log.info("Demo accounts created. See README.md for the list. The password is DEMO_PASSWORD, or carevoyage.demo.password in application-dev.yml");
    }

    /** DEMO_PASSWORD can change after the first start. All demo accounts get the new one, patients too. */
    private void followPassword(User one, String password) {
        if (!passwords.matches(password, one.getPasswordHash())) {
            jdbc.sql("UPDATE users SET password_hash = :hash, failed_login_attempts = 0, locked_until = NULL, updated_at = now() WHERE email LIKE '%' || :domain")
                    .param("hash", passwords.encode(password)).param("domain", DOMAIN).update();
            log.info("DEMO_PASSWORD has changed. All demo accounts have the new password");
        }
    }

    private void create(String hash, CreateStaffRequest request) {
        UUID id = service.createStaff(request, null).id();
        User user = users.findById(id).orElseThrow();
        user.setPasswordHash(hash);
        user.setEmailVerifiedAt(user.getCreatedAt());
        users.flush();
        loader.evict(id);
    }

    private static CreateStaffRequest request(String name, String mailbox, RoleCode role) {
        return new CreateStaffRequest(name, mailbox + DOMAIN, "+91 00000 00000", role, null, null, null, null, null, null, null);
    }

    private static CreateStaffRequest coordinator(String name, String mailbox, String... languages) {
        return new CreateStaffRequest(name, mailbox + DOMAIN, "+91 00000 00000", RoleCode.AGENCY_COORDINATOR, null, null, List.of(languages), 20, null, null, null);
    }

    private static CreateStaffRequest partner(String name, String mailbox, String company, List<String> cities, List<String> services) {
        return new CreateStaffRequest(name, mailbox + DOMAIN, "+91 00000 00000", RoleCode.TRAVEL_PARTNER, null, null, null, null, company, cities, services);
    }
}
