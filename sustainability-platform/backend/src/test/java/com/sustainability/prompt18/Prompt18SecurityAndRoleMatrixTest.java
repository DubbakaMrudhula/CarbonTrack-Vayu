package com.sustainability.prompt18;

import com.sustainability.auth.security.AuthEntryPoint;
import com.sustainability.auth.security.CustomAccessDeniedHandler;
import com.sustainability.auth.security.CustomUserDetails;
import com.sustainability.auth.security.CustomUserDetailsService;
import com.sustainability.auth.security.JwtAuthenticationFilter;
import com.sustainability.auth.security.JwtService;
import com.sustainability.config.AppProperties;
import com.sustainability.config.CorsConfig;
import com.sustainability.config.SecurityConfig;
import com.sustainability.exception.GlobalExceptionHandler;
import com.sustainability.organization.controller.OrgPortalController;
import com.sustainability.organization.dto.OrgPortalDtos.OrgPortalSummaryResponse;
import com.sustainability.organization.dto.OrgPortalDtos.SendOrgInviteEmailResponse;
import com.sustainability.organization.dto.OrganizationDashboardResponse;
import com.sustainability.organization.service.OrgPortalService;
import com.sustainability.organization.service.OrganizationCsvExporter;
import com.sustainability.support.controller.AdminSupportController;
import com.sustainability.support.controller.SupportController;
import com.sustainability.support.dto.SupportDtos.SupportTicketResponse;
import com.sustainability.support.service.SupportTicketService;
import com.sustainability.user.entity.Role;
import com.sustainability.user.entity.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

