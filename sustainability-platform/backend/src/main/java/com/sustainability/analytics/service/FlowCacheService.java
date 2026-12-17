package com.sustainability.analytics.service;

import com.sustainability.analytics.dto.FlowDtos.FlowLinkDto;
import com.sustainability.analytics.dto.FlowDtos.FlowNodeDto;
import com.sustainability.analytics.dto.FlowDtos.FlowResponse;
import com.sustainability.analytics.listener.AnalyticsCacheEvictionListener;
import com.sustainability.analytics.repository.AnalyticsRepository;
import com.sustainability.emission.entity.ActivityCategory;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

@Service
public class FlowCacheService {

    public static final int MAX_TYPE_NODES = 8;
    private static final BigDecimal TWO_PERCENT = new BigDecimal("2");
    private static final BigDecimal HUNDRED = new BigDecimal("100");

    private final AnalyticsRepository analyticsRepository;

    public FlowCacheService(AnalyticsRepository analyticsRepository) {
        this.analyticsRepository = analyticsRepository;
    }

    public record FlowRawRow(
        ActivityCategory category,
        String modeGroup,
        String activityType,
        String displayName,
        String displayNameHi,
        String displayNameTe,
        BigDecimal kg
    ) {}

    @Transactional(readOnly = true)
    @Cacheable(
        value = AnalyticsCacheEvictionListener.CACHE_FLOW,
        key = "#userId + ':' + #from + ':' + #to"
    )
    public FlowResponse computeFlow(Long userId, LocalDate from, LocalDate to) {
        List<Object[]> rows = analyticsRepository.findFlowAggregates(userId, from, to);
        List<FlowRawRow> parsed = new ArrayList<>(rows.size());
        for (Object[] r : rows) {
            ActivityCategory cat = (ActivityCategory) r[0];
            String group = r[1] != null && !r[1].toString().isBlank() ? r[1].toString().trim() : "General";
            String type = r[2] != null ? r[2].toString().trim() : "UNKNOWN";
            String displayName = r[3] != null && !r[3].toString().isBlank() ? r[3].toString().trim() : type;
            String displayNameHi = r[4] != null ? r[4].toString() : null;
            String displayNameTe = r[5] != null ? r[5].toString() : null;
            BigDecimal kg = r[6] != null ? ((BigDecimal) r[6]).setScale(4, RoundingMode.HALF_UP) : BigDecimal.ZERO;
            parsed.add(new FlowRawRow(cat, group, type, displayName, displayNameHi, displayNameTe, kg));
        }
        return buildFlowFromRows(parsed);
    }

