package com.sustainability.auth.service;

import com.sustainability.auth.dto.AuthProvidersResponse;
import com.sustainability.auth.dto.AuthResponse;
import com.sustainability.auth.dto.GoogleAuthRequest;
import com.sustainability.auth.dto.LoginRequest;
import com.sustainability.auth.dto.RegisterRequest;
import com.sustainability.auth.dto.UserSummaryDto;
import com.sustainability.auth.security.JwtService;
import com.sustainability.common.AppEmailSender;
import com.sustainability.community.repository.CommunityProfileRepository;
import com.sustainability.community.service.CommunityService;
import com.sustainability.config.AppProperties;
import com.sustainability.exception.DuplicateEmailException;
import com.sustainability.organization.entity.Organization;
import com.sustainability.organization.repository.OrganizationRepository;
import com.sustainability.organization.service.CodeGenerator;
import com.sustainability.user.entity.Role;
import com.sustainability.user.entity.User;
import com.sustainability.user.entity.UserPreference;
import com.sustainability.user.repository.UserPreferenceRepository;
import com.sustainability.user.repository.UserRepository;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.util.HtmlUtils;

import java.time.Instant;
import java.util.Locale;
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
    private final ObjectProvider<OrganizationRepository> organizationRepositoryProvider;
    private final ObjectProvider<CodeGenerator> codeGeneratorProvider;
    private final ObjectProvider<AppEmailSender> appEmailSenderProvider;

    public AuthService(
        UserRepository userRepository,
        UserPreferenceRepository userPreferenceRepository,
        PasswordEncoder passwordEncoder,
        JwtService jwtService,
        GoogleTokenVerifier googleTokenVerifier,
        AppProperties appProperties,
        ObjectProvider<CommunityProfileRepository> communityProfileRepositoryProvider
    ) {
        this(
            userRepository,
            userPreferenceRepository,
            passwordEncoder,
            jwtService,
            googleTokenVerifier,
            appProperties,
            communityProfileRepositoryProvider,
            null,
            null,
            null
        );
    }

    public AuthService(
        UserRepository userRepository,
        UserPreferenceRepository userPreferenceRepository,
        PasswordEncoder passwordEncoder,
        JwtService jwtService,
        GoogleTokenVerifier googleTokenVerifier,
        AppProperties appProperties,
        ObjectProvider<CommunityProfileRepository> communityProfileRepositoryProvider,
        ObjectProvider<OrganizationRepository> organizationRepositoryProvider,
        ObjectProvider<CodeGenerator> codeGeneratorProvider
    ) {
        this(
            userRepository,
            userPreferenceRepository,
            passwordEncoder,
            jwtService,
            googleTokenVerifier,
            appProperties,
            communityProfileRepositoryProvider,
            organizationRepositoryProvider,
            codeGeneratorProvider,
            null
        );
    }

    @Autowired
    public AuthService(
        UserRepository userRepository,
        UserPreferenceRepository userPreferenceRepository,
        PasswordEncoder passwordEncoder,
        JwtService jwtService,
        GoogleTokenVerifier googleTokenVerifier,
        AppProperties appProperties,
        ObjectProvider<CommunityProfileRepository> communityProfileRepositoryProvider,
        ObjectProvider<OrganizationRepository> organizationRepositoryProvider,
        ObjectProvider<CodeGenerator> codeGeneratorProvider,
        ObjectProvider<AppEmailSender> appEmailSenderProvider
    ) {
        this.userRepository = userRepository;
        this.userPreferenceRepository = userPreferenceRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.googleTokenVerifier = googleTokenVerifier;
        this.appProperties = appProperties;
        this.communityProfileRepositoryProvider = communityProfileRepositoryProvider;
        this.organizationRepositoryProvider = organizationRepositoryProvider;
        this.codeGeneratorProvider = codeGeneratorProvider;
        this.appEmailSenderProvider = appEmailSenderProvider;
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String normalizedEmail = request.getEmail().toLowerCase().trim();
        Role targetRole = parseAccountType(request.getAccountType());

        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new DuplicateEmailException("Email is already registered: " + normalizedEmail);
        }

        String trimmedName = request.getName().trim();
        String orgName = targetRole == Role.ORGANIZATION
            ? resolveOrganizationName(request.getOrganizationName(), trimmedName)
            : null;

        User user = User.builder()
            .name(trimmedName)
            .email(normalizedEmail)
            .passwordHash(passwordEncoder.encode(request.getPassword()))
            .role(targetRole)
            .enabled(true)
            .termsAcceptedAt(Instant.now())
            .build();

        User savedUser = userRepository.save(user);

        if (targetRole == Role.ORGANIZATION) {
            createOrganizationForOwner(savedUser, orgName);
        } else {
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
        }

        sendWelcomeEmail(savedUser, orgName);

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
            .newUser(true)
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

        validateRequestedPortalRole(user, request.getAccountType());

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
        boolean isNewAccount = false;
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
            validateRequestedPortalRole(user, request.getAccountType());
        } else {
            Role targetRole = parseAccountType(request.getAccountType());
            String orgName = targetRole == Role.ORGANIZATION
                ? resolveOrganizationName(request.getOrganizationName(), googleUser.name())
                : null;

            User newUser = User.builder()
                .name(googleUser.name())
                .email(normalizedEmail)
                .passwordHash(null)
                .authProvider("GOOGLE")
                .googleSubject(googleUser.subject())
                .role(targetRole)
                .enabled(true)
                .termsAcceptedAt(Instant.now())
                .build();

            User savedUser = userRepository.save(newUser);

            if (targetRole == Role.ORGANIZATION) {
                createOrganizationForOwner(savedUser, orgName);
            } else {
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
            }
            user = savedUser;
            isNewAccount = true;
            sendWelcomeEmail(savedUser, orgName);
        }

        return buildAuthResponse(user, isNewAccount);
    }

    private Role parseAccountType(String accountType) {
        if (!StringUtils.hasText(accountType)) {
            return Role.USER;
        }
        String normalized = accountType.trim().toUpperCase(Locale.ROOT);
        if ("USER".equals(normalized)) {
            return Role.USER;
        }
        if ("ORGANIZATION".equals(normalized)) {
            return Role.ORGANIZATION;
        }
        throw new IllegalArgumentException("Account type must be USER or ORGANIZATION");
    }

    private void validateRequestedPortalRole(User user, String accountType) {
        if (!StringUtils.hasText(accountType) || user.getRole() == Role.ADMIN) {
            return;
        }
        Role requestedRole = parseAccountType(accountType);
        if (user.getRole() != requestedRole) {
            if (user.getRole() == Role.ORGANIZATION) {
                throw new BadCredentialsException("This account is registered as an Organization. Switch to Organization sign-in.");
            }
            throw new BadCredentialsException("This account is a Personal user account. Switch to User sign-in.");
        }
    }

    private String resolveOrganizationName(String requestedOrgName, String fallbackName) {
        String candidate = StringUtils.hasText(requestedOrgName) ? requestedOrgName.trim() : fallbackName;
        if (!StringUtils.hasText(candidate) || candidate.length() < 2 || candidate.length() > 80) {
            throw new IllegalArgumentException("Organization name must be between 2 and 80 characters");
        }
        return candidate;
    }

    private void createOrganizationForOwner(User owner, String orgName) {
        if (organizationRepositoryProvider == null || codeGeneratorProvider == null || owner == null) {
            return;
        }
        OrganizationRepository orgRepo = organizationRepositoryProvider.getIfAvailable();
        CodeGenerator generator = codeGeneratorProvider.getIfAvailable();
        if (orgRepo == null || generator == null) {
            return;
        }
        String memberCode = generateUniqueCode(orgRepo, generator, null);
        String managerCode = generateUniqueCode(orgRepo, generator, memberCode);

        Organization org = Organization.builder()
            .name(orgName)
            .memberInviteCode(memberCode)
            .managerInviteCode(managerCode)
            .ownerUser(owner)
            .contactEmail(owner.getEmail())
            .build();
        orgRepo.save(org);
    }

    private String generateUniqueCode(OrganizationRepository orgRepo, CodeGenerator generator, String exclude) {
        for (int i = 0; i < 25; i++) {
            String candidate = generator.randomInviteCode(10);
            if ((exclude == null || !exclude.equals(candidate))
                && !orgRepo.existsByMemberInviteCodeOrManagerInviteCode(candidate, candidate)) {
                return candidate;
            }
        }
        throw new IllegalStateException("Unable to generate unique organization invite code");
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
        return buildAuthResponse(user, false);
    }

    private AuthResponse buildAuthResponse(User user, boolean newUser) {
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
            .newUser(newUser)
            .build();
    }

    private void sendWelcomeEmail(User user, String orgName) {
        if (appEmailSenderProvider == null || user == null || !StringUtils.hasText(user.getEmail())) {
            return;
        }
        AppEmailSender sender = appEmailSenderProvider.getIfAvailable();
        if (sender == null) {
            return;
        }
        try {
            boolean isOrg = user.getRole() == Role.ORGANIZATION;
            String base = sender.resolveFrontendBaseUrl();
            String targetUrl = isOrg ? base + "/org" : base + "/dashboard";
            String escName = HtmlUtils.htmlEscape(StringUtils.hasText(user.getName()) ? user.getName() : "there");
            String escOrg = HtmlUtils.htmlEscape(StringUtils.hasText(orgName) ? orgName : "your organization");
            String escUrl = HtmlUtils.htmlEscape(targetUrl);

            String subject = isOrg
                ? "Welcome to Vayu Organization Hub"
                : "Welcome to Vayu - Your Carbon Tracking Card";

            String plain = isOrg
                ? "Welcome to Vayu, " + user.getName() + "! Your Organization Carbon Hub (" + (orgName != null ? orgName : "") + ") is ready at " + targetUrl
                : "Welcome to Vayu, " + user.getName() + "! Your personal carbon dashboard is ready at " + targetUrl;

            String intro = isOrg
                ? "Your organization workspace <strong style=\"color:#065F46;\">" + escOrg + "</strong> is now active. Invite team members, monitor shared footprints, and resolve member support requests in one place."
                : "Your personal Vayu account is ready. Track daily transport, food, electricity, and shopping footprints, set carbon targets, and earn eco-badges as you go.";

            String checklist = isOrg
                ? "<li style=\"margin-bottom:6px;\">Share your Member Invite Code from <strong>Members &amp; Invites</strong></li><li style=\"margin-bottom:6px;\">Track monthly team carbon trends on your <strong>Organization Dashboard</strong></li><li>Manage member tickets directly or escalate to Admin in <strong>Support</strong></li>"
                : "<li style=\"margin-bottom:6px;\">Log your first commute, meal, or utility entry in <strong>Log Activity</strong></li><li style=\"margin-bottom:6px;\">Set a personal target under <strong>Goals</strong> to unlock milestone badges</li><li>Switch anytime between <strong>100 Indian and global languages</strong></li>";

            String bodyHtml = """
                <p style="margin:0 0 14px;">Hello <strong style="color:#0D3B2E;">%s</strong>,</p>
                <p style="margin:0 0 18px;">%s</p>
                <div style="margin:0 0 20px;padding:16px 18px;background-color:#F2FBF6;border:1px solid #A7F3D0;border-left:4px solid #10B981;border-radius:10px;">
                  <div style="font-size:11.5px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#047857;margin-bottom:8px;">Welcome Quick-Start Card</div>
                  <ul style="margin:0;padding-left:18px;font-size:13.5px;color:#1F2937;">%s</ul>
                </div>
                <p style="margin:0;text-align:center;">
                  <a href="%s" style="display:inline-block;padding:12px 26px;background-color:#15803D;background:linear-gradient(135deg,#15803D 0%%,#059669 100%%);color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:700;border-radius:8px;">
                    Open My Vayu Workspace
                  </a>
                </p>
                """.formatted(escName, intro, checklist, escUrl);

            String html = AppEmailSender.renderBrandedEmail(
                "WELCOME TO VAYU",
                isOrg ? "Welcome, " + escOrg : "Welcome to Vayu, " + escName,
                "Your carbon-smart workspace is ready",
                "linear-gradient(135deg,#0D3B2E 0%,#15803D 55%,#0D9488 100%)",
                "#15803D",
                bodyHtml,
                "Thank you for joining Vayu Sustainability Platform."
            );

            sender.sendEmail(user.getEmail(), subject, plain, html);
        } catch (Exception ignored) {
            // Welcome email should never block account registration
        }
    }
}

