package com.carevoyage.user.repository;

import com.carevoyage.user.entity.Role;
import com.carevoyage.user.entity.RoleCode;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface RoleRepository extends JpaRepository<Role, UUID> {
    Optional<Role> findByCode(RoleCode code);
}
