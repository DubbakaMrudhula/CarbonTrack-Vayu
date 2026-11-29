package com.sustainability.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

import java.util.List;

@Configuration
@ConfigurationProperties(prefix = "app")
@Getter
@Setter
public class AppProperties {

    private Cors cors = new Cors();
    private Jwt jwt = new Jwt();
    private Google google = new Google();
    private PasswordReset passwordReset = new PasswordReset();
    private Admin admin = new Admin();
    private Cache cache = new Cache();
    private Gemini gemini = new Gemini();
    private String timezone = "Asia/Kolkata";
    private Routines routines = new Routines();
    private Notes notes = new Notes();
    private Community community = new Community();
    private Leaderboard leaderboard = new Leaderboard();
    private Org org = new Org();

    @Getter
    @Setter
    public static class Community {
        private int usernameCooldownDays = 30;
        private int minCohort = 10;
    }

    @Getter
    @Setter
    public static class Leaderboard {
        private double minCoverage = 0.5;
        private int minCategories = 2;
        private int minParticipants = 10;
        private int topSize = 50;
        private double strengthRatio = 0.8;
    }

    @Getter
    @Setter
    public static class Org {
        private int consentVersion = 1;
        private int minSharing = 3;
    }

    @Getter
    @Setter
    public static class Routines {
        private int maxPerUser = 20;
        private String autoLogCron = "0 50 23 * * *";
        private boolean runOnStartup = false;
    }

    @Getter
    @Setter
    public static class Notes {
        private double minAverageKg = 1.0;
        private double highRatio = 1.5;
        private double lowRatio = 0.6;
    }

    @Getter
    @Setter
    public static class Gemini {
        private String apiKey = "";
        private String model = "gemini-flash-lite-latest";
        private String baseUrl = "https://generativelanguage.googleapis.com/v1beta";
        private int timeoutMs = 30000;
    }

    @Getter
    @Setter
    public static class Cache {
        private boolean enabled = true;
        private int ttlMinutes = 10;
        private String keyPrefix = "vayu:";
    }

    @Getter
    @Setter
    public static class Cors {
        private List<String> allowedOrigins = List.of("http://localhost:5173");
    }

    @Getter
    @Setter
    public static class Jwt {
        private String secret = "development_only_secret_key_must_be_at_least_256_bits_long_for_vayu_carbon_platform_2026";
        private long expirationMs = 3600000;
    }

    @Getter
    @Setter
    public static class Admin {
        private String email = "";
        private String password = "";
        private String name = "";
    }

    @Getter
    @Setter
    public static class Google {
        private String clientId = "";
    }

    @Getter
    @Setter
    public static class PasswordReset {
        private long expirationMinutes = 15;
        private String frontendUrl = "http://localhost:5173";
        private boolean devPreview = false;
        private String smtpHost = "";
        private int smtpPort = 587;
        private String smtpUsername = "";
        private String smtpPassword = "";
        private String fromEmail = "no-reply@vayu.local";
    }
}
