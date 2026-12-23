package com.carevoyage.treatment.repository;

import com.carevoyage.treatment.entity.Specialty;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SpecialtyRepository extends JpaRepository<Specialty, UUID> {
    Optional<Specialty> findBySlug(String slug);

    List<Specialty> findBySlugIn(Collection<String> slugs);
}
