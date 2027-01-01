package com.carevoyage.common.storage;

import com.carevoyage.common.error.ApiException;

import org.jspecify.annotations.Nullable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import java.util.Locale;
import java.util.Map;
import java.util.Set;

/** Decides what an uploaded file really is from its bytes. The name and declared type are not trusted. */
@Component
public class FileInspector {
    public static final long MAX_BYTES = 15L * 1024 * 1024;
    private static final Map<String, Set<String>> EXTENSIONS = Map.of(
            "application/pdf", Set.of("pdf"),
            "image/jpeg", Set.of("jpg", "jpeg"),
            "image/png", Set.of("png"),
            "application/dicom", Set.of("dcm", "dicom"));

    /** The number of pages is known for most PDFs. */
    public record Inspected(String contentType, @Nullable Integer pages) {
    }

    /** Says what the file is or rejects it. */
    public Inspected inspect(String filename, byte[] content) {
        if (content.length == 0) {
            throw ApiException.badRequest("EMPTY_FILE", "The file is empty.");
        }
        if (content.length > MAX_BYTES) {
            throw new ApiException(HttpStatus.CONTENT_TOO_LARGE, "FILE_TOO_LARGE", "The file is larger than the 15 MB limit.");
        }
        String type = detect(content);
        if (type == null) {
            throw ApiException.badRequest("UNSUPPORTED_FILE", "Upload a PDF, JPG, PNG or DICOM file.");
        }
        String extension = filename.contains(".") ? filename.substring(filename.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT) : "";
        if (!EXTENSIONS.get(type).contains(extension)) {
            throw ApiException.badRequest("FILE_TYPE_MISMATCH", "The file name does not match what is inside the file.");
        }
        if (!"application/pdf".equals(type)) {
            return new Inspected(type, null);
        }
        PdfInspector.PdfFacts pdf = PdfInspector.read(content);
        if (pdf.active()) {
            throw ApiException.badRequest("ACTIVE_CONTENT", "This PDF contains scripts or launch actions. Print it to a new PDF and upload that.");
        }
        if (pdf.locked()) {
            throw ApiException.badRequest("PASSWORD_PROTECTED", "This PDF asks for a password. Save it without a password and upload it again.");
        }
        return new Inspected(type, pdf.pages());
    }

    private static String detect(byte[] b) {
        if (startsWith(b, 0, 0x25, 0x50, 0x44, 0x46, 0x2D)) {
            return "application/pdf";
        }
        if (startsWith(b, 0, 0xFF, 0xD8, 0xFF)) {
            return "image/jpeg";
        }
        if (startsWith(b, 0, 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A)) {
            return "image/png";
        }
        if (startsWith(b, 128, 0x44, 0x49, 0x43, 0x4D)) {
            return "application/dicom";
        }
        return null;
    }

    private static boolean startsWith(byte[] data, int offset, int... signature) {
        if (data.length < offset + signature.length) {
            return false;
        }
        for (int i = 0; i < signature.length; i++) {
            if ((data[offset + i] & 0xFF) != signature[i]) {
                return false;
            }
        }
        return true;
    }

    /** Keeps the visible name but removes path parts and characters that break headers. */
    public static String safeName(String original) {
        String name = original == null ? "document" : original.replace('\\', '/');
        name = name.substring(name.lastIndexOf('/') + 1).replaceAll("[\\p{Cntrl}\"<>|:*?;]", "_").trim();
        if (name.length() > 180) {
            String extension = name.contains(".") ? name.substring(name.lastIndexOf('.')) : "";
            name = name.substring(0, 180 - extension.length()) + extension;
        }
        return name.isBlank() ? "document" : name;
    }
}
