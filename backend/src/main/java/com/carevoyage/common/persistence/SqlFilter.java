package com.carevoyage.common.persistence;

import java.util.HashMap;
import java.util.Map;

/** Collects optional filters. Values always travel as bound parameters, never inside the SQL text. */
public final class SqlFilter {
    private final StringBuilder where = new StringBuilder(" WHERE true");
    private final Map<String, Object> params = new HashMap<>();

    public SqlFilter and(String condition) {
        where.append(" AND ").append(condition);
        return this;
    }

    /** Adds the condition only when the value is present. Blank text counts as absent. */
    public SqlFilter and(String condition, String name, Object value) {
        if (value == null || (value instanceof String text && text.isBlank())) {
            return this;
        }
        params.put(name, value instanceof Enum<?> e ? e.name() : value instanceof String text ? text.trim() : value);
        return and(condition);
    }

    public SqlFilter param(String name, Object value) {
        params.put(name, value);
        return this;
    }

    public String where() {
        return where.toString();
    }

    public Map<String, Object> params() {
        return params;
    }
}
