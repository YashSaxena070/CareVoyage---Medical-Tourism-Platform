package com.carevoyage.config;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.util.StringUtils;
import org.springframework.validation.annotation.Validated;

import java.time.Duration;
import java.util.List;

/** Every setting of the platform in one typed place. Secrets come from the environment. */
@Validated
@ConfigurationProperties("carevoyage")
public record CareVoyageProperties(
        @NotBlank String publicUrl,
        String bootstrapAdminEmail,
        @Valid @NotNull Security security,
        @Valid @NotNull Storage storage,
        @Valid @NotNull Geo geo,
        @Valid @NotNull ExchangeRates exchangeRates,
        @Valid @NotNull Payments payments,
        @Valid @NotNull Video video,
        @Valid @NotNull Mail mail,
        @Valid @NotNull Maps maps,
        @Valid @NotNull WhatsApp whatsapp,
        @Valid @NotNull Malware malware,
        @Valid @NotNull Ai ai,
        @Valid @NotNull Redis redis,
        @Valid @NotNull Demo demo) {

    public record Security(
            @NotBlank @Size(min = 32) String jwtSecret,
            @NotBlank @Size(min = 32) String encryptionKey,
            @NotNull Duration accessTokenTtl,
            @NotNull Duration refreshTokenTtl,
            boolean mfaEnforced,
            boolean cookieSecure,
            boolean apiDocsEnabled,
            boolean rateLimitEnabled,
            List<String> allowedOrigins) {
    }

    /**
     * provider is "local" (encrypted folder, development only) or "s3" (private bucket).
     * publicEndpoint is the address in signed links, needed when browsers reach the storage under another address than this server.
     */
    public record Storage(@NotBlank String provider, String localPath, String bucket, String region, String endpoint, String publicEndpoint,
                          String accessKey, String secretKey, boolean pathStyle, boolean encrypt, String kmsKeyId,
                          @NotNull Duration signedUrlTtl) {
    }

    public record Geo(String countryHeader, String maxmindDatabase, @NotBlank String defaultCountry) {
    }

    public record ExchangeRates(boolean refreshEnabled, @NotBlank String url, @NotBlank String providerName,
                                @NotNull Duration maxAge) {
    }

    /** provider is "sandbox" (no money moves) or "razorpay". */
    public record Payments(@NotBlank String provider, String razorpayKeyId, String razorpayKeySecret,
                           String razorpayBaseUrl, @NotBlank String webhookSecret, String stripeSecretKey, String stripeWebhookSecret, String stripeBaseUrl) {
        /** With a test key of Razorpay everything works, except that no money moves. */
        public boolean razorpayTestMode() {
            return razorpayKeyId != null && razorpayKeyId.startsWith("rzp_test_");
        }

        /** Test keys of Stripe begin with sk_test_ or rk_test_. */
        public boolean stripeTestMode() {
            return stripeSecretKey != null && stripeSecretKey.contains("_test_");
        }
    }

    /** provider is "jitsi". appId and appSecret switch on signed rooms on a private server. */
    public record Video(@NotBlank String provider, @NotBlank String baseUrl, String appId, String appSecret) {
    }

    /** With a key, messages go through the API of Resend. Without one they go through the mail server of spring.mail. */
    public record Mail(boolean enabled, @NotBlank String from, String resendApiKey, String resendBaseUrl) {
        public boolean resend() {
            return StringUtils.hasText(resendApiKey);
        }
    }

    /** hotelSearchUrl is an Overpass server. The map itself is loaded by the browser. */
    public record Maps(@NotBlank String hotelSearchUrl) {
    }

    public record WhatsApp(boolean enabled, String baseUrl, String phoneNumberId, String accessToken,
                           String appSecret, String verifyToken, String templateName) {
    }

    /** provider is "clamav" or "signature" (development only). */
    public record Malware(@NotBlank String provider, String host, int port) {
    }

    public record Ai(boolean enabled, String baseUrl, String internalToken, @NotNull Duration timeout) {
    }

    public record Redis(boolean enabled) {
    }

    /** inboxUrl is the page that shows all emails of a demo system. Without it the website shows the codes itself. */
    public record Demo(boolean enabled, String password, String inboxUrl) {
    }
}
