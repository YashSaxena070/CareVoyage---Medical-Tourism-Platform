package com.carevoyage.journeys;

import com.carevoyage.support.Api;
import com.carevoyage.support.ApiTest;
import com.carevoyage.support.Journey;

import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * The first days of a real agency: nothing is there except what the migrations bring. Everything the website needs can be
 * entered with the tools of the administrators. All other tests start with the fictional catalogue and would not notice a gap.
 */
@TestPropertySource(properties = {"spring.flyway.locations=classpath:db/migration"})
class NewInstallationIT extends ApiTest {
    private static final String KNEE = "total-knee-replacement";

    private List<String> setUp(Api admin) {
        return admin.get("/admin/dashboard").expect(200).each("/items", "/title");
    }

    @Test
    void anAgencyStartsFromNothing() {
        for (String page : List.of("/public/treatments", "/public/hospitals", "/public/doctors", "/public/reviews")) {
            assertThat(journey.visitor().get(page).expect(200).at("/totalItems").asInt()).as(page).isZero();
        }
        assertThat(journey.visitor().get("/public/specialties").expect(200).body()).hasSize(12);
        assertThat(journey.visitor().get("/public/agency").expect(200).at("/demo").asBoolean()).isFalse();
        assertThat(count("SELECT count(*) FROM users")).as("no demo accounts").isZero();

        Api admin = journey.staff("admin");
        assertThat(setUp(admin)).containsExactly("Replace the contact details of the agency", "Publish the first treatment", "Enter the travel costs", "Add the first hospital", "Invite the first coordinator");

        aTreatmentWithPrices(admin);
        aHospitalWithADoctorAndAPackage(admin);
        Map.of("agency.support_email", "care@agency.test", "agency.support_phone", "+91 484 000 0000", "agency.address", "1 Marine Drive, Kochi", "agency.tax_id", "32AAAAA0000A1Z5")
                .forEach((key, value) -> admin.put("/admin/settings/" + key, Map.of("value", value)).ok());
        for (String country : admin.get("/admin/travel-costs").expect(200).each("", "/countryCode")) {
            admin.put("/admin/travel-costs/" + country, journeyFrom(80000)).ok();
        }
        journey.createStaff("coordinator");
        assertThat(setUp(admin)).as("nothing is left to do").isEmpty();
        assertThat(journey.patient("First Patient").api().get("/patient/dashboard").expect(200).status()).isEqualTo(200);
    }

    private void aTreatmentWithPrices(Api admin) {
        admin.post("/admin/treatments", json("specialtySlug", "orthopedics", "name", "Total knee replacement", "summary", "An artificial joint replaces the worn knee.", "description", "A description that a doctor has read.",
                "steps", List.of(Map.of("title", "Review", "detail", "A surgeon reads the reports.")), "procedureDuration", "2 hours", "hospitalStayMinDays", 4, "hospitalStayMaxDays", 6,
                "indiaStayMinDays", 14, "indiaStayMaxDays", 21, "included", List.of("Surgeon fee"), "excluded", List.of("Flights"), "additionalExpenses", List.of(), "medicalDisclaimer", "A doctor decides.",
                "popular", true, "published", true)).expect(201);
        String compare = "/public/compare?treatment=" + KNEE + "&country=GB&companions=1";
        Api.Reply empty = journey.visitor().get(compare).expect(200);
        assertThat(empty.at("/indiaTotal").isNull()).isTrue();
        assertThat(empty.at("/savings").isNull()).isTrue();
        assertThat(setUp(admin)).contains("Enter the price in India").doesNotContain("Publish the first treatment");

        price(admin, "IN", 280000, 480000, "INR");
        price(admin, "GB", 13000, 18000, "GBP");
        assertThat(setUp(admin)).doesNotContain("Enter the price in India");
        Api.Reply incomplete = journey.visitor().get(compare).expect(200);
        assertThat(incomplete.at("/travelEvidence").isNull()).isTrue();
        assertThat(incomplete.each("/extras", "/code")).containsExactly("AGENCY_FEE");
        assertThat(incomplete.at("/savings").isNull()).as("nothing is promised while the travel costs are missing").isTrue();

        admin.put("/admin/travel-costs/GB", journeyFrom(60000)).ok();
        Api.Reply complete = journey.visitor().get(compare).expect(200);
        assertThat(complete.each("/extras", "/code")).containsExactly("FLIGHTS", "VISA", "STAY", "AGENCY_FEE");
        assertThat(complete.at("/savings/likely").asBoolean()).isTrue();
        assertThat(complete.text("/travelEvidence/sourceName")).isEqualTo("Fares of three airlines (test)");
        assertThat(complete.raw()).doesNotContain("\"demo\":true");
    }

