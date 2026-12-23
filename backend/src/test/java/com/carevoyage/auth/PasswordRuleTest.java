package com.carevoyage.auth;

import com.carevoyage.auth.validation.StrongPasswordValidator;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import static org.assertj.core.api.Assertions.assertThat;

class PasswordRuleTest {
    @ParameterizedTest
    @CsvSource({"correct-horse-7, true", "short1, false", "onlyletterslong, false", "1234567890, false", "Пароль12345, true", ", false"})
    void passwordsNeedLengthLettersAndDigits(String password, boolean valid) {
        assertThat(new StrongPasswordValidator().isValid(password, null)).isEqualTo(valid);
    }
}
