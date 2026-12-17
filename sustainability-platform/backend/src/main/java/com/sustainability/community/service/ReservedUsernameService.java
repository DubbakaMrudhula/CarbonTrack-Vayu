package com.sustainability.community.service;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Locale;

@Service
public class ReservedUsernameService {

    private final List<String> normalizedWords;

    @Autowired
    public ReservedUsernameService() {
        this.normalizedWords = loadFromClasspath();
    }

    public ReservedUsernameService(List<String> words) {
        this.normalizedWords = words.stream()
            .map(ReservedUsernameService::normalize)
            .filter(w -> !w.isEmpty())
            .toList();
    }

    public static String normalize(String input) {
        if (input == null) {
            return "";
        }
        return input.trim()
            .toLowerCase(Locale.ROOT)
            .replace("-", "")
            .replace("_", "");
    }

    public boolean containsReservedWord(String username) {
        String norm = normalize(username);
        if (norm.isEmpty()) {
            return false;
        }
        return normalizedWords.stream().anyMatch(norm::contains);
    }

    private List<String> loadFromClasspath() {
        ClassPathResource resource = new ClassPathResource("reserved-usernames.txt");
        if (!resource.exists()) {
            return List.of("admin", "administrator", "vayu", "support", "root", "system", "moderator", "official", "staff", "help", "null", "undefined");
        }
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(resource.getInputStream(), StandardCharsets.UTF_8))) {
            return reader.lines()
                .map(String::trim)
                .filter(line -> !line.isEmpty() && !line.startsWith("#"))
                .map(ReservedUsernameService::normalize)
                .filter(w -> !w.isEmpty())
                .toList();
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to load reserved-usernames.txt", ex);
        }
    }
}
