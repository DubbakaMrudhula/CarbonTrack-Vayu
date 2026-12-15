package com.sustainability.report.service;

import com.sustainability.activity.entity.ActivityLog;
import com.sustainability.emission.entity.ActivityCategory;
import com.sustainability.emission.entity.EmissionFactor;
import com.sustainability.user.entity.User;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;

@Component
public class UserCsvReportExporter {

    private static final byte[] UTF8_BOM = new byte[]{(byte) 0xEF, (byte) 0xBB, (byte) 0xBF};
    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    public byte[] exportRangeCsv(User user, LocalDate from, LocalDate to, List<ActivityLog> logs) {
        StringBuilder sb = new StringBuilder();
        sb.append("Date,Category,Activity,Activity Type,Quantity,Unit,Factor (kg CO2e/unit),Emission (kg CO2e),Source,Notes\n");

        Map<ActivityCategory, BigDecimal> byCategory = new EnumMap<>(ActivityCategory.class);
        for (ActivityCategory c : ActivityCategory.values()) {
            byCategory.put(c, BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP));
        }

        BigDecimal totalKg = BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP);
        for (ActivityLog log : logs) {
            BigDecimal em = log.getEmissionKgCo2e() != null ? log.getEmissionKgCo2e() : BigDecimal.ZERO;
            totalKg = totalKg.add(em);
            if (log.getCategory() != null) {
                byCategory.put(log.getCategory(), byCategory.get(log.getCategory()).add(em));
            }

            EmissionFactor ef = log.getEmissionFactor();
            String displayName = (ef != null && ef.getDisplayName() != null) ? ef.getDisplayName() : log.getActivityType();
            String sourceName = log.getSource() != null ? log.getSource().name() : "MANUAL";

            sb.append(csvCell(log.getLogDate() != null ? log.getLogDate().format(DATE_FMT) : "")).append(',')
              .append(csvCell(log.getCategory() != null ? log.getCategory().name() : "")).append(',')
              .append(csvCell(displayName)).append(',')
              .append(csvCell(log.getActivityType())).append(',')
              .append(formatNum(log.getQuantity(), 4)).append(',')
              .append(csvCell(log.getUnit())).append(',')
              .append(formatNum(log.getFactorUsed(), 6)).append(',')
              .append(formatNum(em, 4)).append(',')
              .append(csvCell(sourceName)).append(',')
              .append(csvCell(log.getNotes() != null ? log.getNotes() : "")).append('\n');
        }

        sb.append('\n');
        sb.append("Summary Metric,Value\n");
        sb.append("Member,").append(csvCell(user != null ? user.getName() : "")).append('\n');
        sb.append("Period,").append(csvCell(from.format(DATE_FMT) + " to " + to.format(DATE_FMT))).append('\n');
        sb.append("Total Activities,").append(logs.size()).append('\n');
        sb.append("Total Emissions (kg CO2e),").append(totalKg.setScale(4, RoundingMode.HALF_UP).toPlainString()).append('\n');
        for (ActivityCategory cat : ActivityCategory.values()) {
            sb.append("Category ").append(cat.name()).append(" (kg CO2e),")
              .append(byCategory.get(cat).setScale(4, RoundingMode.HALF_UP).toPlainString())
              .append('\n');
        }

        byte[] content = sb.toString().getBytes(StandardCharsets.UTF_8);
        byte[] result = new byte[UTF8_BOM.length + content.length];
        System.arraycopy(UTF8_BOM, 0, result, 0, UTF8_BOM.length);
        System.arraycopy(content, 0, result, UTF8_BOM.length, content.length);
        return result;
    }

    private String formatNum(BigDecimal value, int scale) {
        if (value == null) return BigDecimal.ZERO.setScale(scale, RoundingMode.HALF_UP).toPlainString();
        return value.setScale(scale, RoundingMode.HALF_UP).toPlainString();
    }

    private String csvCell(String raw) {
        String s = raw == null ? "" : raw;
        if (!s.isEmpty()) {
            char first = s.charAt(0);
            if (first == '=' || first == '+' || first == '-' || first == '@' || first == '\t' || first == '\r') {
                s = "'" + s;
            }
        }
        return "\"" + s.replace("\"", "\"\"") + "\"";
    }
}
