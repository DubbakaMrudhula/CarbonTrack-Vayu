package com.sustainability.report.service;

import com.lowagie.text.Document;
import com.lowagie.text.Element;
import com.lowagie.text.Font;
import com.lowagie.text.PageSize;
import com.lowagie.text.Paragraph;
import com.lowagie.text.Phrase;
import com.lowagie.text.Rectangle;
import com.lowagie.text.pdf.ColumnText;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfPageEventHelper;
import com.lowagie.text.pdf.PdfWriter;
import com.sustainability.report.dto.MonthlyReportData;
import org.springframework.stereotype.Component;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

@Component
public class PdfReportRenderer {

    private static final Color GREEN_DARK = new Color(29, 58, 51);
    private static final Color GREEN_LIGHT = new Color(241, 246, 243);
    private static final Color BORDER_COLOR = new Color(199, 219, 208);
    private static final Color TEXT_PRIMARY = new Color(17, 24, 21);
    private static final Color TEXT_MUTED = new Color(85, 102, 94);

    private static final Font FONT_TITLE = new Font(Font.HELVETICA, 18, Font.BOLD, Color.WHITE);
    private static final Font FONT_SUBTITLE = new Font(Font.HELVETICA, 10, Font.NORMAL, new Color(215, 229, 222));
    private static final Font FONT_H2 = new Font(Font.HELVETICA, 12, Font.BOLD, GREEN_DARK);
    private static final Font FONT_TH = new Font(Font.HELVETICA, 9, Font.BOLD, GREEN_DARK);
    private static final Font FONT_BODY = new Font(Font.HELVETICA, 9, Font.NORMAL, TEXT_PRIMARY);
    private static final Font FONT_BODY_BOLD = new Font(Font.HELVETICA, 9, Font.BOLD, TEXT_PRIMARY);
    private static final Font FONT_FOOTER = new Font(Font.HELVETICA, 8, Font.NORMAL, TEXT_MUTED);

    public byte[] render(MonthlyReportData data) {
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        Document doc = new Document(PageSize.A4, 36, 36, 36, 52);

        String generatedStr = data.generatedDate().format(DateTimeFormatter.ofPattern("dd/MM/yyyy"));
        String footerText = "Generated on " + generatedStr
            + ". Figures are estimates based on the emission factors listed above and are not certified.";

        PdfWriter writer = PdfWriter.getInstance(doc, baos);
        writer.setPageEvent(new FooterPageEvent(footerText));
        doc.open();

        try {
            addHeaderBanner(doc, data);

            if (data.activityCount() == 0) {
                Paragraph empty = new Paragraph("No activities were logged in this month.", FONT_BODY_BOLD);
                empty.setSpacingBefore(20);
                doc.add(empty);
                return finalizeDoc(doc, baos);
            }

            addSummaryMetrics(doc, data);
            addCategoryTable(doc, data);
            addTopActivitiesTable(doc, data);
            if (!data.goalsEnded().isEmpty()) {
                addGoalsTable(doc, data);
            }
            addUsedFactorsTable(doc, data);
        } finally {
            if (doc.isOpen()) {
                doc.close();
            }
        }
        return baos.toByteArray();
    }

    private byte[] finalizeDoc(Document doc, ByteArrayOutputStream baos) {
        if (doc.isOpen()) {
            doc.close();
        }
        return baos.toByteArray();
    }

    private void addHeaderBanner(Document doc, MonthlyReportData data) {
        PdfPTable banner = new PdfPTable(1);
        banner.setWidthPercentage(100);
        banner.setSpacingAfter(16);

        PdfPCell cell = new PdfPCell();
        cell.setBackgroundColor(GREEN_DARK);
        cell.setBorder(Rectangle.NO_BORDER);
        cell.setPadding(14);

        Paragraph title = new Paragraph("Vayu monthly report", FONT_TITLE);
        title.setSpacingAfter(4);
        cell.addElement(title);

        String monthLabel = data.month().format(DateTimeFormatter.ofPattern("MMMM yyyy", Locale.ENGLISH));
        Paragraph meta = new Paragraph("Member: " + data.userName() + " | Period: " + monthLabel, FONT_SUBTITLE);
        cell.addElement(meta);

        banner.addCell(cell);
        doc.add(banner);
    }

