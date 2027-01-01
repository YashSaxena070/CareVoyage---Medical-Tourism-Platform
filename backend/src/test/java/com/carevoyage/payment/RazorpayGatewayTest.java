package com.carevoyage.payment;

import com.carevoyage.config.CareVoyageProperties.Demo;
import com.carevoyage.config.CareVoyageProperties.Payments;
import com.carevoyage.payment.gateway.RazorpayGateway;
import com.carevoyage.support.TestSettings;

import org.junit.jupiter.api.Test;
import org.springframework.web.client.RestClient;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class RazorpayGatewayTest {
    private static RazorpayGateway start(String key, boolean demo) {
        Payments payments = new Payments("razorpay", key, "the-secret-key", "https://api.example.org", "webhook-secret", "", "", "");
        return new RazorpayGateway(TestSettings.create(payments, new Demo(demo, "", "")), null, RestClient.builder());
    }

    @Test
    void demoDataAndRealMoneyDoNotGoTogether() {
        assertThatThrownBy(() -> start("rzp_live_123", true)).isInstanceOf(IllegalStateException.class).hasMessageContaining("rzp_test_")
                .hasMessageNotContaining("rzp_live_123").hasMessageNotContaining("the-secret-key");
        assertThat(start("rzp_test_123", true).publicKey()).isEqualTo("rzp_test_123");
        assertThat(start("rzp_live_123", false).publicKey()).isEqualTo("rzp_live_123");
    }

    @Test
    void bothKeysAreNeeded() {
        assertThatThrownBy(() -> start("", false)).hasMessageContaining("RAZORPAY_KEY_ID");
    }
}
