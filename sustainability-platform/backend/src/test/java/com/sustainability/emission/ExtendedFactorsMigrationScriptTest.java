package com.sustainability.emission;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.assertj.core.api.Assertions.assertThat;

public class ExtendedFactorsMigrationScriptTest {

    private static final Path V8_PATH = Paths.get(
        "src", "main", "resources", "db", "migration", "V8__extend_shopping_and_food_types.sql"
    );

    @Test
    @DisplayName("V8 migration script exists and has zero forbidden dashes")
    void v8ScriptExistsAndHasNoForbiddenDashes() throws IOException {
        assertThat(Files.exists(V8_PATH)).isTrue();
        String sql = Files.readString(V8_PATH);

        assertThat(sql).doesNotContain("\u2014"); // em-dash
        assertThat(sql).doesNotContain("\u2013"); // en-dash
        assertThat(sql).doesNotMatch(Pattern.compile(".*\\s-\\s.*")); // spaced hyphen
    }

    @Test
    @DisplayName("V8 script contains safe data fix for historical diet_type values")
    void v8ContainsSafeDataFixForDietType() throws IOException {
        String sql = Files.readString(V8_PATH);
        assertThat(sql).contains("UPDATE user_preferences");
        assertThat(sql).contains("SET diet_type = 'NO_PREFERENCE'");
        assertThat(sql).contains("WHERE diet_type NOT IN ('VEGETARIAN', 'VEGAN', 'EGGETARIAN', 'JAIN', 'PESCATARIAN', 'NON_VEGETARIAN', 'NO_PREFERENCE');");
    }

    @Test
    @DisplayName("V8 script inserts exactly 102 emission factors with valid citations and currency pairs")
    void v8InsertsExpectedFactorsWithValidCitations() throws IOException {
        String sql = Files.readString(V8_PATH);

        // Pattern to parse INSERT statements
        Pattern insertPattern = Pattern.compile(
            "VALUES\\s*\\('(?<category>[^']+)',\\s*'(?<type>[^']+)',\\s*'(?<displayName>[^']+)',\\s*'(?<unit>[^']+)',\\s*(?<factor>[0-9.]+),\\s*(?<maxQuantity>[0-9.]+),\\s*'(?<sourceName>[^']+)',\\s*'(?<sourceYear>[^']+)',\\s*'(?<sourceUrl>[^']+)',\\s*(?<verified>true|false),\\s*(?<active>true|false),\\s*'(?<modeGroup>[^']+)',\\s*(?<sortOrder>[0-9]+)\\);",
            Pattern.CASE_INSENSITIVE
        );

        Matcher matcher = insertPattern.matcher(sql);
        int totalRows = 0;
        int shoppingRows = 0;
        int foodRows = 0;
        int verifiedRows = 0;
        int todoRows = 0;

        Map<String, Set<String>> shoppingUnitsByType = new HashMap<>();
        Set<String> uniqueKeys = new HashSet<>();

        while (matcher.find()) {
            totalRows++;
            String category = matcher.group("category");
            String activityType = matcher.group("type");
            String displayName = matcher.group("displayName");
            String unit = matcher.group("unit");
            double factor = Double.parseDouble(matcher.group("factor"));
            double maxQuantity = Double.parseDouble(matcher.group("maxQuantity"));
            String sourceName = matcher.group("sourceName");
            String sourceYear = matcher.group("sourceYear");
            String sourceUrl = matcher.group("sourceUrl");
            boolean verified = Boolean.parseBoolean(matcher.group("verified"));
            boolean active = Boolean.parseBoolean(matcher.group("active"));
            String modeGroup = matcher.group("modeGroup");
            int sortOrder = Integer.parseInt(matcher.group("sortOrder"));

            // Unique constraint on (activity_type, unit)
            String key = activityType + "::" + unit;
            assertThat(uniqueKeys).as("Duplicate (activity_type, unit) found: " + key).doesNotContain(key);
            uniqueKeys.add(key);

            assertThat(displayName).isNotBlank();
            assertThat(maxQuantity).isGreaterThan(0.0);
            assertThat(modeGroup).isNotBlank();
            assertThat(sortOrder).isGreaterThanOrEqualTo(0);

            if ("SHOPPING".equalsIgnoreCase(category)) {
                shoppingRows++;
                shoppingUnitsByType.computeIfAbsent(activityType, k -> new HashSet<>()).add(unit);
            } else if ("FOOD".equalsIgnoreCase(category)) {
                foodRows++;
            }

            if (verified) {
                verifiedRows++;
                assertThat(factor).as("Verified factor must be greater than zero: " + activityType).isGreaterThan(0.0);
                assertThat(active).as("Verified factor should be active: " + activityType).isTrue();
                assertThat(sourceName).as("Verified factor needs published source: " + activityType).doesNotContain("TODO");
                assertThat(sourceYear).isNotBlank();
                assertThat(sourceUrl).as("Source URL must start with http or https: " + activityType).startsWith("http");
            } else {
                todoRows++;
                assertThat(factor).as("Unverified factor must be zero: " + activityType).isEqualTo(0.0);
                assertThat(active).as("Unverified factor must be inactive: " + activityType).isFalse();
            }
        }

        assertThat(totalRows).isEqualTo(102);
        assertThat(shoppingRows).isEqualTo(46); // 23 types * 2 currencies
        assertThat(foodRows).isEqualTo(56);
        assertThat(verifiedRows).isEqualTo(14); // 14 real published lifecycle factors
        assertThat(todoRows).isEqualTo(88); // 46 shopping TODOs + 42 food TODOs

        // Every shopping type has both INR and USD rows
        assertThat(shoppingUnitsByType).hasSize(23);
        shoppingUnitsByType.forEach((type, units) -> {
            assertThat(units).as("Shopping type " + type + " must have both INR and USD rows")
                .containsExactlyInAnyOrder("INR", "USD");
        });
    }
}