    private void addSummaryMetrics(Document doc, MonthlyReportData data) {
        PdfPTable grid = new PdfPTable(4);
        grid.setWidthPercentage(100);
        grid.setSpacingAfter(16);

        addMetricCell(grid, "Total CO2e", fmt(data.totalKgCo2e()) + " kg");
        addMetricCell(grid, "Activities logged", String.valueOf(data.activityCount()));
        addMetricCell(grid, "Daily average", fmt(data.dailyAverageKg()) + " kg/day");

        String changeLabel = "No prior month data";
        if (data.previousMonthChangePct() != null) {
            String sign = data.previousMonthChangePct().compareTo(BigDecimal.ZERO) > 0 ? "+" : "";
            changeLabel = sign + data.previousMonthChangePct().toPlainString() + "% vs prior";
        }
        addMetricCell(grid, "Month change", changeLabel);

        doc.add(grid);
    }

    private void addMetricCell(PdfPTable table, String label, String value) {
        PdfPCell cell = new PdfPCell();
        cell.setBackgroundColor(GREEN_LIGHT);
        cell.setBorderColor(BORDER_COLOR);
        cell.setBorderWidth(0.75f);
        cell.setPadding(8);

        Paragraph pLabel = new Paragraph(label, FONT_FOOTER);
        pLabel.setSpacingAfter(3);
        cell.addElement(pLabel);

        Paragraph pVal = new Paragraph(value, FONT_BODY_BOLD);
        cell.addElement(pVal);
        table.addCell(cell);
    }

    private void addCategoryTable(Document doc, MonthlyReportData data) {
        addSectionHeading(doc, "Emissions by category");
        PdfPTable table = new PdfPTable(new float[]{4f, 2f, 2f});
        table.setWidthPercentage(100);
        table.setSpacingAfter(14);

        addHeaderCell(table, "Category", Element.ALIGN_LEFT);
        addHeaderCell(table, "Total (kg CO2e)", Element.ALIGN_RIGHT);
        addHeaderCell(table, "Share (%)", Element.ALIGN_RIGHT);

        for (MonthlyReportData.CategoryRow row : data.categories()) {
            addBodyCell(table, row.category().name(), Element.ALIGN_LEFT);
            addBodyCell(table, fmt(row.totalKgCo2e()), Element.ALIGN_RIGHT);
            addBodyCell(table, fmt(row.sharePct()) + "%", Element.ALIGN_RIGHT);
        }
        doc.add(table);
    }

    private void addTopActivitiesTable(Document doc, MonthlyReportData data) {
        addSectionHeading(doc, "Top 5 activity types");
        PdfPTable table = new PdfPTable(new float[]{4f, 2.2f, 2f, 1.8f});
        table.setWidthPercentage(100);
        table.setSpacingAfter(14);

        addHeaderCell(table, "Activity type", Element.ALIGN_LEFT);
        addHeaderCell(table, "Category", Element.ALIGN_LEFT);
        addHeaderCell(table, "Total (kg CO2e)", Element.ALIGN_RIGHT);
        addHeaderCell(table, "Share (%)", Element.ALIGN_RIGHT);

        for (MonthlyReportData.TopActivityRow row : data.topActivities()) {
            addBodyCell(table, row.displayName(), Element.ALIGN_LEFT);
            addBodyCell(table, row.category().name(), Element.ALIGN_LEFT);
            addBodyCell(table, fmt(row.totalKgCo2e()), Element.ALIGN_RIGHT);
            addBodyCell(table, fmt(row.sharePct()) + "%", Element.ALIGN_RIGHT);
        }
        doc.add(table);
    }

