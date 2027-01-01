package com.carevoyage.config;

import com.carevoyage.support.TestSettings;

import org.junit.jupiter.api.Test;
import org.springframework.boot.context.properties.bind.Binder;
import org.springframework.boot.env.YamlPropertySourceLoader;
import org.springframework.core.env.StandardEnvironment;
import org.springframework.core.io.ClassPathResource;

import java.io.IOException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ProductionReadinessCheckTest {
    @Test
    void aCorrectProductionServerStarts() {
        new ProductionReadinessCheck(TestSettings.create(), "smtp.example.com").afterPropertiesSet();
    }

    /** The values from application.yml are made for development. Each unsafe one is named when production starts with it. */
    @Test
    void developmentSettingsNeverReachProduction() throws IOException {
        StandardEnvironment environment = new StandardEnvironment();
        environment.getPropertySources().remove(StandardEnvironment.SYSTEM_ENVIRONMENT_PROPERTY_SOURCE_NAME);
        new YamlPropertySourceLoader().load("defaults", new ClassPathResource("application.yml")).forEach(environment.getPropertySources()::addLast);
        CareVoyageProperties defaults = Binder.get(environment).bind("carevoyage", CareVoyageProperties.class).get();
        ProductionReadinessCheck check = new ProductionReadinessCheck(defaults, "");
        assertThatThrownBy(check::afterPropertiesSet).isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("JWT_SECRET").hasMessageContaining("ENCRYPTION_KEY").hasMessageContaining("PAYMENT_WEBHOOK_SECRET").hasMessageContaining("AI_INTERNAL_TOKEN")
                .hasMessageContaining("COOKIE_SECURE").hasMessageContaining("MFA_ENFORCED").hasMessageContaining("PUBLIC_URL").hasMessageContaining("STORAGE_PROVIDER")
                .hasMessageContaining("MALWARE_PROVIDER").hasMessageContaining("PAYMENT_PROVIDER").hasMessageContaining("MAIL_ENABLED").hasMessageContaining("REDIS_ENABLED")
                .hasMessageContaining("VIDEO_BASE_URL").hasMessageContaining("VIDEO_APP_SECRET").hasMessageContaining("RESEND_API_KEY or SMTP_HOST");
        assertThat(ProductionReadinessCheck.findProblems(defaults, "")).noneMatch(problem -> problem.contains(defaults.security().jwtSecret()));
    }
}
