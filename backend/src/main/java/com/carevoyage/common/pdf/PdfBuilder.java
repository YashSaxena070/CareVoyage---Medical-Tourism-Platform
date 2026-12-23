package com.carevoyage.common.pdf;

import org.openpdf.text.Chunk;
import org.openpdf.text.Document;
import org.openpdf.text.Element;
import org.openpdf.text.Font;
import org.openpdf.text.FontFactory;
import org.openpdf.text.PageSize;
import org.openpdf.text.Paragraph;
import org.openpdf.text.Phrase;
import org.openpdf.text.Rectangle;
import org.openpdf.text.pdf.ColumnText;
import org.openpdf.text.pdf.PdfPCell;
import org.openpdf.text.pdf.PdfPTable;
import org.openpdf.text.pdf.PdfPageEventHelper;
import org.openpdf.text.pdf.PdfWriter;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.util.List;
import java.util.Map;

/** One layout for every document the platform prints. */
public final class PdfBuilder {
    private static final Color NAVY = new Color(0x0B, 0x1F, 0x33);
    private static final Color TEAL = new Color(0x0F, 0x76, 0x6E);
    private static final Color MUTED = new Color(0x5B, 0x70, 0x83);
    private static final Color LINE = new Color(0xDB, 0xE5, 0xE8);
    private static final Color SOFT = new Color(0xF3, 0xF7, 0xF8);
    private static final Color AMBER = new Color(0xFE, 0xF3, 0xC7);

    private final ByteArrayOutputStream out = new ByteArrayOutputStream();
    private final Document document = new Document(PageSize.A4, 48, 48, 54, 64);

    public PdfBuilder(String title, String reference, String footer) {
        PdfWriter writer = PdfWriter.getInstance(document, out);
        writer.setPageEvent(new Footer(reference, footer));
        document.addTitle(safe(title + " " + reference));
        document.addCreator("CareVoyage");
        document.open();
        PdfPTable head = new PdfPTable(new float[]{3, 2});
        head.setWidthPercentage(100);
        head.addCell(plain(new Phrase("CareVoyage", font(17, Font.BOLD, TEAL)), Element.ALIGN_LEFT));
        head.addCell(plain(new Phrase(safe(reference), font(11, Font.BOLD, NAVY)), Element.ALIGN_RIGHT));
        document.add(head);
        Paragraph heading = new Paragraph(safe(title), font(19, Font.BOLD, NAVY));
        heading.setSpacingBefore(16);
        heading.setSpacingAfter(10);
        document.add(heading);
    }

    /** The PDF base fonts know Western European characters only. Anything else becomes a question mark. */
    public static String safe(String text) {
        if (text == null) {
            return "";
        }
        java.nio.charset.CharsetEncoder encoder = java.nio.charset.Charset.forName("windows-1252").newEncoder();
        StringBuilder result = new StringBuilder(text.length());
        for (char c : text.replace("\u20B9", "INR ").toCharArray()) {
            result.append(c == '\n' || encoder.canEncode(c) ? c : '?');
        }
        return result.toString();
    }

    public static boolean printable(String text) {
        return text != null && !safe(text).contains("?");
    }

    public PdfBuilder notice(String text) {
        PdfPTable box = new PdfPTable(1);
        box.setWidthPercentage(100);
        PdfPCell cell = new PdfPCell(new Phrase(safe(text), font(9.5f, Font.BOLD, NAVY)));
        cell.setBackgroundColor(AMBER);
        cell.setBorder(Rectangle.NO_BORDER);
        cell.setPadding(9);
        box.addCell(cell);
        box.setSpacingAfter(12);
        document.add(box);
        return this;
    }

    public PdfBuilder facts(Map<String, String> facts) {
        PdfPTable table = new PdfPTable(new float[]{1, 2, 1, 2});
        table.getDefaultCell().setBorder(Rectangle.NO_BORDER);
        table.setWidthPercentage(100);
        facts.forEach((label, value) -> {
            table.addCell(plain(new Phrase(safe(label), font(8.5f, Font.NORMAL, MUTED)), Element.ALIGN_LEFT));
            table.addCell(plain(new Phrase(safe(value), font(9.5f, Font.NORMAL, NAVY)), Element.ALIGN_LEFT));
        });
        table.completeRow();
        table.setSpacingAfter(12);
        document.add(table);
        return this;
    }

