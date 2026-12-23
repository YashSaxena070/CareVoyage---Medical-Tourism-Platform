package com.carevoyage.common;

import com.carevoyage.common.storage.FileInspector;
import com.carevoyage.support.TestFiles;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class FileInspectorTest {
    private final FileInspector inspector = new FileInspector();

    private static byte[] dicom() {
        byte[] file = new byte[200];
        System.arraycopy("DICM".getBytes(StandardCharsets.US_ASCII), 0, file, 128, 4);
        return file;
    }

    @Test
    void theContentDecidesNotTheName() {
        assertThat(inspector.inspect("report.PDF", TestFiles.pdf())).isEqualTo("application/pdf");
        assertThat(inspector.inspect("scan.png", TestFiles.png())).isEqualTo("image/png");
        assertThat(inspector.inspect("photo.jpeg", new byte[]{(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 1})).isEqualTo("image/jpeg");
        assertThat(inspector.inspect("mri.dcm", dicom())).isEqualTo("application/dicom");
        assertThatThrownBy(() -> inspector.inspect("report.pdf", dicom())).hasMessageContaining("does not match");
        assertThatThrownBy(() -> inspector.inspect("report", TestFiles.pdf())).hasMessageContaining("does not match");
        assertThatThrownBy(() -> inspector.inspect("report.pdf", new byte[]{1, 2, 3})).hasMessageContaining("Upload a PDF");
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {"../../etc/passwd | passwd", "C:\\Users\\me\\scan.pdf | scan.pdf", "a\"b<c>.pdf | a_b_c_.pdf", "' ' | document", "Bericht März.pdf | Bericht März.pdf"})
    void namesAreHarmless(String original, String expected) {
        assertThat(FileInspector.safeName(original)).isEqualTo(expected);
    }

    @Test
    void longNamesKeepTheirExtension() {
        assertThat(FileInspector.safeName("x".repeat(400) + ".pdf")).hasSize(180).endsWith(".pdf");
        assertThat(FileInspector.safeName(null)).isEqualTo("document");
        assertThat(FileInspector.safeName("a\r\nSet-Cookie: x.pdf")).doesNotContain("\r", "\n", ":");
    }
}
