package com.carevoyage.common;

import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.storage.S3ObjectStorage;
import com.carevoyage.config.CareVoyageProperties;
import com.carevoyage.support.TestSettings;

import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Talks to a small storage server in the same process. */
class S3ObjectStorageTest {
    private final Map<String, byte[]> files = new ConcurrentHashMap<>();
    private final List<Map<String, List<String>>> uploads = new CopyOnWriteArrayList<>();
    private HttpServer server;

    @BeforeEach
    void start() throws IOException {
        server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        server.createContext("/", exchange -> {
            String path = exchange.getRequestURI().getPath();
            byte[] body = exchange.getRequestBody().readAllBytes();
            byte[] answer = new byte[0];
            int status = 200;
            switch (exchange.getRequestMethod()) {
                case "PUT" -> {
                    files.put(path, body);
                    uploads.add(Map.copyOf(exchange.getRequestHeaders()));
                }
                case "DELETE" -> {
                    files.remove(path);
                    status = 204;
                }
                default -> {
                    answer = files.get(path);
                    if (answer == null) {
                        status = 404;
                        answer = "<Error><Code>NoSuchKey</Code><Message>No such file</Message></Error>".getBytes(StandardCharsets.UTF_8);
                    }
                }
            }
            exchange.sendResponseHeaders(status, answer.length == 0 ? -1 : answer.length);
            if (answer.length > 0) {
                exchange.getResponseBody().write(answer);
            }
            exchange.close();
        });
        server.start();
    }

    @AfterEach
    void stop() {
        server.stop(0);
    }

    private S3ObjectStorage storage(boolean encrypt, String kmsKey) {
        CareVoyageProperties p = TestSettings.create();
        String endpoint = "http://127.0.0.1:" + server.getAddress().getPort();
        CareVoyageProperties.Storage storage = new CareVoyageProperties.Storage("s3", null, "private-bucket", "ap-south-1", endpoint, "https://files.example.org", "access", "secret", true, encrypt,
                kmsKey, Duration.ofMinutes(2));
        return new S3ObjectStorage(new CareVoyageProperties(p.publicUrl(), p.bootstrapAdminEmail(), p.security(), storage, p.geo(), p.exchangeRates(), p.payments(), p.video(), p.mail(), p.maps(), p.whatsapp(),
                p.malware(), p.ai(), p.redis(), p.demo()));
    }

    private static String header(Map<String, List<String>> headers, String name) {
        return headers.entrySet().stream().filter(h -> h.getKey().equalsIgnoreCase(name)).map(h -> h.getValue().getFirst()).findFirst().orElse(null);
    }

    @Test
    void filesAreStoredReadAndDeleted() {
        S3ObjectStorage storage = storage(true, null);
        byte[] report = "a medical report".getBytes(StandardCharsets.UTF_8);
        storage.put("documents/a1", report, "application/pdf");
        assertThat(files).containsOnlyKeys("/private-bucket/documents/a1");
        assertThat(storage.get("documents/a1")).isEqualTo(report);
        storage.delete("documents/a1");
        assertThatThrownBy(() -> storage.get("documents/a1")).isInstanceOf(ApiException.class).hasMessageContaining("stored file");
    }

    @Test
    void everyUploadIsSignedAndEncryptedByTheStorage() {
        storage(true, null).put("documents/a1", new byte[]{1, 2, 3}, "application/pdf");
        storage(true, "arn:aws:kms:ap-south-1:1:key/1").put("documents/a2", new byte[]{1, 2, 3}, "application/pdf");
        assertThat(header(uploads.getFirst(), "Authorization")).startsWith("AWS4-HMAC-SHA256 Credential=access/");
        assertThat(header(uploads.getFirst(), "x-amz-server-side-encryption")).isEqualTo("AES256");
        assertThat(header(uploads.getLast(), "x-amz-server-side-encryption")).isEqualTo("aws:kms");
        assertThat(uploads).as("nothing is made public").noneMatch(u -> header(u, "x-amz-acl") != null);
    }

    @Test
    void linksExpireAndUseTheAddressThatBrowsersCanReach() {
        String url = storage(true, null).signedUrl("documents/a1", "Röntgen knee.pdf", "application/pdf", Duration.ofMinutes(2));
        assertThat(URI.create(url)).hasScheme("https").hasHost("files.example.org").hasPath("/private-bucket/documents/a1");
        assertThat(url).contains("X-Amz-Expires=120", "X-Amz-Signature=", "response-cache-control=no-store").doesNotContain("secret");
        assertThat(URLDecoder.decode(url, StandardCharsets.UTF_8)).contains("inline; filename=");
    }
}
