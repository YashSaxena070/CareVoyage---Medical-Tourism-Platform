package com.carevoyage.support;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.math.BigDecimal;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpHeaders;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

/** The browser of one person: sends real requests to the running server and keeps the cookies and the access token. */
public final class Api {
    private static final HttpClient HTTP = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).connectTimeout(Duration.ofSeconds(10)).build();
    private static final JsonMapper JSON = JsonMapper.builder().build();

    private final String base;
    private final Map<String, String> cookies = new LinkedHashMap<>();
    private final Map<String, String> headers = new LinkedHashMap<>();
    private String token;

    Api(int port) {
        this.base = "http://127.0.0.1:" + port + "/api/v1";
    }

    public Api token(String value) {
        token = value;
        return this;
    }

    public String token() {
        return token;
    }

    /** Sent with every request of this person. */
    public Api header(String name, String value) {
        headers.put(name, value);
        return this;
    }

    public String cookie(String name) {
        return cookies.get(name);
    }

    public Api cookie(String name, String value) {
        cookies.put(name, value);
        return this;
    }

    public Reply get(String path) {
        return send("GET", path, null, null);
    }

    /** An address outside the API, for example the documentation. */
    public Reply page(String path) {
        return get(base.replace("/api/v1", "") + path);
    }

    public Reply post(String path) {
        return post(path, Map.of());
    }

    public Reply post(String path, Object body) {
        return send("POST", path, JSON.writeValueAsBytes(body), "application/json");
    }

    public Reply put(String path, Object body) {
        return send("PUT", path, JSON.writeValueAsBytes(body), "application/json");
    }

    public Reply delete(String path) {
        return send("DELETE", path, null, null);
    }

    public Reply upload(String path, String filename, byte[] content) {
        return upload(path, filename, content, Map.of());
    }

    public Reply upload(String path, String filename, byte[] content, Map<String, String> fields) {
        String boundary = "test-" + UUID.randomUUID();
        ByteArrayOutputStream body = new ByteArrayOutputStream();
        fields.forEach((name, value) -> body.writeBytes(("--" + boundary + "\r\nContent-Disposition: form-data; name=\"" + name + "\"\r\n\r\n" + value + "\r\n").getBytes(StandardCharsets.UTF_8)));
        body.writeBytes(("--" + boundary + "\r\nContent-Disposition: form-data; name=\"file\"; filename=\"" + filename + "\"\r\nContent-Type: application/octet-stream\r\n\r\n").getBytes(StandardCharsets.UTF_8));
        body.writeBytes(content);
        body.writeBytes(("\r\n--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8));
        return send("POST", path, body.toByteArray(), "multipart/form-data; boundary=" + boundary);
    }

    public Reply send(String method, String path, byte[] body, String contentType) {
        URI uri = URI.create(path.startsWith("http") ? path : path.startsWith("/api/") ? base.replace("/api/v1", "") + path : base + path);
        HttpRequest.Builder request = HttpRequest.newBuilder(uri).timeout(Duration.ofSeconds(60))
                .method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofByteArray(body));
        if (contentType != null) {
            request.header("Content-Type", contentType);
        }
        if (token != null) {
            request.header("Authorization", "Bearer " + token);
        }
        if (!cookies.isEmpty()) {
            request.header("Cookie", cookies.entrySet().stream().map(c -> c.getKey() + "=" + c.getValue()).collect(Collectors.joining("; ")));
        }
        headers.forEach(request::setHeader);
        try {
            HttpResponse<byte[]> response = HTTP.send(request.build(), HttpResponse.BodyHandlers.ofByteArray());
            response.headers().allValues("Set-Cookie").forEach(this::remember);
            return new Reply(method + " " + path, response.statusCode(), response.headers(), response.body());
        } catch (IOException e) {
            throw new UncheckedIOException(method + " " + path, e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(e);
        }
    }

    private void remember(String header) {
        String[] pair = header.split(";", 2)[0].split("=", 2);
        if (header.contains("Max-Age=0")) {
            cookies.remove(pair[0]);
        } else {
            cookies.put(pair[0], pair[1]);
        }
    }

    public static Map<String, Object> json(Object... pairs) {
        Map<String, Object> object = new LinkedHashMap<>();
        for (int i = 0; i < pairs.length; i += 2) {
            object.put((String) pairs[i], pairs[i + 1]);
        }
        return object;
    }

    /** An answer of the server with short ways to look into it. */
    public record Reply(String request, int status, HttpHeaders headers, byte[] bytes) {
        public JsonNode body() {
            return bytes.length == 0 ? JSON.nullNode() : JSON.readTree(bytes);
        }

        /** The complete answer as text. */
        public String raw() {
            return new String(bytes, StandardCharsets.UTF_8);
        }

        public JsonNode at(String pointer) {
            return body().at(pointer);
        }

        public String text(String pointer) {
            return at(pointer).asString(null);
        }

        public UUID id(String pointer) {
            return UUID.fromString(at(pointer).asString());
        }

        public BigDecimal number(String pointer) {
            return at(pointer).decimalValue();
        }

        /** All values below an array, for example each("/items", "/id"). */
        public List<String> each(String array, String field) {
            List<String> values = new ArrayList<>();
            (array.isEmpty() ? body() : at(array)).forEach(node -> values.add(node.at(field).asString(null)));
            return values;
        }

        /** The first element of an array whose field has this value. */
        public JsonNode find(String array, String field, Object value) {
            for (JsonNode node : array.isEmpty() ? body() : at(array)) {
                if (String.valueOf(value).equals(node.at(field).asString(null))) {
                    return node;
                }
            }
            throw new AssertionError(request + ": nothing with " + field + " = " + value + " in " + this);
        }

        public String header(String name) {
            return headers.firstValue(name).orElse(null);
        }

        public Reply ok() {
            return expect(200, 201, 202, 204);
        }

        public Reply expect(int... allowed) {
            for (int code : allowed) {
                if (code == status) {
                    return this;
                }
            }
            throw new AssertionError(request + ": expected " + Arrays.toString(allowed) + " but got " + this);
        }

        /** The request must fail with this status and problem code. */
        public Reply refused(int expected, String code) {
            expect(expected);
            if (!code.equals(text("/code"))) {
                throw new AssertionError(request + ": expected " + code + " but got " + this);
            }
            return this;
        }

        @Override
        public String toString() {
            String body = new String(bytes, StandardCharsets.UTF_8);
            return status + " " + (body.length() > 600 ? body.substring(0, 600) + "…" : body);
        }
    }
}