    public PdfBuilder heading(String text) {
        Paragraph p = new Paragraph(safe(text), font(11.5f, Font.BOLD, NAVY));
        p.setSpacingBefore(12);
        p.setSpacingAfter(5);
        document.add(p);
        return this;
    }

    public PdfBuilder paragraph(String text) {
        Paragraph p = new Paragraph(safe(text), font(9.5f, Font.NORMAL, NAVY));
        p.setLeading(14);
        p.setSpacingAfter(5);
        document.add(p);
        return this;
    }

    public PdfBuilder bullets(List<String> items) {
        for (int i = 0; i < items.size(); i++) {
            Paragraph p = new Paragraph("\u2022  " + safe(items.get(i)), font(9.5f, Font.NORMAL, NAVY));
            p.setLeading(14);
            p.setIndentationLeft(8);
            p.setSpacingAfter(i == items.size() - 1 ? 8 : 0);
            document.add(p);
        }
        return this;
    }

    /** Columns from rightAlignedFrom on are numbers. */
    public PdfBuilder table(float[] widths, List<String> header, List<List<String>> rows, int rightAlignedFrom) {
        PdfPTable table = new PdfPTable(widths);
        table.setWidthPercentage(100);
        table.setHeaderRows(1);
        for (int i = 0; i < header.size(); i++) {
            PdfPCell cell = new PdfPCell(new Phrase(safe(header.get(i)), font(8.5f, Font.BOLD, Color.WHITE)));
            cell.setBackgroundColor(NAVY);
            style(cell, i, rightAlignedFrom);
            table.addCell(cell);
        }
        for (int r = 0; r < rows.size(); r++) {
            for (int i = 0; i < header.size(); i++) {
                PdfPCell cell = new PdfPCell(new Phrase(safe(rows.get(r).get(i)), font(9, Font.NORMAL, NAVY)));
                cell.setBackgroundColor(r % 2 == 0 ? Color.WHITE : SOFT);
                style(cell, i, rightAlignedFrom);
                table.addCell(cell);
            }
        }
        document.add(table);
        return this;
    }

    private static void style(PdfPCell cell, int column, int rightAlignedFrom) {
        cell.setPadding(6);
        cell.setLeading(2, 1.1f);
        cell.setBorderColor(LINE);
        cell.setBorder(Rectangle.BOTTOM);
        cell.setHorizontalAlignment(column >= rightAlignedFrom ? Element.ALIGN_RIGHT : Element.ALIGN_LEFT);
    }

    public PdfBuilder total(String label, String value, boolean strong) {
        PdfPTable table = new PdfPTable(new float[]{3, 2});
        table.setWidthPercentage(100);
        Font font = font(strong ? 12 : 9.5f, strong ? Font.BOLD : Font.NORMAL, strong ? NAVY : MUTED);
        table.addCell(plain(new Phrase(safe(label), font), Element.ALIGN_RIGHT));
        table.addCell(plain(new Phrase(safe(value), font), Element.ALIGN_RIGHT));
        document.add(table);
        return this;
    }

    public byte[] build() {
        document.close();
        return out.toByteArray();
    }

    private static PdfPCell plain(Phrase phrase, int alignment) {
        PdfPCell cell = new PdfPCell(phrase);
        cell.setBorder(Rectangle.NO_BORDER);
        cell.setLeading(2, 1.1f);
        cell.setPaddingTop(2);
        cell.setPaddingBottom(4);
        cell.setPaddingLeft(0);
        cell.setHorizontalAlignment(alignment);
        return cell;
    }

    private static Font font(float size, int style, Color color) {
        return FontFactory.getFont(FontFactory.HELVETICA, size, style, color);
    }

    private static final class Footer extends PdfPageEventHelper {
        private final String reference;
        private final String text;

        private Footer(String reference, String text) {
            this.reference = safe(reference);
            this.text = safe(text);
        }

        @Override
        public void onEndPage(PdfWriter writer, Document document) {
            Font font = font(7.5f, Font.NORMAL, MUTED);
            ColumnText column = new ColumnText(writer.getDirectContent());
            column.setSimpleColumn(new Phrase(text, font), document.left(), 18, document.right() - 90, 48, 9, Element.ALIGN_LEFT);
            column.go();
            ColumnText.showTextAligned(writer.getDirectContent(), Element.ALIGN_RIGHT, new Phrase(new Chunk(reference + ", page " + writer.getPageNumber(), font)), document.right(), 39, 0);
        }
    }
}
