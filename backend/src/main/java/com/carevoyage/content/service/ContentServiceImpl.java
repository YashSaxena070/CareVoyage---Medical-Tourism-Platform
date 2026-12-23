package com.carevoyage.content.service;

import com.carevoyage.common.cache.CatalogueCache;
import com.carevoyage.common.persistence.SqlFilter;
import com.carevoyage.common.settings.SettingsService;
import com.carevoyage.config.CareVoyageProperties;
import com.carevoyage.content.dto.ContentDtos.AgencyView;
import com.carevoyage.content.dto.ContentDtos.FaqView;
import com.carevoyage.content.dto.ContentDtos.VersionView;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.util.List;

@Service
@RequiredArgsConstructor
public class ContentServiceImpl implements ContentService {
    private final CareVoyageProperties properties;
    private final JdbcClient jdbc;
    private final SettingsService settings;
    private final CatalogueCache catalogue;

    @Override
    public List<FaqView> faqs(Boolean featured) {
        SqlFilter filter = new SqlFilter().and("published").and("featured = :featured", "featured", featured);
        return jdbc.sql("SELECT category, question, answer, featured FROM faqs" + filter.where() + " ORDER BY sort_order").params(filter.params())
                .query((rs, n) -> new FaqView(rs.getString(1), rs.getString(2), rs.getString(3), rs.getBoolean(4))).list();
    }

    @Override
    public AgencyView agency() {
        CareVoyageProperties.Demo demo = properties.demo();
        String inbox = demo.enabled() && StringUtils.hasText(demo.inboxUrl()) ? demo.inboxUrl() : null;
        return new AgencyView(settings.text("agency.name"), settings.text("agency.support_email"), settings.text("agency.support_phone"), settings.text("agency.address"), demo.enabled(), inbox);
    }

    @Override
    public VersionView version() {
        return new VersionView(catalogue.version());
    }
}
