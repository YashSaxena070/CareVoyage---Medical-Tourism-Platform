package com.carevoyage.content.web;

import com.carevoyage.content.dto.ContentDtos.AgencyView;
import com.carevoyage.content.dto.ContentDtos.FaqView;
import com.carevoyage.content.dto.ContentDtos.VersionView;
import com.carevoyage.content.service.ContentService;

import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/public")
@RequiredArgsConstructor
@io.swagger.v3.oas.annotations.tags.Tag(name = "Public catalogue")
public class ContentController {
    private final ContentService content;

    @GetMapping("/faqs")
    List<FaqView> faqs(@RequestParam(required = false) Boolean featured) {
        return content.faqs(featured);
    }

    @GetMapping("/agency")
    AgencyView agency() {
        return content.agency();
    }

    /** The website keeps its copies of public data only as long as this stays the same. */
    @GetMapping("/version")
    VersionView version() {
        return content.version();
    }
}
