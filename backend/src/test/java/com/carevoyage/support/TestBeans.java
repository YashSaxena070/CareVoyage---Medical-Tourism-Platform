package com.carevoyage.support;

import com.carevoyage.notification.channel.DevOutbox;
import com.carevoyage.notification.service.NotificationDispatcher;
import com.carevoyage.user.repository.UserRepository;
import com.carevoyage.user.service.UserService;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;

@TestConfiguration(proxyBeanMethods = false)
public class TestBeans {
    @Bean
    @Primary
    TestClock testClock() {
        return new TestClock();
    }

    @Bean
    Contract contract() {
        return new Contract();
    }

    @Bean
    Journey journey(Environment environment, UserRepository users, UserService staff, PasswordEncoder passwords, JdbcClient jdbc,
                    NotificationDispatcher dispatcher, DevOutbox outbox) {
        return new Journey(environment, users, staff, passwords, jdbc, dispatcher, outbox);
    }
}
