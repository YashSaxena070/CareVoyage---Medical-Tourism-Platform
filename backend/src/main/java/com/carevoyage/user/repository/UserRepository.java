package com.carevoyage.user.repository;

import com.carevoyage.user.entity.RoleCode;
import com.carevoyage.user.entity.User;
import com.carevoyage.user.entity.UserStatus;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface UserRepository extends JpaRepository<User, UUID> {
    @Query("select u from User u where lower(u.email) = lower(:email)")
    Optional<User> findByEmail(@Param("email") String email);

    @Query("""
            select u from User u where (:role is null or u.role.code = :role) and (:status is null or u.status = :status)
            and (:q = '' or lower(u.fullName) like concat('%', :q, '%') or lower(u.email) like concat('%', :q, '%'))""")
    Page<User> search(@Param("role") RoleCode role, @Param("status") UserStatus status, @Param("q") String q, Pageable page);

    @Query("select u from User u where u.role.code = :role and u.status = com.carevoyage.user.entity.UserStatus.ACTIVE")
    List<User> findActiveByRole(@Param("role") RoleCode role);

    @Query(value = "SELECT u.* FROM users u JOIN hospital_staff hs ON hs.user_id = u.id WHERE hs.hospital_id = :hospitalId AND u.status = 'ACTIVE'", nativeQuery = true)
    List<User> findHospitalStaff(@Param("hospitalId") UUID hospitalId);
}
