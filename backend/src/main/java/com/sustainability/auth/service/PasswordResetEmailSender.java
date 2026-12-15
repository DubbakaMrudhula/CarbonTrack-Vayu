package com.sustainability.auth.service;

import com.sustainability.config.AppProperties;
import com.sustainability.exception.EmailDeliveryException;
import jakarta.mail.internet.MimeMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.util.HtmlUtils;

import java.util.Properties;

@Service
public class PasswordResetEmailSender {

    private static final Logger log = LoggerFactory.getLogger(PasswordResetEmailSender.class);

    public boolean isSmtpConfigured(AppProperties.PasswordReset config) {
        if (config == null || !StringUtils.hasText(config.getSmtpHost())) {
            return false;
        }
        String host = config.getSmtpHost().trim();
        boolean isLocalRelay = "localhost".equalsIgnoreCase(host) || "127.0.0.1".equals(host);
        if (isLocalRelay) {
            return true;
        }
        return StringUtils.hasText(config.getSmtpUsername()) && StringUtils.hasText(config.getSmtpPassword());
    }

    public void sendResetEmail(
        AppProperties.PasswordReset config,
        String recipientEmail,
        String userName,
        String resetUrl,
        long expirationMinutes
    ) {
        try {
            JavaMailSenderImpl mailSender = buildMailSender(config);
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");

            String fromAddress = resolveFromAddress(config);
            helper.setFrom(fromAddress, "Vayu");
            helper.setTo(recipientEmail);
            helper.setSubject("Reset your Vayu password");

            String greetingName = StringUtils.hasText(userName) ? userName.trim() : "there";
            String plainText = buildPlainText(greetingName, resetUrl, expirationMinutes);
            String htmlBody = buildHtmlBody(greetingName, resetUrl, expirationMinutes);

            helper.setText(plainText, htmlBody);
            mailSender.send(message);
            log.info("Password reset email sent to {} via {}:{}", recipientEmail, config.getSmtpHost().trim(), config.getSmtpPort());
        } catch (EmailDeliveryException ex) {
            throw ex;
        } catch (Exception ex) {
            log.error("Failed to send password reset email to {} via {}:{}: {}",
                recipientEmail,
                config.getSmtpHost(),
                config.getSmtpPort(),
                ex.getMessage(),
                ex
            );
            throw new EmailDeliveryException(
                "Unable to send password reset email right now. Verify SMTP credentials and try again.",
                ex
            );
        }
    }

    public JavaMailSenderImpl buildMailSender(AppProperties.PasswordReset config) {
        String host = config.getSmtpHost().trim();
        int port = config.getSmtpPort() > 0 ? config.getSmtpPort() : 587;

        JavaMailSenderImpl mailSender = new JavaMailSenderImpl();
        mailSender.setHost(host);
        mailSender.setPort(port);
        mailSender.setDefaultEncoding("UTF-8");

        boolean hasCredentials = StringUtils.hasText(config.getSmtpUsername()) && StringUtils.hasText(config.getSmtpPassword());
        if (hasCredentials) {
            mailSender.setUsername(config.getSmtpUsername().trim());
            mailSender.setPassword(config.getSmtpPassword());
        }

        Properties props = mailSender.getJavaMailProperties();
        props.put("mail.transport.protocol", "smtp");
        props.put("mail.smtp.auth", String.valueOf(hasCredentials));
        props.put("mail.smtp.connectiontimeout", "8000");
        props.put("mail.smtp.timeout", "8000");
        props.put("mail.smtp.writetimeout", "8000");

        if (port == 465) {
            props.put("mail.smtp.ssl.enable", "true");
            props.put("mail.smtp.starttls.enable", "false");
            props.put("mail.smtp.ssl.trust", host);
        } else {
            props.put("mail.smtp.starttls.enable", "true");
            props.put("mail.smtp.starttls.required", String.valueOf(hasCredentials));
            props.put("mail.smtp.ssl.trust", host);
        }

        return mailSender;
    }

    public String resolveFromAddress(AppProperties.PasswordReset config) {
        String configuredFrom = config.getFromEmail() != null ? config.getFromEmail().trim() : "";
        if (StringUtils.hasText(configuredFrom) && !"no-reply@vayu.local".equalsIgnoreCase(configuredFrom)) {
            return configuredFrom;
        }
        if (StringUtils.hasText(config.getSmtpUsername()) && config.getSmtpUsername().contains("@")) {
            return config.getSmtpUsername().trim();
        }
        return StringUtils.hasText(configuredFrom) ? configuredFrom : "no-reply@vayu.local";
    }

    private String buildPlainText(String greetingName, String resetUrl, long expirationMinutes) {
        return "Hi " + greetingName + ",\n\n"
            + "We received a request to reset your Vayu account password.\n"
            + "Use the link below within " + expirationMinutes + " minutes to choose a new password:\n\n"
            + resetUrl + "\n\n"
            + "If you did not request a password reset, you can safely ignore this email.\n\n"
            + "— Vayu Carbon Ledger";
    }

    private String buildHtmlBody(String greetingName, String resetUrl, long expirationMinutes) {
        String safeName = HtmlUtils.htmlEscape(greetingName);
        String safeUrl = HtmlUtils.htmlEscape(resetUrl);
        return """
            <!DOCTYPE html>
            <html lang="en">
            <body style="margin:0;padding:24px;background:#f7f7f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#111815;">
              <table role="presentation" width="100%%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e2e6e3;border-top:3px solid #2f5d50;border-radius:12px;overflow:hidden;">
                <tr>
                  <td style="padding:28px;">
                    <h1 style="margin:0 0 12px;font-size:20px;line-height:1.3;color:#111815;">Reset your Vayu password</h1>
                    <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#39443f;">Hi %s,</p>
                    <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#39443f;">
                      We received a request to reset the password for your Vayu account. Click the button below within %d minutes to choose a new password.
                    </p>
                    <p style="margin:0 0 22px;">
                      <a href="%s" style="display:inline-block;padding:11px 20px;background:#2f5d50;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;border-radius:8px;">
                        Reset password
                      </a>
                    </p>
                    <p style="margin:0 0 8px;font-size:12px;line-height:1.5;color:#626e68;">
                      Or copy and paste this link into your browser:
                    </p>
                    <p style="margin:0 0 18px;font-size:12px;line-height:1.5;word-break:break-all;color:#2f5d50;">%s</p>
                    <hr style="border:none;border-top:1px solid #e2e6e3;margin:18px 0;" />
                    <p style="margin:0;font-size:12px;line-height:1.5;color:#626e68;">
                      If you did not request a password reset, you can safely ignore this email.
                    </p>
                  </td>
                </tr>
              </table>
            </body>
            </html>
            """.formatted(safeName, expirationMinutes, safeUrl, safeUrl);
    }
}
