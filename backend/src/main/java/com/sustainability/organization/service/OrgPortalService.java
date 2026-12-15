package com.sustainability.organization.service;

import com.sustainability.common.AppEmailSender;
import com.sustainability.common.AppEmailSender.EmailDeliveryStatus;
import com.sustainability.common.RateLimiter;
import com.sustainability.config.AppProperties;
import com.sustainability.exception.ConflictException;
import com.sustainability.exception.ResourceNotFoundException;
import com.sustainability.exception.TooManyRequestsException;
import com.sustainability.organization.dto.OrgMemberSummaryDto;
import com.sustainability.organization.dto.OrgPortalDtos.OrgPortalSummaryResponse;
import com.sustainability.organization.dto.OrgPortalDtos.OrgVerificationDocSummary;
import com.sustainability.organization.dto.OrgPortalDtos.OrgVerificationResponse;
import com.sustainability.organization.dto.OrgPortalDtos.SendOrgInviteEmailRequest;
import com.sustainability.organization.dto.OrgPortalDtos.SendOrgInviteEmailResponse;
import com.sustainability.organization.dto.OrgPortalDtos.SubmitOrgVerificationRequest;
import com.sustainability.organization.dto.OrgPortalDtos.UpdateOrgPortalProfileRequest;
import com.sustainability.organization.dto.OrgPortalDtos.VerificationDocumentItem;
import com.sustainability.organization.dto.OrganizationDashboardResponse;
import com.sustainability.organization.entity.Organization;
import com.sustainability.organization.entity.OrganizationMember;
import com.sustainability.organization.entity.OrganizationVerificationDocument;
import com.sustainability.organization.repository.OrganizationMemberRepository;
import com.sustainability.organization.repository.OrganizationRepository;
import com.sustainability.organization.repository.OrganizationVerificationDocumentRepository;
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
import java.util.Map;

@Service
public class OrgPortalService {

    private final UserRepository userRepository;
    private final OrganizationRepository organizationRepository;
    private final OrganizationMemberRepository memberRepository;
    private final OrganizationService organizationService;
    private final CodeGenerator codeGenerator;
    private final AppProperties appProperties;
    private final RateLimiter rateLimiter;
    private final AppEmailSender appEmailSender;
    private final ObjectProvider<OrganizationVerificationDocumentRepository> documentRepositoryProvider;

    public OrgPortalService(
        UserRepository userRepository,
        OrganizationRepository organizationRepository,
        OrganizationMemberRepository memberRepository,
        OrganizationService organizationService,
        CodeGenerator codeGenerator,
        AppProperties appProperties,
        RateLimiter rateLimiter,
        AppEmailSender appEmailSender
    ) {
        this(
            userRepository,
            organizationRepository,
            memberRepository,
            organizationService,
            codeGenerator,
            appProperties,
            rateLimiter,
            appEmailSender,
            null
        );
    }

    @Autowired
    public OrgPortalService(
        UserRepository userRepository,
        OrganizationRepository organizationRepository,
        OrganizationMemberRepository memberRepository,
        OrganizationService organizationService,
        CodeGenerator codeGenerator,
        AppProperties appProperties,
        RateLimiter rateLimiter,
        AppEmailSender appEmailSender,
        ObjectProvider<OrganizationVerificationDocumentRepository> documentRepositoryProvider
    ) {
        this.userRepository = userRepository;
        this.organizationRepository = organizationRepository;
        this.memberRepository = memberRepository;
        this.organizationService = organizationService;
        this.codeGenerator = codeGenerator;
        this.appProperties = appProperties;
        this.rateLimiter = rateLimiter;
        this.appEmailSender = appEmailSender;
        this.documentRepositoryProvider = documentRepositoryProvider;
    }

