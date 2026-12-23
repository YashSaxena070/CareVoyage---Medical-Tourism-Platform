package com.carevoyage.common.crypto;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;

/** Column converter for medical free text, notes, messages and MFA secrets. */
@Component
@Converter
@RequiredArgsConstructor
public class EncryptedString implements AttributeConverter<String, String> {
    private final CryptoService crypto;

    @Override
    public String convertToDatabaseColumn(String attribute) {
        return attribute == null ? null : crypto.encryptText(attribute);
    }

    @Override
    public String convertToEntityAttribute(String column) {
        return column == null ? null : crypto.decryptText(column);
    }
}
