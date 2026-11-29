package com.sustainability.admin.service;

import com.sustainability.config.AppProperties;
import com.sustainability.user.entity.Role;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.Instant;
import java.util.Optional;

@Component
public class AdminBootstrapRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminBootstrapRunner.class);
    private static final int MIN_ADMIN_PASSWORD_LENGTH = 12;

    private final AppProperties appProperties;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public AdminBootstrapRunner(
        AppProperties appProperties,
        UserRepository userRepository,
        PasswordEncoder passwordEncoder
    ) {
        this.appProperties = appProperties;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        AppProperties.Admin adminProps = appProperties.getAdmin();
        if (adminProps == null) {
            return;
        }

        String rawEmail = adminProps.getEmail();
        String rawPassword = adminProps.getPassword();
        String rawName = adminProps.getName();

        if (!StringUtils.hasText(rawEmail) || !StringUtils.hasText(rawPassword) || !StringUtils.hasText(rawName)) {
            return;
        }

        String normalizedEmail = rawEmail.toLowerCase().trim();
        Optional<User> existing = userRepository.findByEmail(normalizedEmail);

        if (existing.isPresent()) {
            User existingUser = existing.get();
            if (existingUser.getRole() == Role.USER) {
                log.warn("Admin bootstrap skipped: email {} already exists as a USER account", normalizedEmail);
            }
            return;
        }

        if (rawPassword.length() < MIN_ADMIN_PASSWORD_LENGTH) {
            log.error(
                "Admin bootstrap refused for {}: password must be at least {} characters long",
                normalizedEmail,
                MIN_ADMIN_PASSWORD_LENGTH
            );
            return;
        }

        User admin = User.builder()
            .name(rawName.trim())
            .email(normalizedEmail)
            .passwordHash(passwordEncoder.encode(rawPassword))
            .role(Role.ADMIN)
            .enabled(true)
            .termsAcceptedAt(Instant.now())
            .build();

        userRepository.save(admin);
        log.info("Bootstrapped initial ADMIN account for {}", normalizedEmail);
    }
}

