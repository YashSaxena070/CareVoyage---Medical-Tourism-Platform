package com.carevoyage.medicaldocument;

import com.carevoyage.config.CareVoyageProperties;
import com.carevoyage.medicaldocument.service.DocumentRetentionJob;
import com.carevoyage.support.Api;
import com.carevoyage.support.ApiTest;
import com.carevoyage.support.Person;
import com.carevoyage.support.TestFiles;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.Arrays;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/** Upload checks, private storage, short-lived links and erasure. */
class DocumentIT extends ApiTest {
    @Autowired
    CareVoyageProperties properties;
    @Autowired
    DocumentRetentionJob retention;

    private static byte[] content(String kind) {
        return switch (kind) {
            case "program" -> new byte[]{'M', 'Z', (byte) 0x90, 0, 3, 0};
            case "html" -> "<html><script>alert(1)</script></html>".getBytes(StandardCharsets.UTF_8);
            case "virus" -> TestFiles.virus();
            case "script" -> "%PDF-1.4\n1 0 obj<</S/JavaScript/JS(app.alert(1))>>endobj\n%%EOF".getBytes(StandardCharsets.UTF_8);
            case "png" -> TestFiles.png();
            case "large" -> Arrays.copyOf(TestFiles.pdf(), 15 * 1024 * 1024 + 1);
            default -> new byte[0];
        };
    }

    @ParameterizedTest(name = "{0} as {1} gives {3}")
    @CsvSource({"program, report.pdf, 400, UNSUPPORTED_FILE", "html, report.pdf, 400, UNSUPPORTED_FILE", "png, report.pdf, 400, FILE_TYPE_MISMATCH", "script, report.pdf, 400, ACTIVE_CONTENT",
            "virus, report.pdf, 400, MALWARE_FOUND", "empty, report.pdf, 400, EMPTY_FILE", "large, report.pdf, 413, FILE_TOO_LARGE"})
    void unsafeFilesAreRefused(String kind, String filename, int status, String code) {
        Person person = journey.patient("Uploading Person");
        person.api().upload("/patient/documents?type=MEDICAL_REPORT", filename, content(kind)).refused(status, code);
        assertThat(count("SELECT count(*) FROM medical_documents WHERE patient_id = ?", person.patientId())).isZero();
    }

    @Test
    void filesAreEncryptedAndOnlyReachableThroughASignedLink() throws Exception {
        Person person = journey.patient("Private Files");
        byte[] file = TestFiles.pdf("Secret diagnosis");
        UUID id = person.api().upload("/patient/documents?type=IMAGING_REPORT&reportDate=2026-11-02", "../../knee \"x\".pdf", file).expect(201).id("/id");
        assertThat(text("SELECT original_filename FROM medical_documents WHERE id = ?", id)).doesNotContain("/", "\"");
        String key = text("SELECT storage_key FROM medical_documents WHERE id = ?", id);
        byte[] stored = Files.readAllBytes(Path.of(properties.storage().localPath()).resolve(key));
        assertThat(new String(stored, StandardCharsets.ISO_8859_1)).doesNotContain("%PDF", "Secret diagnosis", "knee");

        String link = person.api().get("/documents/" + id + "/download-url").expect(200).text("/url");
        Api visitor = journey.visitor();
        Api.Reply opened = visitor.get(link).expect(200);
        assertThat(opened.bytes()).isEqualTo(file);
        assertThat(opened.header("Cache-Control")).isEqualTo("no-store");
        assertThat(opened.header("X-Content-Type-Options")).isEqualTo("nosniff");
        assertThat(opened.header("Content-Security-Policy")).contains("sandbox");
        visitor.get(link.substring(0, link.length() - 3) + "abc").expect(403);
        assertThat(count("SELECT count(*) FROM audit_logs WHERE entity_id = ? AND action LIKE 'DOCUMENT%'", id)).as("upload and access are on record").isGreaterThanOrEqualTo(2);
    }

    @Test
    void theSameFileIsStoredOnce() {
        Person person = journey.patient("Double Click");
        byte[] file = TestFiles.pdf();
        person.api().upload("/patient/documents?type=LAB_REPORT", "blood.pdf", file).expect(201);
        person.api().upload("/patient/documents?type=LAB_REPORT", "blood copy.pdf", file).expect(409);
    }

    @Test
    void anIdentityDocumentIsLockedWhileItIsChecked() {
        Person person = journey.patient("Checked Person");
        person.api().post("/patient/verification/submit").refused(400, "IDENTITY_DOCUMENT_REQUIRED");
        UUID passport = person.api().upload("/patient/documents?type=PASSPORT", "passport.png", TestFiles.png()).expect(201).id("/id");
        assertThat(person.api().post("/patient/verification/submit").expect(200).text("/status")).isEqualTo("PENDING");
        person.api().delete("/patient/documents/" + passport).expect(409);
    }

    @Test
    void deletedFilesAreErasedAfterTheGracePeriod() {
        Person person = journey.patient("Tidy Person");
        UUID id = person.api().upload("/patient/documents?type=PRESCRIPTION", "prescription.pdf", TestFiles.pdf()).expect(201).id("/id");
        Path file = Path.of(properties.storage().localPath()).resolve(text("SELECT storage_key FROM medical_documents WHERE id = ?", id));
        person.api().delete("/patient/documents/" + id).ok();
        person.api().get("/documents/" + id + "/download-url").expect(403, 404);
        retention.run();
        assertThat(file).exists();
        clock.advance(Duration.ofDays(8));
        retention.run();
        assertThat(file).doesNotExist();
        assertThat(text("SELECT purged_at::text FROM medical_documents WHERE id = ?", id)).isNotNull();
    }

    @Test
    void travelPartnersCannotUploadOrOpenAnything() {
        Person person = journey.patient("No Partner");
        UUID id = person.api().upload("/patient/documents?type=MEDICAL_REPORT", "report.pdf", TestFiles.pdf()).expect(201).id("/id");
        journey.staff("travel").get("/documents/" + id + "/download-url").expect(403, 404);
        journey.staff("desk.palmgrove").get("/documents/" + id + "/download-url").expect(403, 404);
    }
}
