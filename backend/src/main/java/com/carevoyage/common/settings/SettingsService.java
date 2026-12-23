package com.carevoyage.common.settings;

import com.carevoyage.common.security.AuthUser;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public interface SettingsService {
    record SettingView(String key, String value, String valueType, String description, Instant updatedAt) {
    }

    String text(String key);

    BigDecimal number(String key);

    boolean flag(String key);

    List<SettingView> all();

    SettingView update(String key, String value, AuthUser actor);
}
