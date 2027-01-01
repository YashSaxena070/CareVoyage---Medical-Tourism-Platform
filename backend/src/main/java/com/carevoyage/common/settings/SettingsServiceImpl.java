package com.carevoyage.common.settings;

import com.carevoyage.audit.service.AuditService;
import com.carevoyage.common.cache.CatalogueCache;
import com.carevoyage.common.cache.JsonCache;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.persistence.AfterCommit;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.settings.SettingsService.SettingView;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.type.TypeReference;

import java.math.BigDecimal;
import java.time.Duration;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class SettingsServiceImpl implements SettingsService {
    private static final String CACHE_KEY = "settings";

    private final JdbcClient jdbc;
    private final JsonCache cache;
    private final CatalogueCache catalogue;
    private final AuditService audit;

    @Override
    public String text(String key) {
        String value = cache.getOrLoad(CACHE_KEY, new TypeReference<Map<String, String>>() {
        }, Duration.ofMinutes(1), this::load).get(key);
        if (value == null) {
            throw new IllegalStateException("Missing system setting " + key);
        }
        return value;
    }

    @Override
    public BigDecimal number(String key) {
        return new BigDecimal(text(key));
    }

    @Override
    public boolean flag(String key) {
        return Boolean.parseBoolean(text(key));
    }

    @Override
    public List<SettingView> all() {
        return jdbc.sql("SELECT setting_key, value, value_type, description, updated_at FROM system_settings ORDER BY setting_key")
                .query((rs, n) -> new SettingView(rs.getString(1), rs.getString(2), rs.getString(3), rs.getString(4),
                        rs.getTimestamp(5).toInstant())).list();
    }

    @Override
    @Transactional
    public SettingView update(String key, String value, AuthUser actor) {
        SettingView current = find(key);
        String cleaned = value.trim();
        boolean valid = switch (current.valueType()) {
            case "NUMBER" -> cleaned.matches("\\d{1,12}(\\.\\d{1,4})?");
            case "BOOLEAN" -> cleaned.equals("true") || cleaned.equals("false");
            default -> !cleaned.isEmpty();
        };
        // Lists of currencies and choices have a pattern of their own
        String pattern = jdbc.sql("SELECT pattern FROM system_settings WHERE setting_key = :key").param("key", key).query((rs, n) -> String.valueOf(rs.getString(1))).single();
        if (!valid || (!pattern.equals("null") && !cleaned.matches(pattern))) {
            throw ApiException.badRequest("INVALID_SETTING", "The value does not fit this setting.");
        }
        jdbc.sql("UPDATE system_settings SET value = :value, updated_by = :by, updated_at = now() WHERE setting_key = :key")
                .param("value", cleaned).param("by", actor.id()).param("key", key).update();
        audit.record(actor, "SETTING_CHANGED", "system_setting", null, null, key + ": " + current.value() + " -> " + cleaned);
        // Fees and contact details are part of the public pages
        AfterCommit.run(() -> cache.evict(CACHE_KEY));
        catalogue.changed();
        return find(key);
    }

    private SettingView find(String key) {
        return all().stream().filter(s -> s.key().equals(key)).findFirst().orElseThrow(() -> ApiException.notFound("The setting"));
    }

    private Map<String, String> load() {
        Map<String, String> values = new HashMap<>();
        jdbc.sql("SELECT setting_key, value FROM system_settings").query((rs, n) -> values.put(rs.getString(1), rs.getString(2))).list();
        return values;
    }
}
