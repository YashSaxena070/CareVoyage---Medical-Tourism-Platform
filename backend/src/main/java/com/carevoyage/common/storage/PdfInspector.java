package com.carevoyage.common.storage;

import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.encryption.InvalidPasswordException;
import org.jspecify.annotations.Nullable;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.DataFormatException;
import java.util.zip.Inflater;

/**
 * Looks into a PDF from a stranger. Compressed parts can hide scripts and can unpack from kilobytes to gigabytes,
 * so they are unpacked here within a limit before PDFBox may read the file.
 */
final class PdfInspector {
    private static final long UNPACK_LIMIT = 100L * 1024 * 1024;
    private static final Pattern STREAM = Pattern.compile("(?<!end)stream\\r?\\n?");
    private static final List<String> ACTIVE = List.of("/JavaScript", "/Launch", "/EmbeddedFile");
    /** #4A stands for J, so a name can be written in a way that a plain search does not find. */
    private static final Pattern ESCAPED_NAME = Pattern.compile("/[A-Za-z0-9]*#[A-Za-z0-9#]+");
    private static final Pattern ESCAPE = Pattern.compile("#([0-9A-Fa-f]{2})");
    /** Chained filters, references to filters and sizes that no page has. Scanners and office programs do not write them. Standard is the name of the usual encryption. */
    private static final Pattern UNUSUAL = Pattern.compile("/Filter(?!\\s*\\[?\\s*/(?:(?:Flate|DCT|JPX|CCITTFax|JBIG2)Decode|Standard)\\s*]?\\s*[/>])"
            + "|/(?:Columns|Colors|Rows|Width|Height|BitsPerComponent)\\s+\\d{6,}");

    private PdfInspector() {
    }

    /** Pages are unknown when the file is damaged or too unusual to be read safely. A person still reviews it. */
    record PdfFacts(boolean active, boolean locked, @Nullable Integer pages) {
    }

    static PdfFacts read(byte[] content) {
        String text = new String(content, StandardCharsets.ISO_8859_1);
        boolean active = isActive(text);
        long unpacked = 0;
        byte[] chunk = new byte[1 << 16];
        Matcher stream = STREAM.matcher(text);
        while (!active && unpacked <= UNPACK_LIMIT && stream.find()) {
            // Two bytes of header come before the compressed data
            int start = Math.min(stream.end() + 2, content.length);
            Inflater inflater = new Inflater(true);
            inflater.setInput(content, start, content.length - start);
            String tail = "";
            try {
                int n;
                while (!active && unpacked <= UNPACK_LIMIT && (n = inflater.inflate(chunk)) > 0) {
                    unpacked += n;
                    String part = tail + new String(chunk, 0, n, StandardCharsets.ISO_8859_1);
                    active = isActive(part);
                    tail = part.substring(Math.max(0, part.length() - 60));
                }
            } catch (DataFormatException e) {
                // Not compressed this way, for example a photo
            } finally {
                inflater.end();
            }
        }
        if (active || unpacked > UNPACK_LIMIT || UNUSUAL.matcher(text).find() || escapedNames(text).contains("/Filter")) {
            return new PdfFacts(active, false, null);
        }
        try (PDDocument pdf = Loader.loadPDF(content)) {
            int pages = pdf.getNumberOfPages();
            return new PdfFacts(false, false, pages > 0 ? pages : null);
        } catch (InvalidPasswordException e) {
            return new PdfFacts(false, true, null);
        } catch (IOException | RuntimeException | StackOverflowError e) {
            return new PdfFacts(false, false, null);
        }
    }

    private static boolean isActive(String text) {
        return ACTIVE.stream().anyMatch(text::contains) || escapedNames(text).stream().anyMatch(name -> ACTIVE.stream().anyMatch(name::startsWith));
    }

    private static List<String> escapedNames(String text) {
        return ESCAPED_NAME.matcher(text).results().map(name -> ESCAPE.matcher(name.group())
                .replaceAll(hex -> Matcher.quoteReplacement(String.valueOf((char) Integer.parseInt(hex.group(1), 16))))).toList();
    }
}
