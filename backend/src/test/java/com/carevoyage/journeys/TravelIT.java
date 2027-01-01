package com.carevoyage.journeys;

import com.carevoyage.support.Api;
import com.carevoyage.support.ApiTest;
import com.carevoyage.support.Story;
import com.carevoyage.support.TestFiles;

import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/** Travel planning by the patient and the coordinator, and the portal of the travel partner. */
class TravelIT extends ApiTest {
    private final LocalDate arrival = LocalDate.now().plusDays(40);
    private final LocalDate departure = arrival.plusDays(21);
    private final Instant landing = Instant.now().plus(Duration.ofDays(40)).truncatedTo(ChronoUnit.SECONDS);

    private JsonNode stay(Story story) {
        return story.api().get("/patient/accommodations?city=Kochi").expect(200).at("/0");
    }

    private Api.Reply askForStay(Story story, JsonNode stay) {
        return story.api().post("/patient/travel/requests", json("type", "STAY", "accommodationId", stay.path("id").asString(), "checkIn", arrival, "checkOut", departure, "passengers", 2, "attendant", true)).expect(201);
    }

    private Api.Reply askForPickup(Story story) {
        return story.api().post("/patient/travel/requests", json("type", "AIRPORT_PICKUP", "startsAt", landing, "fromPlace", "Kochi airport", "toPlace", "Guest house", "flightNumber", "ck 517", "passengers", 2, "wheelchair", true)).expect(201);
    }

    @Test
    void thePatientAsksForStayPickupAndExtras() {
        Story story = journey.story("Travel Wishes").chosen();
        assertThat(story.api().get("/patient/travel").expect(200).at("/entries")).isEmpty();
        JsonNode stay = stay(story);
        assertThat(askForStay(story, stay).number("/entries/0/amountInr")).isEqualByComparingTo(stay.path("nightlyRateInr").decimalValue().multiply(BigDecimal.valueOf(21)));
        assertThat(askForPickup(story).find("/entries", "/type", "AIRPORT_PICKUP").path("flightNumber").asString()).isEqualTo("CK 517");
        story.api().post("/patient/travel/requests", json("type", "AIRPORT_PICKUP", "startsAt", Instant.now().minusSeconds(86400), "fromPlace", "a", "toPlace", "b")).expect(400);
        String sim = story.api().post("/patient/travel/requests", json("type", "SIM_CARD", "note", "Data plan for four weeks")).expect(201).find("/entries", "/type", "SIM_CARD").path("id").asString();
        journey.patient("Other Traveller").api().post("/patient/travel/requests/SERVICE/" + sim + "/cancel").expect(404);
        assertThat(story.api().post("/patient/travel/requests/SERVICE/" + sim + "/cancel").ok().find("/entries", "/id", sim).path("status").asString()).isEqualTo("CANCELLED");
        assertThat(story.coordinator().get("/agency/travel?status=REQUESTED&size=100").expect(200).each("/items", "/patientId")).filteredOn(story.patientId().toString()::equals).hasSize(2);
    }

    @Test
    void sightseeingNeedsAMedicalClearance() {
        Story story = journey.story("No Clearance").chosen();
        story.api().post("/patient/travel/requests", json("type", "TOURISM", "note", "Backwaters")).refused(409, "NO_MEDICAL_CLEARANCE");
        Map<String, Object> tour = json("type", "TOURISM", "status", "REQUESTED", "title", "Houseboat", "amountInr", 0);
        story.coordinator().post("/agency/patients/" + story.patientId() + "/bookings", tour).refused(409, "NO_MEDICAL_CLEARANCE");

        Story cleared = journey.story("With Clearance").assessed(true).chosen();
        cleared.coordinator().post("/agency/patients/" + cleared.patientId() + "/bookings", tour).expect(201);
    }

