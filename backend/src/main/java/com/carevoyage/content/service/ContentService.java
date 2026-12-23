package com.carevoyage.content.service;

import com.carevoyage.content.dto.ContentDtos.AgencyView;
import com.carevoyage.content.dto.ContentDtos.FaqView;
import com.carevoyage.content.dto.ContentDtos.VersionView;

import java.util.List;

/** Editable public texts: FAQs and how to reach the agency. */
public interface ContentService {
    List<FaqView> faqs(Boolean featured);

    AgencyView agency();

    VersionView version();
}
