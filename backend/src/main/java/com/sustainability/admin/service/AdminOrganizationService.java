package com.sustainability.admin.service;

import com.sustainability.admin.dto.AdminOrganizationListDto;
import com.sustainability.admin.dto.CreateOrganizationRequest;
import com.sustainability.admin.dto.CreatedOrganizationResponse;
import com.sustainability.admin.dto.RegenerateInviteCodeResponse;
import com.sustainability.exception.ApiError;
import com.sustainability.exception.FieldValidationException;
import com.sustainability.exception.ResourceNotFoundException;
import com.sustainability.organization.entity.Organization;
import com.sustainability.organization.repository.OrganizationMemberRepository;
import com.sustainability.organization.repository.OrganizationRepository;
import com.sustainability.organization.service.CodeGenerator;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.springframework.data.domain.Sort;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class AdminOrganizationService {

    private final OrganizationRepository organizationRepository;
    private final OrganizationMemberRepository memberRepository;
    private final UserRepository userRepository;
    private final AdminAuditService auditService;
    private final CodeGenerator codeGenerator;

    public AdminOrganizationService(
        OrganizationRepository organizationRepository,
        OrganizationMemberRepository memberRepository,
        UserRepository userRepository,
        AdminAuditService auditService,
        CodeGenerator codeGenerator
    ) {
        this.organizationRepository = organizationRepository;
        this.memberRepository = memberRepository;
        this.userRepository = userRepository;
        this.auditService = auditService;
        this.codeGenerator = codeGenerator;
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
                org.getCreatedAt()
            ))
            .toList();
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
