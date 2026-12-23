package com.carevoyage.user.dto;

import com.carevoyage.user.entity.RoleCode;
import com.carevoyage.user.entity.User;
import com.carevoyage.user.entity.UserStatus;

import org.jspecify.annotations.Nullable;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class UserDtos {
    private UserDtos() {
    }

    public record UserView(UUID id, String email, String fullName, @Nullable String phone, RoleCode role, UserStatus status,
                           boolean mfaEnabled, @Nullable Instant lastLoginAt, Instant createdAt, boolean demo) {
        public static UserView of(User u) {
            return new UserView(u.getId(), u.getEmail(), u.getFullName(), u.getPhone(), u.getRole().getCode(), u.getStatus(),
                    u.isMfaEnabled(), u.getLastLoginAt(), u.getCreatedAt(), u.isDemo());
        }
    }

    /** Role-specific fields are required only for the matching role, see UserServiceImpl. */
    public record CreateStaffRequest(@NotBlank @Size(max = 160) String fullName, @NotBlank @Email @Size(max = 254) String email,
                                     @Size(max = 32) String phone, @NotNull RoleCode role, UUID hospitalId, UUID doctorId,
                                     List<@Size(max = 8) String> languages, @Min(1) @Max(500) Integer maxActivePatients,
                                     @Size(max = 180) String companyName, List<@Size(max = 80) String> cities,
                                     List<@Size(max = 40) String> services) {
    }

    public record StatusRequest(@NotNull UserStatus status, @NotBlank @Size(max = 400) String reason) {
    }

    /** What the role has now, and the most it can ever have. */
    public record RoleView(RoleCode code, String name, String description, boolean mfaRequired, List<String> permissions, List<String> available) {
    }

    public record PermissionView(String code, String description) {
    }

    public record RoleMatrix(List<RoleView> roles, List<PermissionView> permissions) {
    }

    public record PermissionsRequest(@NotEmpty List<@NotBlank String> permissions) {
    }
}