import static org.hamcrest.Matchers.containsString;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = {
    OrgPortalController.class,
    SupportController.class,
    AdminSupportController.class
})
@Import({
    SecurityConfig.class,
    CorsConfig.class,
    AppProperties.class,
    JwtService.class,
    JwtAuthenticationFilter.class,
    AuthEntryPoint.class,
    CustomAccessDeniedHandler.class,
    GlobalExceptionHandler.class,
    OrganizationCsvExporter.class
})
@TestPropertySource(properties = {
    "app.cors.allowed-origins=http://localhost:5173",
    "app.jwt.secret=test_environment_secret_key_must_be_at_least_256_bits_long_for_vayu_test_suite_2026",
    "app.jwt.expiration-ms=3600000"
})
class Prompt18SecurityAndRoleMatrixTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private JwtService jwtService;

    @MockitoBean private CustomUserDetailsService customUserDetailsService;
    @MockitoBean private OrgPortalService orgPortalService;
    @MockitoBean private SupportTicketService supportTicketService;

    private String userToken;
    private String orgToken;
    private String adminToken;

    @BeforeEach
    void setupTokens() {
        User u = User.builder().id(1L).name("User").email("u@vayu.test").passwordHash("x").role(Role.USER).enabled(true).termsAcceptedAt(Instant.now()).build();
        User o = User.builder().id(2L).name("Org Lead").email("org@vayu.test").passwordHash("x").role(Role.ORGANIZATION).enabled(true).termsAcceptedAt(Instant.now()).build();
        User a = User.builder().id(3L).name("Admin").email("a@vayu.test").passwordHash("x").role(Role.ADMIN).enabled(true).termsAcceptedAt(Instant.now()).build();

        when(customUserDetailsService.loadUserByUsername("u@vayu.test")).thenReturn(new CustomUserDetails(u));
        when(customUserDetailsService.loadUserByUsername("org@vayu.test")).thenReturn(new CustomUserDetails(o));
        when(customUserDetailsService.loadUserByUsername("a@vayu.test")).thenReturn(new CustomUserDetails(a));

        userToken = jwtService.generateToken("u@vayu.test", Role.USER);
        orgToken = jwtService.generateToken("org@vayu.test", Role.ORGANIZATION);
        adminToken = jwtService.generateToken("a@vayu.test", Role.ADMIN);
    }

    @Test
    void unauthenticatedRequestsReturn401() throws Exception {
        mockMvc.perform(get("/api/org-portal/summary")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/org-portal/members")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/org-portal/dashboard")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/support/tickets")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/admin/support/tickets")).andExpect(status().isUnauthorized());
    }

    @Test
    void roleIsolationIsEnforcedAcrossOrgPortalSupportAndAdminEndpoints() throws Exception {
        String userHdr = "Bearer " + userToken;
        String orgHdr = "Bearer " + orgToken;
        String adminHdr = "Bearer " + adminToken;

        mockMvc.perform(get("/api/org-portal/summary").header(HttpHeaders.AUTHORIZATION, userHdr)).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/org-portal/summary").header(HttpHeaders.AUTHORIZATION, adminHdr)).andExpect(status().isForbidden());

        mockMvc.perform(get("/api/admin/support/tickets").header(HttpHeaders.AUTHORIZATION, userHdr)).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/admin/support/tickets").header(HttpHeaders.AUTHORIZATION, orgHdr)).andExpect(status().isForbidden());

        mockMvc.perform(get("/api/support/tickets").header(HttpHeaders.AUTHORIZATION, adminHdr)).andExpect(status().isForbidden());
    }

    @Test
    void orgPortalSummaryInviteEmailAndCsvExportWorkForOrganizationRole() throws Exception {
        String orgHdr = "Bearer " + orgToken;
        when(orgPortalService.getSummary()).thenReturn(new OrgPortalSummaryResponse(
            11L, "GreenWorks", "org@vayu.test", "MEM1234567", "MGR1234567", 4L, 3L, 3, Instant.now()
        ));
        when(orgPortalService.sendInviteEmail(any())).thenReturn(new SendOrgInviteEmailResponse(
            false, "NOT_CONFIGURED", "peer@vayu.test", "MEM1234567",
            "SMTP email delivery is not configured on the server. Share invite code MEM1234567 directly."
        ));
        when(orgPortalService.requireAvailableDashboardForExport("2026-11")).thenReturn(new OrganizationDashboardResponse(
            true, null, "2026-11", 3L, 3L, new BigDecimal("120.00"),
            List.of(), new BigDecimal("40.00"), null, List.of(), List.of()
        ));

        mockMvc.perform(get("/api/org-portal/summary").header(HttpHeaders.AUTHORIZATION, orgHdr))
            .andExpect(status().isOk())
            .andExpect(content().string(containsString("GreenWorks")))
            .andExpect(content().string(containsString("MEM1234567")));

        mockMvc.perform(post("/api/org-portal/invite-email")
                .header(HttpHeaders.AUTHORIZATION, orgHdr)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"recipientEmail\":\"peer@vayu.test\",\"message\":\"Join us\"}"))
            .andExpect(status().isOk())
            .andExpect(content().string(containsString("NOT_CONFIGURED")));

        mockMvc.perform(get("/api/org-portal/dashboard/export")
                .param("month", "2026-11")
                .header(HttpHeaders.AUTHORIZATION, orgHdr))
            .andExpect(status().isOk())
            .andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION, containsString("vayu-org-2026-11.csv")))
            .andExpect(content().string(containsString("Team total")));
    }

    @Test
    void supportTicketsCreateListAndAdminReplyWorkAcrossAuthorizedRoles() throws Exception {
        String userHdr = "Bearer " + userToken;
        String orgHdr = "Bearer " + orgToken;
        String adminHdr = "Bearer " + adminToken;

        SupportTicketResponse created = new SupportTicketResponse(
            5L, "TKT-ABC123", "USER", "User", "u@vayu.test",
            "Factor correction request", "DATA_CORRECTION", "HIGH",
            "Please verify the regional electricity grid emission factor.",
            "OPEN", null, null, null, "NOT_CONFIGURED", Instant.now(), Instant.now()
        );
        SupportTicketResponse replied = new SupportTicketResponse(
            5L, "TKT-ABC123", "USER", "User", "u@vayu.test",
            "Factor correction request", "DATA_CORRECTION", "HIGH",
            "Please verify the regional electricity grid emission factor.",
            "RESOLVED", "Updated and verified.", "Admin", Instant.now(), "SENT", Instant.now(), Instant.now()
        );

        when(supportTicketService.createTicket(any())).thenReturn(created);
        when(supportTicketService.listMyTickets()).thenReturn(List.of(created));
        when(supportTicketService.listAdminTickets(null)).thenReturn(List.of(created));
        when(supportTicketService.replyTicket(eq(5L), any())).thenReturn(replied);

        mockMvc.perform(post("/api/support/tickets")
                .header(HttpHeaders.AUTHORIZATION, userHdr)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"subject\":\"Factor correction request\",\"category\":\"DATA_CORRECTION\",\"priority\":\"HIGH\",\"message\":\"Please verify the regional electricity grid emission factor.\"}"))
            .andExpect(status().isCreated())
            .andExpect(content().string(containsString("TKT-ABC123")));

        mockMvc.perform(get("/api/support/tickets").header(HttpHeaders.AUTHORIZATION, orgHdr))
            .andExpect(status().isOk())
            .andExpect(content().string(containsString("TKT-ABC123")));

        mockMvc.perform(get("/api/admin/support/tickets").header(HttpHeaders.AUTHORIZATION, adminHdr))
            .andExpect(status().isOk())
            .andExpect(content().string(containsString("TKT-ABC123")));

        mockMvc.perform(patch("/api/admin/support/tickets/5/reply")
                .header(HttpHeaders.AUTHORIZATION, adminHdr)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"status\":\"RESOLVED\",\"adminReply\":\"Updated and verified.\"}"))
            .andExpect(status().isOk())
            .andExpect(content().string(containsString("RESOLVED")))
            .andExpect(content().string(containsString("Updated and verified.")));
    }
}
