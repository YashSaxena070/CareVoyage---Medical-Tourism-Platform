package com.carevoyage.user.service;

import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.user.dto.UserDtos.CreateStaffRequest;
import com.carevoyage.user.dto.UserDtos.RoleMatrix;
import com.carevoyage.user.dto.UserDtos.StatusRequest;
import com.carevoyage.user.dto.UserDtos.UserView;
import com.carevoyage.user.entity.RoleCode;
import com.carevoyage.user.entity.UserStatus;

import java.util.List;
import java.util.UUID;

public interface UserService {
    PageResponse<UserView> search(RoleCode role, UserStatus status, String q, int page, int size);

    UserView createStaff(CreateStaffRequest request, AuthUser actor);

    UserView changeStatus(UUID userId, StatusRequest request, AuthUser actor);

    UserView resetMfa(UUID userId, AuthUser actor);

    RoleMatrix roleMatrix();

    RoleMatrix updatePermissions(RoleCode role, List<String> permissions, AuthUser actor);
}