    private static void price(Api admin, String country, int min, int max, String currency) {
        admin.post("/admin/benchmarks", json("treatmentSlug", KNEE, "countryCode", country, "amountMin", min, "amountMax", max, "currency", currency, "reliability", "MEDIUM", "sourceName", "Published tariffs (test)",
                "lastVerifiedOn", LocalDate.now().minusDays(2))).ok();
    }

    private static Map<String, Object> journeyFrom(int flight) {
        return json("flightMinInr", flight, "flightMaxInr", flight + 30000, "visaInr", 0, "stayNightMinInr", 3000, "stayNightMaxInr", 7000, "sourceName", "Fares of three airlines (test)", "reliability", "LOW",
                "lastVerifiedOn", LocalDate.now().minusDays(1));
    }

    private void aHospitalWithADoctorAndAPackage(Api admin) {
        Api.Reply hospital = admin.post("/admin/hospitals", json("name", "Marine Drive Hospital", "city", "Kochi", "state", "Kerala", "address", "2 Marine Drive", "summary", "A hospital that exists only in this test.", "description", "A hospital that exists only in this test.",
                "contactEmail", "desk@hospital.test", "contactPhone", "+91 484 000 0001", "website", "", "facilities", List.of(), "languages", List.of("en"), "specialtySlugs", List.of("orthopedics"), "featured", true)).expect(201);
        String path = "/admin/hospitals/" + hospital.text("/id");
        admin.post(path + "/submit").ok();
        admin.post(path + "/approve").ok();
        String offer = admin.post(path + "/packages", json("treatmentSlug", KNEE, "packageName", "One knee", "description", "Indicative range for a routine case.", "priceMinInr", 300000, "priceMaxInr", 420000, "stayDays", 5,
                "included", List.of("Surgeon fee"), "excluded", List.of("Flights"))).expect(201).text("/id");
        admin.post("/admin/packages/" + offer + "/approve").ok();
        Api.Reply doctor = admin.post(path + "/doctors", json("fullName", "Dr Asha Test", "headline", "Orthopaedic surgeon", "bio", "A doctor who exists only in this test.", "qualifications", List.of("MBBS"), "registrationCouncil", "Test council",
                "registrationNumber", "TEST-1", "yearsExperience", 12, "languages", List.of("en"), "consultationFeeInr", 2500, "consultationMinutes", 30, "specialtySlugs", List.of("orthopedics"), "featured", true)).expect(201);
        admin.post("/admin/doctors/" + doctor.text("/id") + "/submit").ok();
        admin.post("/admin/doctors/" + doctor.text("/id") + "/approve").ok();

        assertThat(journey.visitor().get("/public/hospitals?featured=true").expect(200).each("/items", "/name")).containsExactly("Marine Drive Hospital");
        assertThat(journey.visitor().get("/public/doctors?featured=true").expect(200).each("/items", "/fullName")).containsExactly("Dr Asha Test");
        Api.Reply compare = journey.visitor().get("/public/compare?treatment=" + KNEE + "&country=GB").expect(200);
        assertThat(compare.each("/hospitals", "/priceSource")).as("a price that the agency entered is only its estimate").containsExactly("AGENCY_ESTIMATE");
        // The desk of the hospital gets an account of its own
        admin.post("/admin/users", json("fullName", "New Desk", "email", "desk" + Journey.DOMAIN, "role", "HOSPITAL_ADMIN", "hospitalId", hospital.text("/id"))).ok();
    }
}
