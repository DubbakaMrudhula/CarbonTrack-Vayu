package com.sustainability.admin.dto;

import com.sustainability.user.entity.Role;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AdminUserResponse {

    private Long id;
    private String name;
    private String email;
    private Role role;
    private boolean enabled;
    private Instant createdAt;
    private long activityCount;
    private String organizationRole;
    private String organizationName;

    public AdminUserResponse(
        Long id,
        String name,
        String email,
        Role role,
        boolean enabled,
        Instant createdAt,
        long activityCount
    ) {
        this(id, name, email, role, enabled, createdAt, activityCount, null, null);
    }
}

