package com.sustainability.support.service;

import com.sustainability.admin.service.AdminAuditService;
import com.sustainability.common.AppEmailSender;
import com.sustainability.common.AppEmailSender.EmailDeliveryStatus;
import com.sustainability.common.RateLimiter;
import com.sustainability.config.AppProperties;
import com.sustainability.exception.ResourceNotFoundException;
import com.sustainability.exception.TooManyRequestsException;
import com.sustainability.organization.entity.Organization;
import com.sustainability.organization.entity.OrganizationMember;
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
import com.sustainability.user.entity.Role;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.util.HtmlUtils;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
public class SupportTicketService {

    private static final Set<String> VALID_CATEGORIES = Set.of(
        "ISSUE", "DATA_CORRECTION", "ORGANIZATION", "FEATURE_REQUEST", "OTHER"
    );
    private static final Set<String> VALID_PRIORITIES = Set.of("LOW", "MEDIUM", "HIGH");
    private static final Set<String> VALID_STATUSES = Set.of("OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED");

    private final SupportTicketRepository ticketRepository;
    private final UserRepository userRepository;
    private final RateLimiter rateLimiter;
    private final CodeGenerator codeGenerator;
    private final AppEmailSender appEmailSender;
    private final AppProperties appProperties;
    private final AdminAuditService auditService;
    private final ObjectProvider<OrganizationRepository> organizationRepositoryProvider;
    private final ObjectProvider<OrganizationMemberRepository> organizationMemberRepositoryProvider;

    public SupportTicketService(
        SupportTicketRepository ticketRepository,
        UserRepository userRepository,
        RateLimiter rateLimiter,
        CodeGenerator codeGenerator,
        AppEmailSender appEmailSender,
        AppProperties appProperties,
        AdminAuditService auditService
    ) {
        this(
            ticketRepository,
            userRepository,
            rateLimiter,
            codeGenerator,
            appEmailSender,
            appProperties,
            auditService,
            null,
            null
        );
    }

    public SupportTicketService(
        SupportTicketRepository ticketRepository,
        UserRepository userRepository,
        RateLimiter rateLimiter,
        CodeGenerator codeGenerator,
        AppEmailSender appEmailSender,
        AppProperties appProperties,
        AdminAuditService auditService,
        ObjectProvider<OrganizationRepository> organizationRepositoryProvider
    ) {
        this(
            ticketRepository,
            userRepository,
            rateLimiter,
            codeGenerator,
            appEmailSender,
            appProperties,
            auditService,
            organizationRepositoryProvider,
            null
        );
    }

    @Autowired
    public SupportTicketService(
        SupportTicketRepository ticketRepository,
        UserRepository userRepository,
        RateLimiter rateLimiter,
        CodeGenerator codeGenerator,
        AppEmailSender appEmailSender,
        AppProperties appProperties,
        AdminAuditService auditService,
        ObjectProvider<OrganizationRepository> organizationRepositoryProvider,
        ObjectProvider<OrganizationMemberRepository> organizationMemberRepositoryProvider
    ) {
        this.ticketRepository = ticketRepository;
        this.userRepository = userRepository;
        this.rateLimiter = rateLimiter;
        this.codeGenerator = codeGenerator;
        this.appEmailSender = appEmailSender;
        this.appProperties = appProperties;
        this.auditService = auditService;
        this.organizationRepositoryProvider = organizationRepositoryProvider;
        this.organizationMemberRepositoryProvider = organizationMemberRepositoryProvider;
    }

    private String resolveContactEmail(User user) {
        if (user.getRole() == Role.ORGANIZATION && organizationRepositoryProvider != null) {
            OrganizationRepository orgRepo = organizationRepositoryProvider.getIfAvailable();
            if (orgRepo != null) {
                String orgEmail = orgRepo.findByOwnerUserId(user.getId())
                    .map(Organization::getContactEmail)
                    .orElse(null);
                if (StringUtils.hasText(orgEmail)) {
                    return orgEmail.trim().toLowerCase(Locale.ROOT);
                }
            }
        }
        return user.getEmail();
    }