    @Test
    void theItineraryMovesTheJourneyForward() {
        Story story = journey.story("Clear Dates").chosen();
        String path = "/agency/patients/" + story.patientId() + "/itinerary";
        story.coordinator().put(path, json("arrivalDate", departure, "departureDate", arrival, "companions", 1, "status", "CONFIRMED")).expect(400);
        story.coordinator().put(path, json("arrivalDate", arrival, "departureDate", departure, "destinationCity", "Kochi", "companions", 1, "status", "CONFIRMED", "note", "Aisle seat because of the knee.")).ok();
        assertThat(story.api().get("/patient/travel").text("/status")).isEqualTo("CONFIRMED");
        assertThat(story.api().get("/patient/journey").text("/currentStage")).isEqualTo("TRAVEL_PLANNING");
    }

    @Test
    void thePartnerSeesLogisticsAndNothingElse() {
        Api partner = journey.staff("travel");
        Api otherPartner = journey.staff("travel.north");
        Story story = journey.story("Partner Guest").chosen();
        JsonNode stay = stay(story);
        String bed = askForStay(story, stay).find("/entries", "/type", "STAY").path("id").asString();
        String ride = askForPickup(story).find("/entries", "/type", "AIRPORT_PICKUP").path("id").asString();
        assertThat(partner.get("/travel-partner/bookings").expect(200).each("", "/id")).as("nothing before the assignment").doesNotContain(ride, bed);

        String partnerId = story.coordinator().get("/agency/travel-partners").expect(200).find("", "/companyName", "South Rides (test)").path("id").asString();
        String base = "/agency/patients/" + story.patientId();
        story.coordinator().put(base + "/transport/" + ride, json("type", "AIRPORT_PICKUP", "status", "REQUESTED", "pickupAt", landing, "pickupPlace", "Kochi airport, arrivals", "dropPlace", "Guest house",
                "flightNumber", "CK 517", "passengers", 2, "wheelchair", true, "amountInr", 2400, "partnerId", partnerId)).ok();
        Api.Reply changed = story.coordinator().put(base + "/stays/" + bed, json("accommodationId", stay.path("id").asString(), "status", "REQUESTED", "checkIn", arrival, "checkOut", departure, "guests", 2, "attendant", true, "nightlyRateInr", 4000, "partnerId", partnerId)).ok();
        assertThat(changed.find("/entries", "/id", bed).path("amountInr").decimalValue()).as("the negotiated rate").isEqualByComparingTo("84000");

        Api.Reply jobs = partner.get("/travel-partner/bookings?open=true").expect(200);
        JsonNode job = jobs.find("", "/id", ride);
        assertThat(job.path("guestName").asString()).isEqualTo("Partner Guest");
        assertThat(job.propertyNames()).doesNotContain("patientId", "patientNumber", "treatment", "medicalHistory", "email");
        assertThat(jobs.raw()).doesNotContain("knee", story.patientId().toString(), story.patient().email());
        for (String path : List.of(base, base + "/itinerary", base + "/documents", "/hospital/inquiries", "/agency/inquiries")) {
            partner.get(path).expect(403);
        }

        Map<String, String> driver = Map.of("driverName", "Biju Test", "driverPhone", "+919800000001", "vehicle", "White van with ramp");
        otherPartner.put("/travel-partner/transport/" + ride + "/driver", driver).expect(404);
        partner.put("/travel-partner/transport/" + ride + "/driver", driver).expect(204);
        partner.put("/travel-partner/bookings/STAY/" + bed + "/status", Map.of("status", "CONFIRMED", "confirmationCode", "KOC-771")).expect(204);
        partner.put("/travel-partner/bookings/STAY/" + bed + "/status", Map.of("status", "REQUESTED")).expect(409);

        Api.Reply plan = story.api().get("/patient/travel").expect(200);
        assertThat(plan.find("/entries", "/id", ride).path("driverName").asString()).isEqualTo("Biju Test");
        assertThat(plan.find("/entries", "/id", ride).path("status").asString()).isEqualTo("CONFIRMED");
        assertThat(plan.number("/confirmedTotalInr")).isEqualByComparingTo("86400");
        assertThat(story.api().get("/notifications?size=100").expect(200).each("/page/items", "/title")).contains("Your driver is Biju Test", "Place to stay: confirmed");
    }

