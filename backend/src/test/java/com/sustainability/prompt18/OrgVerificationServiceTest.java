package com.sustainability.prompt18;

import com.sustainability.admin.dto.AdminOrgVerificationDtos.AdminOrgVerificationDocResponse;
import com.sustainability.admin.dto.AdminOrgVerificationDtos.ReviewOrgVerificationRequest;
import com.sustainability.admin.dto.AdminOrganizationListDto;
import com.sustainability.admin.service.AdminAuditService;
import com.sustainability.admin.service.AdminOrganizationService;
import com.sustainability.auth.dto.AuthResponse;
import com.sustainability.auth.dto.LoginRequest;
import com.sustainability.auth.security.JwtService;
import com.sustainability.auth.service.AuthService;
import com.sustainability.auth.service.GoogleTokenVerifier;
import com.sustainability.common.AppEmailSender;
import com.sustainability.common.RateLimiter;
import com.sustainability.config.AppProperties;
import com.sustainability.exception.ConflictException;
import com.sustainability.organization.dto.JoinOrganizationRequest;
import com.sustainability.organization.dto.OrgPortalDtos.OrgVerificationResponse;
import com.sustainability.organization.dto.OrgPortalDtos.SendOrgInviteEmailRequest;
import com.sustainability.organization.dto.OrgPortalDtos.SubmitOrgVerificationRequest;
import com.sustainability.organization.dto.OrgPortalDtos.VerificationDocumentItem;
import com.sustainability.organization.entity.Organization;
import com.sustainability.organization.entity.OrganizationVerificationDocument;
import com.sustainability.organization.repository.OrganizationMemberRepository;
import com.sustainability.organization.repository.OrganizationRepository;
import com.sustainability.organization.repository.OrganizationVerificationDocumentRepository;
import com.sustainability.organization.service.CodeGenerator;
import com.sustainability.organization.service.OrgPortalService;
import com.sustainability.organization.service.OrganizationService;
import com.sustainability.user.entity.Role;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserPreferenceRepository;
import com.sustainability.user.repository.UserRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class OrgVerificationServiceTest {

    private UserRepository userRepository;
    private OrganizationRepository organizationRepository;
    private OrganizationMemberRepository memberRepository;
    private AppEmailSender appEmailSender;
    private AdminAuditService auditService;
    private OrgPortalService orgPortalService;
    private AdminOrganizationService adminOrganizationService;

    private Organization org;
    private OrganizationVerificationDocumentRepository docRepository;
    private List<OrganizationVerificationDocument> storedDocs;

    @SuppressWarnings("unchecked")
    @BeforeEach
    void setUp() {
        userRepository = mock(UserRepository.class);
        organizationRepository = mock(OrganizationRepository.class);
        memberRepository = mock(OrganizationMemberRepository.class);
        appEmailSender = mock(AppEmailSender.class);
        auditService = mock(AdminAuditService.class);

        User orgUser = User.builder().id(10L).name("GreenWorks").email("org@greenworks.test").role(Role.ORGANIZATION).build();
        User adminUser = User.builder().id(1L).name("Admin").email("admin@vayu.local").role(Role.ADMIN).build();
        org = Organization.builder()
            .id(5L)
            .name("GreenWorks")
            .contactEmail("ops@greenworks.test")
            .memberInviteCode("MEM1112223")
            .managerInviteCode("MGR4445556")
            .ownerUser(orgUser)
            .build();

        when(userRepository.findByEmail("org@greenworks.test")).thenReturn(Optional.of(orgUser));
        when(userRepository.findByEmail("admin@vayu.local")).thenReturn(Optional.of(adminUser));
        when(organizationRepository.findByOwnerUserId(10L)).thenReturn(Optional.of(org));
        when(organizationRepository.findById(5L)).thenReturn(Optional.of(org));
        when(organizationRepository.save(any(Organization.class))).thenAnswer(inv -> inv.getArgument(0));
        when(appEmailSender.resolveFrontendBaseUrl()).thenReturn("http://localhost:5173");
        when(appEmailSender.sendEmail(anyString(), anyString(), anyString(), anyString()))
            .thenReturn(AppEmailSender.EmailDeliveryStatus.SENT);

        AppProperties props = new AppProperties();
        props.getAdmin().setEmail("admin@vayu.local");

        storedDocs = new ArrayList<>();
        docRepository = mock(OrganizationVerificationDocumentRepository.class);
        when(docRepository.findByOrganizationIdOrderByIdAsc(5L)).thenAnswer(inv -> List.copyOf(storedDocs));
        when(docRepository.saveAll(any())).thenAnswer(inv -> {
            Iterable<OrganizationVerificationDocument> items = inv.getArgument(0);
            storedDocs.clear();
            long seq = 1L;
            for (OrganizationVerificationDocument item : items) {
                item.setId(seq++);
                storedDocs.add(item);
            }
            return List.copyOf(storedDocs);
        });

        ObjectProvider<OrganizationVerificationDocumentRepository> docRepoProvider = mock(ObjectProvider.class);
        when(docRepoProvider.getIfAvailable()).thenReturn(docRepository);

        orgPortalService = new OrgPortalService(
            userRepository,
            organizationRepository,
            memberRepository,
            mock(OrganizationService.class),
            mock(CodeGenerator.class),
            props,
            mock(RateLimiter.class),
            appEmailSender,
            docRepoProvider
        );

        ObjectProvider<AppEmailSender> emailProvider = mock(ObjectProvider.class);
        when(emailProvider.getIfAvailable()).thenReturn(appEmailSender);

        adminOrganizationService = new AdminOrganizationService(
            organizationRepository,
            memberRepository,
            userRepository,
            auditService,
            mock(CodeGenerator.class),
            emailProvider,
            docRepoProvider
        );
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void orgSubmitsVerificationDocumentAndAdminVerifiesIt() {
        SecurityContextHolder.getContext().setAuthentication(
            new UsernamePasswordAuthenticationToken("org@greenworks.test", "N/A")
        );

        OrgVerificationResponse submitted = orgPortalService.submitVerification(new SubmitOrgVerificationRequest(
            "incorporation.pdf",
            "application/pdf",
            "data:application/pdf;base64,JVBERi0xLjQ=",
            "CIN-123456"
        ));
        assertEquals("PENDING", submitted.verificationStatus());
        assertEquals("incorporation.pdf", submitted.documentName());
        assertNotNull(submitted.submittedAt());

        SecurityContextHolder.getContext().setAuthentication(
            new UsernamePasswordAuthenticationToken("admin@vayu.local", "N/A")
        );

        AdminOrgVerificationDocResponse doc = adminOrganizationService.getVerificationDocument(5L);
        assertEquals("incorporation.pdf", doc.documentName());
        assertEquals("CIN-123456", doc.notes());

        AdminOrganizationListDto verified = adminOrganizationService.reviewVerification(
            5L,
            new ReviewOrgVerificationRequest("VERIFIED", "Documents verified cleanly.")
        );
        assertEquals("VERIFIED", verified.verificationStatus());
        assertEquals("Documents verified cleanly.", verified.verificationReviewNote());
        verify(auditService).recordAction(any(), anyString(), anyString(), any(), anyString());
    }

    @Test
    @SuppressWarnings("unchecked")
    void unverifiedOrgCannotShowDashboardInviteOrAcceptJoinsAndRejectedOrgCannotLogin() {
        User orgUser = org.getOwnerUser();
        orgUser.setPasswordHash("hashed");
        User memberUser = User.builder().id(22L).name("Asha").email("asha@vayu.test").role(Role.USER).enabled(true).build();
        when(userRepository.findByEmail("asha@vayu.test")).thenReturn(Optional.of(memberUser));
        when(organizationRepository.findByMemberInviteCode("MEM1112223")).thenReturn(Optional.of(org));
        when(memberRepository.existsByUserId(22L)).thenReturn(false);

        RateLimiter limiter = mock(RateLimiter.class);
        when(limiter.allowRequest(anyString(), anyInt(), any(Duration.class))).thenReturn(true);
        AppProperties props = new AppProperties();
        OrganizationService orgService = new OrganizationService(
            organizationRepository, memberRepository, userRepository, limiter, mock(CodeGenerator.class), props
        );

        OrgPortalService portalWithLimiter = new OrgPortalService(
            userRepository, organizationRepository, memberRepository,
            mock(OrganizationService.class), mock(CodeGenerator.class), props, limiter, appEmailSender
        );

        // 1. Unverified org (UNSUBMITTED / PENDING) cannot view dashboard or send invites
        SecurityContextHolder.getContext().setAuthentication(
            new UsernamePasswordAuthenticationToken("org@greenworks.test", "N/A")
        );
        assertThrows(ConflictException.class, () -> portalWithLimiter.getDashboard(null));
        assertThrows(ConflictException.class, () ->
            portalWithLimiter.sendInviteEmail(new SendOrgInviteEmailRequest("new@greenworks.test", "Hi"))
        );

        // 2. Member cannot join unverified org
        SecurityContextHolder.getContext().setAuthentication(
            new UsernamePasswordAuthenticationToken("asha@vayu.test", "N/A")
        );
        assertThrows(ConflictException.class, () ->
            orgService.join(new JoinOrganizationRequest("MEM1112223", "Asha", true))
        );

        // 3. Rejected org CAN still log in to re-submit multiple updated documents, while dashboard/invites stay locked
        SecurityContextHolder.getContext().setAuthentication(
            new UsernamePasswordAuthenticationToken("admin@vayu.local", "N/A")
        );
        org.setVerificationDocData("data:application/pdf;base64,JVBERi0=");
        adminOrganizationService.reviewVerification(5L, new ReviewOrgVerificationRequest("REJECTED", "Invalid document"));

        PasswordEncoder encoder = mock(PasswordEncoder.class);
        when(encoder.matches("Password123!", "hashed")).thenReturn(true);
        JwtService jwtService = mock(JwtService.class);
        when(jwtService.generateToken("org@greenworks.test", Role.ORGANIZATION)).thenReturn("jwt-org-token");
        when(jwtService.extractExpiration("jwt-org-token")).thenReturn(Instant.now().plusSeconds(3600));
        ObjectProvider<OrganizationRepository> orgRepoProvider = mock(ObjectProvider.class);
        when(orgRepoProvider.getIfAvailable()).thenReturn(organizationRepository);
        AuthService authService = new AuthService(
            userRepository,
            mock(UserPreferenceRepository.class),
            encoder,
            jwtService,
            mock(GoogleTokenVerifier.class),
            props,
            mock(ObjectProvider.class),
            orgRepoProvider,
            mock(ObjectProvider.class),
            null
        );

        AuthResponse loginRes = authService.login(new LoginRequest("org@greenworks.test", "Password123!", "ORGANIZATION"));
        assertEquals("jwt-org-token", loginRes.getToken());

        // Still locked while REJECTED
        SecurityContextHolder.getContext().setAuthentication(
            new UsernamePasswordAuthenticationToken("org@greenworks.test", "N/A")
        );
        assertThrows(ConflictException.class, () -> portalWithLimiter.getDashboard(null));
        assertThrows(ConflictException.class, () ->
            portalWithLimiter.sendInviteEmail(new SendOrgInviteEmailRequest("new@greenworks.test", "Hi"))
        );

        // Re-submitting multiple documents transitions back to PENDING
        OrgVerificationResponse resubmitted = orgPortalService.submitVerification(new SubmitOrgVerificationRequest(
            null,
            null,
            null,
            List.of(
                new VerificationDocumentItem("certificate.pdf", "application/pdf", "data:application/pdf;base64,JVBERi0xLjQ="),
                new VerificationDocumentItem("tax-id.png", "image/png", "data:image/png;base64,iVBORw0KGgo=")
            ),
            "Updated incorporation + tax documents"
        ));
        assertEquals("PENDING", resubmitted.verificationStatus());
        assertEquals(2, resubmitted.documents().size());
        assertEquals("certificate.pdf (+1 more)", resubmitted.documentName());

        SecurityContextHolder.getContext().setAuthentication(
            new UsernamePasswordAuthenticationToken("admin@vayu.local", "N/A")
        );
        AdminOrgVerificationDocResponse adminView = adminOrganizationService.getVerificationDocument(5L);
        assertEquals(2, adminView.documents().size());
    }
}
