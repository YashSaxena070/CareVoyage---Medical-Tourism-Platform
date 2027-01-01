package com.carevoyage.travel.service;

import com.carevoyage.common.cache.JsonCache;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.geo.GeoPoint;
import com.carevoyage.common.persistence.Rows;
import com.carevoyage.config.CareVoyageProperties;
import com.carevoyage.travel.dto.MapDtos.MapPlace;
import com.carevoyage.travel.dto.MapDtos.NearbyHotel;
import com.carevoyage.travel.dto.MapDtos.PlaceKind;

import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.JsonNode;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import java.util.stream.StreamSupport;

@Slf4j
@Service
public class MapServiceImpl implements MapService {
    private static final String AROUND_HOSPITAL = "SELECT 'HOSPITAL' AS kind, name, address AS detail, latitude, longitude, is_demo FROM hospitals WHERE id = :id AND latitude IS NOT NULL";
    private static final String OF_JOURNEY = """
            SELECT 'HOSPITAL' AS kind, h.name, h.address AS detail, h.latitude, h.longitude, h.is_demo FROM hospitals h
            JOIN inquiry_hospitals c ON c.hospital_id = h.id JOIN treatment_inquiries i ON i.id = c.inquiry_id
            WHERE i.patient_id = :id AND c.status IN ('SELECTED', 'ADMITTED', 'DISCHARGED') AND h.latitude IS NOT NULL
            UNION
            SELECT 'STAY', a.name, a.address || ', ' || a.city, a.latitude, a.longitude, a.is_demo FROM accommodation_bookings s JOIN accommodations a ON a.id = s.accommodation_id
            WHERE s.patient_id = :id AND s.status <> 'CANCELLED' AND a.latitude IS NOT NULL
            UNION
            SELECT 'PICKUP', t.pickup_place, NULL, t.latitude, t.longitude, false FROM transport_bookings t
            WHERE t.patient_id = :id AND t.status NOT IN ('CANCELLED', 'COMPLETED') AND t.latitude IS NOT NULL
            ORDER BY kind, name""";
    private static final String HOTELS = "[out:json][timeout:20];nwr[\"tourism\"~\"^(hotel|guest_house|apartment)$\"][\"name\"](around:3000,%s,%s);out center 60;";

    private final JdbcClient jdbc;
    private final JsonCache cache;
    private final RestClient openStreetMap;

    public MapServiceImpl(JdbcClient jdbc, JsonCache cache, CareVoyageProperties properties, RestClient.Builder http) {
        this.jdbc = jdbc;
        this.cache = cache;
        SimpleClientHttpRequestFactory requests = new SimpleClientHttpRequestFactory();
        requests.setConnectTimeout(Duration.ofSeconds(5));
        requests.setReadTimeout(Duration.ofSeconds(25));
        this.openStreetMap = http.requestFactory(requests).baseUrl(properties.maps().hotelSearchUrl()).defaultHeader(HttpHeaders.USER_AGENT, "medical-travel-platform/1.0").build();
    }

    @Override
    @Transactional(readOnly = true)
    public List<MapPlace> aroundHospital(UUID hospitalId) {
        return places(AROUND_HOSPITAL, hospitalId);
    }

    @Override
    @Transactional(readOnly = true)
    public List<MapPlace> ofJourney(UUID patientId) {
        return places(OF_JOURNEY, patientId);
    }

    private List<MapPlace> places(String sql, UUID id) {
        List<MapPlace> found = jdbc.sql(sql).param("id", id).query(MapServiceImpl::place).list();
        Optional<GeoPoint> hospital = found.stream().filter(p -> p.kind() == PlaceKind.HOSPITAL).map(MapPlace::position).findFirst();
        if (hospital.isEmpty()) {
            return found;
        }
        List<MapPlace> all = new ArrayList<>(found);
        jdbc.sql("SELECT 'AIRPORT' AS kind, name || ' (' || iata_code || ')' AS name, city AS detail, latitude, longitude, false AS is_demo FROM airports").query(MapServiceImpl::place).stream()
                .min(Comparator.comparing(a -> hospital.get().kilometresTo(a.position()))).ifPresent(all::add);
        return all.stream().map(p -> p.kind() == PlaceKind.HOSPITAL ? p : new MapPlace(p.kind(), p.name(), p.detail(), p.position(), hospital.get().kilometresTo(p.position()), p.demo())).toList();
    }

    private static MapPlace place(ResultSet rs, int n) throws SQLException {
        return new MapPlace(Rows.enumeration(rs, "kind", PlaceKind.class), rs.getString("name"), rs.getString("detail"), Rows.position(rs), null, rs.getBoolean("is_demo"));
    }

    @Override
    public List<NearbyHotel> hotelsNear(UUID hospitalId) {
        GeoPoint hospital = jdbc.sql("SELECT latitude, longitude FROM hospitals WHERE id = :id").param("id", hospitalId).query((rs, n) -> Optional.ofNullable(Rows.position(rs))).optional()
                .orElseThrow(() -> ApiException.notFound("The hospital"))
                .orElseThrow(() -> ApiException.conflict("POSITION_MISSING", "This hospital has no position on the map yet. It can be added in the hospital profile."));
        return cache.getOrLoad("hotels:" + hospital.latitude() + "," + hospital.longitude(), new TypeReference<>() {
        }, Duration.ofDays(7), () -> askForHotels(hospital));
    }

    private List<NearbyHotel> askForHotels(GeoPoint hospital) {
        LinkedMultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("data", HOTELS.formatted(hospital.latitude(), hospital.longitude()));
        try {
            JsonNode answer = openStreetMap.post().contentType(MediaType.APPLICATION_FORM_URLENCODED).body(form).retrieve().body(JsonNode.class);
            return StreamSupport.stream(answer.path("elements").spliterator(), false).map(e -> hotel(e, hospital)).filter(Objects::nonNull)
                    .sorted(Comparator.comparing(NearbyHotel::distanceKm)).limit(30).toList();
        } catch (RestClientException e) {
            log.warn("OpenStreetMap did not list hotels: {}", e.getMessage());
            throw new ApiException(HttpStatus.BAD_GATEWAY, "MAP_SERVICE_UNAVAILABLE", "OpenStreetMap does not answer right now. Please try again in a few minutes.");
        }
    }

    private static NearbyHotel hotel(JsonNode e, GeoPoint hospital) {
        JsonNode middle = e.has("center") ? e.path("center") : e;
        JsonNode tags = e.path("tags");
        if (!middle.path("lat").isNumber() || !middle.path("lon").isNumber()) {
            return null;
        }
        GeoPoint position = new GeoPoint(rounded(middle.path("lat")), rounded(middle.path("lon")));
        String address = Stream.of("addr:housenumber", "addr:street", "addr:city").map(key -> tags.path(key).asString("")).filter(part -> !part.isBlank()).collect(Collectors.joining(" "));
        String phone = tags.path("phone").asString(tags.path("contact:phone").asString(null));
        return new NearbyHotel(tags.path("name").asString(""), tags.path("tourism").asString(""), address.isEmpty() ? null : address, phone, position, hospital.kilometresTo(position),
                "https://www.openstreetmap.org/" + e.path("type").asString("node") + "/" + e.path("id").asLong());
    }

    private static BigDecimal rounded(JsonNode number) {
        return number.decimalValue().setScale(5, RoundingMode.HALF_UP);
    }
}