    /** The names of bookings and states are translated too, not only the sentence around them. */
    @Test
    void newsAboutBookingsComeInTheLanguageOfThePatient() {
        Story story = journey.story(journey.patient("Greta Test", "DE", "de")).chosen();
        String ride = askForPickup(story).find("/entries", "/type", "AIRPORT_PICKUP").path("id").asString();
        story.coordinator().put("/agency/patients/" + story.patientId() + "/transport/" + ride, json("type", "AIRPORT_PICKUP", "status", "CONFIRMED", "pickupAt", landing, "pickupPlace", "Kochi airport",
                "dropPlace", "Guest house", "passengers", 1, "wheelchair", false, "amountInr", 2400)).ok();
        assertThat(story.api().get("/notifications?size=100").expect(200).each("/page/items", "/title")).contains("Abholung vom Flughafen: bestätigt");
    }

    @Test
    void theCoordinatorEntersBookingsMadeElsewhere() {
        Story story = journey.story("Manual Flight").chosen();
        String path = "/agency/patients/" + story.patientId() + "/bookings";
        story.coordinator().post(path, json("type", "FLIGHT", "status", "CONFIRMED", "title", "London to Kochi", "providerName", "Example Air", "confirmationCode", "XK4T9P", "startsAt", landing.minusSeconds(40_000),
                "endsAt", landing, "fromPlace", "London", "toPlace", "Kochi", "amountInr", 61000)).expect(201);
        story.coordinator().post(path, json("type", "STAY", "status", "REQUESTED", "title", "A stay has its own form", "amountInr", 0)).expect(400);
        assertThat(story.api().get("/patient/travel").number("/confirmedTotalInr")).isEqualByComparingTo("61000");

        // The ticket is a travel document of this patient and nothing else
        String files = "/agency/patients/" + story.patientId() + "/documents?type=";
        String ticket = story.coordinator().upload(files + "TRAVEL_DOCUMENT", "ticket.pdf", TestFiles.pdf()).expect(201).text("/id");
        Map<String, Object> flight = json("type", "FLIGHT", "status", "CONFIRMED", "title", "Kochi to London", "providerName", "Example Air", "flightNumber", "ex 204", "confirmationCode", "XK4T9P", "startsAt", landing.plusSeconds(900_000),
                "fromPlace", "Kochi (COK)", "toPlace", "London (LHR)", "amountInr", 0, "documentId", ticket);
        story.coordinator().post(path, flight).expect(201);
        JsonNode entry = story.api().get("/patient/travel").expect(200).find("/entries", "/title", "Kochi to London");
        assertThat(entry.path("flightNumber").asString()).isEqualTo("EX 204");
        assertThat(entry.path("documentId").asString()).isEqualTo(ticket);
        story.api().get("/documents/" + ticket + "/download-url").expect(200);
        story.coordinator().post(path, json("type", "VISA", "status", "CONFIRMED", "title", "Visa", "amountInr", 0, "documentId", story.reportId())).refused(400, "UNKNOWN_DOCUMENT");
        Story other = journey.story("Other Passenger").verified();
        other.coordinator().post("/agency/patients/" + other.patientId() + "/bookings", flight).refused(400, "UNKNOWN_DOCUMENT");

        String stay = stay(story).path("id").asString();
        Api.Reply room = story.coordinator().post("/agency/patients/" + story.patientId() + "/stays", json("accommodationId", stay, "status", "CONFIRMED", "checkIn", arrival, "checkOut", departure, "guests", 2, "attendant", true, "roomType", " Twin room, ground floor ")).expect(201);
        assertThat(room.find("/entries", "/type", "STAY").path("roomType").asString()).isEqualTo("Twin room, ground floor");
    }
}
