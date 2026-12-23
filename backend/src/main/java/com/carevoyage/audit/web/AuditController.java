package com.carevoyage.audit.web;

import com.carevoyage.audit.service.AuditService;
import com.carevoyage.common.util.Zones;
import com.carevoyage.common.web.PageResponse;

import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.UUID;

@RestController
@RequiredArgsConstructor
@Tag(name = "Administration")
public class AuditController {
    private final AuditService audit;

    @GetMapping("/api/v1/admin/audit-logs")
    @PreAuthorize("hasAuthority('audit.read')")
    PageResponse<AuditService.AuditEntry> search(@RequestParam(required = false) String q,
                                                 @RequestParam(required = false) String action,
                                                 @RequestParam(required = false) String entityType,
                                                 @RequestParam(required = false) UUID patientId,
                                                 @RequestParam(required = false) LocalDate from,
                                                 @RequestParam(required = false) LocalDate to,
                                                 @RequestParam(required = false) String zone,
                                                 @RequestParam(defaultValue = "0") int page,
                                                 @RequestParam(defaultValue = "50") int size) {
        return audit.search(new AuditService.AuditFilter(q, action, entityType, patientId, from, to, Zones.parse(zone)), page, size);
    }
}
