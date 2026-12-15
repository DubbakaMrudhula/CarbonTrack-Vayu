package com.sustainability.prompt18;

import com.sustainability.admin.service.AdminAuditService;
import com.sustainability.common.AppEmailSender;
import com.sustainability.common.RateLimiter;
import com.sustainability.config.AppProperties;
import com.sustainability.organization.entity.Organization;
import com.sustainability.organization.entity.OrganizationMember;
import com.sustainability.organization.entity.OrganizationRole;
import com.sustainability.organization.repository.OrganizationMemberRepository;
import com.sustainability.organization.repository.OrganizationRepository;
import com.sustainability.organization.service.CodeGenerator;
import com.sustainability.support.dto.SupportDtos.CreateSupportTicketRequest;
import com.sustainability.support.dto.SupportDtos.EscalateSupportTicketRequest;
import com.sustainability.support.dto.SupportDtos.OrgReplySupportTicketRequest;
import com.sustainability.support.dto.SupportDtos.ReplySupportTicketRequest;
import com.sustainability.support.dto.SupportDtos.SupportTicketResponse;
import com.sustainability.support.entity.SupportTicket;
import com.sustainability.support.repository.SupportTicketRepository;
import com.sustainability.support.service.SupportTicketService;
import com.sustainability.user.entity.Role;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.time.Instant;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class SupportRoutingServiceTest {

    private SupportTicketRepository ticketRepository;
    private UserRepository userRepository;
    private RateLimiter rateLimiter;
    private CodeGenerator codeGenerator;
    private AppEmailSender appEmailSender;
    private AppProperties appProperties;
    private AdminAuditService auditService;
    private OrganizationRepository organizationRepository;
    private OrganizationMemberRepository memberRepository;
    private SupportTicketService service;

    @SuppressWarnings("unchecked")
    @BeforeEach
    void setUp() {
        ticketRepository = mock(SupportTicketRepository.class);
        userRepository = mock(UserRepository.class);
        rateLimiter = mock(RateLimiter.class);
        codeGenerator = mock(CodeGenerator.class);
        appEmailSender = mock(AppEmailSender.class);
        appProperties = new AppProperties();
        appProperties.getAdmin().setEmail("admin@vayu.local");
        auditService = mock(AdminAuditService.class);
        organizationRepository = mock(OrganizationRepository.class);
        memberRepository = mock(OrganizationMemberRepository.class);

        ObjectProvider<OrganizationRepository> orgProvider = mock(ObjectProvider.class);
        when(orgProvider.getIfAvailable()).thenReturn(organizationRepository);
        ObjectProvider<OrganizationMemberRepository> memberProvider = mock(ObjectProvider.class);
        when(memberProvider.getIfAvailable()).thenReturn(memberRepository);

        when(rateLimiter.allowRequest(anyString(), anyInt(), any())).thenReturn(true);
        when(codeGenerator.randomInviteCode(6)).thenReturn("ABC123");
        when(ticketRepository.existsByTicketCode(anyString())).thenReturn(false);
        when(appEmailSender.resolveFrontendBaseUrl()).thenReturn("http://localhost:5173");
        when(appEmailSender.sendEmail(anyString(), anyString(), anyString(), anyString()))
            .thenReturn(AppEmailSender.EmailDeliveryStatus.SENT);
        when(ticketRepository.save(any(SupportTicket.class))).thenAnswer(inv -> {
            SupportTicket t = inv.getArgument(0);
            if (t.getId() == null) t.setId(100L);
            if (t.getCreatedAt() == null) t.setCreatedAt(Instant.now());
            return t;
        });

        service = new SupportTicketService(
            ticketRepository, userRepository, rateLimiter, codeGenerator,
            appEmailSender, appProperties, auditService, orgProvider, memberProvider
        );
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    private void authenticateAs(String email) {
        SecurityContextHolder.getContext().setAuthentication(
            new UsernamePasswordAuthenticationToken(email, "N/A")
        );
    }

    @Test
    void normalUserTicketRoutesDirectlyToAdmin() {
        User normalUser = User.builder().id(10L).email("user@vayu.test").name("Asha").role(Role.USER).build();
        when(userRepository.findByEmail("user@vayu.test")).thenReturn(Optional.of(normalUser));
        when(memberRepository.findByUserIdWithOrganization(10L)).thenReturn(Optional.empty());

        authenticateAs("user@vayu.test");
        SupportTicketResponse resp = service.createTicket(new CreateSupportTicketRequest(
            "Need help with log", "ISSUE", "MEDIUM", "Please help me fix my commute entry."
        ));

        assertEquals("ADMIN", resp.targetLevel());
        assertNull(resp.organizationId());
        assertFalse(resp.escalatedToAdmin());
    }

    @Test
    void orgMemberTicketRoutesToOrgThenEscalatesToAdmin() {
        User memberUser = User.builder().id(20L).email("member@acme.test").name("Ravi").role(Role.USER).build();
        User orgUser = User.builder().id(30L).email("org@acme.test").name("Acme Corp").role(Role.ORGANIZATION).build();
        User adminUser = User.builder().id(1L).email("admin@vayu.local").name("Admin").role(Role.ADMIN).build();

        Organization org = Organization.builder()
            .id(5L).name("Acme Corp").ownerUser(orgUser).contactEmail("support@acme.test").build();
        OrganizationMember membership = OrganizationMember.builder()
            .id(77L).organization(org).user(memberUser).displayName("Ravi").role(OrganizationRole.MEMBER).build();

        when(userRepository.findByEmail("member@acme.test")).thenReturn(Optional.of(memberUser));
        when(userRepository.findByEmail("org@acme.test")).thenReturn(Optional.of(orgUser));
        when(userRepository.findByEmail("admin@vayu.local")).thenReturn(Optional.of(adminUser));
        when(memberRepository.findByUserIdWithOrganization(20L)).thenReturn(Optional.of(membership));
        when(organizationRepository.findByOwnerUserId(30L)).thenReturn(Optional.of(org));

        // 1. Member creates ticket -> routed to ORGANIZATION
        authenticateAs("member@acme.test");
        SupportTicketResponse created = service.createTicket(new CreateSupportTicketRequest(
            "Commute factor missing", "DATA_CORRECTION", "HIGH", "Our shuttle option is missing from logs."
        ));
        assertEquals("ORGANIZATION", created.targetLevel());
        assertEquals(5L, created.organizationId());
        assertEquals("Acme Corp", created.organizationName());
        assertFalse(created.escalatedToAdmin());

        SupportTicket stored = SupportTicket.builder()
            .id(100L).ticketCode(created.ticketCode()).createdByUser(memberUser).creatorRole("USER")
            .contactEmail("member@acme.test").subject(created.subject()).category("DATA_CORRECTION")
            .priority("HIGH").message(created.message()).status("OPEN").organization(org)
            .targetLevel("ORGANIZATION").build();

        // 2. Organization replies without solving, then escalates to Admin
        when(ticketRepository.findByIdAndOrganization(100L, 5L)).thenReturn(Optional.of(stored));
        authenticateAs("org@acme.test");
        SupportTicketResponse orgReplied = service.replyOrganizationTicket(
            100L, new OrgReplySupportTicketRequest("IN_PROGRESS", "Checking shuttle factor internally.")
        );
        assertEquals("IN_PROGRESS", orgReplied.status());
        assertEquals("Checking shuttle factor internally.", orgReplied.orgReply());

        SupportTicketResponse escalated = service.escalateTicketToAdmin(
            100L, new EscalateSupportTicketRequest("Needs platform-wide emission factor update.")
        );
        assertTrue(escalated.escalatedToAdmin());
        assertEquals("ADMIN", escalated.targetLevel());
        assertEquals("Needs platform-wide emission factor update.", escalated.escalationReason());

        // 3. Admin replies & resolves escalated ticket
        when(ticketRepository.findByIdWithUsers(100L)).thenReturn(Optional.of(stored));
        authenticateAs("admin@vayu.local");
        SupportTicketResponse adminResolved = service.replyTicket(
            100L, new ReplySupportTicketRequest("RESOLVED", "Added electric shuttle factor.")
        );
        assertEquals("RESOLVED", adminResolved.status());
        assertEquals("Added electric shuttle factor.", adminResolved.adminReply());
    }
}
