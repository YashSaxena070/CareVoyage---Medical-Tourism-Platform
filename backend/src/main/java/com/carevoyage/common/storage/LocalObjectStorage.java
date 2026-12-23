package com.carevoyage.common.storage;

import com.carevoyage.common.crypto.CryptoService;
import com.carevoyage.common.crypto.Hashing;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.config.CareVoyageProperties;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;

/** Development storage: AES-GCM encrypted files in a private folder, served only through signed links. */
@Component
@ConditionalOnProperty(name = "carevoyage.storage.provider", havingValue = "local")
public class LocalObjectStorage implements ObjectStorage {
    public record SignedFile(String key, String filename, String contentType) {
    }

    private final Path root;
    private final CryptoService crypto;
    private final String secret;

    public LocalObjectStorage(CareVoyageProperties properties, CryptoService crypto) {
        this.root = Path.of(properties.storage().localPath()).toAbsolutePath().normalize();
        this.crypto = crypto;
        this.secret = properties.security().encryptionKey();
    }

    @Override
    public void put(String key, byte[] content, String contentType) {
        try {
            Path file = resolve(key);
            Files.createDirectories(file.getParent());
            Files.write(file, crypto.encrypt(content));
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    @Override
    public byte[] get(String key) {
        try {
            return crypto.decrypt(Files.readAllBytes(resolve(key)));
        } catch (IOException e) {
            throw ApiException.notFound("The stored file");
        }
    }

    @Override
    public void delete(String key) {
        try {
            Files.deleteIfExists(resolve(key));
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    @Override
    public String signedUrl(String key, String filename, String contentType, Duration ttl) {
        String payload = String.join("\n", key, filename, contentType, String.valueOf(Instant.now().plus(ttl).getEpochSecond()));
        String encoded = Base64.getUrlEncoder().withoutPadding().encodeToString(payload.getBytes(StandardCharsets.UTF_8));
        return "/api/v1/files/" + encoded + "." + sign(encoded);
    }

    public SignedFile verify(String token) {
        String[] parts = token.split("\\.", 2);
        if (parts.length != 2 || !Hashing.constantTimeEquals(sign(parts[0]), parts[1])) {
            throw ApiException.forbidden("This link is not valid.");
        }
        String[] fields = new String(Base64.getUrlDecoder().decode(parts[0]), StandardCharsets.UTF_8).split("\n");
        if (Instant.now().getEpochSecond() > Long.parseLong(fields[3])) {
            throw ApiException.forbidden("This link has expired. Request a new one.");
        }
        return new SignedFile(fields[0], fields[1], fields[2]);
    }

    @Override
    public String name() {
        return "Encrypted local folder (development)";
    }

    private String sign(String encoded) {
        return Hashing.hmacSha256Hex(secret, ("file-link:" + encoded).getBytes(StandardCharsets.UTF_8));
    }

    private Path resolve(String key) {
        Path file = root.resolve(key).normalize();
        if (!file.startsWith(root)) {
            throw ApiException.badRequest("INVALID_KEY", "The storage key is not valid.");
        }
        return file;
    }
}
