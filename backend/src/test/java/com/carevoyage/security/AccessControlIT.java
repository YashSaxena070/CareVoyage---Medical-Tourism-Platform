package com.carevoyage.security;

import com.carevoyage.support.Api;
import com.carevoyage.support.ApiTest;
import com.carevoyage.support.Journey;
import com.carevoyage.support.Person;
import com.carevoyage.support.Story;
import com.carevoyage.user.entity.RoleCode;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.annotation.AnnotatedElementUtils;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/** Walks through every endpoint of the application, so that a new one cannot be forgotten. */
class AccessControlIT extends ApiTest {
    private record Endpoint(String method, String path, HandlerMethod handler) {
        String call() {
            return path.replaceAll("\\{[^}]+}", "0190a5f2-7c4e-7abc-8def-0123456789ab");
        }

        @Override
        public String toString() {
            return method + " " + path;
        }
    }

    private static final Map<String, Set<RoleCode>> AREAS = Map.of(
            "/api/v1/admin/", Set.of(RoleCode.SUPER_ADMIN),
            "/api/v1/agency/", Set.of(RoleCode.AGENCY_COORDINATOR, RoleCode.SUPER_ADMIN),
            "/api/v1/patient/", Set.of(RoleCode.PATIENT),
            "/api/v1/hospital/", Set.of(RoleCode.HOSPITAL_ADMIN),
            "/api/v1/doctor/", Set.of(RoleCode.DOCTOR),
            "/api/v1/travel-partner/", Set.of(RoleCode.TRAVEL_PARTNER));

    /** Open to everybody on purpose. Anything else must answer 401 without a sign-in. */
    private static final List<String> PUBLIC = List.of("/api/v1/public/", "/api/v1/webhooks/", "/api/v1/files/", "/api/v1/dev/");
    private static final Set<String> PUBLIC_EXACT = Set.of("/api/v1/auth/register", "/api/v1/auth/verify-email", "/api/v1/auth/resend-code", "/api/v1/auth/login", "/api/v1/auth/mfa/verify",
            "/api/v1/auth/mfa/setup", "/api/v1/auth/mfa/enable", "/api/v1/auth/refresh", "/api/v1/auth/logout", "/api/v1/auth/forgot-password", "/api/v1/auth/reset-password",
            "/api/v1/ai/assistant", "/api/v1/ai/hospital-discovery", "/api/v1/ai/cost-explainer");

    /** Any signed-in account may call these. The service checks the single record or works on the caller's own data. */
    private static final Set<String> OWN_RECORDS = Set.of("POST /api/v1/auth/mfa/disable", "POST /api/v1/auth/logout-all", "GET /api/v1/auth/sessions", "DELETE /api/v1/auth/sessions/{id}",
            "POST /api/v1/auth/change-password", "GET /api/v1/auth/me", "GET /api/v1/notifications", "POST /api/v1/notifications/{id}/read", "POST /api/v1/notifications/read-all", "GET /api/v1/notifications/email-choices", "PUT /api/v1/notifications/email-choices",
            "GET /api/v1/documents/{id}/download-url", "POST /api/v1/consultations/{id}/join", "POST /api/v1/consultations/{id}/cancel");

    @Autowired
    @Qualifier("requestMappingHandlerMapping")
    RequestMappingHandlerMapping mappings;

    private List<Endpoint> endpoints() {
        List<Endpoint> all = new ArrayList<>();
        mappings.getHandlerMethods().forEach((info, handler) -> info.getPatternValues().stream().filter(p -> p.startsWith("/api/v1/")).forEach(path ->
                info.getMethodsCondition().getMethods().forEach(method -> all.add(new Endpoint(method.name(), path, handler)))));
        assertThat(all).hasSizeGreaterThan(200);
        return all;
    }

    private static boolean isPublic(Endpoint e) {
        return PUBLIC_EXACT.contains(e.path()) || PUBLIC.stream().anyMatch(e.path()::startsWith);
    }