    public static FlowResponse buildFlowFromRows(List<FlowRawRow> rawRows) {
        if (rawRows == null || rawRows.isEmpty()) {
            return emptyResponse();
        }

        // Merge rows sharing (category, modeGroup, activityType) cleanly
        Map<String, FlowRawRow> merged = new LinkedHashMap<>();
        for (FlowRawRow row : rawRows) {
            if (row == null || row.category() == null || row.kg() == null) {
                continue;
            }
            BigDecimal positiveKg = row.kg().setScale(4, RoundingMode.HALF_UP);
            if (positiveKg.compareTo(BigDecimal.ZERO) <= 0) {
                continue;
            }
            String group = (row.modeGroup() == null || row.modeGroup().isBlank()) ? "General" : row.modeGroup().trim();
            String type = (row.activityType() == null || row.activityType().isBlank()) ? "UNKNOWN" : row.activityType().trim();
            String display = (row.displayName() == null || row.displayName().isBlank()) ? type : row.displayName().trim();
            String key = row.category().name() + "|" + group + "|" + type;

            FlowRawRow prev = merged.get(key);
            if (prev == null) {
                merged.put(key, new FlowRawRow(
                    row.category(), group, type, display, row.displayNameHi(), row.displayNameTe(), positiveKg
                ));
            } else {
                merged.put(key, new FlowRawRow(
                    prev.category(),
                    prev.modeGroup(),
                    prev.activityType(),
                    prev.displayName(),
                    prev.displayNameHi() != null ? prev.displayNameHi() : row.displayNameHi(),
                    prev.displayNameTe() != null ? prev.displayNameTe() : row.displayNameTe(),
                    prev.kg().add(positiveKg).setScale(4, RoundingMode.HALF_UP)
                ));
            }
        }

        if (merged.isEmpty()) {
            return emptyResponse();
        }

        BigDecimal totalKg = BigDecimal.ZERO;
        for (FlowRawRow row : merged.values()) {
            totalKg = totalKg.add(row.kg());
        }
        totalKg = totalKg.setScale(4, RoundingMode.HALF_UP);
        if (totalKg.compareTo(BigDecimal.ZERO) <= 0) {
            return emptyResponse();
        }

        // Determine top-8 type nodes overall among types >= 2% of totalKg
        BigDecimal thresholdNumerator = totalKg.multiply(TWO_PERCENT);
        List<FlowRawRow> sortedCandidates = merged.values().stream()
            .filter(r -> r.kg().multiply(HUNDRED).compareTo(thresholdNumerator) >= 0)
            .sorted(Comparator
                .comparing(FlowRawRow::kg, Comparator.reverseOrder())
                .thenComparing(r -> r.displayName().toLowerCase(Locale.ROOT)))
            .toList();

        Set<String> keptKeys = new HashSet<>();
        for (int i = 0; i < Math.min(MAX_TYPE_NODES, sortedCandidates.size()); i++) {
            FlowRawRow r = sortedCandidates.get(i);
            keptKeys.add(r.category().name() + "|" + r.modeGroup() + "|" + r.activityType());
        }

        List<FlowNodeDto> level3 = new ArrayList<>();
        Map<String, BigDecimal> otherByGroup = new HashMap<>();
        Map<String, ActivityCategory> groupCategories = new HashMap<>();
        Map<String, String> groupNames = new HashMap<>();
        Map<String, List<FlowNodeDto>> groupChildren = new HashMap<>();

        for (FlowRawRow row : merged.values()) {
            String rowKey = row.category().name() + "|" + row.modeGroup() + "|" + row.activityType();
            String groupKey = row.category().name() + "|" + row.modeGroup();
            groupCategories.put(groupKey, row.category());
            groupNames.put(groupKey, row.modeGroup());

            if (keptKeys.contains(rowKey)) {
                String nodeId = "type:" + row.category().name() + ":" + slug(row.modeGroup()) + ":" + row.activityType();
                FlowNodeDto node = new FlowNodeDto(
                    nodeId,
                    3,
                    "TYPE",
                    row.activityType(),
                    row.displayName(),
                    row.displayName(),
                    row.displayNameHi(),
                    row.displayNameTe(),
                    row.kg(),
                    computeShare(row.kg(), totalKg)
                );
                level3.add(node);
                groupChildren.computeIfAbsent(groupKey, k -> new ArrayList<>()).add(node);
            } else {
                otherByGroup.merge(groupKey, row.kg(), BigDecimal::add);
            }
        }

        for (Map.Entry<String, BigDecimal> entry : otherByGroup.entrySet()) {
            String groupKey = entry.getKey();
            BigDecimal otherKg = entry.getValue().setScale(4, RoundingMode.HALF_UP);
            ActivityCategory cat = groupCategories.get(groupKey);
            String grpName = groupNames.get(groupKey);
            String nodeId = "other:" + cat.name() + ":" + slug(grpName);
            FlowNodeDto otherNode = new FlowNodeDto(
                nodeId,
                3,
                "OTHER",
                "OTHER",
                "Other",
                "Other",
                null,
                null,
                otherKg,
                computeShare(otherKg, totalKg)
            );
            level3.add(otherNode);
            groupChildren.computeIfAbsent(groupKey, k -> new ArrayList<>()).add(otherNode);
        }

        Comparator<FlowNodeDto> nodeOrder = Comparator
            .comparing(FlowNodeDto::kg, Comparator.reverseOrder())
            .thenComparing(n -> n.name().toLowerCase(Locale.ROOT));

        level3.sort(nodeOrder);

        // Level 2: Group nodes built strictly from their Level 3 children
        List<FlowNodeDto> level2 = new ArrayList<>();
        Map<String, String> groupNodeIds = new HashMap<>();
        Map<ActivityCategory, List<FlowNodeDto>> categoryChildren = new HashMap<>();
        List<FlowLinkDto> links2to3 = new ArrayList<>();

        for (Map.Entry<String, List<FlowNodeDto>> entry : groupChildren.entrySet()) {
            String groupKey = entry.getKey();
            ActivityCategory cat = groupCategories.get(groupKey);
            String grpName = groupNames.get(groupKey);
            List<FlowNodeDto> children = new ArrayList<>(entry.getValue());
            children.sort(nodeOrder);

            BigDecimal grpKg = BigDecimal.ZERO;
            for (FlowNodeDto child : children) {
                grpKg = grpKg.add(child.kg());
            }
            grpKg = grpKg.setScale(4, RoundingMode.HALF_UP);

            String grpId = "grp:" + cat.name() + ":" + slug(grpName);
            groupNodeIds.put(groupKey, grpId);
            FlowNodeDto grpNode = new FlowNodeDto(
                grpId,
                2,
                "GROUP",
                grpName,
                grpName,
                grpName,
                null,
                null,
                grpKg,
                computeShare(grpKg, totalKg)
            );
            level2.add(grpNode);
            categoryChildren.computeIfAbsent(cat, k -> new ArrayList<>()).add(grpNode);

            for (FlowNodeDto child : children) {
                links2to3.add(new FlowLinkDto(grpId, child.id(), child.kg()));
            }
        }
        level2.sort(nodeOrder);

        // Level 1: Category nodes built strictly from their Level 2 children
        List<FlowNodeDto> level1 = new ArrayList<>();
        List<FlowLinkDto> links1to2 = new ArrayList<>();

        for (Map.Entry<ActivityCategory, List<FlowNodeDto>> entry : categoryChildren.entrySet()) {
            ActivityCategory cat = entry.getKey();
            List<FlowNodeDto> children = new ArrayList<>(entry.getValue());
            children.sort(nodeOrder);

            BigDecimal catKg = BigDecimal.ZERO;
            for (FlowNodeDto child : children) {
                catKg = catKg.add(child.kg());
            }
            catKg = catKg.setScale(4, RoundingMode.HALF_UP);

            String catId = "cat:" + cat.name();
            FlowNodeDto catNode = new FlowNodeDto(
                catId,
                1,
                "CATEGORY",
                cat.name(),
                cat.name(),
                cat.name(),
                null,
                null,
                catKg,
                computeShare(catKg, totalKg)
            );
            level1.add(catNode);

            for (FlowNodeDto child : children) {
                links1to2.add(new FlowLinkDto(catId, child.id(), child.kg()));
            }
        }
        level1.sort(nodeOrder);

        // Level 0: Total node built strictly from Level 1 categories
        BigDecimal rootKg = BigDecimal.ZERO;
        List<FlowLinkDto> links0to1 = new ArrayList<>();
        for (FlowNodeDto catNode : level1) {
            rootKg = rootKg.add(catNode.kg());
            links0to1.add(new FlowLinkDto("total", catNode.id(), catNode.kg()));
        }
        rootKg = rootKg.setScale(4, RoundingMode.HALF_UP);

        FlowNodeDto totalNode = new FlowNodeDto(
            "total",
            0,
            "TOTAL",
            "TOTAL",
            "Total",
            "Total",
            null,
            null,
            rootKg,
            new BigDecimal("100.00")
        );

        List<FlowNodeDto> nodes = new ArrayList<>(1 + level1.size() + level2.size() + level3.size());
        nodes.add(totalNode);
        nodes.addAll(level1);
        nodes.addAll(level2);
        nodes.addAll(level3);

        List<FlowLinkDto> links = new ArrayList<>(links0to1.size() + links1to2.size() + links2to3.size());
        links.addAll(links0to1);
        links.addAll(links1to2);
        links.addAll(links2to3);

        return new FlowResponse(true, null, rootKg, nodes, links);
    }

    private static FlowResponse emptyResponse() {
        return new FlowResponse(
            false,
            "NO_ACTIVITY_IN_RANGE",
            BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP),
            List.of(),
            List.of()
        );
    }

    private static BigDecimal computeShare(BigDecimal kg, BigDecimal totalKg) {
        if (totalKg == null || totalKg.compareTo(BigDecimal.ZERO) <= 0) {
            return BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        }
        return kg.multiply(HUNDRED).divide(totalKg, 2, RoundingMode.HALF_UP);
    }

    private static String slug(String text) {
        return text.trim().toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "_");
    }
}
