package com.carevoyage.support;

import com.carevoyage.notification.channel.DevOutbox;
import com.carevoyage.notification.service.NotificationDispatcher;
import com.carevoyage.user.dto.UserDtos.CreateStaffRequest;
import com.carevoyage.user.entity.RoleCode;
import com.carevoyage.user.repository.UserRepository;
import com.carevoyage.user.service.UserService;

import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Creates people and moves patients through the platform, always through the public API. */
public class Journey {
    public static final String PASSWORD = "Voyage-Test-2026";
    public static final String DOMAIN = "@test.example";
    private static final Pattern CODE = Pattern.compile("\\b(\\d{6})\\b");
    private static final AtomicInteger COUNTER = new AtomicInteger();

    private final Environment environment;
    private final UserRepository users;
    private final UserService staff;
    private final PasswordEncoder passwords;
    private final JdbcClient jdbc;
    private final NotificationDispatcher dispatcher;
    private final DevOutbox outbox;
    private final Map<String, String> tokens = new HashMap<>();

    Journey(Environment environment, UserRepository users, UserService staff, PasswordEncoder passwords, JdbcClient jdbc,
            NotificationDispatcher dispatcher, DevOutbox outbox) {
        this.environment = environment;
        this.users = users;
        this.staff = staff;
        this.passwords = passwords;
        this.jdbc = jdbc;
        this.dispatcher = dispatcher;
        this.outbox = outbox;
    }

    /** Somebody who is not signed in. */
    public Api visitor() {
        return new Api(environment.getRequiredProperty("local.server.port", Integer.class));
    }

    /**
     * A signed-in member of staff: admin, second.admin, coordinator, coordinator.french, coordinator.arabic, travel,
     * travel.north, desk.&lt;hospital&gt; or dr.&lt;last name&gt;. The account is created on first use.
     */
    public synchronized Api staff(String mailbox) {
        String token = tokens.get(mailbox);
        if (token == null) {
            createStaff(mailbox);
            token = visitor().post("/auth/login", Map.of("email", mailbox + DOMAIN, "password", PASSWORD)).ok().text("/accessToken");
            tokens.put(mailbox, token);
        }
        return visitor().token(token);
    }

    public synchronized void createStaff(String mailbox) {
        if (users.findByEmail(mailbox + DOMAIN).isPresent()) {
            return;
        }
        UUID id = staff.createStaff(request(mailbox), null).id();
        jdbc.sql("UPDATE users SET password_hash = :hash, email_verified_at = now() WHERE id = :id").param("hash", passwords.encode(PASSWORD)).param("id", id).update();
    }

    private CreateStaffRequest request(String mailbox) {
        String email = mailbox + DOMAIN;
        if (mailbox.startsWith("desk.")) {
            return new CreateStaffRequest("Desk " + mailbox, email, null, RoleCode.HOSPITAL_ADMIN, hospital(mailbox.substring(5)), null, null, null, null, null, null);
        }
        if (mailbox.startsWith("dr.")) {
            return new CreateStaffRequest("Doctor " + mailbox, email, null, RoleCode.DOCTOR, null, doctor(mailbox.substring(3)), null, null, null, null, null);
        }
        return switch (mailbox) {
            case "admin", "second.admin" -> new CreateStaffRequest("Admin " + mailbox, email, null, RoleCode.SUPER_ADMIN, null, null, null, null, null, null, null);
            case "coordinator" -> coordinator(email, "en", "de");
            case "coordinator.french" -> coordinator(email, "en", "fr");
            case "coordinator.arabic" -> coordinator(email, "en", "ar");
            case "travel" -> new CreateStaffRequest("Partner South", email, null, RoleCode.TRAVEL_PARTNER, null, null, null, null, "South Rides (test)", List.of("Kochi", "Chennai"), List.of("TRANSPORT", "STAY"));
            case "travel.north" -> new CreateStaffRequest("Partner North", email, null, RoleCode.TRAVEL_PARTNER, null, null, null, null, "North Rides (test)", List.of("Gurugram"), List.of("TRANSPORT", "STAY"));
            default -> throw new IllegalArgumentException("Unknown test account " + mailbox);
        };
    }

    private static CreateStaffRequest coordinator(String email, String... languages) {
        return new CreateStaffRequest("Coordinator " + languages[1], email, null, RoleCode.AGENCY_COORDINATOR, null, null, List.of(languages), 400, null, null, null);
    }

    public UUID hospital(String name) {
        return jdbc.sql("SELECT id FROM hospitals WHERE slug LIKE :name || '%'").param("name", name).query(UUID.class).single();
    }

    public UUID doctor(String lastName) {
        return jdbc.sql("SELECT id FROM doctors WHERE slug LIKE '%-' || :name").param("name", lastName).query(UUID.class).single();
    }

    public static String address() {
        return "patient" + COUNTER.incrementAndGet() + "." + UUID.randomUUID().toString().substring(0, 6) + "@example.com";
    }

    /** A complete registration form. Tests change single fields. */
    public Map<String, Object> registration(String email) {
        return Api.json("fullName", "Amelia Test", "email", email, "password", PASSWORD, "phone", "+44 7700 900123", "countryCode", "GB", "preferredLanguage", "en",
                "timeZone", "Europe/London", "dateOfBirth", "1961-04-12", "emergencyContactName", "Tom Test", "emergencyContactPhone", "+44 7700 900124",
                "emergencyContactRelation", "Son", "acceptTerms", true, "acceptPrivacy", true, "whatsappOptIn", false);
    }

    /** Registers a patient, confirms the email address with the emailed code and signs in. */
    public Person patient(String name) {
        return patient(name, "GB", "en");
    }

    public Person patient(String name, String country, String language) {
        Map<String, Object> form = registration(address());
        form.put("fullName", name);
        form.put("countryCode", country);
        form.put("preferredLanguage", language);
        return patient(form);
    }

    public Person patient(Map<String, Object> form) {
        List.of("coordinator", "coordinator.french", "coordinator.arabic").forEach(this::createStaff);
        String email = (String) form.get("email");
        Api api = visitor();
        api.post("/auth/register", form).expect(202);
        api.token(api.post("/auth/verify-email", Map.of("email", email, "code", code(email))).expect(200).text("/accessToken"));
        return new Person(api, email, jdbc.sql("SELECT p.id FROM patient_profiles p JOIN users u ON u.id = p.user_id WHERE u.email = :email").param("email", email).query(UUID.class).single());
    }

    /** The newest six-digit code sent to this address. */
    public String code(String email) {
        for (DevOutbox.OutboxEmail mail : mails(email)) {
            Matcher code = CODE.matcher(mail.title() + " " + mail.body());
            if (code.find()) {
                return code.group(1);
            }
        }
        throw new AssertionError("No code was sent to " + email);
    }

    /** Sends everything that waits and returns the emails to this address, newest first. */
    public List<DevOutbox.OutboxEmail> mails(String email) {
        for (int i = 0; i < 50 && jdbc.sql("SELECT count(*) FROM notifications WHERE status = 'QUEUED' AND next_attempt_at <= now()").query(Long.class).single() > 0; i++) {
            dispatcher.dispatch();
        }
        return outbox.find(email);
    }

    public Story story(String name) {
        return new Story(this, jdbc, patient(name));
    }

    public Story story(Person patient) {
        return new Story(this, jdbc, patient);
    }

    static int next() {
        return COUNTER.incrementAndGet();
    }
}
