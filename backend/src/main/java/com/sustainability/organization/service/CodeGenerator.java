package com.sustainability.organization.service;

import org.springframework.stereotype.Component;

import java.security.SecureRandom;

@Component
public class CodeGenerator {

    private static final String UPPER_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final String LOWER_ALPHABET = "abcdefghjklmnpqrstuvwxyz23456789";
    private final SecureRandom secureRandom = new SecureRandom();

    public String randomInviteCode(int length) {
        StringBuilder sb = new StringBuilder(length);
        for (int i = 0; i < length; i++) {
            sb.append(UPPER_ALPHABET.charAt(secureRandom.nextInt(UPPER_ALPHABET.length())));
        }
        return sb.toString();
    }

    public String randomResetUsernameSuffix(int length) {
        StringBuilder sb = new StringBuilder(length);
        for (int i = 0; i < length; i++) {
            sb.append(LOWER_ALPHABET.charAt(secureRandom.nextInt(LOWER_ALPHABET.length())));
        }
        return sb.toString();
    }
}
