package com.carevoyage.journeys;

import com.carevoyage.notification.channel.DevOutbox;
import com.carevoyage.support.Api;
import com.carevoyage.support.OutsideWorld.Call;
import com.carevoyage.support.Story;

import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/** Places on the map and what leaves the platform by email. */
class MapsAndMessagesIT extends OutsideTest {
    private static final Map<String, Object> KOCHI_ARRIVALS = Map.of("latitude", 10.1556, "longitude", 76.3911);

    @Test
    void theMapShowsThePlacesOfOneJourney() {
        JsonNode places = journey.visitor().get("/public/hospitals/palmgrove-orthopaedic-kochi").expect(200).at("/places");
        assertThat(places).hasSize(2);
        assertThat(places.path(1).path("name").asString()).isEqualTo("Cochin International Airport (COK)");
        assertThat(places.path(1).path("distanceKm").asDouble()).isBetween(20.0, 25.0);

        Story story = journey.story("Map Reader").quoted();
        String base = "/agency/patients/" + story.patientId();
        String stay = story.coordinator().get("/agency/accommodations?city=Kochi").expect(200).text("/0/id");
        LocalDate day = LocalDate.now().plusDays(50);
        story.coordinator().post(base + "/stays", json("accommodationId", stay, "status", "CONFIRMED", "checkIn", day, "checkOut", day.plusDays(9), "guests", 1)).expect(201);
        Map<String, Object> pickup = json("type", "AIRPORT_PICKUP", "status", "CONFIRMED", "pickupAt", Instant.now().plusSeconds(50 * 86400L), "pickupPlace", "Arrivals, pillar 6", "dropPlace", "Hospital", "passengers", 1, "amountInr", 1500, "position", KOCHI_ARRIVALS);
        story.coordinator().post(base + "/transport", pickup).expect(201);
        assertThat(story.api().get("/patient/travel").expect(200).each("/places", "/kind")).as("no hospital is chosen yet").containsExactlyInAnyOrder("STAY", "PICKUP");

        story.chosen();
        Api.Reply travel = story.api().get("/patient/travel").expect(200);
        assertThat(travel.each("/places", "/kind")).containsExactlyInAnyOrder("HOSPITAL", "AIRPORT", "STAY", "PICKUP");
        assertThat(travel.find("/places", "/kind", "PICKUP").path("position").path("latitude").asDouble()).isEqualTo(10.1556);
        assertThat(travel.find("/places", "/kind", "STAY").path("distanceKm").asDouble()).as("the distance the description promises").isEqualTo(0.4);
        assertThat(journey.patient("Somebody Else").api().get("/patient/travel").expect(200).at("/places")).isEmpty();

        story.coordinator().post(base + "/transport", json("type", "AIRPORT_PICKUP", "status", "CONFIRMED", "pickupAt", Instant.now().plusSeconds(86400), "pickupPlace", "a", "dropPlace", "b", "passengers", 1, "amountInr", 0,
                "position", Map.of("latitude", 95, "longitude", 10))).expect(400);
        story.coordinator().post(base + "/transport", json("type", "AIRPORT_PICKUP", "status", "CONFIRMED", "pickupAt", Instant.now().plusSeconds(86400), "pickupPlace", "a", "dropPlace", "b", "passengers", 1, "amountInr", 0,
                "position", Map.of("latitude", 10))).expect(400);
    }

    @Test
    void hotelsComeFromOpenStreetMapWithoutAnyPatientData() {
        Story story = journey.story("Hotel Guest").verified();
        String path = "/agency/hospitals/" + journey.hospital("samavani") + "/nearby-hotels";
        WORLD.answer("/overpass", 504, "{}");
        story.coordinator().get(path).refused(502, "MAP_SERVICE_UNAVAILABLE");
        WORLD.answer("/overpass", 200, """
                {"elements":[{"type":"way","id":42,"center":{"lat":12.98,"lon":77.6},"tags":{"name":"Far Hotel","tourism":"hotel"}},
                {"type":"node","id":7,"lat":12.9765,"lon":77.593,"tags":{"name":"Near <b>House</b>","tourism":"guest_house","addr:street":"MG Road","addr:housenumber":"4","phone":"+91 80 0000 0000"}},
                {"type":"relation","id":9,"tags":{"name":"No position","tourism":"hotel"}}]}""");
        Api.Reply hotels = story.coordinator().get(path).expect(200);
        assertThat(hotels.each("", "/name")).as("the nearest first").containsExactly("Near <b>House</b>", "Far Hotel");
        assertThat(hotels.text("/0/address")).isEqualTo("4 MG Road");
        assertThat(hotels.text("/0/mapUrl")).isEqualTo("https://www.openstreetmap.org/node/7");
        Call asked = WORLD.calls("/overpass").getLast();
        assertThat(URLDecoder.decode(asked.text(), StandardCharsets.UTF_8)).contains("around:3000,12.97630,77.59290").doesNotContain("Hotel Guest", story.patientId().toString());

        int before = WORLD.calls("/overpass").size();
        story.coordinator().get(path).expect(200);
        assertThat(WORLD.calls("/overpass")).as("the answer is kept, the service is shared by everybody").hasSize(before);
        story.api().get(path).expect(403);
        story.coordinator().get("/agency/hospitals/" + story.patientId() + "/nearby-hotels").expect(404);
    }