    private void addGoalsTable(Document doc, MonthlyReportData data) {
        addSectionHeading(doc, "Goals ended in this month");
        PdfPTable table = new PdfPTable(new float[]{3.5f, 1.5f, 2f, 2f, 1.8f});
        table.setWidthPercentage(100);
        table.setSpacingAfter(14);

        addHeaderCell(table, "Goal", Element.ALIGN_LEFT);
        addHeaderCell(table, "Target", Element.ALIGN_RIGHT);
        addHeaderCell(table, "Final (kg)", Element.ALIGN_RIGHT);
        addHeaderCell(table, "Allowance (kg)", Element.ALIGN_RIGHT);
        addHeaderCell(table, "Status", Element.ALIGN_LEFT);

        for (MonthlyReportData.GoalResultRow g : data.goalsEnded()) {
            addBodyCell(table, g.title(), Element.ALIGN_LEFT);
            addBodyCell(table, fmt(g.targetReductionPct()) + "%", Element.ALIGN_RIGHT);
            addBodyCell(table, g.finalTotalKg() != null ? fmt(g.finalTotalKg()) : "N/A", Element.ALIGN_RIGHT);
            addBodyCell(table, g.allowanceTotalKg() != null ? fmt(g.allowanceTotalKg()) : "N/A", Element.ALIGN_RIGHT);
            addBodyCell(table, g.status(), Element.ALIGN_LEFT);
        }
        doc.add(table);
    }

    private void addUsedFactorsTable(Document doc, MonthlyReportData data) {
        addSectionHeading(doc, "Emission factors used in this month");
        PdfPTable table = new PdfPTable(new float[]{3f, 1.2f, 1.6f, 3.2f, 1.2f});
        table.setWidthPercentage(100);
        table.setSpacingAfter(12);

        addHeaderCell(table, "Activity type", Element.ALIGN_LEFT);
        addHeaderCell(table, "Unit", Element.ALIGN_LEFT);
        addHeaderCell(table, "Factor", Element.ALIGN_RIGHT);
        addHeaderCell(table, "Source", Element.ALIGN_LEFT);
        addHeaderCell(table, "Year", Element.ALIGN_RIGHT);

        for (MonthlyReportData.UsedFactorRow f : data.usedFactors()) {
            addBodyCell(table, f.displayName(), Element.ALIGN_LEFT);
            addBodyCell(table, f.unit(), Element.ALIGN_LEFT);
            addBodyCell(table, f.factorUsed() != null ? f.factorUsed().stripTrailingZeros().toPlainString() : "0", Element.ALIGN_RIGHT);
            addBodyCell(table, f.sourceName() != null ? f.sourceName() : "", Element.ALIGN_LEFT);
            addBodyCell(table, f.sourceYear() != null ? f.sourceYear() : "", Element.ALIGN_RIGHT);
        }
        doc.add(table);
    }

    private void addSectionHeading(Document doc, String text) {
        Paragraph heading = new Paragraph(text, FONT_H2);
        heading.setSpacingBefore(6);
        heading.setSpacingAfter(6);
        doc.add(heading);
    }

    private void addHeaderCell(PdfPTable table, String text, int alignment) {
        PdfPCell cell = new PdfPCell(new Phrase(text, FONT_TH));
        cell.setBackgroundColor(GREEN_LIGHT);
        cell.setBorderColor(BORDER_COLOR);
        cell.setBorderWidth(0.75f);
        cell.setPadding(6);
        cell.setHorizontalAlignment(alignment);
        table.addCell(cell);
    }

    private void addBodyCell(PdfPTable table, String text, int alignment) {
        PdfPCell cell = new PdfPCell(new Phrase(text != null ? text : "", FONT_BODY));
        cell.setBorderColor(BORDER_COLOR);
        cell.setBorderWidth(0.5f);
        cell.setPadding(6);
        cell.setHorizontalAlignment(alignment);
        table.addCell(cell);
    }

    private String fmt(BigDecimal val) {
        return val != null ? val.toPlainString() : "0.00";
    }

    private static class FooterPageEvent extends PdfPageEventHelper {
        private final String footerText;

        FooterPageEvent(String footerText) {
            this.footerText = footerText;
        }

        @Override
        public void onEndPage(PdfWriter writer, Document document) {
            Rectangle page = document.getPageSize();
            ColumnText.showTextAligned(
                writer.getDirectContent(),
                Element.ALIGN_LEFT,
                new Phrase(footerText, FONT_FOOTER),
                document.leftMargin(),
                page.getBottom() + 22,
                0
            );
            ColumnText.showTextAligned(
                writer.getDirectContent(),
                Element.ALIGN_RIGHT,
                new Phrase("Page " + writer.getPageNumber(), FONT_FOOTER),
                page.getRight() - document.rightMargin(),
                page.getBottom() + 22,
                0
            );
        }
    }
}
