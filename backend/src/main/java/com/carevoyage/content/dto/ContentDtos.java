package com.carevoyage.content.dto;

import org.jspecify.annotations.Nullable;

public final class ContentDtos {
    private ContentDtos() {
    }

    public record FaqView(String category, String question, String answer, boolean featured) {
    }

    /** Changes with every change of public content. */
    public record VersionView(String version) {
    }

    /** demoInbox is the page where visitors of a demo system find its emails. */
    public record AgencyView(String name, String email, String phone, String address, boolean demo, @Nullable String demoInbox) {
    }
}
