package com.carevoyage.config;

import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Predicate;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;

/** Rules of the code base that a review would otherwise have to check by hand. */
class CodeStructureTest {
    private static final Path SOURCES = Path.of("src/main/java/com/carevoyage");

    private static List<Path> sources(Predicate<Path> filter) throws IOException {
        try (Stream<Path> files = Files.walk(SOURCES)) {
            return files.filter(f -> f.toString().endsWith(".java")).filter(filter).toList();
        }
    }

    private static List<String> containing(List<Path> files, Pattern pattern) throws IOException {
        List<String> found = new ArrayList<>();
        for (Path file : files) {
            Matcher match = pattern.matcher(Files.readString(file));
            if (match.find()) {
                found.add(SOURCES.relativize(file) + ": " + match.group());
            }
        }
        return found;
    }

    @Test
    void controllersLeaveDataAccessToTheServices() throws IOException {
        List<Path> controllers = sources(f -> f.getParent().endsWith("web"));
        assertThat(controllers).hasSizeGreaterThan(15);
        assertThat(containing(controllers, Pattern.compile("import .*\\.repository\\.\\w+;|\\bJdbcClient\\b|\\bEntityManager\\b"))).isEmpty();
    }

    @Test
    void everyModuleHasItsServiceBehindAnInterface() throws IOException {
        for (Path implementation : sources(f -> f.getFileName().toString().endsWith("ServiceImpl.java"))) {
            assertThat(implementation.resolveSibling(implementation.getFileName().toString().replace("Impl", ""))).exists();
        }
    }

    @Test
    void sqlIsNeverBuiltFromUserInput() throws IOException {
        assertThat(containing(sources(f -> true), Pattern.compile("\\.sql\\([^;]*\\+\\s*(request|r|user|me|q|query)\\.\\w+\\("))).isEmpty();
    }

    @Test
    void nothingIsPrintedPastTheLog() throws IOException {
        assertThat(containing(sources(f -> true), Pattern.compile("System\\.(out|err)|printStackTrace"))).isEmpty();
    }
}
