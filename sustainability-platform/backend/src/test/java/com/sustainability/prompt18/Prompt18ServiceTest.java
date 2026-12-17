package com.sustainability.prompt18;

import com.sustainability.admin.service.AdminAuditService;
import com.sustainability.auth.dto.AuthResponse;
import com.sustainability.auth.dto.LoginRequest;
import com.sustainability.auth.dto.RegisterRequest;
import com.sustainability.auth.security.JwtService;
import com.sustainability.auth.service.AuthService;
import com.sustainability.auth.service.GoogleTokenVerifier;
import com.sustainability.auth.service.PasswordResetEmailSender;
import com.sustainability.common.AppEmailSender;
import com.sustainability.common.AppEmailSender.EmailDeliveryStatus;
import com.sustainability.common.RateLimiter;
import com.sustainability.community.repository.CommunityProfileRepository;
import com.sustainability.config.AppProperties;
import com.sustainability.exception.TooManyRequestsException;
import com.sustainability.organization.dto.OrgPortalDtos.SendOrgInviteEmailRequest;
import com.sustainability.organization.dto.OrgPortalDtos.SendOrgInviteEmailResponse;
import com.sustainability.organization.entity.Organization;
import com.sustainability.organization.repository.OrganizationMemberRepository;
import com.sustainability.organization.repository.OrganizationRepository;
import com.sustainability.organization.service.CodeGenerator;
import com.sustainability.organization.service.OrgPortalService;
import com.sustainability.organization.service.OrganizationService;
import com.sustainability.support.dto.SupportDtos.CreateSupportTicketRequest;
import com.sustainability.support.dto.SupportDtos.ReplySupportTicketRequest;
import com.sustainability.support.dto.SupportDtos.SupportTicketResponse;
import com.sustainability.support.entity.SupportTicket;
import com.sustainability.support.repository.SupportTicketRepository;
import com.sustainability.support.service.SupportTicketService;
import com.sustainability.user.entity.Role;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserPreferenceRepository;
import com.sustainability.user.repository.UserRepository;
import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.beans.BeansException;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class Prompt18ServiceTest {

    @Mock private UserRepository userRepository;
    @Mock private UserPreferenceRepository userPreferenceRepository;
    @Mock private PasswordEncoder passwordEncoder;
    @Mock private JwtService jwtService;
    @Mock private GoogleTokenVerifier googleTokenVerifier;
    @Mock private OrganizationRepository organizationRepository;
    @Mock private OrganizationMemberRepository memberRepository;
    @Mock private OrganizationService organizationService;
    @Mock private CommunityProfileRepository communityProfileRepository;
    @Mock private RateLimiter rateLimiter;
    @Mock private SupportTicketRepository ticketRepository;
    @Mock private AdminAuditService auditService;
    @Mock private PasswordResetEmailSender smtpHelper;

    private AppProperties appProperties;

    @BeforeEach
    void setup() {
        appProperties = new AppProperties();
        appProperties.getAdmin().setEmail("admin@vayu.test");
    }

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    private static <T> ObjectProvider<T> providerOf(T instance) {
        return new ObjectProvider<>() {
            @Override
            public T getObject(Object... args) throws BeansException {
                return instance;
            }
            @Override
            public T getIfAvailable() throws BeansException {
                return instance;
            }
            @Override
            public T getIfUnique() throws BeansException {
                return instance;
            }
            @Override
            public T getObject() throws BeansException {
                return instance;
            }
        };
    }

    @Test
    void registeringOrganizationCreatesOrgAndEnforcesPortalMismatchOnLogin() {
        AuthService authService = new AuthService(
            userRepository,
            userPreferenceRepository,
            passwordEncoder,
            jwtService,
            googleTokenVerifier,
            appProperties,
            providerOf(communityProfileRepository),
            providerOf(organizationRepository),
            providerOf(new CodeGenerator())
        );

        when(userRepository.existsByEmail("lead@green.test")).thenReturn(false);
        when(passwordEncoder.encode("SecurePass123")).thenReturn("hashed");
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setId(42L);
            return u;
        });
        when(organizationRepository.existsByMemberInviteCodeOrManagerInviteCode(anyString(), anyString())).thenReturn(false);
        when(organizationRepository.save(any(Organization.class))).thenAnswer(inv -> inv.getArgument(0));
        when(jwtService.generateToken(eq("lead@green.test"), eq(Role.ORGANIZATION))).thenReturn("org-jwt");
        when(jwtService.extractExpiration("org-jwt")).thenReturn(Instant.now().plusSeconds(3600));

        RegisterRequest request = RegisterRequest.builder()
            .name("Riya Lead")
            .email("lead@green.test")
            .password("SecurePass123")
            .acceptedTerms(true)
            .accountType("ORGANIZATION")
            .organizationName("GreenWorks Logistics")
            .build();

        AuthResponse response = authService.register(request);

        assertThat(response.getUser().getRole()).isEqualTo(Role.ORGANIZATION);
        assertThat(response.getToken()).isEqualTo("org-jwt");
        verify(userPreferenceRepository, never()).save(any());

        ArgumentCaptor<Organization> orgCaptor = ArgumentCaptor.forClass(Organization.class);
        verify(organizationRepository).save(orgCaptor.capture());
        assertThat(orgCaptor.getValue().getName()).isEqualTo("GreenWorks Logistics");
        assertThat(orgCaptor.getValue().getContactEmail()).isEqualTo("lead@green.test");

        User orgOwner = User.builder()
            .id(42L)
            .name("Riya Lead")
            .email("lead@green.test")
            .passwordHash("hashed")
            .role(Role.ORGANIZATION)
            .enabled(true)
            .build();
        when(userRepository.findByEmail("lead@green.test")).thenReturn(Optional.of(orgOwner));
        when(passwordEncoder.matches("SecurePass123", "hashed")).thenReturn(true);

        assertThatThrownBy(() -> authService.login(new LoginRequest("lead@green.test", "SecurePass123", "USER")))
            .isInstanceOf(BadCredentialsException.class)
            .hasMessageContaining("Organization");

        RegisterRequest shortOrgName = RegisterRequest.builder()
            .name("A")
            .email("bad@green.test")
            .password("SecurePass123")
            .acceptedTerms(true)
            .accountType("ORGANIZATION")
            .organizationName("X")
            .build();
        when(userRepository.existsByEmail("bad@green.test")).thenReturn(false);
        assertThatThrownBy(() -> authService.register(shortOrgName))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("Organization name");
    }

    @Test
    void appEmailSenderReturnsNotConfiguredWhenUnsetAndSendsWhenConfigured() {
        AppEmailSender sender = new AppEmailSender(appProperties, smtpHelper);
        when(smtpHelper.isSmtpConfigured(any())).thenReturn(false);

        EmailDeliveryStatus unconfigured = sender.sendEmail("peer@vayu.test", "Subject", "Body", "<p>Body</p>");
        assertThat(unconfigured).isEqualTo(EmailDeliveryStatus.NOT_CONFIGURED);

        appProperties.getPasswordReset().setSmtpHost("smtp.example.test");
        appProperties.getPasswordReset().setSmtpPort(587);
        JavaMailSenderImpl mockMailSender = mock(JavaMailSenderImpl.class);
        when(mockMailSender.createMimeMessage()).thenReturn(new MimeMessage((Session) null));
        when(smtpHelper.isSmtpConfigured(any())).thenReturn(true);
        when(smtpHelper.buildMailSender(any())).thenReturn(mockMailSender);
        when(smtpHelper.resolveFromAddress(any())).thenReturn("no-reply@vayu.local");

        EmailDeliveryStatus sent = sender.sendEmail("peer@vayu.test", "Subject", "Body", "<p>Body</p>");
        assertThat(sent).isEqualTo(EmailDeliveryStatus.SENT);
        verify(mockMailSender).send(any(MimeMessage.class));
    }

    @Test
    void orgPortalSendInviteEmailRespectsRateLimitAndSendsCode() {
        AppEmailSender mockEmailSender = mock(AppEmailSender.class);
        OrgPortalService orgPortalService = new OrgPortalService(
            userRepository, organizationRepository, memberRepository, organizationService,
            new CodeGenerator(), appProperties, rateLimiter, mockEmailSender
        );

        User owner = User.builder().id(10L).name("Org Lead").email("lead@green.test").role(Role.ORGANIZATION).enabled(true).build();
        Organization org = Organization.builder()
            .id(77L)
            .name("GreenWorks")
            .ownerUser(owner)
            .contactEmail("lead@green.test")
            .memberInviteCode("MEM5544332")
            .managerInviteCode("MGR8877665")
            .verificationStatus("VERIFIED")
            .build();

        SecurityContextHolder.getContext().setAuthentication(
            new UsernamePasswordAuthenticationToken("lead@green.test", "n/a", List.of())
        );
        when(userRepository.findByEmail("lead@green.test")).thenReturn(Optional.of(owner));
        when(organizationRepository.findByOwnerUserId(10L)).thenReturn(Optional.of(org));
        when(rateLimiter.allowRequest(eq("org-invite-email:77"), eq(20), any())).thenReturn(true);
        when(mockEmailSender.resolveFrontendBaseUrl()).thenReturn("http://localhost:5173");
        when(mockEmailSender.sendEmail(eq("teammate@green.test"), anyString(), anyString(), anyString()))
            .thenReturn(EmailDeliveryStatus.SENT);

        SendOrgInviteEmailResponse res = orgPortalService.sendInviteEmail(
            new SendOrgInviteEmailRequest("Teammate@Green.test", "Please join <team>.")
        );

        assertThat(res.sent()).isTrue();
        assertThat(res.emailStatus()).isEqualTo("SENT");
        assertThat(res.inviteCode()).isEqualTo("MEM5544332");
        assertThat(res.recipientEmail()).isEqualTo("teammate@green.test");

        ArgumentCaptor<String> htmlCaptor = ArgumentCaptor.forClass(String.class);
        verify(mockEmailSender).sendEmail(eq("teammate@green.test"), anyString(), anyString(), htmlCaptor.capture());
        assertThat(htmlCaptor.getValue())
            .contains("TEAM INVITATION")
            .contains("MEM5544332")
            .contains("Open Organization Portal")
            .contains("Please join &lt;team&gt;.");

        when(rateLimiter.allowRequest(eq("org-invite-email:77"), eq(20), any())).thenReturn(false);
        assertThatThrownBy(() -> orgPortalService.sendInviteEmail(new SendOrgInviteEmailRequest("x@green.test", null)))
            .isInstanceOf(TooManyRequestsException.class);
    }

    @Test
    void supportTicketServiceCreatesTicketsAndLogsAuditOnAdminReply() {
        AppEmailSender mockEmailSender = mock(AppEmailSender.class);
        SupportTicketService supportService = new SupportTicketService(
            ticketRepository, userRepository, rateLimiter, new CodeGenerator(),
            mockEmailSender, appProperties, auditService
        );

        User creator = User.builder().id(5L).name("Asha").email("asha@vayu.test").role(Role.USER).enabled(true).build();
        User admin = User.builder().id(1L).name("Admin").email("admin@vayu.test").role(Role.ADMIN).enabled(true).build();

        SecurityContextHolder.getContext().setAuthentication(
            new UsernamePasswordAuthenticationToken("asha@vayu.test", "n/a", List.of())
        );
        when(userRepository.findByEmail("asha@vayu.test")).thenReturn(Optional.of(creator));
        when(rateLimiter.allowRequest(eq("support-create:5"), eq(5), any())).thenReturn(true);
        when(ticketRepository.existsByTicketCode(anyString())).thenReturn(false);
        when(ticketRepository.save(any(SupportTicket.class))).thenAnswer(inv -> {
            SupportTicket t = inv.getArgument(0);
            if (t.getId() == null) t.setId(100L);
            return t;
        });
        when(mockEmailSender.resolveFrontendBaseUrl()).thenReturn("http://localhost:5173");
        when(mockEmailSender.sendEmail(anyString(), anyString(), anyString(), anyString()))
            .thenReturn(EmailDeliveryStatus.SENT);

        SupportTicketResponse created = supportService.createTicket(
            new CreateSupportTicketRequest("Factor update query", "DATA_CORRECTION", "HIGH", "Please verify grid intensity data for 2025.")
        );

        assertThat(created.ticketCode()).startsWith("TKT-");
        assertThat(created.status()).isEqualTo("OPEN");
        assertThat(created.emailStatus()).isEqualTo("SENT");

        ArgumentCaptor<String> createHtmlCaptor = ArgumentCaptor.forClass(String.class);
        verify(mockEmailSender).sendEmail(eq("asha@vayu.test"), anyString(), anyString(), createHtmlCaptor.capture());
        assertThat(createHtmlCaptor.getValue())
            .contains("SUPPORT CONFIRMATION")
            .contains("View Ticket Status")
            .contains("#FEE2E2");

        SupportTicket stored = SupportTicket.builder()
            .id(100L)
            .ticketCode(created.ticketCode())
            .createdByUser(creator)
            .creatorRole("USER")
            .contactEmail("asha@vayu.test")
            .subject("Factor update query")
            .category("DATA_CORRECTION")
            .priority("HIGH")
            .message("Please verify grid intensity data for 2025.")
            .status("OPEN")
            .emailStatus("SENT")
            .build();

        SecurityContextHolder.getContext().setAuthentication(
            new UsernamePasswordAuthenticationToken("admin@vayu.test", "n/a", List.of())
        );
        when(userRepository.findByEmail("admin@vayu.test")).thenReturn(Optional.of(admin));
        when(ticketRepository.findByIdWithUsers(100L)).thenReturn(Optional.of(stored));

        SupportTicketResponse updated = supportService.replyTicket(
            100L,
            new ReplySupportTicketRequest("RESOLVED", "Verified against latest regional grid factor.")
        );

        assertThat(updated.status()).isEqualTo("RESOLVED");
        assertThat(updated.adminReply()).isEqualTo("Verified against latest regional grid factor.");
        verify(auditService).recordAction(eq(admin), eq(AdminAuditService.ACTION_SUPPORT_UPDATED), eq("SUPPORT_TICKET"), eq(100L), anyString());
    }

    @Test
    void supportTicketServiceUsesOrganizationContactEmailWhenSet() {
        AppEmailSender mockEmailSender = mock(AppEmailSender.class);
        SupportTicketService supportService = new SupportTicketService(
            ticketRepository, userRepository, rateLimiter, new CodeGenerator(),
            mockEmailSender, appProperties, auditService, providerOf(organizationRepository)
        );

        User orgUser = User.builder().id(11L).name("Ops").email("login-typo@green.test").role(Role.ORGANIZATION).enabled(true).build();
        Organization org = Organization.builder().id(2L).name("GreenWorks").ownerUser(orgUser).contactEmail("real-inbox@green.test").build();

        SecurityContextHolder.getContext().setAuthentication(
            new UsernamePasswordAuthenticationToken("login-typo@green.test", "n/a", List.of())
        );
        when(userRepository.findByEmail("login-typo@green.test")).thenReturn(Optional.of(orgUser));
        when(organizationRepository.findByOwnerUserId(11L)).thenReturn(Optional.of(org));
        when(rateLimiter.allowRequest(eq("support-create:11"), eq(5), any())).thenReturn(true);
        when(ticketRepository.existsByTicketCode(anyString())).thenReturn(false);
        when(ticketRepository.save(any(SupportTicket.class))).thenAnswer(inv -> {
            SupportTicket t = inv.getArgument(0);
            if (t.getId() == null) t.setId(200L);
            return t;
        });
        when(mockEmailSender.resolveFrontendBaseUrl()).thenReturn("http://localhost:5173");
        when(mockEmailSender.sendEmail(anyString(), anyString(), anyString(), anyString()))
            .thenReturn(EmailDeliveryStatus.SENT);

        SupportTicketResponse created = supportService.createTicket(
            new CreateSupportTicketRequest("Need invite help", "ORGANIZATION", "MEDIUM", "Checking email routing for organization support.")
        );

        assertThat(created.contactEmail()).isEqualTo("real-inbox@green.test");
        verify(mockEmailSender).sendEmail(eq("real-inbox@green.test"), anyString(), anyString(), anyString());
    }
}
