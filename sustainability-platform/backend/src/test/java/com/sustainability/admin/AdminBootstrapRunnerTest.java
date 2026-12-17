package com.sustainability.admin;

import com.sustainability.admin.service.AdminBootstrapRunner;
import com.sustainability.config.AppProperties;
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
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.Instant;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
public class AdminBootstrapRunnerTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    private AppProperties appProperties;
    private AdminBootstrapRunner runner;

    @BeforeEach
    void setUp() {
        appProperties = new AppProperties();
        runner = new AdminBootstrapRunner(appProperties, userRepository, passwordEncoder);
    }

    @Test
    @DisplayName("Bootstrap skips when any admin property is blank")
    void skipsWhenPropertiesMissing() {
        appProperties.getAdmin().setEmail("admin@vayu.test");
        appProperties.getAdmin().setPassword("");
        appProperties.getAdmin().setName("Admin User");

        runner.run(new DefaultApplicationArguments());

        verify(userRepository, never()).findByEmail(any());
        verify(userRepository, never()).save(any());
    }

    @Test
    @DisplayName("Bootstrap creates ADMIN once with BCrypt hash and termsAcceptedAt")
    void createsAdminWhenConfiguredAndAbsent() {
        appProperties.getAdmin().setEmail("  ADMIN@Vayu.Test ");
        appProperties.getAdmin().setPassword("StrongAdminPass123!");
        appProperties.getAdmin().setName("Vayu Admin");

        when(userRepository.findByEmail("admin@vayu.test")).thenReturn(Optional.empty());
        when(passwordEncoder.encode("StrongAdminPass123!")).thenReturn("$2a$10$encodedAdminHash");

        runner.run(new DefaultApplicationArguments());

        ArgumentCaptor<User> captor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(captor.capture());
        User saved = captor.getValue();
        assertThat(saved.getEmail()).isEqualTo("admin@vayu.test");
        assertThat(saved.getName()).isEqualTo("Vayu Admin");
        assertThat(saved.getRole()).isEqualTo(Role.ADMIN);
        assertThat(saved.isEnabled()).isTrue();
        assertThat(saved.getPasswordHash()).isEqualTo("$2a$10$encodedAdminHash");
        assertThat(saved.getTermsAcceptedAt()).isNotNull();
        assertThat(saved.getPreference()).isNull();
    }

    @Test
    @DisplayName("Bootstrap is idempotent when ADMIN already exists")
    void idempotentWhenAdminExists() {
        appProperties.getAdmin().setEmail("admin@vayu.test");
        appProperties.getAdmin().setPassword("StrongAdminPass123!");
        appProperties.getAdmin().setName("Vayu Admin");

        User existingAdmin = User.builder()
            .id(1L)
            .email("admin@vayu.test")
            .name("Vayu Admin")
            .role(Role.ADMIN)
            .enabled(true)
            .termsAcceptedAt(Instant.now())
            .build();

        when(userRepository.findByEmail("admin@vayu.test")).thenReturn(Optional.of(existingAdmin));

        runner.run(new DefaultApplicationArguments());

        verify(userRepository, never()).save(any());
    }

    @Test
    @DisplayName("Bootstrap refuses password shorter than 12 characters")
    void refusesShortPassword() {
        appProperties.getAdmin().setEmail("admin@vayu.test");
        appProperties.getAdmin().setPassword("ShortPass1");
        appProperties.getAdmin().setName("Vayu Admin");

        when(userRepository.findByEmail("admin@vayu.test")).thenReturn(Optional.empty());

        runner.run(new DefaultApplicationArguments());

        verify(userRepository, never()).save(any());
        verify(passwordEncoder, never()).encode(any());
    }

    @Test
    @DisplayName("Bootstrap does not touch an existing USER account with the same email")
    void doesNotModifyExistingUser() {
        appProperties.getAdmin().setEmail("user@vayu.test");
        appProperties.getAdmin().setPassword("StrongAdminPass123!");
        appProperties.getAdmin().setName("Vayu Admin");

        User existingUser = User.builder()
            .id(5L)
            .email("user@vayu.test")
            .name("Regular User")
            .role(Role.USER)
            .enabled(true)
            .termsAcceptedAt(Instant.now())
            .build();

        when(userRepository.findByEmail("user@vayu.test")).thenReturn(Optional.of(existingUser));

        runner.run(new DefaultApplicationArguments());

        verify(userRepository, never()).save(any());
        assertThat(existingUser.getRole()).isEqualTo(Role.USER);
    }
}

