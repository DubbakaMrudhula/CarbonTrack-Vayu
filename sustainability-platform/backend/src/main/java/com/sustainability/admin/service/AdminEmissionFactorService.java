package com.sustainability.admin.service;

import com.sustainability.activity.repository.ActivityLogRepository;
import com.sustainability.admin.dto.AdminEmissionFactorRequest;
import com.sustainability.admin.dto.AdminEmissionFactorResponse;
import com.sustainability.emission.entity.ActivityCategory;
import com.sustainability.emission.entity.EmissionFactor;
import com.sustainability.emission.repository.EmissionFactorRepository;
import com.sustainability.exception.ApiError;
import com.sustainability.exception.ConflictException;
import com.sustainability.exception.FieldValidationException;
import com.sustainability.exception.ResourceNotFoundException;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.net.URI;
import java.net.URISyntaxException;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;

/**
 * Administrative service for managing emission factors.
 *
 * Deletion is intentionally unsupported: emission factors referenced by activity logs cannot
 * be deleted because activity_logs holds a foreign key with ON DELETE RESTRICT. Factors that
 * should no longer be selectable must be deactivated (active = false) instead.
 */
@Service
public class AdminEmissionFactorService {

    private final EmissionFactorRepository emissionFactorRepository;
    private final ActivityLogRepository activityLogRepository;
    private final UserRepository userRepository;
    private final AdminAuditService adminAuditService;

    public AdminEmissionFactorService(
        EmissionFactorRepository emissionFactorRepository,
        ActivityLogRepository activityLogRepository,
        UserRepository userRepository,
        AdminAuditService adminAuditService
    ) {
        this.emissionFactorRepository = emissionFactorRepository;
        this.activityLogRepository = activityLogRepository;
        this.userRepository = userRepository;
        this.adminAuditService = adminAuditService;
    }

