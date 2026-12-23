package com.carevoyage.treatment.dto;

import com.carevoyage.hospital.dto.HospitalDtos.PackageView;
import com.carevoyage.pricing.dto.PricingDtos.BenchmarkView;
import com.carevoyage.pricing.entity.Reliability;

import org.jspecify.annotations.Nullable;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

public final class TreatmentDtos {
    private TreatmentDtos() {
    }

    public record SpecialtyView(String slug, String name, String description, int treatmentCount, int hospitalCount) {
    }

    /** indiaMinInr and indiaMaxInr are a market benchmark, not a quotation. */
    public record TreatmentCard(UUID id, String slug, String name, String summary, String specialtySlug, String specialtyName,
                                String procedureDuration, int indiaStayMinDays, int indiaStayMaxDays, boolean popular, boolean published,
                                int hospitalCount, @Nullable BigDecimal indiaMinInr, @Nullable BigDecimal indiaMaxInr, @Nullable Reliability priceReliability) {
    }

    public record ProcessStep(@NotBlank @Size(max = 120) String title, @NotBlank @Size(max = 600) String detail) {
    }

    public record TreatmentDetail(TreatmentCard card, String description, List<ProcessStep> steps, int hospitalStayMinDays,
                                  int hospitalStayMaxDays, List<String> included, List<String> excluded, List<String> additionalExpenses,
                                  String medicalDisclaimer, List<BenchmarkView> benchmarks, List<PackageView> packages) {
    }

    public record TreatmentRequest(@NotBlank String specialtySlug, @NotBlank @Size(max = 160) String name,
                                   @NotBlank @Size(max = 400) String summary, @NotBlank @Size(max = 6000) String description,
                                   @NotEmpty @Size(max = 12) List<@Valid ProcessStep> steps, @NotBlank @Size(max = 80) String procedureDuration,
                                   @Min(0) @Max(120) int hospitalStayMinDays, @Min(0) @Max(180) int hospitalStayMaxDays,
                                   @Min(0) @Max(365) int indiaStayMinDays, @Min(0) @Max(365) int indiaStayMaxDays,
                                   @NotNull @Size(max = 20) List<@NotBlank @Size(max = 200) String> included,
                                   @NotNull @Size(max = 20) List<@NotBlank @Size(max = 200) String> excluded,
                                   @NotNull @Size(max = 20) List<@NotBlank @Size(max = 200) String> additionalExpenses,
                                   @NotBlank @Size(max = 2000) String medicalDisclaimer, boolean popular, boolean published) {
    }
}
