package com.sustainability.admin.service;

import com.sustainability.admin.dto.AdminOrgVerificationDtos.AdminOrgVerificationDocResponse;
import com.sustainability.admin.dto.AdminOrgVerificationDtos.AdminVerificationFileDto;
import com.sustainability.admin.dto.AdminOrgVerificationDtos.ReviewOrgVerificationRequest;
import com.sustainability.admin.dto.AdminOrganizationListDto;
import com.sustainability.admin.dto.CreateOrganizationRequest;
import com.sustainability.admin.dto.CreatedOrganizationResponse;
import com.sustainability.admin.dto.RegenerateInviteCodeResponse;
import com.sustainability.common.AppEmailSender;
import com.sustainability.exception.ApiError;
import com.sustainability.exception.FieldValidationException;
import com.sustainability.exception.ResourceNotFoundException;
import com.sustainability.organization.entity.Organization;
import com.sustainability.organization.repository.OrganizationMemberRepository;
import com.sustainability.organization.repository.OrganizationRepository;
import com.sustainability.organization.repository.OrganizationVerificationDocumentRepository;
import com.sustainability.organization.service.CodeGenerator;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Sort;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.util.HtmlUtils;

import java.time.Instant;
import java.util.List;
import java.util.Locale;

@Service
public class AdminOrganizationService {

    private final OrganizationRepository organizationRepository;
    private final OrganizationMemberRepository memberRepository;
    private final UserRepository userRepository;
    private final AdminAuditService auditService;
    private final CodeGenerator codeGenerator;
    private final ObjectProvider<AppEmailSender> appEmailSenderProvider;
    private final ObjectProvider<OrganizationVerificationDocumentRepository> documentRepositoryProvider;

    public AdminOrganizationService(
        OrganizationRepository organizationRepository,
        OrganizationMemberRepository memberRepository,
        UserRepository userRepository,
        AdminAuditService auditService,
        CodeGenerator codeGenerator
    ) {
        this(
            organizationRepository,
            memberRepository,
            userRepository,
            auditService,
            codeGenerator,
            null,
            null
        );
    }

    public AdminOrganizationService(
        OrganizationRepository organizationRepository,
        OrganizationMemberRepository memberRepository,
        UserRepository userRepository,
        AdminAuditService auditService,
        CodeGenerator codeGenerator,
        ObjectProvider<AppEmailSender> appEmailSenderProvider
    ) {
        this(
            organizationRepository,
            memberRepository,
            userRepository,
            auditService,
            codeGenerator,
            appEmailSenderProvider,
            null
        );
    }

    @Autowired
    public AdminOrganizationService(
        OrganizationRepository organizationRepository,
        OrganizationMemberRepository memberRepository,
        UserRepository userRepository,
        AdminAuditService auditService,
        CodeGenerator codeGenerator,
        ObjectProvider<AppEmailSender> appEmailSenderProvider,
        ObjectProvider<OrganizationVerificationDocumentRepository> documentRepositoryProvider
    ) {
        this.organizationRepository = organizationRepository;
        this.memberRepository = memberRepository;
        this.userRepository = userRepository;
        this.auditService = auditService;
        this.codeGenerator = codeGenerator;
        this.appEmailSenderProvider = appEmailSenderProvider;
        this.documentRepositoryProvider = documentRepositoryProvider;
    }

