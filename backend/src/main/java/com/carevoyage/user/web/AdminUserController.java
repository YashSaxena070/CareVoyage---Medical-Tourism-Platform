package com.carevoyage.user.web;

import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.Me;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.user.dto.UserDtos.CreateStaffRequest;
import com.carevoyage.user.dto.UserDtos.PermissionsRequest;
import com.carevoyage.user.dto.UserDtos.RoleMatrix;
import com.carevoyage.user.dto.UserDtos.StatusRequest;
import com.carevoyage.user.dto.UserDtos.UserView;
import com.carevoyage.user.entity.RoleCode;
import com.carevoyage.user.entity.UserStatus;
import com.carevoyage.user.service.UserService;

import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin")
@RequiredArgsConstructor
@PreAuthorize("hasAuthority('user.manage')")
@Tag(name = "Administration")
public class AdminUserController {
    private final UserService service;

    @GetMapping("/users")
    PageResponse<UserView> search(@RequestParam(required = false) RoleCode role, @RequestParam(required = false) UserStatus status,
                                  @RequestParam(required = false) String q, @RequestParam(defaultValue = "0") int page,
                                  @RequestParam(defaultValue = "20") int size) {
        return service.search(role, status, q, page, size);
    }

    @PostMapping("/users")
    @ResponseStatus(HttpStatus.CREATED)
    UserView create(@Valid @RequestBody CreateStaffRequest request, @Me AuthUser me) {
        return service.createStaff(request, me);
    }

    @PutMapping("/users/{id}/status")
    UserView status(@PathVariable UUID id, @Valid @RequestBody StatusRequest request, @Me AuthUser me) {
        return service.changeStatus(id, request, me);
    }

    @PostMapping("/users/{id}/reset-mfa")
    UserView resetMfa(@PathVariable UUID id, @Me AuthUser me) {
        return service.resetMfa(id, me);
    }

    @GetMapping("/roles")
    RoleMatrix roles() {
        return service.roleMatrix();
    }

    @PutMapping("/roles/{code}/permissions")
    RoleMatrix permissions(@PathVariable RoleCode code, @Valid @RequestBody PermissionsRequest request, @Me AuthUser me) {
        return service.updatePermissions(code, request.permissions(), me);
    }
}