    private User getCurrentAdmin() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || auth.getName() == null) {
            throw new BadCredentialsException("No authenticated user in security context");
        }
        String email = auth.getName().toLowerCase().trim();
        return userRepository.findByEmail(email)
            .orElseThrow(() -> new ResourceNotFoundException("Authenticated administrator not found: " + email));
    }

    @Transactional(readOnly = true)
    public Page<AdminEmissionFactorResponse> listFactors(
        ActivityCategory category,
        Boolean active,
        Boolean verified,
        String search,
        Pageable pageable
    ) {
        boolean hasCategory = category != null;
        ActivityCategory effectiveCategory = hasCategory ? category : ActivityCategory.TRANSPORTATION;
        boolean hasActive = active != null;
        boolean effectiveActive = Boolean.TRUE.equals(active);
        boolean hasVerified = verified != null;
        boolean effectiveVerified = Boolean.TRUE.equals(verified);
        boolean hasSearch = StringUtils.hasText(search);
        String searchPattern = hasSearch ? "%" + search.trim().toLowerCase() + "%" : "";

        Page<EmissionFactor> page = emissionFactorRepository.findAdminFilteredFactors(
            hasCategory,
            effectiveCategory,
            hasActive,
            effectiveActive,
            hasVerified,
            effectiveVerified,
            hasSearch,
            searchPattern,
            pageable
        );

        List<Long> factorIds = page.getContent().stream().map(EmissionFactor::getId).toList();
        Set<Long> referencedIds = factorIds.isEmpty()
            ? Set.of()
            : new HashSet<>(activityLogRepository.findReferencedFactorIds(factorIds));

        return page.map(factor -> toResponse(factor, referencedIds.contains(factor.getId()), null));
    }

    @Transactional(readOnly = true)
    public AdminEmissionFactorResponse getFactorById(Long id) {
        EmissionFactor factor = emissionFactorRepository.findById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Emission factor not found with id: " + id));
        boolean inUse = activityLogRepository.existsByEmissionFactorId(id);
        return toResponse(factor, inUse, null);
    }

    @Transactional
    public AdminEmissionFactorResponse createFactor(AdminEmissionFactorRequest request) {
        User admin = getCurrentAdmin();
        validateFactorRules(request);

        String normalizedType = request.getActivityType().trim();
        String normalizedUnit = request.getUnit().trim();

        if (emissionFactorRepository.existsByActivityTypeAndUnit(normalizedType, normalizedUnit)) {
            throw new ConflictException(
                "An emission factor with activity type '" + normalizedType + "' and unit '" + normalizedUnit + "' already exists",
                List.of(new ApiError.FieldErrorItem(
                    "activityType",
                    "This activity type and unit combination already exists"
                ))
            );
        }

        EmissionFactor factor = EmissionFactor.builder()
            .category(request.getCategory())
            .activityType(normalizedType)
            .displayName(request.getDisplayName().trim())
            .displayNameHi(trimToNull(request.getDisplayNameHi()))
            .displayNameTe(trimToNull(request.getDisplayNameTe()))
            .unit(normalizedUnit)
            .factorKgCo2e(request.getFactorKgCo2e())
            .maxQuantity(request.getMaxQuantity())
            .sourceName(safeTrim(request.getSourceName()))
            .sourceYear(safeTrim(request.getSourceYear()))
            .sourceUrl(safeTrim(request.getSourceUrl()))
            .verified(request.isVerified())
            .active(request.isActive())
            .modeGroup(safeTrim(request.getModeGroup()))
            .sortOrder(request.getSortOrder())
            .build();

        EmissionFactor saved = emissionFactorRepository.saveAndFlush(factor);

        String details = String.format(
            "Created %s (%s, %s): modeGroup=%s, sortOrder=%d, factor=%s, maxQuantity=%s, verified=%s, active=%s",
            saved.getActivityType(),
            saved.getCategory(),
            saved.getUnit(),
            saved.getModeGroup(),
            saved.getSortOrder(),
            saved.getFactorKgCo2e().toPlainString(),
            saved.getMaxQuantity().toPlainString(),
            saved.isVerified(),
            saved.isActive()
        );
        adminAuditService.recordAction(
            admin,
            AdminAuditService.ACTION_FACTOR_CREATED,
            "EMISSION_FACTOR",
            saved.getId(),
            details
        );

        return toResponse(saved, false, null);
    }

    @Transactional
    public AdminEmissionFactorResponse updateFactor(Long id, AdminEmissionFactorRequest request) {
        User admin = getCurrentAdmin();
        EmissionFactor existing = emissionFactorRepository.findById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Emission factor not found with id: " + id));

        validateFactorRules(request);

        String normalizedType = request.getActivityType().trim();
        String normalizedUnit = request.getUnit().trim();
        boolean inUse = activityLogRepository.existsByEmissionFactorId(id);

        if (inUse) {
            List<ApiError.FieldErrorItem> immutableErrors = new ArrayList<>();
            if (!Objects.equals(existing.getCategory(), request.getCategory())) {
                immutableErrors.add(new ApiError.FieldErrorItem(
                    "category",
                    "Category cannot be changed once activity logs reference this factor"
                ));
            }
            if (!Objects.equals(existing.getActivityType(), normalizedType)) {
                immutableErrors.add(new ApiError.FieldErrorItem(
                    "activityType",
                    "Activity type cannot be changed once activity logs reference this factor"
                ));
            }
            if (!Objects.equals(existing.getUnit(), normalizedUnit)) {
                immutableErrors.add(new ApiError.FieldErrorItem(
                    "unit",
                    "Unit cannot be changed once activity logs reference this factor"
                ));
            }
            if (!immutableErrors.isEmpty()) {
                throw new ConflictException(
                    "Category, activity type, and unit cannot be changed once activity logs reference this factor",
                    immutableErrors
                );
            }
        }

        if (emissionFactorRepository.existsByActivityTypeAndUnitAndIdNot(normalizedType, normalizedUnit, id)) {
            throw new ConflictException(
                "An emission factor with activity type '" + normalizedType + "' and unit '" + normalizedUnit + "' already exists",
                List.of(new ApiError.FieldErrorItem(
                    "activityType",
                    "This activity type and unit combination already exists"
                ))
            );
        }

        String normalizedDisplayName = request.getDisplayName().trim();
        String normalizedSourceName = safeTrim(request.getSourceName());
        String normalizedSourceYear = safeTrim(request.getSourceYear());
        String normalizedSourceUrl = safeTrim(request.getSourceUrl());
        String normalizedModeGroup = safeTrim(request.getModeGroup());
        int newSortOrder = request.getSortOrder();

        List<String> changes = collectChanges(
            existing,
            request.getCategory(),
            normalizedType,
            normalizedDisplayName,
            normalizedUnit,
            request.getFactorKgCo2e(),
            request.getMaxQuantity(),
            normalizedSourceName,
            normalizedSourceYear,
            normalizedSourceUrl,
            request.isVerified(),
            request.isActive(),
            normalizedModeGroup,
            newSortOrder
        );

        existing.setCategory(request.getCategory());
        existing.setActivityType(normalizedType);
        existing.setDisplayName(normalizedDisplayName);
        existing.setDisplayNameHi(trimToNull(request.getDisplayNameHi()));
        existing.setDisplayNameTe(trimToNull(request.getDisplayNameTe()));
        existing.setUnit(normalizedUnit);
        existing.setFactorKgCo2e(request.getFactorKgCo2e());
        existing.setMaxQuantity(request.getMaxQuantity());
        existing.setSourceName(normalizedSourceName);
        existing.setSourceYear(normalizedSourceYear);
        existing.setSourceUrl(normalizedSourceUrl);
        existing.setVerified(request.isVerified());
        existing.setActive(request.isActive());
        existing.setModeGroup(normalizedModeGroup);
        existing.setSortOrder(newSortOrder);

        EmissionFactor saved = emissionFactorRepository.saveAndFlush(existing);

        String details = changes.isEmpty() ? "No fields changed" : String.join("; ", changes);
        adminAuditService.recordAction(
            admin,
            AdminAuditService.ACTION_FACTOR_UPDATED,
            "EMISSION_FACTOR",
            saved.getId(),
            details
        );

        return toResponse(
            saved,
            inUse,
            "Emission factor updated. Changing a factor never changes existing activity logs, because each log stores its own snapshot."
        );
    }

    private void validateFactorRules(AdminEmissionFactorRequest request) {
        List<ApiError.FieldErrorItem> errors = new ArrayList<>();

        if (request.getFactorKgCo2e() != null) {
            if (request.getFactorKgCo2e().compareTo(BigDecimal.ZERO) < 0) {
                errors.add(new ApiError.FieldErrorItem(
                    "factorKgCo2e",
                    "Emission factor must be zero or greater"
                ));
            } else if (request.getFactorKgCo2e().stripTrailingZeros().scale() > 6) {
                errors.add(new ApiError.FieldErrorItem(
                    "factorKgCo2e",
                    "Emission factor can have at most 6 decimal places"
                ));
            }
        }

        if (request.getMaxQuantity() != null && request.getMaxQuantity().compareTo(BigDecimal.ZERO) <= 0) {
            errors.add(new ApiError.FieldErrorItem(
                "maxQuantity",
                "Max quantity must be greater than zero"
            ));
        }

        if (request.isVerified()) {
            if (!StringUtils.hasText(request.getSourceName())) {
                errors.add(new ApiError.FieldErrorItem(
                    "sourceName",
                    "Source name is required when factor is verified"
                ));
            }
            if (!StringUtils.hasText(request.getSourceYear())) {
                errors.add(new ApiError.FieldErrorItem(
                    "sourceYear",
                    "Source year is required when factor is verified"
                ));
            }
            if (!isValidHttpUrl(request.getSourceUrl())) {
                errors.add(new ApiError.FieldErrorItem(
                    "sourceUrl",
                    "A valid http or https source URL is required when factor is verified"
                ));
            }
        } else if (StringUtils.hasText(request.getSourceUrl()) && !isValidHttpUrl(request.getSourceUrl())) {
            errors.add(new ApiError.FieldErrorItem(
                "sourceUrl",
                "Source URL must be a valid http or https URL"
            ));
        }

        if (request.isActive() && !request.isVerified()) {
            errors.add(new ApiError.FieldErrorItem(
                "active",
                "An emission factor must be verified before it can be activated"
            ));
        }

        if (!StringUtils.hasText(request.getModeGroup())) {
            errors.add(new ApiError.FieldErrorItem(
                "modeGroup",
                "Mode group is required"
            ));
        } else if (request.getModeGroup().trim().length() > 60) {
            errors.add(new ApiError.FieldErrorItem(
                "modeGroup",
                "Mode group must not exceed 60 characters"
            ));
        }

        if (request.getSortOrder() == null || request.getSortOrder() < 0) {
            errors.add(new ApiError.FieldErrorItem(
                "sortOrder",
                "Sort order must be zero or greater"
            ));
        }

        if (!errors.isEmpty()) {
            throw new FieldValidationException("Validation failed for emission factor", errors);
        }
    }

    private boolean isValidHttpUrl(String rawUrl) {
        if (!StringUtils.hasText(rawUrl)) {
            return false;
        }
        try {
            URI uri = new URI(rawUrl.trim());
            String scheme = uri.getScheme();
            String host = uri.getHost();
            return scheme != null
                && (scheme.equalsIgnoreCase("http") || scheme.equalsIgnoreCase("https"))
                && host != null
                && !host.isBlank();
        } catch (URISyntaxException e) {
            return false;
        }
    }

    private List<String> collectChanges(
        EmissionFactor existing,
        ActivityCategory newCategory,
        String newActivityType,
        String newDisplayName,
        String newUnit,
        BigDecimal newFactor,
        BigDecimal newMaxQuantity,
        String newSourceName,
        String newSourceYear,
        String newSourceUrl,
        boolean newVerified,
        boolean newActive,
        String newModeGroup,
        int newSortOrder
    ) {
        List<String> changes = new ArrayList<>();
        recordIfChanged(changes, "category", existing.getCategory(), newCategory);
        recordIfChanged(changes, "activityType", existing.getActivityType(), newActivityType);
        recordIfChanged(changes, "displayName", existing.getDisplayName(), newDisplayName);
        recordIfChanged(changes, "unit", existing.getUnit(), newUnit);
        recordDecimalIfChanged(changes, "factorKgCo2e", existing.getFactorKgCo2e(), newFactor);
        recordDecimalIfChanged(changes, "maxQuantity", existing.getMaxQuantity(), newMaxQuantity);
        recordIfChanged(changes, "sourceName", existing.getSourceName(), newSourceName);
        recordIfChanged(changes, "sourceYear", existing.getSourceYear(), newSourceYear);
        recordIfChanged(changes, "sourceUrl", existing.getSourceUrl(), newSourceUrl);
        recordIfChanged(changes, "verified", existing.isVerified(), newVerified);
        recordIfChanged(changes, "active", existing.isActive(), newActive);
        recordIfChanged(changes, "modeGroup", existing.getModeGroup(), newModeGroup);
        recordIfChanged(changes, "sortOrder", existing.getSortOrder(), newSortOrder);
        return changes;
    }

    private void recordIfChanged(List<String> changes, String field, Object oldVal, Object newVal) {
        if (!Objects.equals(oldVal, newVal)) {
            changes.add(field + ": " + oldVal + " to " + newVal);
        }
    }

    private void recordDecimalIfChanged(List<String> changes, String field, BigDecimal oldVal, BigDecimal newVal) {
        if (oldVal == null && newVal == null) {
            return;
        }
        if (oldVal == null || newVal == null || oldVal.compareTo(newVal) != 0) {
            String oldStr = oldVal != null ? oldVal.toPlainString() : "null";
            String newStr = newVal != null ? newVal.toPlainString() : "null";
            changes.add(field + ": " + oldStr + " to " + newStr);
        }
    }

    private String safeTrim(String value) {
        return value == null ? "" : value.trim();
    }

    private String trimToNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private AdminEmissionFactorResponse toResponse(EmissionFactor factor, boolean inUse, String message) {
        return AdminEmissionFactorResponse.builder()
            .id(factor.getId())
            .category(factor.getCategory())
            .activityType(factor.getActivityType())
            .displayName(factor.getDisplayName())
            .displayNameHi(factor.getDisplayNameHi())
            .displayNameTe(factor.getDisplayNameTe())
            .unit(factor.getUnit())
            .factorKgCo2e(factor.getFactorKgCo2e())
            .maxQuantity(factor.getMaxQuantity())
            .sourceName(factor.getSourceName())
            .sourceYear(factor.getSourceYear())
            .sourceUrl(factor.getSourceUrl())
            .verified(factor.isVerified())
            .active(factor.isActive())
            .modeGroup(factor.getModeGroup())
            .sortOrder(factor.getSortOrder())
            .inUse(inUse)
            .createdAt(factor.getCreatedAt())
            .updatedAt(factor.getUpdatedAt())
            .message(message)
            .build();
    }
}

