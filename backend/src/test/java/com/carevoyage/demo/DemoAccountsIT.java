package com.carevoyage.demo;

import com.carevoyage.common.security.AuthUserLoader;
import com.carevoyage.config.CareVoyageProperties;
import com.carevoyage.support.Api;
import com.carevoyage.support.ApiTest;
import com.carevoyage.support.Journey;
import com.carevoyage.support.Person;
import com.carevoyage.support.TestSettings;
import com.carevoyage.user.repository.UserRepository;
import com.carevoyage.user.service.UserService;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.List;
import java.util.Map;

class DemoAccountsIT extends ApiTest {
    @Autowired
    UserRepository users;
    @Autowired
    UserService service;
    @Autowired
    PasswordEncoder passwords;
    @Autowired
    AuthUserLoader loader;
    @Autowired
    TransactionTemplate transactions;

    private void startWith(String demoPassword) {
        CareVoyageProperties settings = TestSettings.create(TestSettings.create().payments(), new CareVoyageProperties.Demo(true, demoPassword, ""));
        new DemoAccounts(settings, users, service, passwords, loader, jdbc, transactions).run(null);
    }

    private Api.Reply signIn(String email, String password) {
        return journey.visitor().post("/auth/login", Map.of("email", email, "password", password));
    }

    /** DEMO_PASSWORD may be set only after the first start. The accounts that exist already must not keep the old one. */
    @Test
    void aNewDemoPasswordReachesEveryDemoAccountAndNobodyElse() {
        List<String> demo = List.of("admin" + DemoAccounts.DOMAIN, "patient" + DemoAccounts.DOMAIN);
        demo.forEach(email -> journey.patient(journey.registration(email)));
        Person other = journey.patient("Somebody Else");

        startWith(Journey.PASSWORD);
        demo.forEach(email -> signIn(email, Journey.PASSWORD).expect(200));

        startWith("Another-Demo-2026");
        demo.forEach(email -> {
            signIn(email, "Another-Demo-2026").expect(200);
            signIn(email, Journey.PASSWORD).expect(401);
        });
        signIn(other.email(), Journey.PASSWORD).expect(200);
    }
}