    private static Optional<Set<RoleCode>> area(Endpoint e) {
        return AREAS.entrySet().stream().filter(a -> (e.path() + "/").startsWith(a.getKey())).map(Map.Entry::getValue).findFirst();
    }

    private static Api.Reply call(Api api, Endpoint e) {
        return api.send(e.method(), e.call(), "GET".equals(e.method()) || "DELETE".equals(e.method()) ? null : "{}".getBytes(StandardCharsets.UTF_8), "application/json");
    }

    @Test
    void withoutSignInOnlyThePublicEndpointsAnswer() {
        Api visitor = journey.visitor();
        assertThat(endpoints().stream().filter(e -> !isPublic(e)).filter(e -> call(visitor, e).status() != 401)).isEmpty();
    }

    @Test
    void everyRoleIsRefusedOutsideItsArea() {
        Map<RoleCode, Api> people = Map.of(RoleCode.SUPER_ADMIN, journey.staff("admin"), RoleCode.AGENCY_COORDINATOR, journey.staff("coordinator"), RoleCode.HOSPITAL_ADMIN, journey.staff("desk.palmgrove"),
                RoleCode.DOCTOR, journey.staff("dr.elavumkal"), RoleCode.TRAVEL_PARTNER, journey.staff("travel"), RoleCode.PATIENT, journey.patient("Curious Patient").api());
        List<String> open = new ArrayList<>();
        for (Endpoint e : endpoints()) {
            Set<RoleCode> allowed = area(e).orElse(null);
            if (allowed != null && !isPublic(e)) {
                people.forEach((role, api) -> {
                    if (!allowed.contains(role) && call(api, e).status() != 403) {
                        open.add(role + " " + e);
                    }
                });
            }
        }
        assertThat(open).isEmpty();
    }

    @Test
    void everyProtectedEndpointNamesItsPermission() {
        List<String> missing = new ArrayList<>();
        for (Endpoint e : endpoints()) {
            boolean named = AnnotatedElementUtils.hasAnnotation(e.handler().getMethod(), PreAuthorize.class) || AnnotatedElementUtils.hasAnnotation(e.handler().getBeanType(), PreAuthorize.class);
            if (!named && !isPublic(e) && !OWN_RECORDS.contains(e.toString())) {
                missing.add(e.toString());
            }
        }
        assertThat(missing).isEmpty();
    }

    @Test
    void strangersCannotReachTheRecordsOfAPatient() {
        Story story = journey.story("Private Patient").chosen();
        UUID patient = story.patientId();
        Person other = journey.patient("Other Patient");
        for (String path : List.of("/patient/inquiries/" + story.inquiryId(), "/quotations/" + story.quotationId(), "/quotations/" + story.quotationId() + "/pdf", "/documents/" + story.reportId() + "/download-url")) {
            assertThat(other.api().get(path).status()).as("another patient at " + path).isIn(403, 404);
        }
        other.api().post("/consultations/" + story.consultationId() + "/join").expect(403, 404);
        for (String path : List.of("", "/documents", "/messages", "/notes", "/itinerary", "/communications", "/activity", "/consultations", "/follow-ups")) {
            assertThat(story.otherCoordinator().get("/agency/patients/" + patient + path).status()).as("another coordinator at " + path).isEqualTo(403);
        }
        story.otherCoordinator().get("/agency/inquiries/" + story.inquiryId()).expect(403);
        story.otherCoordinator().get("/quotations/" + story.quotationId()).expect(403, 404);
        for (String mailbox : List.of("desk.samavani", "dr.puthenveetil", "dr.venkataraman", "travel")) {
            Api stranger = journey.staff(mailbox);
            assertThat(stranger.get("/documents/" + story.reportId() + "/download-url").status()).as(mailbox).isIn(403, 404);
            assertThat(stranger.get("/quotations/" + story.quotationId()).status()).as(mailbox).isIn(403, 404);
        }
        journey.staff("desk.samavani").get("/hospital/inquiries/" + story.caseId()).expect(404);
        journey.staff("dr.puthenveetil").get("/doctor/cases/" + story.caseId()).expect(404);
    }

