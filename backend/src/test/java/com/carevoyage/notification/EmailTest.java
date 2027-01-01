package com.carevoyage.notification;

import com.carevoyage.config.CareVoyageProperties;
import com.carevoyage.notification.channel.DevOutbox;
import com.carevoyage.notification.channel.EmailSender;
import com.carevoyage.notification.channel.EmailTemplate;
import com.carevoyage.notification.channel.ResendEmailSender;
import com.carevoyage.notification.channel.SmtpEmailSender;
import com.carevoyage.notification.entity.NotificationType;
import com.carevoyage.notification.service.LocalizedName;
import com.carevoyage.notification.web.DevOutboxController;
import com.carevoyage.support.OutsideWorld;
import com.carevoyage.support.TestSettings;
import com.carevoyage.travel.entity.BookingStatus;
import com.carevoyage.travel.entity.TravelServiceType;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.core.io.ClassPathResource;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.web.client.RestClient;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.io.UncheckedIOException;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.Properties;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class EmailTest {
    /** Accepts one message and returns everything the client sent. */
    private static String receive(ServerSocket server) {
        StringBuilder seen = new StringBuilder();
        try (Socket client = server.accept(); BufferedReader in = new BufferedReader(new InputStreamReader(client.getInputStream(), StandardCharsets.UTF_8))) {
            OutputStream out = client.getOutputStream();
            out.write("220 test\r\n".getBytes(StandardCharsets.US_ASCII));
            boolean data = false;
            for (String line = in.readLine(); line != null; line = in.readLine()) {
                seen.append(line).append('\n');
                if (data && !line.equals(".")) {
                    continue;
                }
                String reply = data ? "250 stored" : line.startsWith("DATA") ? "354 go on" : line.startsWith("QUIT") ? "221 bye" : "250 ok";
                data = line.startsWith("DATA");
                out.write((reply + "\r\n").getBytes(StandardCharsets.US_ASCII));
            }
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        return seen.toString();
    }

    @Test
    void messagesAreSentThroughAMailServer() throws Exception {
        try (ServerSocket server = new ServerSocket(0, 1, InetAddress.getLoopbackAddress()); ExecutorService pool = Executors.newSingleThreadExecutor()) {
            var received = pool.submit(() -> receive(server));
            JavaMailSenderImpl mail = new JavaMailSenderImpl();
            mail.setHost("127.0.0.1");
            mail.setPort(server.getLocalPort());
            Properties timeouts = mail.getJavaMailProperties();
            timeouts.put("mail.smtp.timeout", "5000");
            timeouts.put("mail.smtp.localhost", "test");
            String id = new SmtpEmailSender(mail, TestSettings.create()).send(UUID.randomUUID(), "patient@example.com", "Your code is 123456", "Hello", "/verify-email");
            String text = received.get(10, TimeUnit.SECONDS);
            assertThat(id).isNotBlank();
            assertThat(text).contains("RCPT TO:<patient@example.com>", "From: CareVoyage <no-reply@example.org>", "Subject: Your code is 123456", "https://carevoyage.example.org/verify-email", "multipart/");
        }
    }

    /** Docker Compose combines the development profile with a mail server, and the application has to start with both. */
    @Test
    void messagesAreKeptOnlyWithoutAMailServer() {
        ApplicationContextRunner start = new ApplicationContextRunner().withInitializer(c -> c.getEnvironment().setActiveProfiles("dev"))
                .withBean(JavaMailSender.class, JavaMailSenderImpl::new).withBean(CareVoyageProperties.class, TestSettings::create)
                .withBean(RestClient.Builder.class, RestClient::builder).withUserConfiguration(DevOutbox.class, DevOutboxController.class, SmtpEmailSender.class, ResendEmailSender.class);
        start.run(c -> assertThat(c).hasSingleBean(DevOutboxController.class).getBean(EmailSender.class).isInstanceOf(DevOutbox.class));
        start.withPropertyValues("carevoyage.mail.enabled=true")
                .run(c -> assertThat(c).doesNotHaveBean(DevOutboxController.class).getBean(EmailSender.class).isInstanceOf(SmtpEmailSender.class));
        start.withPropertyValues("carevoyage.mail.enabled=true", "carevoyage.mail.resend-api-key=re_for-tests")
                .run(c -> assertThat(c).doesNotHaveBean(DevOutboxController.class).getBean(EmailSender.class).isInstanceOf(ResendEmailSender.class));
        start.withPropertyValues("carevoyage.mail.resend-api-key=re_for-tests").run(c -> assertThat(c).getBean(EmailSender.class).as("a key alone sends nothing").isInstanceOf(DevOutbox.class));
    }

    @Test
    void resendReceivesEveryMessageOnceAndDecidesWhichProblemsPass() {
        OutsideWorld world = OutsideWorld.start();
        world.answer("/emails", 200, "{\"id\":\"49a3999c\"}");
        ResendEmailSender resend = new ResendEmailSender(TestSettings.create(TestSettings.create().video(), TestSettings.mail("re_for-tests", world.url())), RestClient.builder());
        UUID id = UUID.randomUUID();
        assertThat(resend.send(id, "patient@carevoyage.org", "Your documents are approved", "Nothing else to do", "/patient/documents")).isEqualTo("49a3999c");
        OutsideWorld.Call sent = world.calls("/emails").getFirst();
        assertThat(sent.header("Authorization")).isEqualTo("Bearer re_for-tests");
        assertThat(sent.header("Idempotency-Key")).as("a repeated attempt is the same message").isEqualTo(id.toString());
        assertThat(sent.json().path("to").path(0).asString()).isEqualTo("patient@carevoyage.org");
        assertThat(sent.json().path("from").asString()).isEqualTo("CareVoyage <no-reply@example.org>");
        assertThat(sent.json().path("text").asString()).isEqualTo("Nothing else to do\n\nhttps://carevoyage.example.org/patient/documents");
        assertThat(sent.json().path("html").asString()).contains("Your documents are approved");

        assertThatThrownBy(() -> resend.send(id, "emma@patients.example", "Hello", "Hello", null)).isInstanceOf(EmailSender.Refused.class);
        assertThat(world.calls("/emails")).as("invented addresses never reach the company").hasSize(1);
        world.answer("/emails", 422, "{\"name\":\"validation_error\"}");
        assertThatThrownBy(() -> resend.send(id, "wrong@carevoyage.org", "Hello", "Hello", null)).isInstanceOf(EmailSender.Refused.class);
        for (int passing : List.of(401, 403, 429, 500)) {
            world.answer("/emails", passing, "{\"name\":\"later\"}");
            assertThatThrownBy(() -> resend.send(id, "patient@carevoyage.org", "Hello", "Hello", null)).isNotInstanceOf(EmailSender.Refused.class).hasMessageContaining(String.valueOf(passing)).hasMessageNotContaining("re_for-tests");
        }
    }

    @Test
    void textFromUsersCannotChangeTheEmail() {
        assertThat(EmailTemplate.html("<script>alert(1)</script>", "Tom & \"Anna\"", "https://example.org/?a=1&b=\"x")).doesNotContain("<script>", "b=\"x").contains("&lt;script&gt;", "Tom &amp;");
    }

    /** Every message for patients exists in all four languages and uses the same placeholders. Staff work in English. */
    @Test
    void allLanguagesHaveAllMessages() throws IOException {
        Map<String, String> english = texts("");
        Pattern placeholder = Pattern.compile("\\{\\d}");
        for (NotificationType type : NotificationType.values()) {
            assertThat(english.keySet()).as(type.name()).anyMatch(key -> key.startsWith(type.name() + "."));
        }
        Stream.concat(Stream.of(TravelServiceType.values()), Stream.of(BookingStatus.values())).forEach(value -> assertThat(english).containsKey(LocalizedName.of(value).getCodes()[0]));
        for (String language : List.of("_de", "_fr", "_ar")) {
            Map<String, String> translated = texts(language);
            assertThat(translated.keySet()).as(language).isEqualTo(english.keySet().stream().filter(key -> !key.startsWith("STAFF_")).collect(Collectors.toSet()));
            translated.forEach((key, value) -> {
                assertThat(value).as(language + " " + key).isNotBlank();
                assertThat(placeholder.matcher(value).results().map(m -> m.group()).collect(Collectors.toSet())).as(language + " " + key)
                        .isEqualTo(placeholder.matcher(english.get(key)).results().map(m -> m.group()).collect(Collectors.toSet()));
            });
        }
    }

    private static Map<String, String> texts(String language) throws IOException {
        Properties properties = new Properties();
        try (InputStream in = new ClassPathResource("i18n/notifications" + language + ".properties").getInputStream()) {
            properties.load(new InputStreamReader(in, StandardCharsets.UTF_8));
        }
        return properties.stringPropertyNames().stream().collect(Collectors.toMap(k -> k, properties::getProperty));
    }
}
