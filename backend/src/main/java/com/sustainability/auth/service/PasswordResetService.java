package com.sustainability.auth.service;

import com.sustainability.auth.dto.ForgotPasswordRequest;
import com.sustainability.auth.dto.ForgotPasswordResponse;
import com.sustainability.auth.dto.ResetPasswordRequest;
import com.sustainability.auth.entity.PasswordResetToken;
import com.sustainability.auth.repository.PasswordResetTokenRepository;
import com.sustainability.config.AppProperties;
import com.sustainability.exception.EmailDeliveryException;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.HexFormat;

@Service
public class PasswordResetService {

    private static final Logger log = LoggerFactory.getLogger(PasswordResetService.class);
    private static final String NEUTRAL_MESSAGE =
        "If an account exists for that email address, a password reset link has been sent to your email.";

    private final UserRepository userRepository;
    private final PasswordResetTokenRepository tokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final AppProperties appProperties;
    private final PasswordResetEmailSender emailSender;
    private final SecureRandom secureRandom = new SecureRandom();

    public PasswordResetService(
        UserRepository userRepository,
        PasswordResetTokenRepository tokenRepository,
        PasswordEncoder passwordEncoder,
        AppProperties appProperties,
        PasswordResetEmailSender emailSender
    ) {
        this.userRepository = userRepository;
        this.tokenRepository = tokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.appProperties = appProperties;
        this.emailSender = emailSender;
    }

    @Transactional
    public ForgotPasswordResponse requestPasswordReset(ForgotPasswordRequest request) {
        AppProperties.PasswordReset config = appProperties.getPasswordReset() != null
            ? appProperties.getPasswordReset()
            : new AppProperties.PasswordReset();
        long expirationMinutes = Math.max(5, config.getExpirationMinutes());
        boolean smtpReady = emailSender.isSmtpConfigured(config);

        if (!config.isDevPreview() && !smtpReady) {
            throw new EmailDeliveryException(
                "SMTP email delivery is not configured yet. Set SMTP_HOST, SMTP_USERNAME, and SMTP_PASSWORD in .env."
            );
        }

        String normalizedEmail = request.getEmail().toLowerCase().trim();
        User user = userRepository.findByEmail(normalizedEmail).orElse(null);

        if (user == null || !user.isEnabled()) {
            return ForgotPasswordResponse.builder()
                .message(NEUTRAL_MESSAGE)
                .resetUrl(null)
                .expiresInMinutes(expirationMinutes)
                .build();
        }

        Instant now = Instant.now();
        tokenRepository.invalidateActiveTokensForUser(user.getId(), now);

        String rawToken = generateRawToken();
        String tokenHash = sha256Hex(rawToken);

        PasswordResetToken resetToken = PasswordResetToken.builder()
            .user(user)
            .tokenHash(tokenHash)
            .expiresAt(now.plus(expirationMinutes, ChronoUnit.MINUTES))
            .createdAt(now)
            .build();
        tokenRepository.save(resetToken);

        String baseUrl = StringUtils.hasText(config.getFrontendUrl())
            ? config.getFrontendUrl().replaceAll("/+$", "")
            : "http://localhost:5173";
        String resetUrl = baseUrl + "/reset-password?token=" + URLEncoder.encode(rawToken, StandardCharsets.UTF_8);

        if (smtpReady) {
            emailSender.sendResetEmail(config, user.getEmail(), user.getName(), resetUrl, expirationMinutes);
        } else if (config.isDevPreview()) {
            log.info("Password reset requested for {} (SMTP not configured). Dev reset URL: {}", user.getEmail(), resetUrl);
        }

        return ForgotPasswordResponse.builder()
            .message(NEUTRAL_MESSAGE)
            .resetUrl(config.isDevPreview() ? resetUrl : null)
            .expiresInMinutes(expirationMinutes)
            .build();
    }

    @Transactional(readOnly = true)
    public void validateResetToken(String rawToken) {
        resolveValidToken(rawToken);
    }

    @Transactional
    public void resetPassword(ResetPasswordRequest request) {
        PasswordResetToken resetToken = resolveValidToken(request.getToken());
        User user = resetToken.getUser();

        if (!user.isEnabled()) {
            throw new IllegalArgumentException("This account is disabled. Contact the administrator.");
        }

        user.setPasswordHash(passwordEncoder.encode(request.getNewPassword()));
        if ("GOOGLE".equalsIgnoreCase(user.getAuthProvider())) {
            user.setAuthProvider("LOCAL,GOOGLE");
        } else if (!StringUtils.hasText(user.getAuthProvider())) {
            user.setAuthProvider("LOCAL");
        }
        userRepository.save(user);

        Instant now = Instant.now();
        resetToken.setUsedAt(now);
        tokenRepository.save(resetToken);
        tokenRepository.invalidateActiveTokensForUser(user.getId(), now);
    }

    private PasswordResetToken resolveValidToken(String rawToken) {
        if (!StringUtils.hasText(rawToken)) {
            throw new IllegalArgumentException("Reset link is invalid or has expired. Please request a new one.");
        }
        String tokenHash = sha256Hex(rawToken.trim());
        PasswordResetToken resetToken = tokenRepository.findByTokenHash(tokenHash)
            .orElseThrow(() -> new IllegalArgumentException(
                "Reset link is invalid or has expired. Please request a new one."
            ));

        if (resetToken.getUsedAt() != null || !resetToken.getExpiresAt().isAfter(Instant.now())) {
            throw new IllegalArgumentException("Reset link is invalid or has expired. Please request a new one.");
        }
        if (!resetToken.getUser().isEnabled()) {
            throw new IllegalArgumentException("This account is disabled. Contact the administrator.");
        }
        return resetToken;
    }

    private String generateRawToken() {
        byte[] bytes = new byte[32];
        secureRandom.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    static String sha256Hex(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hashed = digest.digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hashed);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 algorithm unavailable", ex);
        }
    }
}
