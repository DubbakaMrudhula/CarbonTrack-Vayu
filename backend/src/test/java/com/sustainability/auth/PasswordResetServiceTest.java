package com.sustainability.auth;

import com.sustainability.auth.dto.ForgotPasswordRequest;
import com.sustainability.auth.dto.ForgotPasswordResponse;
import com.sustainability.auth.dto.ResetPasswordRequest;
import com.sustainability.auth.entity.PasswordResetToken;
import com.sustainability.auth.repository.PasswordResetTokenRepository;
import com.sustainability.auth.service.PasswordResetEmailSender;
import com.sustainability.auth.service.PasswordResetService;
import com.sustainability.config.AppProperties;
import com.sustainability.exception.EmailDeliveryException;
import com.sustainability.user.entity.Role;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.Instant;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
public class PasswordResetServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordResetTokenRepository tokenRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private PasswordResetEmailSender emailSender;

    private AppProperties appProperties;
    private PasswordResetService passwordResetService;

    @BeforeEach
    void setUp() {
        appProperties = new AppProperties();
        appProperties.getPasswordReset().setExpirationMinutes(15);
        appProperties.getPasswordReset().setFrontendUrl("http://localhost:5173");
        appProperties.getPasswordReset().setDevPreview(false);
        appProperties.getPasswordReset().setSmtpHost("smtp.gmail.com");
        appProperties.getPasswordReset().setSmtpPort(587);
        appProperties.getPasswordReset().setSmtpUsername("mailer@gmail.com");
        appProperties.getPasswordReset().setSmtpPassword("app-password");

        passwordResetService = new PasswordResetService(
            userRepository,
            tokenRepository,
            passwordEncoder,
            appProperties,
            emailSender
        );
    }

    @Test
    @DisplayName("requestPasswordReset throws EmailDeliveryException when neither SMTP nor devPreview is configured")
    void throwsWhenSmtpAndDevPreviewUnconfigured() {
        when(emailSender.isSmtpConfigured(any())).thenReturn(false);
        appProperties.getPasswordReset().setDevPreview(false);

        assertThatThrownBy(() ->
            passwordResetService.requestPasswordReset(new ForgotPasswordRequest("asha@vayu.test"))
        )
            .isInstanceOf(EmailDeliveryException.class)
            .hasMessageContaining("SMTP");
    }

    @Test
    @DisplayName("requestPasswordReset returns neutral response without sending email when email is unknown")
    void unknownEmailReturnsNeutralResponse() {
        when(emailSender.isSmtpConfigured(any())).thenReturn(true);
        when(userRepository.findByEmail("missing@vayu.test")).thenReturn(Optional.empty());

        ForgotPasswordResponse response = passwordResetService.requestPasswordReset(
            new ForgotPasswordRequest("missing@vayu.test")
        );

        assertThat(response.getMessage()).contains("password reset link");
        assertThat(response.getResetUrl()).isNull();
        verify(tokenRepository, never()).save(any(PasswordResetToken.class));
        verify(emailSender, never()).sendResetEmail(any(), any(), any(), any(), anyLong());
    }

    @Test
    @DisplayName("requestPasswordReset hashes token, sends SMTP email, and hides resetUrl unless devPreview is enabled")
    void createsHashedTokenAndSendsSmtpEmail() {
        User user = User.builder()
            .id(1L)
            .name("Asha Sharma")
            .email("asha@vayu.test")
            .enabled(true)
            .build();

        when(emailSender.isSmtpConfigured(any())).thenReturn(true);
        when(userRepository.findByEmail("asha@vayu.test")).thenReturn(Optional.of(user));
        when(tokenRepository.save(any(PasswordResetToken.class))).thenAnswer(inv -> inv.getArgument(0));

        ForgotPasswordResponse response = passwordResetService.requestPasswordReset(
            new ForgotPasswordRequest("  ASHA@VAYU.TEST  ")
        );

        assertThat(response.getResetUrl()).isNull();

        ArgumentCaptor<String> urlCaptor = ArgumentCaptor.forClass(String.class);
        verify(emailSender).sendResetEmail(any(), eq("asha@vayu.test"), eq("Asha Sharma"), urlCaptor.capture(), eq(15L));
        assertThat(urlCaptor.getValue()).startsWith("http://localhost:5173/reset-password?token=");

        ArgumentCaptor<PasswordResetToken> tokenCaptor = ArgumentCaptor.forClass(PasswordResetToken.class);
        verify(tokenRepository).save(tokenCaptor.capture());
        String savedHash = tokenCaptor.getValue().getTokenHash();
        assertThat(savedHash).hasSize(64);
        assertThat(urlCaptor.getValue()).doesNotContain(savedHash);
    }

    @Test
    @DisplayName("resetPassword updates hash, upgrades GOOGLE provider to LOCAL,GOOGLE, and marks token used")
    void resetPasswordSucceedsAndMarksTokenUsed() {
        User googleUser = User.builder()
            .id(5L)
            .name("Google User")
            .email("google@vayu.test")
            .passwordHash(null)
            .authProvider("GOOGLE")
            .role(Role.USER)
            .enabled(true)
            .build();

        PasswordResetToken stored = PasswordResetToken.builder()
            .id(11L)
            .user(googleUser)
            .tokenHash("ignored-in-mock")
            .expiresAt(Instant.now().plusSeconds(600))
            .usedAt(null)
            .build();

        when(tokenRepository.findByTokenHash(any())).thenReturn(Optional.of(stored));
        when(passwordEncoder.encode("NewSecurePass123")).thenReturn("$2a$10$encodedNew");

        passwordResetService.resetPassword(new ResetPasswordRequest("raw-token", "NewSecurePass123"));

        assertThat(googleUser.getPasswordHash()).isEqualTo("$2a$10$encodedNew");
        assertThat(googleUser.getAuthProvider()).isEqualTo("LOCAL,GOOGLE");
        assertThat(stored.getUsedAt()).isNotNull();
        verify(userRepository).save(googleUser);
        verify(tokenRepository).save(stored);
    }

    @Test
    @DisplayName("resetPassword rejects expired or already used tokens")
    void resetPasswordRejectsExpiredToken() {
        User user = User.builder().id(1L).email("asha@vayu.test").enabled(true).build();
        PasswordResetToken expired = PasswordResetToken.builder()
            .id(12L)
            .user(user)
            .tokenHash("hash")
            .expiresAt(Instant.now().minusSeconds(60))
            .usedAt(null)
            .build();

        when(tokenRepository.findByTokenHash(any())).thenReturn(Optional.of(expired));

        assertThatThrownBy(() ->
            passwordResetService.resetPassword(new ResetPasswordRequest("raw-token", "NewSecurePass123"))
        )
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("invalid or has expired");
    }

    @Test
    @DisplayName("PasswordResetEmailSender checks SMTP credentials cleanly")
    void emailSenderValidatesSmtpConfig() {
        PasswordResetEmailSender realSender = new PasswordResetEmailSender();
        AppProperties.PasswordReset gmailMissingPass = new AppProperties.PasswordReset();
        gmailMissingPass.setSmtpHost("smtp.gmail.com");
        gmailMissingPass.setSmtpUsername("user@gmail.com");
        gmailMissingPass.setSmtpPassword("");

        assertThat(realSender.isSmtpConfigured(gmailMissingPass)).isFalse();

        gmailMissingPass.setSmtpPassword("abcdefghijklmnop");
        assertThat(realSender.isSmtpConfigured(gmailMissingPass)).isTrue();
    }
}
