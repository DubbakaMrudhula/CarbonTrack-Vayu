package com.sustainability.experience.service;

import com.sustainability.exception.ResourceNotFoundException;
import com.sustainability.experience.dto.ExperienceDtos.CreateExperienceRequest;
import com.sustainability.experience.dto.ExperienceDtos.ExperienceResponse;
import com.sustainability.experience.entity.UserExperience;
import com.sustainability.experience.repository.UserExperienceRepository;
import com.sustainability.user.entity.Role;
import com.sustainability.user.entity.User;
import com.sustainability.user.repository.UserRepository;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Set;

@Service
public class ExperienceService {

    private static final Set<String> ALLOWED_STATUSES = Set.of("PENDING", "APPROVED", "FEATURED", "HIDDEN");

    private final UserExperienceRepository experienceRepository;
    private final UserRepository userRepository;

    public ExperienceService(UserExperienceRepository experienceRepository, UserRepository userRepository) {
        this.experienceRepository = experienceRepository;
        this.userRepository = userRepository;
    }

    @Transactional
    public ExperienceResponse submitExperience(CreateExperienceRequest request) {
        User currentUser = getCurrentUser();

        UserExperience experience = new UserExperience();
        experience.setUser(currentUser);
        experience.setAuthorName(currentUser.getName() != null && !currentUser.getName().isBlank()
            ? currentUser.getName().trim()
            : "Vayu Member");
        experience.setAuthorRole(cleanOptional(request.authorRole(), resolveDefaultRole(currentUser)));
        experience.setHeadline(request.headline().trim());
        experience.setStory(request.story().trim());
        experience.setRating(request.rating() != null ? request.rating() : 5);
        experience.setImpactHighlight(cleanOptional(request.impactHighlight(), null));
        experience.setStatus("PENDING");

        UserExperience saved = experienceRepository.save(experience);
        return toResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<ExperienceResponse> getMyExperiences() {
        User currentUser = getCurrentUser();
        return experienceRepository.findByUserIdOrderByCreatedAtDesc(currentUser.getId())
            .stream()
            .map(this::toResponse)
            .toList();
    }

    @Transactional(readOnly = true)
    public List<ExperienceResponse> getPublicFeaturedExperiences() {
        List<UserExperience> featured = experienceRepository.findByStatusOrderByRatingDescCreatedAtDesc("FEATURED");
        if (featured.isEmpty()) {
            featured = experienceRepository.findByStatusOrderByRatingDescCreatedAtDesc("APPROVED");
        }
        return featured.stream()
            .limit(6)
            .map(this::toResponse)
            .toList();
    }

    @Transactional(readOnly = true)
    public List<ExperienceResponse> getAllForAdmin() {
        return experienceRepository.findAllByOrderByCreatedAtDesc()
            .stream()
            .map(this::toResponse)
            .toList();
    }

    @Transactional
    public ExperienceResponse updateStatus(Long id, String rawStatus) {
        String normalized = rawStatus == null ? "" : rawStatus.trim().toUpperCase();
        if (!ALLOWED_STATUSES.contains(normalized)) {
            throw new IllegalArgumentException("Unsupported status: " + rawStatus);
        }

        UserExperience experience = experienceRepository.findById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Experience not found"));

        experience.setStatus(normalized);
        return toResponse(experienceRepository.save(experience));
    }

    private User getCurrentUser() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || "anonymousUser".equals(auth.getPrincipal())) {
            throw new BadCredentialsException("Authentication required");
        }
        return userRepository.findByEmail(auth.getName())
            .orElseThrow(() -> new ResourceNotFoundException("User not found"));
    }

    private String resolveDefaultRole(User user) {
        if (Role.ORGANIZATION == user.getRole()) {
            return "Organization Lead";
        }
        if (Role.ADMIN == user.getRole()) {
            return "Vayu Steward";
        }
        return "Vayu Member";
    }

    private String cleanOptional(String value, String fallback) {
        if (value == null || value.isBlank()) {
            return fallback;
        }
        return value.trim();
    }

    private ExperienceResponse toResponse(UserExperience exp) {
        return new ExperienceResponse(
            exp.getId(),
            exp.getAuthorName(),
            exp.getAuthorRole(),
            exp.getHeadline(),
            exp.getStory(),
            exp.getRating(),
            exp.getImpactHighlight(),
            exp.getStatus(),
            exp.getCreatedAt()
        );
    }
}
