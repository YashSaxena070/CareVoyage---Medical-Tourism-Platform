package com.carevoyage.common;

import com.carevoyage.common.storage.FileInspector;
import com.carevoyage.support.TestFiles;

import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.encryption.AccessPermission;
import org.apache.pdfbox.pdmodel.encryption.StandardProtectionPolicy;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.zip.Deflater;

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
        assertThat(inspector.inspect("report.PDF", TestFiles.pdf()).contentType()).isEqualTo("application/pdf");
        assertThat(inspector.inspect("scan.png", TestFiles.png()).contentType()).isEqualTo("image/png");
        assertThat(inspector.inspect("photo.jpeg", new byte[]{(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 1}).contentType()).isEqualTo("image/jpeg");
        assertThat(inspector.inspect("mri.dcm", dicom()).contentType()).isEqualTo("application/dicom");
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

    @Test
    void pagesOfAPdfAreCounted() throws IOException {
        assertThat(inspector.inspect("report.pdf", pdf(3, null)).pages()).isEqualTo(3);
        assertThat(inspector.inspect("damaged.pdf", "%PDF-1.7 nothing else".getBytes(StandardCharsets.UTF_8)).pages()).as("a person looks at it").isNull();
        assertThat(inspector.inspect("scan.png", TestFiles.png()).pages()).isNull();
    }

    @Test
    void lockedFilesAreRefused() throws IOException {
        byte[] locked = pdf(1, "secret");
        assertThatThrownBy(() -> inspector.inspect("report.pdf", locked)).hasMessageContaining("asks for a password");
    }

    @Test
    void scriptsInCompressedPartsAndUnderOtherNamesAreFound() {
        byte[] hidden = pdfWithStream("/Filter/FlateDecode/Type/ObjStm", deflate("1 0 <</S/JavaScript/JS(app.alert(1))>>".getBytes(StandardCharsets.UTF_8)));
        assertThatThrownBy(() -> inspector.inspect("report.pdf", hidden)).hasMessageContaining("contains scripts");
        byte[] escaped = "%PDF-1.4\n1 0 obj<</S/J#61vaScript/JS(app.alert(1))>>endobj\n%%EOF".getBytes(StandardCharsets.UTF_8);
        assertThatThrownBy(() -> inspector.inspect("report.pdf", escaped)).hasMessageContaining("contains scripts");
    }

    /** 300 MB of zeros fit into 300 KB. Nothing may unpack them completely. */
    @Test
    void filesThatUnpackToGigabytesDoNoHarm() {
        byte[] bomb = pdfWithStream("/Filter/FlateDecode/Type/XRef/W[1 2 1]/Root 1 0 R", deflate(new byte[300 * 1024 * 1024]));
        assertThat(bomb.length).isLessThan(1024 * 1024);
        assertThat(inspector.inspect("report.pdf", bomb).pages()).isNull();
        byte[] chain = pdfWithStream("/Filter[/FlateDecode/FlateDecode]/Type/XRef", deflate(deflate(new byte[1024])));
        assertThat(inspector.inspect("report.pdf", chain).pages()).isNull();
    }

    private static byte[] pdf(int pages, String password) throws IOException {
        try (PDDocument document = new PDDocument()) {
            for (int i = 0; i < pages; i++) {
                document.addPage(new PDPage());
            }
            if (password != null) {
                document.protect(new StandardProtectionPolicy("owner", password, new AccessPermission()));
            }
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            document.save(out);
            return out.toByteArray();
        }
    }

    private static byte[] pdfWithStream(String dictionary, byte[] data) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        out.writeBytes("%PDF-1.5\n".getBytes(StandardCharsets.US_ASCII));
        int offset = out.size();
        out.writeBytes(("5 0 obj<<" + dictionary + "/Length " + data.length + ">>stream\r\n").getBytes(StandardCharsets.US_ASCII));
        out.writeBytes(data);
        out.writeBytes(("\nendstream endobj\nstartxref\n" + offset + "\n%%EOF").getBytes(StandardCharsets.US_ASCII));
        return out.toByteArray();
    }

    private static byte[] deflate(byte[] data) {
        Deflater deflater = new Deflater();
        deflater.setInput(data);
        deflater.finish();
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] chunk = new byte[1 << 16];
        while (!deflater.finished()) {
            out.write(chunk, 0, deflater.deflate(chunk));
        }
        deflater.end();
        return out.toByteArray();
    }
}
