package com.sustainability.auth.service;

import com.sustainability.auth.dto.AuthProvidersResponse;
import com.sustainability.auth.dto.AuthResponse;
import com.sustainability.auth.dto.GoogleAuthRequest;
import com.sustainability.auth.dto.LoginRequest;
import com.sustainability.auth.dto.RegisterRequest;
import com.sustainability.auth.dto.UserSummaryDto;
import com.sustainability.auth.security.JwtService;
import com.sustainability.community.repository.CommunityProfileRepository;
import com.sustainability.community.service.CommunityService;
import com.sustainability.config.AppProperties;
import com.sustainability.exception.DuplicateEmailException;
import com.sustainability.user.entity.Role;
import com.sustainability.user.entity.User;
import com.sustainability.user.entity.UserPreference;
import com.sustainability.user.repository.UserPreferenceRepository;
import com.sustainability.user.repository.UserRepository;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.Instant;
import java.util.Optional;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final UserPreferenceRepository userPreferenceRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final GoogleTokenVerifier googleTokenVerifier;
    private final AppProperties appProperties;
    private final ObjectProvider<CommunityProfileRepository> communityProfileRepositoryProvider;

    public AuthService(
        UserRepository userRepository,
        UserPreferenceRepository userPreferenceRepository,
        PasswordEncoder passwordEncoder,
        JwtService jwtService,
        GoogleTokenVerifier googleTokenVerifier,
        AppProperties appProperties,
        ObjectProvider<CommunityProfileRepository> communityProfileRepositoryProvider
    ) {
        this.userRepository = userRepository;
        this.userPreferenceRepository = userPreferenceRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.googleTokenVerifier = googleTokenVerifier;
        this.appProperties = appProperties;
        this.communityProfileRepositoryProvider = communityProfileRepositoryProvider;
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String normalizedEmail = request.getEmail().toLowerCase().trim();

        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new DuplicateEmailException("Email is already registered: " + normalizedEmail);
        }

        User user = User.builder()
            .name(request.getName().trim())
            .email(normalizedEmail)
            .passwordHash(passwordEncoder.encode(request.getPassword()))
            .role(Role.USER)
            .enabled(true)
            .termsAcceptedAt(Instant.now())
            .build();

        User savedUser = userRepository.save(user);

        UserPreference preferences = UserPreference.builder()
            .user(savedUser)
            .country("India")
            .region(null)
            .currency("INR")
            .dietType("VEGETARIAN")
            .primaryTransport("METRO")
            .householdSize(1)
            .focusCategories("TRANSPORTATION,ELECTRICITY")
            .weeklyTargetKg(null)
            .build();

        userPreferenceRepository.save(preferences);
        savedUser.setPreference(preferences);
        ensureDefaultCommunityProfile(savedUser);

        String token = jwtService.generateToken(savedUser.getEmail(), savedUser.getRole());
        Instant expiresAt = jwtService.extractExpiration(token);

        UserSummaryDto userSummary = UserSummaryDto.builder()
            .id(savedUser.getId())
            .name(savedUser.getName())
            .email(savedUser.getEmail())
            .role(savedUser.getRole())
            .build();

        return AuthResponse.builder()
            .token(token)
            .expiresAt(expiresAt)
            .user(userSummary)
            .build();
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        String normalizedEmail = request.getEmail().toLowerCase().trim();

        User user = userRepository.findByEmail(normalizedEmail)
            .orElseThrow(() -> new BadCredentialsException("Invalid email or password"));

        if (user.getPasswordHash() == null) {
            throw new BadCredentialsException("This account uses Google Sign-In. Please click Continue with Google.");
        }

        if (!passwordEncoder.matches(request.getPassword(), user.getPasswordHash())) {
            throw new BadCredentialsException("Invalid email or password");
        }

        if (!user.isEnabled()) {
            throw new DisabledException("This account is disabled. Contact the administrator.");
        }

        return buildAuthResponse(user);
    }

    @Transactional(readOnly = true)
    public AuthProvidersResponse getProviders() {
        String clientId = appProperties.getGoogle() != null ? appProperties.getGoogle().getClientId() : "";
        boolean enabled = StringUtils.hasText(clientId);
        return AuthProvidersResponse.builder()
            .googleEnabled(enabled)
            .googleClientId(enabled ? clientId.trim() : "")
            .build();
    }

    @Transactional
    public AuthResponse authenticateWithGoogle(GoogleAuthRequest request) {
        if (request == null) {
            throw new IllegalArgumentException("Google authentication request is required.");
        }

        GoogleTokenVerifier.GoogleUserInfo googleUser =
            googleTokenVerifier.verify(request.getIdToken(), request.getAccessToken());

        if (!googleUser.emailVerified() || !StringUtils.hasText(googleUser.email())) {
            throw new BadCredentialsException("Google account email could not be verified.");
        }

        String normalizedEmail = googleUser.email().toLowerCase().trim();

        Optional<User> existing = userRepository.findByGoogleSubject(googleUser.subject());
        if (existing.isEmpty()) {
            existing = userRepository.findByEmail(normalizedEmail);
        }

        User user;
        if (existing.isPresent()) {
            user = existing.get();
            if (!user.isEnabled()) {
                throw new DisabledException("This account is disabled. Contact the administrator.");
            }
            if (StringUtils.hasText(user.getGoogleSubject())
                && !user.getGoogleSubject().equals(googleUser.subject())) {
                throw new BadCredentialsException("This email is linked to a different Google account.");
            }
            if (!StringUtils.hasText(user.getGoogleSubject())) {
                user.setGoogleSubject(googleUser.subject());
                if ("LOCAL".equalsIgnoreCase(user.getAuthProvider())) {
                    user.setAuthProvider("LOCAL,GOOGLE");
                } else if (!StringUtils.hasText(user.getAuthProvider())) {
                    user.setAuthProvider("GOOGLE");
                }
                user = userRepository.save(user);
            }
        } else {
            User newUser = User.builder()
                .name(googleUser.name())
                .email(normalizedEmail)
                .passwordHash(null)
                .authProvider("GOOGLE")
                .googleSubject(googleUser.subject())
                .role(Role.USER)
                .enabled(true)
                .termsAcceptedAt(Instant.now())
                .build();

            User savedUser = userRepository.save(newUser);

            UserPreference preferences = UserPreference.builder()
                .user(savedUser)
                .country("India")
                .region(null)
                .currency("INR")
                .dietType("VEGETARIAN")
                .primaryTransport("METRO")
                .householdSize(1)
                .focusCategories("TRANSPORTATION,ELECTRICITY")
                .weeklyTargetKg(null)
                .build();

            userPreferenceRepository.save(preferences);
            savedUser.setPreference(preferences);
            ensureDefaultCommunityProfile(savedUser);
            user = savedUser;
        }

        return buildAuthResponse(user);
    }

    private void ensureDefaultCommunityProfile(User savedUser) {
        if (communityProfileRepositoryProvider == null || savedUser == null || savedUser.getId() == null) {
            return;
        }
        CommunityProfileRepository repo = communityProfileRepositoryProvider.getIfAvailable();
        if (repo != null && repo.findByUserId(savedUser.getId()).isEmpty()) {
            repo.save(CommunityService.buildDefaultProfile(savedUser, repo));
        }
    }

    private AuthResponse buildAuthResponse(User user) {
        String token = jwtService.generateToken(user.getEmail(), user.getRole());
        Instant expiresAt = jwtService.extractExpiration(token);

        UserSummaryDto userSummary = UserSummaryDto.builder()
            .id(user.getId())
            .name(user.getName())
            .email(user.getEmail())
            .role(user.getRole())
            .build();

        return AuthResponse.builder()
            .token(token)
            .expiresAt(expiresAt)
            .user(userSummary)
            .build();
    }
}

