package com.carevoyage.demo;

import com.carevoyage.common.pdf.PdfBuilder;

import java.awt.Color;
import java.awt.Font;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import javax.imageio.ImageIO;

/** Generated sample files. Every page says that the patient does not exist. */
final class DemoFiles {
    private static final String NOTICE = "Demo document. The patient, the doctors and all values are fictional.";

    private DemoFiles() {
    }

    static byte[] passport(String name, String country) {
        BufferedImage image = new BufferedImage(900, 560, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = image.createGraphics();
        g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
        g.setColor(new Color(0xEE, 0xF4, 0xF6));
        g.fillRect(0, 0, 900, 560);
        g.setColor(new Color(0x0B, 0x25, 0x45));
        g.fillRect(0, 0, 900, 84);
        g.setColor(Color.WHITE);
        g.setFont(new Font(Font.SANS_SERIF, Font.BOLD, 30));
        g.drawString("SPECIMEN, NOT A REAL PASSPORT", 36, 54);
        g.setColor(new Color(0xC9, 0xD8, 0xDE));
        g.fillRoundRect(44, 130, 220, 280, 18, 18);
        g.setColor(new Color(0x0B, 0x25, 0x45));
        g.setFont(new Font(Font.SANS_SERIF, Font.PLAIN, 24));
        String[] lines = {"Name: " + name, "Country: " + country, "Number: DEMO " + Math.abs(name.hashCode() % 1_000_000), "Fictional person for the CareVoyage demo"};
        for (int i = 0; i < lines.length; i++) {
            g.drawString(lines[i], 310, 180 + i * 58);
        }
        g.dispose();
        try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            ImageIO.write(image, "png", out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    static byte[] report(String title, String patient, LocalDate date, String issuer, List<String> findings) {
        Map<String, String> facts = new LinkedHashMap<>();
        facts.put("Patient", patient);
        facts.put("Report date", date.toString());
        facts.put("Issued by", issuer);
        return new PdfBuilder(title, "DEMO", NOTICE).notice(NOTICE).facts(facts).heading("Findings").bullets(findings).build();
    }
}
