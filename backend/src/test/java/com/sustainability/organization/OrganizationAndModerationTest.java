package com.sustainability.organization;

import com.sustainability.admin.service.AdminAuditService;
import com.sustainability.admin.service.AdminCommunityService;
import com.sustainability.admin.service.AdminOrganizationService;
import com.sustainability.analytics.listener.AnalyticsCacheEvictionListener;
import com.sustainability.common.RateLimiter;
import com.sustainability.community.entity.CommunityProfile;
import com.sustainability.community.repository.CommunityProfileRepository;
import com.sustainability.config.AppProperties;
import com.sustainability.emission.entity.ActivityCategory;
import com.sustainability.exception.FieldValidationException;
import com.sustainability.exception.ResourceNotFoundException;
import com.sustainability.exception.TooManyRequestsException;
import com.sustainability.notification.entity.NotificationType;
import com.sustainability.notification.service.NotificationService;
import com.sustainability.organization.dto.JoinOrganizationRequest;
import com.sustainability.organization.dto.OrgEmployeeRowDto;
import com.sustainability.organization.dto.OrganizationDashboardResponse;
import com.sustainability.organization.entity.Organization;
import com.sustainability.organization.entity.OrganizationMember;
import com.sustainability.organization.entity.OrganizationRole;
import com.sustainability.organization.repository.OrganizationMemberRepository;
import com.sustainability.organization.repository.OrganizationRepository;
import com.sustainability.organization.service.CodeGenerator;
import com.sustainability.organization.service.OrganizationCsvExporter;
import com.sustainability.organization.service.OrganizationService;
import com.sustainability.user.entity.Role;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.beans.factory.support.StaticListableBeanFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class OrganizationAndModerationTest {

    @Mock private OrganizationRepository organizationRepository;
    @Mock private OrganizationMemberRepository memberRepository;
    @Mock private UserRepository userRepository;
    @Mock private CommunityProfileRepository profileRepository;
    @Mock private AdminAuditService auditService;
    @Mock private NotificationService notificationService;
    @Mock private AnalyticsCacheEvictionListener cacheEvictionListener;

    private AppProperties appProperties;
    private RateLimiter rateLimiter;
    private CodeGenerator codeGenerator;
    private OrganizationService orgService;
    private AdminCommunityService adminCommunityService;
    private AdminOrganizationService adminOrganizationService;
    private User regularUser;
    private User adminUser;
    private Organization org;

    @BeforeEach
    void setUp() {
        appProperties = new AppProperties();
        rateLimiter = new RateLimiter(new StaticListableBeanFactory().getBeanProvider(StringRedisTemplate.class));
        codeGenerator = new CodeGenerator();

        orgService = new OrganizationService(
            organizationRepository, memberRepository, userRepository, rateLimiter, codeGenerator, appProperties
        );
        adminCommunityService = new AdminCommunityService(
            profileRepository, userRepository, auditService, notificationService, cacheEvictionListener, codeGenerator
        );
        adminOrganizationService = new AdminOrganizationService(
            organizationRepository, memberRepository, userRepository, auditService, codeGenerator
        );

        regularUser = User.builder().id(2L).name("Asha").email("asha@vayu.test").role(Role.USER).enabled(true).build();
        adminUser = User.builder().id(99L).name("Admin").email("admin@vayu.test").role(Role.ADMIN).enabled(true).build();
        org = Organization.builder()
            .id(7L)
            .name("GreenWorks")
            .memberInviteCode("MEM1234567")
            .managerInviteCode("MGR1234567")
            .verificationStatus("VERIFIED")
            .build();

        SecurityContextHolder.getContext().setAuthentication(
            new UsernamePasswordAuthenticationToken("asha@vayu.test", null, List.of())
        );
        lenient().when(userRepository.findByEmail("asha@vayu.test")).thenReturn(Optional.of(regularUser));
        lenient().when(userRepository.findByEmail("admin@vayu.test")).thenReturn(Optional.of(adminUser));
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void joinEnforcesConsentRateLimitSingleOrgAndGenericError() {
        assertThrows(FieldValidationException.class, () ->
            orgService.join(new JoinOrganizationRequest("MEM1234567", "Asha", false))
        );

        when(memberRepository.existsByUserId(2L)).thenReturn(true);
        ResourceNotFoundException alreadyEx = assertThrows(ResourceNotFoundException.class, () ->
            orgService.join(new JoinOrganizationRequest("MEM1234567", "Asha", true))
        );
        assertEquals("Invite code not found.", alreadyEx.getMessage());

        when(memberRepository.existsByUserId(2L)).thenReturn(false);
        when(organizationRepository.findByMemberInviteCode(any())).thenReturn(Optional.empty());
        when(organizationRepository.findByManagerInviteCode(any())).thenReturn(Optional.empty());

        for (int i = 0; i < 3; i++) {
            ResourceNotFoundException badEx = assertThrows(ResourceNotFoundException.class, () ->
                orgService.join(new JoinOrganizationRequest("WRONG99999", "Asha", true))
            );
            assertEquals("Invite code not found.", badEx.getMessage());
        }
        // 6th call within 1 minute triggers rate limiter
        assertThrows(TooManyRequestsException.class, () ->
            orgService.join(new JoinOrganizationRequest("WRONG99999", "Asha", true))
        );
    }

    @Test
    void nonManagerReceives404AndNeedsMoreMembersHidesData() {
        OrganizationMember memberRole = OrganizationMember.builder()
            .id(11L).organization(org).user(regularUser).role(OrganizationRole.MEMBER).displayName("Asha").build();
        when(memberRepository.findByUserIdWithOrganization(2L)).thenReturn(Optional.of(memberRole));

        assertThrows(ResourceNotFoundException.class, () -> orgService.listMembers());
        assertThrows(ResourceNotFoundException.class, () -> orgService.getDashboard(null));
        assertThrows(ResourceNotFoundException.class, () -> orgService.regenerateMemberCode());

        OrganizationMember managerRole = OrganizationMember.builder()
            .id(11L).organization(org).user(regularUser).role(OrganizationRole.MANAGER).displayName("Asha Manager").build();
        when(memberRepository.findByUserIdWithOrganization(2L)).thenReturn(Optional.of(managerRole));
        when(memberRepository.countByOrganizationId(7L)).thenReturn(3L);
        when(memberRepository.countByOrganizationIdAndShareWithOrgTrue(7L)).thenReturn(2L);

        OrganizationDashboardResponse hidden = orgService.getDashboard(null);
        assertFalse(hidden.available());
        assertEquals("NEEDS_MORE_MEMBERS", hidden.reason());
        assertTrue(hidden.perEmployee().isEmpty());
    }

    @Test
    void managerDashboardAggregatesSafelyWithoutLeakingEntriesOrFutureMonths() {
        OrganizationMember managerRole = OrganizationMember.builder()
            .id(11L).organization(org).user(regularUser).role(OrganizationRole.MANAGER).displayName("Manager").build();
        when(memberRepository.findByUserIdWithOrganization(2L)).thenReturn(Optional.of(managerRole));

        assertThrows(IllegalArgumentException.class, () -> orgService.getDashboard("2099-01"));

        String ym = YearMonth.now().toString();
        LocalDate start = YearMonth.parse(ym).atDay(1);
        LocalDate end = YearMonth.parse(ym).atEndOfMonth();

        when(memberRepository.countByOrganizationId(7L)).thenReturn(4L);
        when(memberRepository.countByOrganizationIdAndShareWithOrgTrue(7L)).thenReturn(3L);
        when(memberRepository.findMonthlyCategoryTotalsForOrg(eq(7L), eq(start), eq(end), eq("Asia/Kolkata")))
            .thenReturn(List.of(
                new Object[]{1L, "Zoe", "TRANSPORTATION", new BigDecimal("30.00")},
                new Object[]{2L, "Amit", "ELECTRICITY", new BigDecimal("15.00")},
                new Object[]{3L, "Bina", "FOOD", new BigDecimal("15.00")}
            ));
        when(memberRepository.findMonthlyDaysLoggedForOrg(eq(7L), eq(start), eq(end), eq("Asia/Kolkata")))
            .thenReturn(List.of(new Object[]{1L, 6}, new Object[]{2L, 4}, new Object[]{3L, 5}));
        when(memberRepository.findMonthlyCategoryTotalsForOrg(eq(7L), eq(YearMonth.parse(ym).minusMonths(1).atDay(1)), eq(YearMonth.parse(ym).minusMonths(1).atEndOfMonth()), eq("Asia/Kolkata")))
            .thenReturn(List.of());
        when(memberRepository.findMonthlyTrendForOrg(eq(7L), any(), eq(end), eq("Asia/Kolkata")))
            .thenReturn(List.of());

        OrganizationDashboardResponse res = orgService.getDashboard(ym);
        assertTrue(res.available());
        assertEquals(new BigDecimal("60.0000"), res.teamTotalKg());
        assertEquals(new BigDecimal("20.0000"), res.averageKgPerSharingMember());
        assertEquals("Amit", res.perEmployee().get(0).displayName());
        assertEquals("Zoe", res.perEmployee().get(2).displayName());
    }

    @Test
    void csvExporterAddsBomHeaderTotalRowAndEscapesFormulas() {
        OrganizationCsvExporter exporter = new OrganizationCsvExporter();
        OrgEmployeeRowDto row = new OrgEmployeeRowDto(
            1L,
            "=HYPERLINK(\"http://bad\")",
            new BigDecimal("12.5000"),
            Map.of(ActivityCategory.TRANSPORTATION, new BigDecimal("12.5000")),
            3,
            BigDecimal.ZERO
        );
        OrganizationDashboardResponse dash = new OrganizationDashboardResponse(
            true, null, "2026-11", 3, 3, new BigDecimal("12.5000"),
            List.of(), new BigDecimal("4.1667"), null, List.of(), List.of(row)
        );

        byte[] bytes = exporter.exportMonthlyCsv(dash);
        assertEquals((byte) 0xEF, bytes[0]);
        assertEquals((byte) 0xBB, bytes[1]);
        assertEquals((byte) 0xBF, bytes[2]);

        String csv = new String(bytes, 3, bytes.length - 3, StandardCharsets.UTF_8);
        assertTrue(csv.startsWith("Member,Month,Transportation kg,Electricity kg,Food kg,Shopping kg,Total kg,Days logged\n"));
        assertTrue(csv.contains("\"'=HYPERLINK(\"\"http://bad\"\")\""));
        assertTrue(csv.contains("Team total,2026-11,12.5000,0.0000,0.0000,0.0000,12.5000,3"));
    }

    @Test
    void adminModerationAndOrganizationActionsWriteAuditAndNotifications() {
        SecurityContextHolder.getContext().setAuthentication(
            new UsernamePasswordAuthenticationToken("admin@vayu.test", null, List.of())
        );

        CommunityProfile profile = CommunityProfile.builder().id(5L).user(regularUser).username("bad_name").leaderboardOptIn(true).build();
        when(profileRepository.findByUserId(2L)).thenReturn(Optional.of(profile));
        when(profileRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        assertThrows(FieldValidationException.class, () ->
            adminCommunityService.setHidden(2L, new com.sustainability.admin.dto.HideCommunityProfileRequest(true, "  "))
        );

        var hiddenDto = adminCommunityService.setHidden(2L, new com.sustainability.admin.dto.HideCommunityProfileRequest(true, "Spam bio"));
        assertTrue(hiddenDto.hiddenByAdmin());
        verify(auditService).recordAction(eq(adminUser), eq(AdminAuditService.ACTION_COMMUNITY_HIDDEN), eq("COMMUNITY_PROFILE"), eq(2L), any());
        verify(notificationService).createNotification(eq(regularUser), eq(NotificationType.COMMUNITY_NOTICE), any(), argThat(b -> b.contains("Spam bio")), eq(null), eq(null));

        var reset = adminCommunityService.resetUsername(2L);
        assertTrue(reset.username().startsWith("user-"));
        assertEquals(11, reset.username().length());
        verify(auditService).recordAction(eq(adminUser), eq(AdminAuditService.ACTION_USERNAME_RESET), eq("COMMUNITY_PROFILE"), eq(2L), any());

        when(organizationRepository.existsByMemberInviteCodeOrManagerInviteCode(any(), any())).thenReturn(false);
        when(organizationRepository.save(any())).thenAnswer(inv -> {
            Organization o = inv.getArgument(0);
            if (o.getId() == null) o.setId(77L);
            return o;
        });

        var created = adminOrganizationService.createOrganization(new com.sustainability.admin.dto.CreateOrganizationRequest("Vayu Corp"));
        assertEquals("Vayu Corp", created.name());
        assertNotNull(created.memberInviteCode());
        assertNotNull(created.managerInviteCode());
        verify(auditService).recordAction(eq(adminUser), eq(AdminAuditService.ACTION_ORG_CREATED), eq("ORGANIZATION"), eq(77L), any());
    }
}