    @Test
    void aPermissionCanBeSwitchedOffAndWorksAtOnce() {
        Api admin = journey.staff("admin");
        Api coordinator = journey.staff("coordinator");
        coordinator.get("/agency/leads").expect(200);
        List<String> before = permissions(admin, "AGENCY_COORDINATOR");
        admin.put("/admin/roles/AGENCY_COORDINATOR/permissions", Map.of("permissions", before.stream().filter(p -> !p.equals("lead.manage")).toList())).expect(200);
        coordinator.get("/agency/leads").refused(403, "ACCESS_DENIED");
        admin.put("/admin/roles/AGENCY_COORDINATOR/permissions", Map.of("permissions", before)).expect(200);
        coordinator.get("/agency/leads").expect(200);
    }

    @Test
    void clinicalWorkCannotBeGivenToTheAgency() {
        Api admin = journey.staff("admin");
        for (String role : List.of("AGENCY_COORDINATOR", "SUPER_ADMIN", "TRAVEL_PARTNER")) {
            List<String> more = new ArrayList<>(permissions(admin, role));
            more.add("consultation.conduct");
            admin.put("/admin/roles/" + role + "/permissions", Map.of("permissions", more)).refused(400, "PERMISSION_NOT_ALLOWED");
        }
        admin.put("/admin/roles/SUPER_ADMIN/permissions", Map.of("permissions", List.of("patient.read"))).refused(400, "PROTECTED_PERMISSION");
    }

    private static List<String> permissions(Api admin, String role) {
        List<String> values = new ArrayList<>();
        admin.get("/admin/roles").expect(200).find("/roles", "/code", role).path("permissions").forEach(p -> values.add(p.asString()));
        return values;
    }

    @Test
    void aSuspendedAccountStopsWorking() {
        Person person = journey.patient("Suspended Person");
        String userId = text("SELECT user_id::text FROM patient_profiles WHERE id = ?", person.patientId());
        journey.staff("admin").put("/admin/users/" + userId + "/status", Map.of("status", "SUSPENDED", "reason", "Reported misuse")).expect(200);
        person.api().get("/patient/dashboard").expect(401);
        journey.visitor().post("/auth/login", Map.of("email", person.email(), "password", Journey.PASSWORD)).refused(403, "ACCOUNT_INACTIVE");
    }

    @Test
    void otherWebsitesCannotCallTheApiFromABrowser() {
        Api foreign = journey.visitor().header("Origin", "https://evil.example");
        assertThat(foreign.post("/auth/login", Map.of("email", "a@example.com", "password", "x")).status()).isEqualTo(403);
        assertThat(journey.visitor().header("Origin", "http://localhost:3000").get("/public/currencies").expect(200).header("Access-Control-Allow-Origin")).isEqualTo("http://localhost:3000");
    }

    @Test
    void errorsNeverShowInternals() {
        Api.Reply unreadable = journey.visitor().send("POST", "/auth/login", "{broken".getBytes(StandardCharsets.UTF_8), "application/json").refused(400, "UNREADABLE_BODY");
        assertThat(unreadable.toString()).doesNotContain("Exception", "com.carevoyage", "tools.jackson");
        journey.visitor().get("/public/does-not-exist").refused(404, "NOT_FOUND");
        journey.staff("admin").get("/admin/hospitals/not-a-uuid").refused(400, "INVALID_PARAMETER");
        assertThat(journey.visitor().get("/public/treatments/';%20DROP%20TABLE%20users;%20--").expect(400).toString()).doesNotContain("Exception", "com.carevoyage");
    }
}
