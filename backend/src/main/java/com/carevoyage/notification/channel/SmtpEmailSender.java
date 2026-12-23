package com.carevoyage.notification.channel;

import com.carevoyage.config.CareVoyageProperties;

import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Component;

import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;

@Component
@RequiredArgsConstructor
@ConditionalOnProperty(name = "carevoyage.mail.enabled", havingValue = "true")
public class SmtpEmailSender implements EmailSender {
    private final JavaMailSender mail;
    private final CareVoyageProperties properties;

    @Override
    public String send(String to, String title, String body, String link) {
        try {
            String url = link == null ? null : properties.publicUrl() + link;
            MimeMessage message = mail.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");
            helper.setFrom(properties.mail().from());
            helper.setTo(to);
            helper.setSubject(title);
            helper.setText(url == null ? body : body + "\n\n" + url, EmailTemplate.html(title, body, url));
            mail.send(message);
            return message.getMessageID();
        } catch (MessagingException e) {
            throw new IllegalStateException("The email could not be created", e);
        }
    }

    @Override
    public String name() {
        return "smtp";
    }
}
