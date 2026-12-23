package com.carevoyage.user.service;

import com.carevoyage.config.CareVoyageProperties;
import com.carevoyage.user.dto.UserDtos.CreateStaffRequest;
import com.carevoyage.user.entity.RoleCode;
import com.carevoyage.user.repository.UserRepository;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

/** Creates the first super administrator from configuration, so that no default password ever exists. */
@Slf4j
@Component
@RequiredArgsConstructor
public class FirstAdministrator implements ApplicationRunner {
    private final CareVoyageProperties properties;
    private final UserRepository users;
    private final UserService service;

    @Override
    public void run(ApplicationArguments args) {
        String email = properties.bootstrapAdminEmail();
        if (!StringUtils.hasText(email) || !users.findActiveByRole(RoleCode.SUPER_ADMIN).isEmpty()) {
            return;
        }
        service.createStaff(new CreateStaffRequest("Super administrator", email, null, RoleCode.SUPER_ADMIN, null, null, null, null, null, null, null), null);
        log.info("The first super administrator was created and invited by email");
    }
}
