package com.carevoyage.payment;

import com.carevoyage.config.CareVoyageProperties.Demo;
import com.carevoyage.config.CareVoyageProperties.Payments;
import com.carevoyage.payment.gateway.StripeGateway;
import com.carevoyage.support.TestSettings;

import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

import java.time.Clock;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class StripeGatewayTest {
    private static StripeGateway start(String key, String webhookSecret, boolean demo) {
        Payments payments = new Payments("razorpay", "key", "secret", "https://api.example.org", "webhook-secret", key, webhookSecret, "");
        return new StripeGateway(TestSettings.create(payments, new Demo(demo, "", "")), JsonMapper.builder().build(), Clock.systemUTC());
    }

    @Test
    void demoDataAndRealMoneyDoNotGoTogether() {
        assertThatThrownBy(() -> start("sk_live_123", "whsec_1", true)).isInstanceOf(IllegalStateException.class).hasMessageContaining("sk_test_").hasMessageNotContaining("sk_live_123");
        assertThat(start("rk_test_123", "whsec_1", true).testMode()).isTrue();
        assertThat(start("sk_live_123", "whsec_1", false).testMode()).isFalse();
    }

    @Test
    void messagesCannotBeAcceptedWithoutTheirSecret() {
        assertThatThrownBy(() -> start("sk_test_123", "", false)).hasMessageContaining("STRIPE_WEBHOOK_SECRET");
    }
}
