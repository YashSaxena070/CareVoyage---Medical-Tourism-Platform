package com.carevoyage.support;

import io.zonky.test.db.postgres.embedded.EmbeddedPostgres;

import java.io.File;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.sql.Connection;
import java.sql.SQLException;
import java.sql.Statement;
import java.time.Duration;
import java.util.concurrent.atomic.AtomicInteger;

/** One throwaway PostgreSQL server for the whole test run. It needs no Docker and never touches an installed server. */
final class TestDatabase {
    private static final AtomicInteger COUNTER = new AtomicInteger();
    private static final EmbeddedPostgres SERVER = start();

    private TestDatabase() {
    }

    /** Every application context works in its own empty database. */
    static String create() {
        String name = "carevoyage_test_" + COUNTER.incrementAndGet();
        try (Connection connection = SERVER.getPostgresDatabase().getConnection(); Statement statement = connection.createStatement()) {
            statement.execute("CREATE DATABASE " + name);
            return SERVER.getJdbcUrl("postgres", name);
        } catch (SQLException e) {
            throw new IllegalStateException("The test database could not be created", e);
        }
    }

    private static EmbeddedPostgres start() {
        try {
            // Everything stays below target/. Durability is switched off because the data is thrown away.
            return EmbeddedPostgres.builder().setOverrideWorkingDirectory(new File("target/postgres"))
                    .setServerConfig("fsync", "off").setServerConfig("full_page_writes", "off").setServerConfig("synchronous_commit", "off")
                    .setServerConfig("max_connections", "60")
                    // Several test processes start at once, and shared build machines are slow
                    .setPGStartupWait(Duration.ofSeconds(90)).start();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
