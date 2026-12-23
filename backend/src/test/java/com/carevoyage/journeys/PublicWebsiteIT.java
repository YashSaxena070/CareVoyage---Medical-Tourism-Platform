package com.carevoyage.journeys;

import com.carevoyage.support.Api;
import com.carevoyage.support.ApiTest;
import com.carevoyage.support.Journey;

import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

import java.math.BigDecimal;
import java.time.Duration;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/** What visitors see without an account. */
class PublicWebsiteIT extends ApiTest {
    @Test
    void theComparisonNamesTheSourceOfEveryPrice() {
        Api.Reply r = journey.visitor().get("/public/compare?treatment=coronary-artery-bypass-surgery&country=GB&companions=1").expect(200);
        for (String evidence : List.of("/homeEvidence", "/indiaEvidence")) {
            assertThat(r.text(evidence + "/kind")).isEqualTo("MARKET_BENCHMARK");
            assertThat(r.text(evidence + "/sourceName")).isNotBlank();
            assertThat(r.text(evidence + "/reliability")).isEqualTo("ILLUSTRATIVE");
            assertThat(r.at(evidence + "/demo").asBoolean()).isTrue();
        }
        assertThat(r.text("/disclaimer")).contains("not a quotation");
        assertThat(r.text("/rate/currency")).isEqualTo("GBP");
        assertThat(r.text("/rate/provider")).isNotBlank();
        assertThat(r.text("/rate/fetchedAt")).isNotBlank();
        assertThat(r.each("/hospitals", "/priceSource")).isNotEmpty().allMatch("ILLUSTRATIVE"::equals);
    }

    @Test
    void theTotalIsTheSumOfTheTreatmentAndTheSeparateExtras() {
        Api.Reply r = journey.visitor().get("/public/compare?treatment=total-knee-replacement&country=GB&companions=1").expect(200);
        assertThat(r.each("/extras", "/code")).contains("FLIGHTS", "VISA", "STAY", "AGENCY_FEE");
        for (String end : List.of("minInr", "maxInr")) {
            BigDecimal sum = r.number("/indiaTreatment/" + end);
            for (JsonNode extra : r.at("/extras")) {
                sum = sum.add(extra.path("range").path(end).decimalValue());
            }
            assertThat(r.number("/indiaTotal/" + end)).isEqualByComparingTo(sum);
        }
        // The cautious end compares the cheapest price at home with the most expensive one in India
        assertThat(r.number("/savings/lowInr")).isEqualByComparingTo(r.number("/home/minInr").subtract(r.number("/indiaTotal/maxInr")));
        assertThat(r.number("/savings/highInr")).isEqualByComparingTo(r.number("/home/maxInr").subtract(r.number("/indiaTotal/minInr")));
        Api.Reply alone = journey.visitor().get("/public/compare?treatment=total-knee-replacement&country=GB&companions=0").expect(200);
        assertThat(alone.number("/indiaTotal/minInr")).isLessThan(r.number("/indiaTotal/minInr"));
    }

    private String version() {
        return journey.visitor().get("/public/version").expect(200).text("/version");
    }

    /** The website keeps its copies only as long as the version stays the same. */
    @Test
    void everyChangeOfPublicContentReachesTheWebsiteAtOnce() {
        Api admin = journey.staff("admin");
        String compare = "/public/compare?treatment=total-knee-replacement&country=GB&companions=0";
        String start = version();
        assertThat(version()).as("nothing has changed").isEqualTo(start);
        BigDecimal total = journey.visitor().get(compare).expect(200).number("/indiaTotal/maxInr");

        String limit = "/admin/settings/pricing.agency_fee_max_inr";
        String usual = text("SELECT value FROM system_settings WHERE setting_key = 'pricing.agency_fee_max_inr'");
        admin.put(limit, Map.of("value", "1")).ok();
        assertThat(version()).isNotEqualTo(start);
        assertThat(journey.visitor().get(compare).expect(200).number("/indiaTotal/maxInr")).as("a new fee counts at once").isLessThan(total);
        admin.put(limit, Map.of("value", usual)).ok();
        assertThat(journey.visitor().get(compare).expect(200).number("/indiaTotal/maxInr")).isEqualByComparingTo(total);

        String review = text("SELECT id::text FROM reviews WHERE status = 'PUBLISHED' LIMIT 1");
        String beforeReview = version();
        admin.post("/admin/reviews/" + review + "/moderate", Map.of("publish", false)).ok();
        assertThat(version()).as("a story that was withdrawn").isNotEqualTo(beforeReview);
        admin.post("/admin/reviews/" + review + "/moderate", Map.of("publish", true)).ok();

        String beforeHospital = version();
        String hospital = text("SELECT id::text FROM hospitals WHERE status = 'VERIFIED' LIMIT 1");
        admin.post("/admin/hospitals/" + hospital + "/suspend", Map.of("reason", "A test")).ok();
        assertThat(version()).as("a hospital that was taken off the website").isNotEqualTo(beforeHospital);
        admin.post("/admin/hospitals/" + hospital + "/approve").ok();

        String today = version();
        clock.advance(Duration.ofDays(1));
        assertThat(version()).as("a certificate can end during the night").isNotEqualTo(today);
    }