    private User getAuthenticatedUser() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || auth.getName() == null) {
            throw new BadCredentialsException("No authenticated user in security context");
        }
        String email = auth.getName().toLowerCase().trim();
        return userRepository.findByEmail(email)
            .orElseThrow(() -> new ResourceNotFoundException("Authenticated user not found"));
    }

    @Transactional
    public SupportTicketResponse createTicket(CreateSupportTicketRequest request) {
        User user = getAuthenticatedUser();
        if (user.getRole() != Role.USER && user.getRole() != Role.ORGANIZATION) {
            throw new BadCredentialsException("Only personal and organization accounts can raise support tickets");
        }

        if (!rateLimiter.allowRequest("support-create:" + user.getId(), 5, Duration.ofHours(1))) {
            throw new TooManyRequestsException("Too many support tickets submitted this hour. Please wait and try again.");
        }

        String category = normalizeEnum(request.category(), VALID_CATEGORIES, "category");
        String priority = StringUtils.hasText(request.priority())
            ? normalizeEnum(request.priority(), VALID_PRIORITIES, "priority")
            : "MEDIUM";
        String subject = request.subject().trim();
        String message = request.message().trim();
        String code = generateUniqueTicketCode();

        String contactEmail = resolveContactEmail(user);

        Organization routedOrganization = null;
        String targetLevel = "ADMIN";
        if (user.getRole() == Role.USER && organizationMemberRepositoryProvider != null) {
            OrganizationMemberRepository memberRepo = organizationMemberRepositoryProvider.getIfAvailable();
            if (memberRepo != null) {
                OrganizationMember membership = memberRepo.findByUserIdWithOrganization(user.getId()).orElse(null);
                if (membership != null && membership.getOrganization() != null) {
                    routedOrganization = membership.getOrganization();
                    targetLevel = "ORGANIZATION";
                }
            }
        } else if (user.getRole() == Role.ORGANIZATION && organizationRepositoryProvider != null) {
            OrganizationRepository orgRepo = organizationRepositoryProvider.getIfAvailable();
            if (orgRepo != null) {
                routedOrganization = orgRepo.findByOwnerUserId(user.getId()).orElse(null);
            }
        }

        SupportTicket ticket = SupportTicket.builder()
            .ticketCode(code)
            .createdByUser(user)
            .creatorRole(user.getRole().name())
            .contactEmail(contactEmail)
            .subject(subject)
            .category(category)
            .priority(priority)
            .message(message)
            .status("OPEN")
            .organization(routedOrganization)
            .targetLevel(targetLevel)
            .build();

        SupportTicket saved = ticketRepository.save(ticket);

        EmailDeliveryStatus status = sendCreationEmails(saved, user.getName());
        saved.setEmailStatus(status.name());
        saved = ticketRepository.save(saved);
        return toResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<SupportTicketResponse> listMyTickets() {
        User user = getAuthenticatedUser();
        return ticketRepository.findByCreatorWithUsers(user.getId()).stream()
            .map(this::toResponse)
            .toList();
    }

    @Transactional(readOnly = true)
    public SupportTicketResponse getMyTicket(Long id) {
        User user = getAuthenticatedUser();
        SupportTicket ticket = ticketRepository.findByIdAndCreator(id, user.getId())
            .orElseThrow(() -> new ResourceNotFoundException("Support ticket not found."));
        return toResponse(ticket);
    }

    @Transactional(readOnly = true)
    public List<SupportTicketResponse> listAdminTickets(String statusFilter) {
        boolean hasStatus = StringUtils.hasText(statusFilter) && !"ALL".equalsIgnoreCase(statusFilter.trim());
        String normalized = hasStatus ? normalizeEnum(statusFilter, VALID_STATUSES, "status") : "";
        return ticketRepository.findAllForAdmin(hasStatus, normalized).stream()
            .map(this::toResponse)
            .toList();
    }

    @Transactional(readOnly = true)
    public List<SupportTicketResponse> listOrganizationTickets(String statusFilter) {
        Organization org = getOwnedOrganization();
        boolean hasStatus = StringUtils.hasText(statusFilter) && !"ALL".equalsIgnoreCase(statusFilter.trim());
        String normalized = hasStatus ? normalizeEnum(statusFilter, VALID_STATUSES, "status") : "";
        return ticketRepository.findAllForOrganization(org.getId(), hasStatus, normalized).stream()
            .map(this::toResponse)
            .toList();
    }

    @Transactional
    public SupportTicketResponse replyOrganizationTicket(Long id, OrgReplySupportTicketRequest request) {
        User orgUser = getAuthenticatedUser();
        Organization org = getOwnedOrganization(orgUser);
        SupportTicket ticket = ticketRepository.findByIdAndOrganization(id, org.getId())
            .orElseThrow(() -> new ResourceNotFoundException("Support ticket not found for your organization."));

        String nextStatus = normalizeEnum(request.status(), VALID_STATUSES, "status");
        ticket.setStatus(nextStatus);
        if (request.orgReply() != null) {
            String trimmedReply = request.orgReply().trim();
            ticket.setOrgReply(trimmedReply.isEmpty() ? null : trimmedReply);
        }
        ticket.setOrgRepliedByUser(orgUser);
        ticket.setOrgRepliedAt(Instant.now());

        String replyBody = StringUtils.hasText(ticket.getOrgReply())
            ? ticket.getOrgReply()
            : "Your organization updated this ticket status to " + nextStatus + ".";
        EmailDeliveryStatus emailStatus = sendCustomUpdateEmail(
            ticket,
            org.getName() + " Support Update",
            replyBody,
            ticket.getContactEmail(),
            appEmailSender.resolveFrontendBaseUrl() + "/support"
        );
        ticket.setEmailStatus(emailStatus.name());

        SupportTicket saved = ticketRepository.save(ticket);
        return toResponse(saved);
    }

    @Transactional
    public SupportTicketResponse escalateTicketToAdmin(Long id, EscalateSupportTicketRequest request) {
        getAuthenticatedUser();
        Organization org = getOwnedOrganization();
        SupportTicket ticket = ticketRepository.findByIdAndOrganization(id, org.getId())
            .orElseThrow(() -> new ResourceNotFoundException("Support ticket not found for your organization."));

        if ("RESOLVED".equals(ticket.getStatus()) || "CLOSED".equals(ticket.getStatus())) {
            throw new IllegalArgumentException("Resolved or closed tickets cannot be escalated.");
        }
        if (ticket.isEscalatedToAdmin() && "ADMIN".equals(ticket.getTargetLevel())) {
            throw new IllegalArgumentException("This ticket has already been escalated to Admin.");
        }

        String reason = request != null && StringUtils.hasText(request.reason())
            ? request.reason().trim()
            : "Escalated by " + org.getName() + " for Admin review.";

        ticket.setTargetLevel("ADMIN");
        ticket.setEscalatedToAdmin(true);
        ticket.setEscalatedAt(Instant.now());
        ticket.setEscalationReason(reason);
        if ("OPEN".equals(ticket.getStatus())) {
            ticket.setStatus("IN_PROGRESS");
        }

        SupportTicket saved = ticketRepository.save(ticket);

        String adminEmail = appProperties.getAdmin() != null ? appProperties.getAdmin().getEmail() : "";
        if (StringUtils.hasText(adminEmail)) {
            String adminHtml = buildCreationHtml(saved, "Admin Team", resolveAdminSupportUrl());
            appEmailSender.sendEmail(
                adminEmail.trim(),
                "[Admin Alert] Escalated ticket " + saved.getTicketCode() + " from " + org.getName(),
                "Ticket " + saved.getTicketCode() + " was escalated by " + org.getName() + ".\nReason: " + reason,
                adminHtml
            );
        }

        EmailDeliveryStatus memberEmailStatus = sendCustomUpdateEmail(
            saved,
            "Escalated to Vayu Admin",
            "Your organization (" + org.getName() + ") escalated this ticket to Vayu Admin.\nNote: " + reason,
            saved.getContactEmail(),
            appEmailSender.resolveFrontendBaseUrl() + "/support"
        );
        saved.setEmailStatus(memberEmailStatus.name());
        saved = ticketRepository.save(saved);
        return toResponse(saved);
    }

    private Organization getOwnedOrganization() {
        return getOwnedOrganization(getAuthenticatedUser());
    }

    private Organization getOwnedOrganization(User orgUser) {
        if (orgUser.getRole() != Role.ORGANIZATION) {
            throw new BadCredentialsException("Organization role required");
        }
        if (organizationRepositoryProvider == null) {
            throw new ResourceNotFoundException("Organization repository is unavailable.");
        }
        OrganizationRepository orgRepo = organizationRepositoryProvider.getIfAvailable();
        if (orgRepo == null) {
            throw new ResourceNotFoundException("Organization repository is unavailable.");
        }
        return orgRepo.findByOwnerUserId(orgUser.getId())
            .orElseThrow(() -> new ResourceNotFoundException("Organization account not linked to an organization."));
    }

    @Transactional
    public SupportTicketResponse replyTicket(Long id, ReplySupportTicketRequest request) {
        User admin = getAuthenticatedUser();
        if (admin.getRole() != Role.ADMIN) {
            throw new BadCredentialsException("Administrator role required");
        }
        SupportTicket ticket = ticketRepository.findByIdWithUsers(id)
            .orElseThrow(() -> new ResourceNotFoundException("Support ticket not found."));

        String nextStatus = normalizeEnum(request.status(), VALID_STATUSES, "status");
        ticket.setStatus(nextStatus);
        if (request.adminReply() != null) {
            String trimmedReply = request.adminReply().trim();
            ticket.setAdminReply(trimmedReply.isEmpty() ? null : trimmedReply);
        }
        ticket.setRepliedByUser(admin);
        ticket.setRepliedAt(Instant.now());

        EmailDeliveryStatus emailStatus = sendUpdateEmail(ticket);
        ticket.setEmailStatus(emailStatus.name());

        if (ticket.isEscalatedToAdmin() && ticket.getOrganization() != null) {
            String orgEmail = resolveOrgNotificationEmail(ticket.getOrganization());
            if (StringUtils.hasText(orgEmail) && !orgEmail.trim().equalsIgnoreCase(ticket.getContactEmail())) {
                String replyText = StringUtils.hasText(ticket.getAdminReply()) ? ticket.getAdminReply() : "Status updated by Admin.";
                sendCustomUpdateEmail(
                    ticket,
                    "Admin Response on Escalated Ticket",
                    replyText,
                    orgEmail.trim(),
                    appEmailSender.resolveFrontendBaseUrl() + "/org/support"
                );
            }
        }

        SupportTicket saved = ticketRepository.save(ticket);
        auditService.recordAction(
            admin,
            AdminAuditService.ACTION_SUPPORT_UPDATED,
            "SUPPORT_TICKET",
            saved.getId(),
            "Updated ticket " + saved.getTicketCode() + " to status " + saved.getStatus()
        );
        return toResponse(saved);
    }

    private EmailDeliveryStatus sendCreationEmails(SupportTicket ticket, String creatorName) {
        String subject = "[" + ticket.getTicketCode() + "] Support ticket received: " + ticket.getSubject();
        String plain = """
            Hello %s,

            Your Vayu support ticket (%s) has been recorded.
            Subject: %s
            Category: %s
            Priority: %s
            Status: %s

            Message:
            %s
            """.formatted(
            creatorName, ticket.getTicketCode(), ticket.getSubject(),
            ticket.getCategory(), ticket.getPriority(), ticket.getStatus(), ticket.getMessage()
        );
        String supportUrl = resolveSupportUrl(ticket.getCreatorRole());
        String html = buildCreationHtml(ticket, creatorName, supportUrl);

        EmailDeliveryStatus userEmailStatus = appEmailSender.sendEmail(ticket.getContactEmail(), subject, plain, html);

        if ("ORGANIZATION".equalsIgnoreCase(ticket.getTargetLevel()) && ticket.getOrganization() != null) {
            String orgEmail = resolveOrgNotificationEmail(ticket.getOrganization());
            if (StringUtils.hasText(orgEmail) && !orgEmail.trim().equalsIgnoreCase(ticket.getContactEmail())) {
                String orgHtml = buildCreationHtml(ticket, ticket.getOrganization().getName(), appEmailSender.resolveFrontendBaseUrl() + "/org/support");
                appEmailSender.sendEmail(
                    orgEmail.trim(),
                    "[Org Support] New member ticket " + ticket.getTicketCode() + " from " + creatorName,
                    plain,
                    orgHtml
                );
            }
        } else {
            String adminEmail = appProperties.getAdmin() != null ? appProperties.getAdmin().getEmail() : "";
            if (StringUtils.hasText(adminEmail) && !adminEmail.trim().equalsIgnoreCase(ticket.getContactEmail())) {
                String adminHtml = buildCreationHtml(ticket, "Admin Team", resolveAdminSupportUrl());
                appEmailSender.sendEmail(
                    adminEmail.trim(),
                    "[Admin Alert] New support ticket " + ticket.getTicketCode() + " (" + ticket.getCreatorRole() + ")",
                    plain,
                    adminHtml
                );
            }
        }
        return userEmailStatus;
    }

    private String resolveOrgNotificationEmail(Organization org) {
        if (org == null) return null;
        if (StringUtils.hasText(org.getContactEmail())) {
            return org.getContactEmail();
        }
        if (org.getOwnerUser() != null && StringUtils.hasText(org.getOwnerUser().getEmail())) {
            return org.getOwnerUser().getEmail();
        }
        return null;
    }

    private EmailDeliveryStatus sendCustomUpdateEmail(
        SupportTicket ticket,
        String headingLabel,
        String replyText,
        String recipientEmail,
        String supportUrl
    ) {
        String subject = "[" + ticket.getTicketCode() + "] " + headingLabel + " (" + ticket.getStatus() + ")";
        String recipientName = ticket.getCreatedByUser() != null ? ticket.getCreatedByUser().getName() : "there";
        String plain = """
            Hello %s,

            Your support ticket (%s: %s) has an update.
            Status: %s

            %s:
            %s
            """.formatted(recipientName, ticket.getTicketCode(), ticket.getSubject(), ticket.getStatus(), headingLabel, replyText);
        String html = buildUpdateHtml(ticket, recipientName, replyText, supportUrl);
        return appEmailSender.sendEmail(recipientEmail, subject, plain, html);
    }

    private EmailDeliveryStatus sendUpdateEmail(SupportTicket ticket) {
        String subject = "[" + ticket.getTicketCode() + "] Ticket status updated to " + ticket.getStatus();
        String replyText = StringUtils.hasText(ticket.getAdminReply()) ? ticket.getAdminReply() : "Status updated by support.";
        String recipientName = ticket.getCreatedByUser() != null ? ticket.getCreatedByUser().getName() : "there";
        String plain = """
            Hello %s,

            Your support ticket (%s: %s) has been updated.
            New status: %s

            Support team response:
            %s
            """.formatted(
            recipientName,
            ticket.getTicketCode(),
            ticket.getSubject(),
            ticket.getStatus(),
            replyText
        );
        String supportUrl = resolveSupportUrl(ticket.getCreatorRole());
        String html = buildUpdateHtml(ticket, recipientName, replyText, supportUrl);
        return appEmailSender.sendEmail(ticket.getContactEmail(), subject, plain, html);
    }

    private String resolveSupportUrl(String creatorRole) {
        String base = appEmailSender.resolveFrontendBaseUrl();
        return "ORGANIZATION".equalsIgnoreCase(creatorRole) ? base + "/org/support" : base + "/support";
    }

    private String resolveAdminSupportUrl() {
        return appEmailSender.resolveFrontendBaseUrl() + "/admin/support";
    }

    private String buildCreationHtml(SupportTicket ticket, String recipientName, String supportUrl) {
        String escName = HtmlUtils.htmlEscape(recipientName);
        String escCode = HtmlUtils.htmlEscape(ticket.getTicketCode());
        String escSubject = HtmlUtils.htmlEscape(ticket.getSubject());
        String escCategory = HtmlUtils.htmlEscape(ticket.getCategory().replace('_', ' '));
        String escRole = HtmlUtils.htmlEscape(ticket.getCreatorRole());
        String escMessage = HtmlUtils.htmlEscape(ticket.getMessage());
        String escUrl = HtmlUtils.htmlEscape(supportUrl);

        String priorityBadge = renderPriorityBadge(ticket.getPriority());
        String statusBadge = renderStatusBadge(ticket.getStatus());

        String bodyHtml = """
            <p style="margin:0 0 14px;">Hello <strong style="color:#0D3B2E;">%s</strong>,</p>
            <p style="margin:0 0 18px;">
              We received your support ticket and logged it in our queue under reference <strong style="color:#065F46;">%s</strong>.
            </p>
            <table role="presentation" width="100%%" cellspacing="0" cellpadding="0" style="margin:0 0 18px;border:1px solid #D1E7DD;border-radius:10px;overflow:hidden;border-collapse:separate;">
              <tr>
                <td style="width:130px;padding:10px 14px;background-color:#F2FBF6;font-size:12.5px;font-weight:700;color:#065F46;border-bottom:1px solid #E2EEE6;">Ticket ID</td>
                <td style="padding:10px 14px;font-family:'Courier New',Courier,monospace;font-size:13.5px;font-weight:700;color:#111815;border-bottom:1px solid #E2EEE6;">%s</td>
              </tr>
              <tr>
                <td style="padding:10px 14px;background-color:#F2FBF6;font-size:12.5px;font-weight:700;color:#065F46;border-bottom:1px solid #E2EEE6;">Account Type</td>
                <td style="padding:10px 14px;font-size:13.5px;color:#1F2937;border-bottom:1px solid #E2EEE6;">%s</td>
              </tr>
              <tr>
                <td style="padding:10px 14px;background-color:#F2FBF6;font-size:12.5px;font-weight:700;color:#065F46;border-bottom:1px solid #E2EEE6;">Subject</td>
                <td style="padding:10px 14px;font-size:13.5px;font-weight:600;color:#111815;border-bottom:1px solid #E2EEE6;">%s</td>
              </tr>
              <tr>
                <td style="padding:10px 14px;background-color:#F2FBF6;font-size:12.5px;font-weight:700;color:#065F46;border-bottom:1px solid #E2EEE6;">Category</td>
                <td style="padding:10px 14px;font-size:13.5px;color:#1F2937;border-bottom:1px solid #E2EEE6;">%s</td>
              </tr>
              <tr>
                <td style="padding:10px 14px;background-color:#F2FBF6;font-size:12.5px;font-weight:700;color:#065F46;border-bottom:1px solid #E2EEE6;">Priority</td>
                <td style="padding:10px 14px;border-bottom:1px solid #E2EEE6;">%s</td>
              </tr>
              <tr>
                <td style="padding:10px 14px;background-color:#F2FBF6;font-size:12.5px;font-weight:700;color:#065F46;">Status</td>
                <td style="padding:10px 14px;">%s</td>
              </tr>
            </table>
            <div style="margin:0 0 20px;padding:14px 16px;background-color:#F8FCFA;border:1px solid #D1E7DD;border-left:4px solid #10B981;border-radius:8px;">
              <div style="font-size:11.5px;font-weight:700;letter-spacing:0.05em;text-transform:uppercase;color:#047857;margin-bottom:6px;">Ticket Description</div>
              <div style="font-size:13.5px;color:#1F2937;white-space:pre-wrap;">%s</div>
            </div>
            <p style="margin:0;text-align:center;">
              <a href="%s" style="display:inline-block;padding:11px 24px;background-color:#15803D;background:linear-gradient(135deg,#15803D 0%%,#059669 100%%);color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:700;border-radius:8px;">
                View Ticket Status
              </a>
            </p>
            """.formatted(
            escName, escCode, escCode, escRole, escSubject, escCategory,
            priorityBadge, statusBadge, escMessage, escUrl
        );

        return AppEmailSender.renderBrandedEmail(
            "SUPPORT CONFIRMATION",
            "Ticket " + ticket.getTicketCode() + " Received",
            "Our team will review your request and update you here",
            "linear-gradient(135deg,#0D3B2E 0%,#156247 55%,#0D9488 100%)",
            "#156247",
            bodyHtml,
            "You can reply or track progress anytime from your Vayu Support page."
        );
    }

    private String buildUpdateHtml(SupportTicket ticket, String recipientName, String replyText, String supportUrl) {
        String escName = HtmlUtils.htmlEscape(recipientName);
        String escCode = HtmlUtils.htmlEscape(ticket.getTicketCode());
        String escSubject = HtmlUtils.htmlEscape(ticket.getSubject());
        String escReply = HtmlUtils.htmlEscape(replyText);
        String escUrl = HtmlUtils.htmlEscape(supportUrl);
        String statusBadge = renderStatusBadge(ticket.getStatus());

        String headerGradient = "RESOLVED".equals(ticket.getStatus())
            ? "linear-gradient(135deg,#064E3B 0%,#15803D 60%,#10B981 100%)"
            : "IN_PROGRESS".equals(ticket.getStatus())
            ? "linear-gradient(135deg,#134E4A 0%,#0F766E 60%,#14B8A6 100%)"
            : "linear-gradient(135deg,#1E293B 0%,#334155 60%,#475569 100%)";
        String headerBg = "IN_PROGRESS".equals(ticket.getStatus()) ? "#0F766E"
            : "CLOSED".equals(ticket.getStatus()) ? "#334155" : "#15803D";

        String bodyHtml = """
            <p style="margin:0 0 14px;">Hello <strong style="color:#0D3B2E;">%s</strong>,</p>
            <p style="margin:0 0 18px;">
              There is an update on your support ticket <strong style="color:#065F46;">%s</strong>.
            </p>
            <table role="presentation" width="100%%" cellspacing="0" cellpadding="0" style="margin:0 0 18px;border:1px solid #D1E7DD;border-radius:10px;overflow:hidden;border-collapse:separate;">
              <tr>
                <td style="width:130px;padding:10px 14px;background-color:#F2FBF6;font-size:12.5px;font-weight:700;color:#065F46;border-bottom:1px solid #E2EEE6;">Ticket ID</td>
                <td style="padding:10px 14px;font-family:'Courier New',Courier,monospace;font-size:13.5px;font-weight:700;color:#111815;border-bottom:1px solid #E2EEE6;">%s</td>
              </tr>
              <tr>
                <td style="padding:10px 14px;background-color:#F2FBF6;font-size:12.5px;font-weight:700;color:#065F46;border-bottom:1px solid #E2EEE6;">Subject</td>
                <td style="padding:10px 14px;font-size:13.5px;font-weight:600;color:#111815;border-bottom:1px solid #E2EEE6;">%s</td>
              </tr>
              <tr>
                <td style="padding:10px 14px;background-color:#F2FBF6;font-size:12.5px;font-weight:700;color:#065F46;">New Status</td>
                <td style="padding:10px 14px;">%s</td>
              </tr>
            </table>
            <div style="margin:0 0 20px;padding:16px 18px;background-color:#ECFDF5;border:1px solid #A7F3D0;border-left:4px solid #059669;border-radius:8px;">
              <div style="font-size:11.5px;font-weight:700;letter-spacing:0.05em;text-transform:uppercase;color:#047857;margin-bottom:6px;">Support Team Response</div>
              <div style="font-size:14px;color:#064E3B;white-space:pre-wrap;">%s</div>
            </div>
            <p style="margin:0;text-align:center;">
              <a href="%s" style="display:inline-block;padding:11px 24px;background-color:#15803D;background:linear-gradient(135deg,#15803D 0%%,#059669 100%%);color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:700;border-radius:8px;">
                Open Support Tickets
              </a>
            </p>
            """.formatted(
            escName, escCode, escCode, escSubject, statusBadge, escReply, escUrl
        );

        return AppEmailSender.renderBrandedEmail(
            "TICKET UPDATE",
            "Ticket " + ticket.getTicketCode() + " is now " + ticket.getStatus().replace('_', ' '),
            "Support desk response and resolution status",
            headerGradient,
            headerBg,
            bodyHtml,
            "Need anything else? Submit a follow-up ticket from your Vayu Support workspace."
        );
    }

    private String renderStatusBadge(String status) {
        return switch (status) {
            case "RESOLVED" -> AppEmailSender.renderBadge("RESOLVED", "#D1FAE5", "#065F46", "#6EE7B7");
            case "IN_PROGRESS" -> AppEmailSender.renderBadge("IN PROGRESS", "#CCFBF1", "#0F766E", "#5EEAD4");
            case "CLOSED" -> AppEmailSender.renderBadge("CLOSED", "#E2E8F0", "#334155", "#CBD5E1");
            default -> AppEmailSender.renderBadge("OPEN", "#FEF3C7", "#92400E", "#FCD34D");
        };
    }

    private String renderPriorityBadge(String priority) {
        return switch (priority) {
            case "HIGH" -> AppEmailSender.renderBadge("HIGH", "#FEE2E2", "#B91C1C", "#FCA5A5");
            case "LOW" -> AppEmailSender.renderBadge("LOW", "#D1FAE5", "#047857", "#6EE7B7");
            default -> AppEmailSender.renderBadge("MEDIUM", "#FEF3C7", "#B45309", "#FCD34D");
        };
    }

    private String generateUniqueTicketCode() {
        for (int i = 0; i < 20; i++) {
            String candidate = "TKT-" + codeGenerator.randomInviteCode(6);
            if (!ticketRepository.existsByTicketCode(candidate)) {
                return candidate;
            }
        }
        throw new IllegalStateException("Unable to generate unique ticket code");
    }

    private String normalizeEnum(String raw, Set<String> allowed, String field) {
        String val = raw == null ? "" : raw.trim().toUpperCase(Locale.ROOT);
        if (!allowed.contains(val)) {
            throw new IllegalArgumentException("Invalid " + field + ": " + raw);
        }
        return val;
    }

    private SupportTicketResponse toResponse(SupportTicket t) {
        return new SupportTicketResponse(
            t.getId(),
            t.getTicketCode(),
            t.getCreatorRole(),
            t.getCreatedByUser() != null ? t.getCreatedByUser().getName() : "",
            t.getContactEmail(),
            t.getSubject(),
            t.getCategory(),
            t.getPriority(),
            t.getMessage(),
            t.getStatus(),
            t.getAdminReply(),
            t.getRepliedByUser() != null ? t.getRepliedByUser().getName() : null,
            t.getRepliedAt(),
            t.getEmailStatus(),
            t.getCreatedAt(),
            t.getUpdatedAt(),
            t.getOrganization() != null ? t.getOrganization().getId() : null,
            t.getOrganization() != null ? t.getOrganization().getName() : null,
            t.getTargetLevel(),
            t.getOrgReply(),
            t.getOrgRepliedByUser() != null ? t.getOrgRepliedByUser().getName() : null,
            t.getOrgRepliedAt(),
            t.isEscalatedToAdmin(),
            t.getEscalatedAt(),
            t.getEscalationReason()
        );
    }
}