    private User getAuthenticatedOrgUser() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || auth.getName() == null) {
            throw new BadCredentialsException("No authenticated user in security context");
        }
        String email = auth.getName().toLowerCase().trim();
        User user = userRepository.findByEmail(email)
            .orElseThrow(() -> new ResourceNotFoundException("Authenticated organization user not found"));
        if (user.getRole() != Role.ORGANIZATION) {
            throw new BadCredentialsException("Organization account role required");
        }
        return user;
    }

    private Organization requireOwnedOrganization() {
        User user = getAuthenticatedOrgUser();
        return organizationRepository.findByOwnerUserId(user.getId())
            .orElseGet(() -> {
                String memberCode = generateUniqueCode(null);
                String managerCode = generateUniqueCode(memberCode);
                return organizationRepository.save(
                    Organization.builder()
                        .name(user.getName())
                        .ownerUser(user)
                        .contactEmail(user.getEmail())
                        .memberInviteCode(memberCode)
                        .managerInviteCode(managerCode)
                        .build()
                );
            });
    }

    private void requireVerifiedOrganization(Organization org, String action) {
        String status = org.getVerificationStatus() != null ? org.getVerificationStatus() : "UNSUBMITTED";
        if ("REJECTED".equalsIgnoreCase(status)) {
            throw new ConflictException("Your organization verification document was rejected. Please re-submit updated documents before " + action + ".");
        }
        if (!"VERIFIED".equalsIgnoreCase(status)) {
            throw new ConflictException("Organization document verification is required before " + action + ".");
        }
    }

    @Transactional
    public OrgPortalSummaryResponse getSummary() {
        Organization org = requireOwnedOrganization();
        return toSummary(org);
    }

    @Transactional
    public OrgPortalSummaryResponse updateProfile(UpdateOrgPortalProfileRequest request) {
        Organization org = requireOwnedOrganization();
        if (StringUtils.hasText(request.orgName())) {
            String trimmed = request.orgName().trim();
            if (trimmed.length() < 2 || trimmed.length() > 80) {
                throw new IllegalArgumentException("Organization name must be between 2 and 80 characters");
            }
            org.setName(trimmed);
        }
        if (StringUtils.hasText(request.contactEmail())) {
            org.setContactEmail(request.contactEmail().trim().toLowerCase());
        }
        Organization saved = organizationRepository.save(org);
        return toSummary(saved);
    }

    @Transactional(readOnly = true)
    public List<OrgMemberSummaryDto> listMembers() {
        Organization org = requireOwnedOrganization();
        if (!"VERIFIED".equalsIgnoreCase(org.getVerificationStatus())) {
            return List.of();
        }
        return memberRepository.findByOrganizationIdOrderByDisplayNameAscIdAsc(org.getId()).stream()
            .map(m -> new OrgMemberSummaryDto(
                m.getId(),
                m.getDisplayName(),
                m.getRole(),
                m.isShareWithOrg(),
                m.getJoinedAt()
            ))
            .toList();
    }

    @Transactional
    public void removeMember(Long memberId) {
        Organization org = requireOwnedOrganization();
        OrganizationMember target = memberRepository.findById(memberId)
            .filter(m -> m.getOrganization().getId().equals(org.getId()))
            .orElseThrow(() -> new ResourceNotFoundException("Organization member not found."));
        memberRepository.delete(target);
    }

    @Transactional
    public Map<String, String> regenerateMemberCode() {
        Organization org = requireOwnedOrganization();
        requireVerifiedOrganization(org, "regenerating invite codes");
        org.setMemberInviteCode(generateUniqueCode(org.getManagerInviteCode()));
        organizationRepository.save(org);
        return Map.of("memberInviteCode", org.getMemberInviteCode());
    }

    @Transactional
    public Map<String, String> regenerateManagerCode() {
        Organization org = requireOwnedOrganization();
        requireVerifiedOrganization(org, "regenerating invite codes");
        org.setManagerInviteCode(generateUniqueCode(org.getMemberInviteCode()));
        organizationRepository.save(org);
        return Map.of("managerInviteCode", org.getManagerInviteCode());
    }

    @Transactional(readOnly = true)
    public OrganizationDashboardResponse getDashboard(String month) {
        Organization org = requireOwnedOrganization();
        requireVerifiedOrganization(org, "viewing the organization dashboard");
        return organizationService.buildDashboardForOrg(org, month);
    }

    @Transactional(readOnly = true)
    public OrganizationDashboardResponse requireAvailableDashboardForExport(String month) {
        Organization org = requireOwnedOrganization();
        requireVerifiedOrganization(org, "exporting organization data");
        OrganizationDashboardResponse dashboard = organizationService.buildDashboardForOrg(org, month);
        if (!dashboard.available()) {
            throw new ConflictException(
                "Organization dashboard needs at least " + appProperties.getOrg().getMinSharing() + " sharing members before exporting."
            );
        }
        return dashboard;
    }

    @Transactional
    public SendOrgInviteEmailResponse sendInviteEmail(SendOrgInviteEmailRequest request) {
        Organization org = requireOwnedOrganization();
        requireVerifiedOrganization(org, "inviting members");
        if (!rateLimiter.allowRequest("org-invite-email:" + org.getId(), 20, Duration.ofHours(1))) {
            throw new TooManyRequestsException("Too many invitation emails sent this hour. Please wait and try again.");
        }

        String recipient = request.recipientEmail().trim().toLowerCase();
        String inviteCode = org.getMemberInviteCode();
        String frontendBase = appEmailSender.resolveFrontendBaseUrl();
        String joinUrl = frontendBase + "/organization";
        String customNote = StringUtils.hasText(request.message()) ? request.message().trim() : "";

        String subject = "Invitation to join " + org.getName() + " on Vayu";
        String plain = buildInvitePlainText(org.getName(), inviteCode, joinUrl, customNote);
        String html = buildInviteHtml(org.getName(), inviteCode, joinUrl, customNote);

        EmailDeliveryStatus status = appEmailSender.sendEmail(recipient, subject, plain, html);
        String detailMessage = switch (status) {
            case SENT -> "Invitation email sent to " + recipient + ".";
            case NOT_CONFIGURED -> "SMTP email delivery is not configured on the server. Share invite code " + inviteCode + " directly.";
            case FAILED -> "Email delivery failed right now. Share invite code " + inviteCode + " directly.";
        };
        return new SendOrgInviteEmailResponse(
            status == EmailDeliveryStatus.SENT,
            status.name(),
            recipient,
            inviteCode,
            detailMessage
        );
    }

    @Transactional(readOnly = true)
    public OrgVerificationResponse getVerification() {
        Organization org = requireOwnedOrganization();
        return toVerificationResponse(org);
    }

    @Transactional
    public OrgVerificationResponse submitVerification(SubmitOrgVerificationRequest request) {
        Organization org = requireOwnedOrganization();
        List<VerificationDocumentItem> incoming = resolveVerificationItems(request);
        if (incoming.isEmpty()) {
            throw new IllegalArgumentException("Please select at least one verification document (PDF, PNG, JPG, or WEBP).");
        }
        if (incoming.size() > 10) {
            throw new IllegalArgumentException("You can upload at most 10 verification documents at once.");
        }

        for (VerificationDocumentItem item : incoming) {
            validateVerificationItem(item);
        }

        VerificationDocumentItem primary = incoming.get(0);
        String summaryDocName = incoming.size() == 1
            ? primary.documentName().trim()
            : primary.documentName().trim() + " (+" + (incoming.size() - 1) + " more)";
        String primaryType = StringUtils.hasText(primary.documentType())
            ? primary.documentType().trim()
            : "application/octet-stream";

        org.setVerificationDocName(summaryDocName.length() > 255 ? summaryDocName.substring(0, 255) : summaryDocName);
        org.setVerificationDocType(primaryType);
        org.setVerificationDocData(primary.documentDataUrl().trim());
        org.setVerificationNotes(StringUtils.hasText(request.notes()) ? request.notes().trim() : null);
        org.setVerificationStatus("PENDING");
        Instant now = Instant.now();
        org.setVerificationSubmittedAt(now);
        org.setVerificationReviewedAt(null);
        org.setVerificationReviewNote(null);
        org.setVerificationReviewedByUser(null);

        Organization saved = organizationRepository.save(org);

        OrganizationVerificationDocumentRepository docRepo = documentRepositoryProvider != null
            ? documentRepositoryProvider.getIfAvailable()
            : null;
        if (docRepo != null) {
            docRepo.deleteByOrganizationId(saved.getId());
            List<OrganizationVerificationDocument> entities = incoming.stream()
                .map(item -> OrganizationVerificationDocument.builder()
                    .organization(saved)
                    .fileName(item.documentName().trim())
                    .fileType(StringUtils.hasText(item.documentType()) ? item.documentType().trim() : "application/octet-stream")
                    .fileData(item.documentDataUrl().trim())
                    .uploadedAt(now)
                    .build())
                .toList();
            docRepo.saveAll(entities);
        }

        try {
            String adminEmail = appProperties.getAdmin() != null ? appProperties.getAdmin().getEmail() : "";
            if (StringUtils.hasText(adminEmail)) {
                String escOrg = HtmlUtils.htmlEscape(saved.getName());
                String escDoc = HtmlUtils.htmlEscape(saved.getVerificationDocName());
                String url = HtmlUtils.htmlEscape(appEmailSender.resolveFrontendBaseUrl() + "/admin/organizations");
                String bodyHtml = """
                    <p style="margin:0 0 12px;">Organization <strong style="color:#0D3B2E;">%s</strong> uploaded verification document <strong>%s</strong> for review.</p>
                    <p style="margin:0;text-align:center;">
                      <a href="%s" style="display:inline-block;padding:11px 22px;background-color:#15803D;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:700;border-radius:8px;">Review Organization Document</a>
                    </p>
                    """.formatted(escOrg, escDoc, url);
                String html = AppEmailSender.renderBrandedEmail(
                    "ORGANIZATION VERIFICATION",
                    "Document Pending Admin Review",
                    saved.getName() + " submitted verification credentials",
                    "linear-gradient(135deg,#0D3B2E 0%,#15803D 60%,#0D9488 100%)",
                    "#15803D",
                    bodyHtml,
                    "Review and approve or reject in Vayu Admin Organizations."
                );
                appEmailSender.sendEmail(
                    adminEmail.trim(),
                    "[Admin Review] Organization verification submitted: " + saved.getName(),
                    saved.getName() + " submitted verification document " + saved.getVerificationDocName(),
                    html
                );
            }
        } catch (Exception ignored) {
            // Email alert should not block document submission
        }

        return toVerificationResponse(saved);
    }

    private List<VerificationDocumentItem> resolveVerificationItems(SubmitOrgVerificationRequest request) {
        if (request.documents() != null && !request.documents().isEmpty()) {
            return request.documents();
        }
        if (StringUtils.hasText(request.documentName()) && StringUtils.hasText(request.documentDataUrl())) {
            return List.of(new VerificationDocumentItem(
                request.documentName(),
                request.documentType(),
                request.documentDataUrl()
            ));
        }
        return List.of();
    }

    private void validateVerificationItem(VerificationDocumentItem item) {
        if (item == null || !StringUtils.hasText(item.documentName()) || !StringUtils.hasText(item.documentDataUrl())) {
            throw new IllegalArgumentException("Each verification document must include a file name and content.");
        }
        String dataUrl = item.documentDataUrl().trim();
        String lowerPrefix = dataUrl.substring(0, Math.min(40, dataUrl.length())).toLowerCase(Locale.ROOT);
        boolean validMime = lowerPrefix.startsWith("data:application/pdf;base64,")
            || lowerPrefix.startsWith("data:image/png;base64,")
            || lowerPrefix.startsWith("data:image/jpeg;base64,")
            || lowerPrefix.startsWith("data:image/jpg;base64,")
            || lowerPrefix.startsWith("data:image/webp;base64,");
        if (!validMime) {
            throw new IllegalArgumentException("Verification document must be a PDF, PNG, JPG, or WEBP file.");
        }
        if (dataUrl.length() > 6_000_000) {
            throw new IllegalArgumentException("Verification document '" + item.documentName().trim() + "' exceeds the 4 MB upload limit.");
        }
    }

    private OrgVerificationResponse toVerificationResponse(Organization org) {
        OrganizationVerificationDocumentRepository docRepo = documentRepositoryProvider != null
            ? documentRepositoryProvider.getIfAvailable()
            : null;
        List<OrgVerificationDocSummary> docs = List.of();
        if (docRepo != null && org.getId() != null) {
            docs = docRepo.findByOrganizationIdOrderByIdAsc(org.getId()).stream()
                .map(d -> new OrgVerificationDocSummary(d.getId(), d.getFileName(), d.getFileType(), d.getUploadedAt()))
                .toList();
        }
        if (docs.isEmpty() && StringUtils.hasText(org.getVerificationDocName())) {
            docs = List.of(new OrgVerificationDocSummary(
                null,
                org.getVerificationDocName(),
                org.getVerificationDocType(),
                org.getVerificationSubmittedAt()
            ));
        }
        return new OrgVerificationResponse(
            org.getId(),
            org.getName(),
            org.getVerificationStatus() != null ? org.getVerificationStatus() : "UNSUBMITTED",
            org.getVerificationDocName(),
            org.getVerificationDocType(),
            org.getVerificationNotes(),
            org.getVerificationReviewNote(),
            org.getVerificationSubmittedAt(),
            org.getVerificationReviewedAt(),
            docs
        );
    }

    private OrgPortalSummaryResponse toSummary(Organization org) {
        long memberCount = memberRepository.countByOrganizationId(org.getId());
        long sharingCount = memberRepository.countByOrganizationIdAndShareWithOrgTrue(org.getId());
        return new OrgPortalSummaryResponse(
            org.getId(),
            org.getName(),
            org.getContactEmail(),
            org.getMemberInviteCode(),
            org.getManagerInviteCode(),
            memberCount,
            sharingCount,
            appProperties.getOrg().getMinSharing(),
            org.getCreatedAt(),
            org.getVerificationStatus() != null ? org.getVerificationStatus() : "UNSUBMITTED",
            org.getVerificationDocName(),
            org.getVerificationReviewNote(),
            org.getVerificationSubmittedAt(),
            org.getVerificationReviewedAt()
        );
    }

    private String generateUniqueCode(String exclude) {
        for (int attempt = 0; attempt < 25; attempt++) {
            String candidate = codeGenerator.randomInviteCode(10);
            if ((exclude == null || !exclude.equals(candidate))
                && !organizationRepository.existsByMemberInviteCodeOrManagerInviteCode(candidate, candidate)) {
                return candidate;
            }
        }
        throw new IllegalStateException("Unable to generate unique invite code");
    }

    private String buildInvitePlainText(String orgName, String inviteCode, String joinUrl, String note) {
        StringBuilder sb = new StringBuilder();
        sb.append("You have been invited to join ").append(orgName).append(" on Vayu.\n\n");
        if (!note.isEmpty()) {
            sb.append("Note from organizer:\n").append(note).append("\n\n");
        }
        sb.append("Member invite code: ").append(inviteCode).append("\n");
        sb.append("Sign in to your personal Vayu account and open Organization to enter this code:\n");
        sb.append(joinUrl).append("\n");
        return sb.toString();
    }

    private String buildInviteHtml(String orgName, String inviteCode, String joinUrl, String note) {
        String escOrg = HtmlUtils.htmlEscape(orgName);
        String escCode = HtmlUtils.htmlEscape(inviteCode);
        String escUrl = HtmlUtils.htmlEscape(joinUrl);
        String noteHtml = note.isEmpty()
            ? ""
            : """
              <div style="margin:16px 0;padding:14px 16px;background-color:#FFFBEB;border:1px solid #FDE68A;border-left:4px solid #F2C14E;border-radius:8px;color:#78350F;">
                <div style="font-size:11.5px;font-weight:700;letter-spacing:0.05em;text-transform:uppercase;color:#B45309;margin-bottom:4px;">Message from Organizer</div>
                <div style="font-size:14px;white-space:pre-wrap;">%s</div>
              </div>
              """.formatted(HtmlUtils.htmlEscape(note));

        String bodyHtml = """
            <p style="margin:0 0 14px;">
              You have been invited to join <strong style="color:#0D3B2E;">%s</strong> on Vayu to collaborate on shared sustainability tracking and team carbon insights.
            </p>
            %s
            <div style="margin:20px 0;padding:20px 16px;background-color:#ECFDF5;background:linear-gradient(135deg,#ECFDF5 0%%,#F0FDF4 100%%);border:1.5px dashed #10B981;border-radius:10px;text-align:center;">
              <div style="font-size:11.5px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:#047857;margin-bottom:8px;">
                Your Member Invite Code
              </div>
              <div style="font-family:'Courier New',Courier,monospace;font-size:26px;font-weight:800;letter-spacing:0.16em;color:#064E3B;">
                %s
              </div>
            </div>
            <table role="presentation" width="100%%" cellspacing="0" cellpadding="0" style="margin:0 0 20px;background-color:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;">
              <tr>
                <td style="padding:14px 16px;font-size:13.5px;color:#334155;">
                  <strong style="color:#0D3B2E;display:block;margin-bottom:6px;">How to join in 3 quick steps:</strong>
                  1. Sign in to your Personal User account on Vayu (or create one).<br/>
                  2. Open <strong>Organization</strong> from the sidebar menu.<br/>
                  3. Enter the invite code above and review your data sharing preferences.
                </td>
              </tr>
            </table>
            <p style="margin:0 0 18px;text-align:center;">
              <a href="%s" style="display:inline-block;padding:12px 26px;background-color:#15803D;background:linear-gradient(135deg,#15803D 0%%,#059669 100%%);color:#FFFFFF;text-decoration:none;font-size:14.5px;font-weight:700;border-radius:8px;">
                Open Organization Portal
              </a>
            </p>
            <p style="margin:0;font-size:12px;color:#64748B;word-break:break-all;text-align:center;">
              Direct link: <a href="%s" style="color:#059669;">%s</a>
            </p>
            """.formatted(escOrg, noteHtml, escCode, escUrl, escUrl, escUrl);

        return AppEmailSender.renderBrandedEmail(
            "TEAM INVITATION",
            "Join " + orgName + " on Vayu",
            "Shared sustainability analytics and team carbon ledger",
            "linear-gradient(135deg,#0D3B2E 0%,#156247 55%,#10B981 100%)",
            "#156247",
            bodyHtml,
            "You received this invitation because an organizer at " + orgName + " entered your email address."
        );
    }
}
