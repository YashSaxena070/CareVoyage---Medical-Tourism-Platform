package com.carevoyage.config;

import com.carevoyage.ai.client.AiClient;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.settings.SettingsService;
import com.carevoyage.common.web.Me;
import com.carevoyage.pricing.dto.PricingDtos.RateView;
import com.carevoyage.pricing.service.ExchangeRateService;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

@RestController
@RequestMapping("/api/v1/admin")
@RequiredArgsConstructor
@PreAuthorize("hasAuthority('settings.manage')")
@io.swagger.v3.oas.annotations.tags.Tag(name = "Administration")
public class PlatformController {
    public enum IntegrationState {
        LIVE, TEST_MODE, OFF, UNREACHABLE
    }

    public record IntegrationView(String name, String purpose, IntegrationState state, @Nullable String detail) {
    }

    public record SettingRequest(@NotBlank @Size(max = 500) String value) {
    }

    private static final DateTimeFormatter LOADED = DateTimeFormatter.ofPattern("d MMM uuuu, HH:mm", Locale.ENGLISH).withZone(ZoneId.of("Asia/Kolkata"));

    private final CareVoyageProperties properties;
    private final SettingsService settings;
    private final ExchangeRateService rates;
    private final AiClient ai;

    @GetMapping("/settings")
    List<SettingsService.SettingView> settings() {
        return settings.all();
    }

    @PutMapping("/settings/{key}")
    SettingsService.SettingView update(@PathVariable String key, @Valid @RequestBody SettingRequest request, @Me AuthUser me) {
        return settings.update(key, request.value().trim(), me);
    }

    /** Shows which outside services are connected. Never returns keys or secrets. */
    @GetMapping("/integrations")
    List<IntegrationView> integrations() {
        List<IntegrationView> all = new ArrayList<>();
        boolean razorpay = "razorpay".equals(properties.payments().provider());
        boolean money = razorpay && !properties.payments().razorpayTestMode();
        all.add(new IntegrationView("Payment gateway", "Card and bank payments", money ? IntegrationState.LIVE : IntegrationState.TEST_MODE,
                money ? "Razorpay, settlement in INR" : (razorpay ? "Razorpay with a test key" : "Test gateway") + ". No money moves"));
        boolean stripe = StringUtils.hasText(properties.payments().stripeSecretKey());
        boolean approved = stripe && settings.flag("payments.stripe_enabled");
        all.add(new IntegrationView("Stripe", "Card payments from abroad", !approved ? IntegrationState.OFF : properties.payments().stripeTestMode() ? IntegrationState.TEST_MODE : IntegrationState.LIVE,
                !stripe ? "Not connected" : !approved ? "Connected, but not switched on in the settings" : properties.payments().stripeTestMode() ? "Test key. No money moves" : "Settles to the Stripe account of the agency"));
        all.add(new IntegrationView("Email", "Codes and notifications", properties.mail().enabled() ? IntegrationState.LIVE : IntegrationState.TEST_MODE,
                properties.mail().enabled() ? (properties.mail().resend() ? "Resend" : "Mail server") + ", sent from " + properties.mail().from() : "Messages are kept in the outbox and not sent"));
        all.add(new IntegrationView("WhatsApp Business", "Updates for patients who agreed", properties.whatsapp().enabled() ? IntegrationState.LIVE : IntegrationState.OFF,
                properties.whatsapp().enabled() ? "Template " + properties.whatsapp().templateName() : "Not connected"));
        boolean signedRooms = StringUtils.hasText(properties.video().appSecret());
        all.add(new IntegrationView("Video consultations", "Meeting links", signedRooms ? IntegrationState.LIVE : IntegrationState.TEST_MODE,
                properties.video().baseUrl() + (signedRooms ? ", signed rooms" : ", rooms without access tokens")));
        boolean s3 = "s3".equals(properties.storage().provider());
        all.add(new IntegrationView("File storage", "Private medical documents", s3 ? IntegrationState.LIVE : IntegrationState.TEST_MODE,
                s3 ? "Private bucket " + properties.storage().bucket() : "Encrypted folder on this server"));
        boolean clamav = "clamav".equals(properties.malware().provider());
        all.add(new IntegrationView("Malware scanner", "Checks every upload", clamav ? IntegrationState.LIVE : IntegrationState.TEST_MODE, clamav ? "ClamAV" : "Signature check for development"));
        RateView usd = rates.latest("USD");
        all.add(new IntegrationView("Exchange rates", "Converted prices", usd.live() ? IntegrationState.LIVE : IntegrationState.OFF, usd.provider() + ", loaded " + LOADED.format(usd.fetchedAt()) + " in India"));
        all.add(new IntegrationView("Maps", "Hospitals, stays and airports", IntegrationState.LIVE, "OpenStreetMap, needs no key"));
        boolean database = StringUtils.hasText(properties.geo().maxmindDatabase());
        boolean header = StringUtils.hasText(properties.geo().countryHeader());
        all.add(new IntegrationView("Visitor location", "Country suggestion", database || header ? IntegrationState.LIVE : IntegrationState.OFF,
                database ? "MaxMind database" : header ? "Header " + properties.geo().countryHeader() : "Default country " + properties.geo().defaultCountry()));
        all.add(new IntegrationView("Shared cache", "Limits and temporary data", properties.redis().enabled() ? IntegrationState.LIVE : IntegrationState.OFF,
                properties.redis().enabled() ? "Redis" : "Kept in memory of this server"));
        all.add(aiService());
        return all;
    }

    private IntegrationView aiService() {
        String name = "AI service";
        String purpose = "Assistant and document tools";
        if (!properties.ai().enabled()) {
            return new IntegrationView(name, purpose, IntegrationState.OFF, "Switched off");
        }
        AiClient.Health health = ai.health();
        if (health == null) {
            return new IntegrationView(name, purpose, IntegrationState.UNREACHABLE, "Does not answer");
        }
        boolean model = StringUtils.hasText(health.model());
        return new IntegrationView(name, purpose, model ? IntegrationState.LIVE : IntegrationState.TEST_MODE,
                (model ? "Model " + health.model() : "Rules only, no language model connected") + (health.ocr() ? ", OCR ready" : ", OCR not installed"));
    }
}