    private User getAuthenticatedAdmin() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || auth.getName() == null) {
            throw new BadCredentialsException("No authenticated user in security context");
        }
        return userRepository.findByEmail(auth.getName().toLowerCase().trim())
            .orElseThrow(() -> new ResourceNotFoundException("Authenticated admin not found"));
    }

    @Transactional(readOnly = true)
    public List<AdminOrganizationListDto> listOrganizations() {
        return organizationRepository.findAll(Sort.by(Sort.Direction.DESC, "createdAt")).stream()
            .map(org -> new AdminOrganizationListDto(
                org.getId(),
                org.getName(),
                memberRepository.countByOrganizationId(org.getId()),
                org.getCreatedAt(),
                org.getVerificationStatus() != null ? org.getVerificationStatus() : "UNSUBMITTED",
                org.getVerificationDocName(),
                org.getVerificationReviewNote(),
                org.getVerificationSubmittedAt(),
                org.getVerificationReviewedAt(),
                StringUtils.hasText(org.getVerificationDocData())
            ))
            .toList();
    }

    @Transactional(readOnly = true)
    public AdminOrgVerificationDocResponse getVerificationDocument(Long id) {
        Organization org = organizationRepository.findById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Organization not found: " + id));
        OrganizationVerificationDocumentRepository docRepo = documentRepositoryProvider != null
            ? documentRepositoryProvider.getIfAvailable()
            : null;
        List<AdminVerificationFileDto> docs = List.of();
        if (docRepo != null) {
            docs = docRepo.findByOrganizationIdOrderByIdAsc(id).stream()
                .map(d -> new AdminVerificationFileDto(d.getId(), d.getFileName(), d.getFileType(), d.getFileData(), d.getUploadedAt()))
                .toList();
        }
        if (docs.isEmpty() && StringUtils.hasText(org.getVerificationDocData())) {
            docs = List.of(new AdminVerificationFileDto(
                null,
                org.getVerificationDocName(),
                org.getVerificationDocType(),
                org.getVerificationDocData(),
                org.getVerificationSubmittedAt()
            ));
        }
        return new AdminOrgVerificationDocResponse(
            org.getId(),
            org.getName(),
            org.getContactEmail(),
            org.getVerificationStatus() != null ? org.getVerificationStatus() : "UNSUBMITTED",
            org.getVerificationDocName(),
            org.getVerificationDocType(),
            org.getVerificationDocData(),
            org.getVerificationNotes(),
            org.getVerificationReviewNote(),
            org.getVerificationSubmittedAt(),
            org.getVerificationReviewedAt(),
            docs
        );
    }

    @Transactional
    public AdminOrganizationListDto reviewVerification(Long id, ReviewOrgVerificationRequest request) {
        User admin = getAuthenticatedAdmin();
        Organization org = organizationRepository.findById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Organization not found: " + id));

        String nextStatus = request.status() == null ? "" : request.status().trim().toUpperCase(Locale.ROOT);
        if (!"VERIFIED".equals(nextStatus) && !"REJECTED".equals(nextStatus)) {
            throw new IllegalArgumentException("Verification status must be VERIFIED or REJECTED.");
        }
        if (!StringUtils.hasText(org.getVerificationDocData())) {
            throw new IllegalArgumentException("This organization has not uploaded a verification document yet.");
        }

        org.setVerificationStatus(nextStatus);
        org.setVerificationReviewedAt(Instant.now());
        org.setVerificationReviewedByUser(admin);
        org.setVerificationReviewNote(StringUtils.hasText(request.reviewNote()) ? request.reviewNote().trim() : null);

        Organization saved = organizationRepository.save(org);

        auditService.recordAction(
            admin,
            "ORG_VERIFICATION_" + nextStatus,
            "ORGANIZATION",
            saved.getId(),
            "Marked organization '" + saved.getName() + "' verification as " + nextStatus
        );

        sendVerificationOutcomeEmail(saved);

        return new AdminOrganizationListDto(
            saved.getId(),
            saved.getName(),
            memberRepository.countByOrganizationId(saved.getId()),
            saved.getCreatedAt(),
            saved.getVerificationStatus(),
            saved.getVerificationDocName(),
            saved.getVerificationReviewNote(),
            saved.getVerificationSubmittedAt(),
            saved.getVerificationReviewedAt(),
            StringUtils.hasText(saved.getVerificationDocData())
        );
    }

    private void sendVerificationOutcomeEmail(Organization org) {
        if (appEmailSenderProvider == null) return;
        AppEmailSender sender = appEmailSenderProvider.getIfAvailable();
        if (sender == null) return;
        String targetEmail = StringUtils.hasText(org.getContactEmail())
            ? org.getContactEmail().trim()
            : (org.getOwnerUser() != null ? org.getOwnerUser().getEmail() : null);
        if (!StringUtils.hasText(targetEmail)) return;
        try {
            boolean approved = "VERIFIED".equals(org.getVerificationStatus());
            String escName = HtmlUtils.htmlEscape(org.getName());
            String escNote = StringUtils.hasText(org.getVerificationReviewNote())
                ? HtmlUtils.htmlEscape(org.getVerificationReviewNote())
                : (approved ? "Your organization verification document has been approved by Vayu Admin." : "Please upload an updated verification document and resubmit.");
            String url = HtmlUtils.htmlEscape(sender.resolveFrontendBaseUrl() + "/org/account");
            String bodyHtml = """
                <p style="margin:0 0 14px;">Hello <strong style="color:#0D3B2E;">%s</strong>,</p>
                <p style="margin:0 0 16px;">Your Vayu organization verification status is now <strong>%s</strong>.</p>
                <div style="margin:0 0 18px;padding:14px 16px;background-color:#F2FBF6;border-left:4px solid %s;border-radius:8px;">%s</div>
                <p style="margin:0;text-align:center;">
                  <a href="%s" style="display:inline-block;padding:11px 22px;background-color:#15803D;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:700;border-radius:8px;">Open Organization Account</a>
                </p>
                """.formatted(escName, org.getVerificationStatus(), approved ? "#10B981" : "#DC2626", escNote, url);
            String html = AppEmailSender.renderBrandedEmail(
                "VERIFICATION UPDATE",
                approved ? "Organization Verified" : "Verification Update",
                org.getName() + " - " + org.getVerificationStatus(),
                approved ? "linear-gradient(135deg,#064E3B 0%,#15803D 60%,#10B981 100%)" : "linear-gradient(135deg,#7F1D1D 0%,#B91C1C 60%,#DC2626 100%)",
                approved ? "#15803D" : "#B91C1C",
                bodyHtml,
                "Manage your organization verification anytime from Organization Account."
            );
            sender.sendEmail(targetEmail, "Vayu Organization Verification: " + org.getVerificationStatus(), escNote, html);
        } catch (Exception ignored) {
            // Non-blocking notification
        }
    }

    @Transactional
    public CreatedOrganizationResponse createOrganization(CreateOrganizationRequest request) {
        User admin = getAuthenticatedAdmin();
        String name = request.name() != null ? request.name().trim() : "";
        if (name.length() < 2 || name.length() > 80) {
            throw new FieldValidationException(
                "Organization name must be 2 to 80 characters.",
                List.of(new ApiError.FieldErrorItem("name", "Name must be 2 to 80 characters."))
            );
        }

        String memberCode = generateUniqueCode();
        String managerCode = generateUniqueCodeExcluding(memberCode);

        Organization org = Organization.builder()
            .name(name)
            .memberInviteCode(memberCode)
            .managerInviteCode(managerCode)
            .build();
        Organization saved = organizationRepository.save(org);

        auditService.recordAction(
            admin,
            AdminAuditService.ACTION_ORG_CREATED,
            "ORGANIZATION",
            saved.getId(),
            "Created organization '" + saved.getName() + "'"
        );

        return new CreatedOrganizationResponse(
            saved.getId(),
            saved.getName(),
            saved.getMemberInviteCode(),
            saved.getManagerInviteCode(),
            saved.getCreatedAt()
        );
    }

    @Transactional
    public void deleteOrganization(Long id) {
        User admin = getAuthenticatedAdmin();
        Organization org = organizationRepository.findById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Organization not found: " + id));
        String orgName = org.getName();
        organizationRepository.delete(org);

        auditService.recordAction(
            admin,
            AdminAuditService.ACTION_ORG_DELETED,
            "ORGANIZATION",
            id,
            "Deleted organization '" + orgName + "'"
        );
    }

    @Transactional
    public RegenerateInviteCodeResponse regenerateManagerCode(Long id) {
        User admin = getAuthenticatedAdmin();
        Organization org = organizationRepository.findById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Organization not found: " + id));

        String newCode = generateUniqueCodeExcluding(org.getMemberInviteCode());
        org.setManagerInviteCode(newCode);
        organizationRepository.save(org);

        auditService.recordAction(
            admin,
            AdminAuditService.ACTION_ORG_CODE_REGENERATED,
            "ORGANIZATION",
            id,
            "Regenerated manager invite code for organization '" + org.getName() + "'"
        );

        return new RegenerateInviteCodeResponse(org.getId(), newCode);
    }

    private String generateUniqueCode() {
        return generateUniqueCodeExcluding(null);
    }

    private String generateUniqueCodeExcluding(String excluded) {
        for (int i = 0; i < 25; i++) {
            String candidate = codeGenerator.randomInviteCode(10);
            if (!candidate.equals(excluded)
                && !organizationRepository.existsByMemberInviteCodeOrManagerInviteCode(candidate, candidate)) {
                return candidate;
            }
        }
        throw new IllegalStateException("Unable to generate unique invite code");
    }
}
