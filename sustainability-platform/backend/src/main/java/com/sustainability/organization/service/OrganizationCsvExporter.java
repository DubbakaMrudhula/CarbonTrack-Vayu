package com.sustainability.organization.service;

import com.sustainability.emission.entity.ActivityCategory;
import com.sustainability.organization.dto.OrgEmployeeRowDto;
import com.sustainability.organization.dto.OrganizationDashboardResponse;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.util.Map;

@Component
public class OrganizationCsvExporter {

    private static final byte[] UTF8_BOM = new byte[]{(byte) 0xEF, (byte) 0xBB, (byte) 0xBF};

    public byte[] exportMonthlyCsv(OrganizationDashboardResponse dashboard) {
        StringBuilder sb = new StringBuilder();
        sb.append("Member,Month,Transportation kg,Electricity kg,Food kg,Shopping kg,Total kg,Days logged\n");

        BigDecimal sumTransport = BigDecimal.ZERO;
        BigDecimal sumElectricity = BigDecimal.ZERO;
        BigDecimal sumFood = BigDecimal.ZERO;
        BigDecimal sumShopping = BigDecimal.ZERO;
        BigDecimal sumTotal = BigDecimal.ZERO;
        int sumDays = 0;

        for (OrgEmployeeRowDto row : dashboard.perEmployee()) {
            Map<ActivityCategory, BigDecimal> cats = row.byCategory();
            BigDecimal tr = val(cats.get(ActivityCategory.TRANSPORTATION));
            BigDecimal el = val(cats.get(ActivityCategory.ELECTRICITY));
            BigDecimal fo = val(cats.get(ActivityCategory.FOOD));
            BigDecimal sh = val(cats.get(ActivityCategory.SHOPPING));
            BigDecimal tot = val(row.totalKg());

            sumTransport = sumTransport.add(tr);
            sumElectricity = sumElectricity.add(el);
            sumFood = sumFood.add(fo);
            sumShopping = sumShopping.add(sh);
            sumTotal = sumTotal.add(tot);
            sumDays += row.daysLogged();

            appendRow(sb, row.displayName(), dashboard.month(), tr, el, fo, sh, tot, row.daysLogged());
        }

        appendRow(sb, "Team total", dashboard.month(), sumTransport, sumElectricity, sumFood, sumShopping, sumTotal, sumDays);

        byte[] content = sb.toString().getBytes(StandardCharsets.UTF_8);
        byte[] result = new byte[UTF8_BOM.length + content.length];
        System.arraycopy(UTF8_BOM, 0, result, 0, UTF8_BOM.length);
        System.arraycopy(content, 0, result, UTF8_BOM.length, content.length);
        return result;
    }

    private void appendRow(
        StringBuilder sb,
        String member,
        String month,
        BigDecimal tr,
        BigDecimal el,
        BigDecimal fo,
        BigDecimal sh,
        BigDecimal total,
        int daysLogged
    ) {
        sb.append(escapeCsvCell(member)).append(',')
          .append(escapeCsvCell(month)).append(',')
          .append(formatNum(tr)).append(',')
          .append(formatNum(el)).append(',')
          .append(formatNum(fo)).append(',')
          .append(formatNum(sh)).append(',')
          .append(formatNum(total)).append(',')
          .append(daysLogged).append('\n');
    }

    public static String escapeCsvCell(String raw) {
        if (raw == null) {
            return "";
        }
        String value = raw;
        if (!value.isEmpty()) {
            char first = value.charAt(0);
            if (first == '=' || first == '+' || first == '-' || first == '@') {
                value = "'" + value;
            }
        }
        boolean needsQuotes = value.indexOf(',') >= 0 || value.indexOf('"') >= 0
            || value.indexOf('\n') >= 0 || value.indexOf('\r') >= 0;
        if (!needsQuotes) {
            return value;
        }
        return "\"" + value.replace("\"", "\"\"") + "\"";
    }

    private BigDecimal val(BigDecimal v) {
        return v != null ? v : BigDecimal.ZERO;
    }

    private String formatNum(BigDecimal v) {
        return val(v).setScale(4, RoundingMode.HALF_UP).toPlainString();
    }
}