    @Test
    void emailsSayLessThanThePlatform() {
        Story story = journey.story("Private Person").accepted();
        String mailbox = text("SELECT u.email FROM users u JOIN coordinators c ON c.user_id = u.id JOIN patient_assignments a ON a.coordinator_id = c.id WHERE a.patient_id = ? AND a.ended_at IS NULL", story.patientId());
        story.api().post("/patient/messages", Map.of("body", "My knee hurts more than last week")).expect(201);
        story.coordinator().post("/agency/patients/" + story.patientId() + "/follow-ups", Map.of("title", "Wound after the knee operation", "instructions", "Rest", "dueAt", Instant.now().plusSeconds(3600))).expect(201);
        List<DevOutbox.OutboxEmail> staff = journey.mails(mailbox);
        assertThat(staff).extracting(DevOutbox.OutboxEmail::title).contains("New message from a patient", "A new patient was assigned to you");
        assertThat(staff).allSatisfy(mail -> assertThat(mail.title() + mail.body()).doesNotContain("Private Person", "knee"));
        assertThat(story.coordinator().get("/notifications?size=50").expect(200).each("/page/items", "/title")).as("after the sign-in everything is there").contains("New message from Private Person");
        assertThat(journey.mails(story.patient().email())).allSatisfy(mail -> assertThat(mail.title() + mail.body()).doesNotContain("Wound", "knee", "Palmgrove"));
        assertThat(story.api().get("/notifications?size=50").expect(200).raw()).contains("Wound after the knee operation");
        assertThat(journey.mails(journey.patient("Nora O'Neill").email())).extracting(DevOutbox.OutboxEmail::title).as("an apostrophe stays an apostrophe").contains("Welcome to CareVoyage, Nora O'Neill");
    }

    @Test
    void peopleChooseWhichEmailsArrive() {
        Story story = journey.story("Quiet Person").submitted();
        Api.Reply choices = story.api().get("/notifications/email-choices").expect(200);
        assertThat(choices.at("/topics").toString()).isEqualTo("[\"CASE\",\"APPOINTMENTS\",\"PAYMENTS\",\"TRAVEL\",\"MESSAGES\"]");
        assertThat(choices.at("/emailOff")).isEmpty();
        story.api().put("/notifications/email-choices", Map.of("emailOff", List.of("IMPORTANT"))).refused(400, "UNKNOWN_TOPIC");
        story.api().put("/notifications/email-choices", Map.of("emailOff", List.of("WORK"))).refused(400, "UNKNOWN_TOPIC");
        story.api().put("/notifications/email-choices", Map.of("emailOff", List.of("MESSAGES"))).ok();

        int before = journey.mails(story.patient().email()).size();
        story.coordinator().post("/agency/patients/" + story.patientId() + "/messages", Map.of("body", "Your documents look good")).expect(201);
        assertThat(journey.mails(story.patient().email())).hasSize(before);
        assertThat(story.api().get("/notifications?size=1").text("/page/items/0/type")).as("the website shows it anyway").isEqualTo("NEW_MESSAGE");
        story.api().get("/patient/messages").expect(200);
        story.api().put("/notifications/email-choices", Map.of("emailOff", List.of())).ok();
        story.coordinator().post("/agency/patients/" + story.patientId() + "/messages", Map.of("body", "One more thing")).expect(201);
        assertThat(journey.mails(story.patient().email())).hasSize(before + 1);
        journey.visitor().get("/notifications/email-choices").expect(401);
    }
}
