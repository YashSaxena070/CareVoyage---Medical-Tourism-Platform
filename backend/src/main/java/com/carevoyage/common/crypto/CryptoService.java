package com.carevoyage.common.crypto;

import com.carevoyage.config.CareVoyageProperties;

import org.springframework.stereotype.Service;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.util.Base64;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

/** AES-256-GCM for sensitive columns and for files in local development storage. */
@Service
public class CryptoService {
    private static final String VERSION = "v1:";
    private static final int IV_BYTES = 12;
    private static final int TAG_BITS = 128;

    private final SecretKeySpec key;

    public CryptoService(CareVoyageProperties properties) {
        this.key = new SecretKeySpec(Hashing.sha256(properties.security().encryptionKey().getBytes(StandardCharsets.UTF_8)), "AES");
    }

    public byte[] encrypt(byte[] plain) {
        try {
            byte[] iv = Hashing.randomBytes(IV_BYTES);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, key, new GCMParameterSpec(TAG_BITS, iv));
            byte[] sealed = cipher.doFinal(plain);
            return ByteBuffer.allocate(IV_BYTES + sealed.length).put(iv).put(sealed).array();
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("Encryption failed", e);
        }
    }

    public byte[] decrypt(byte[] data) {
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(TAG_BITS, data, 0, IV_BYTES));
            return cipher.doFinal(data, IV_BYTES, data.length - IV_BYTES);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("Decryption failed. Was the encryption key changed?", e);
        }
    }

    public String encryptText(String text) {
        return VERSION + Base64.getEncoder().encodeToString(encrypt(text.getBytes(StandardCharsets.UTF_8)));
    }

    public String decryptText(String stored) {
        if (!stored.startsWith(VERSION)) {
            throw new IllegalStateException("Value is not encrypted with a known key version");
        }
        return new String(decrypt(Base64.getDecoder().decode(stored.substring(VERSION.length()))), StandardCharsets.UTF_8);
    }
}