    @Test
    void anInventedHospitalChangesNothingInTheComparison() {
        String compare = "/public/compare?treatment=total-knee-replacement&country=GB&companions=1";
        Api.Reply market = journey.visitor().get(compare).expect(200);
        assertThat(journey.visitor().get(compare + "&hospital=no-such-hospital").expect(200).raw()).isEqualTo(market.raw());
    }

    @Test
    void visitorsFromIndiaSeeNoSavings() {
        Api.Reply r = journey.visitor().get("/public/compare?treatment=total-knee-replacement&country=IN").expect(200);
        assertThat(r.at("/savings").isNull()).isTrue();
        assertThat(r.text("/rate/currency")).isEqualTo("INR");
    }

    @Test
    void countryCurrencyAndLanguageAreSuggestedAndCanBeChanged() {
        Api.Reply german = journey.visitor().header("Accept-Language", "de-DE,de;q=0.9").get("/public/context").expect(200);
        assertThat(german.text("/country/code")).isEqualTo("DE");
        assertThat(german.text("/currency")).isEqualTo("EUR");
        assertThat(german.text("/language")).isEqualTo("de");
        assertThat(journey.visitor().get("/public/compare?treatment=total-knee-replacement&country=DE&currency=AED").expect(200).text("/rate/currency")).isEqualTo("AED");
        assertThat(journey.visitor().get("/public/currencies").expect(200).each("", "/currency")).containsExactlyInAnyOrder("USD", "GBP", "EUR", "CAD", "AUD", "AED", "SAR", "INR");
    }

    @Test
    void searchFindsTreatmentsByWord() {
        assertThat(journey.visitor().get("/public/treatments?q=knee").expect(200).each("/items", "/slug")).contains("total-knee-replacement");
        assertThat(journey.visitor().get("/public/treatments?q=heart%20surgery").expect(200).each("/items", "/slug")).contains("coronary-artery-bypass-surgery");
        assertThat(journey.visitor().get("/public/treatments?q=%25%27%22").expect(200).at("/totalItems").asInt()).isZero();
        assertThat(journey.visitor().get("/public/specialties").expect(200).body()).hasSizeGreaterThanOrEqualTo(12);
    }

    @Test
    void onlyApprovedHospitalsAndDoctorsArePublic() {
        Api admin = journey.staff("admin");
        String id = journey.hospital("deccan").toString();
        String page = "/public/hospitals/deccan-arc-hyderabad";
        journey.visitor().get(page).expect(200);
        assertThat(journey.visitor().get("/public/doctors?size=100").expect(200).each("/items", "/hospitalSlug")).contains("deccan-arc-hyderabad");
        admin.post("/admin/hospitals/" + id + "/suspend", json("reason", "")).refused(400, "REASON_REQUIRED");
        admin.post("/admin/hospitals/" + id + "/suspend", json("reason", "Licence is being renewed")).ok();
        journey.visitor().get(page).expect(404);
        assertThat(journey.visitor().get("/public/hospitals?size=100").each("/items", "/slug")).doesNotContain("deccan-arc-hyderabad");
        assertThat(journey.visitor().get("/public/doctors?size=100").each("/items", "/hospitalSlug")).doesNotContain("deccan-arc-hyderabad");
        admin.post("/admin/hospitals/" + id + "/approve").ok();
        journey.visitor().get(page).expect(200);
    }

    @Test
    void aQuestionFromTheWebsiteReachesTheAgency() {
        Map<String, Object> lead = json("type", "CONSULTATION", "fullName", "Curious Visitor", "email", "not-an-address", "countryCode", "GB", "treatmentSlug", "total-knee-replacement", "preferredLanguage", "en",
                "message", "Please call me about a knee replacement.", "privacyAccepted", false);
        assertThat(journey.visitor().post("/public/leads", lead).refused(400, "VALIDATION_FAILED").at("/fieldErrors").propertyNames()).contains("email", "privacyAccepted");
        String email = Journey.address();
        lead.put("email", email);
        lead.put("privacyAccepted", true);
        journey.visitor().post("/public/leads", lead).ok();
        assertThat(journey.staff("coordinator").get("/agency/leads?size=100").expect(200).each("/items", "/email")).contains(email);
    }
}
