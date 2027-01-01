package com.carevoyage.support;

import com.carevoyage.config.CareVoyageProperties;

import java.time.Duration;
import java.util.List;

/** The settings of a correct production server. Tests replace single parts. */
public final class TestSettings {
    private TestSettings() {
    }

    public static CareVoyageProperties create() {
        return create(new CareVoyageProperties.Video("jitsi", "https://meet.example.org/", "carevoyage", "video-secret-of-the-server-0123456789"), mail("", ""));
    }

    public static CareVoyageProperties.Mail mail(String resendApiKey, String resendBaseUrl) {
        return new CareVoyageProperties.Mail(true, "CareVoyage <no-reply@example.org>", resendApiKey, resendBaseUrl);
    }

    public static CareVoyageProperties create(CareVoyageProperties.Payments payments, CareVoyageProperties.Demo demo) {
        CareVoyageProperties p = create();
        return new CareVoyageProperties(p.publicUrl(), p.bootstrapAdminEmail(), p.security(), p.storage(), p.geo(), p.exchangeRates(), payments, p.video(), p.mail(), p.maps(), p.whatsapp(), p.malware(), p.ai(), p.redis(), demo);
    }

    public static CareVoyageProperties create(CareVoyageProperties.Video video, CareVoyageProperties.Mail mail) {
        return new CareVoyageProperties("https://carevoyage.example.org", "",
                new CareVoyageProperties.Security("a-long-random-value-for-signing-0123456789", "a-long-random-value-for-encryption-0123456789", Duration.ofMinutes(10), Duration.ofDays(14), true, true, false, true, List.of()),
                new CareVoyageProperties.Storage("s3", null, "private-bucket", "ap-south-1", null, null, null, null, false, true, null, Duration.ofMinutes(2)),
                new CareVoyageProperties.Geo("CF-IPCountry", null, "US"),
                new CareVoyageProperties.ExchangeRates(true, "https://rates.example.org", "Example rates", Duration.ofHours(12)),
                new CareVoyageProperties.Payments("razorpay", "key", "secret", "https://api.example.org", "webhook-secret-of-the-server", "", "", ""),
                video, mail, new CareVoyageProperties.Maps("https://overpass.example.org"),
                new CareVoyageProperties.WhatsApp(false, null, null, null, null, null, null),
                new CareVoyageProperties.Malware("clamav", "clamav", 3310),
                new CareVoyageProperties.Ai(true, "http://ai:8000", "internal-token-of-the-server-0123456789", Duration.ofSeconds(45)),
                new CareVoyageProperties.Redis(true), new CareVoyageProperties.Demo(false, "", ""));
    }
}
