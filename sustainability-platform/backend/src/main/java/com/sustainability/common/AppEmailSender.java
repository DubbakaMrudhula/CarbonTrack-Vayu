package com.sustainability.common;

import com.sustainability.auth.service.PasswordResetEmailSender;
import com.sustainability.config.AppProperties;
import com.sustainability.user.entity.User;
import jakarta.mail.internet.MimeMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.util.HtmlUtils;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;

@Service
public class AppEmailSender {

    private static final Logger log = LoggerFactory.getLogger(AppEmailSender.class);

    public enum EmailDeliveryStatus {
        SENT,
        NOT_CONFIGURED,
        FAILED
    }

    private final AppProperties appProperties;
    private final PasswordResetEmailSender smtpHelper;

    public AppEmailSender(AppProperties appProperties, PasswordResetEmailSender smtpHelper) {
        this.appProperties = appProperties;
        this.smtpHelper = smtpHelper;
    }

    public boolean isSmtpConfigured() {
        AppProperties.PasswordReset config = appProperties.getPasswordReset();
        return config != null && smtpHelper.isSmtpConfigured(config);
    }

    public EmailDeliveryStatus sendEmail(
        String recipientEmail,
        String subject,
        String plainText,
        String htmlBody
    ) {
        return sendEmailWithAttachment(recipientEmail, subject, plainText, htmlBody, null, null, null);
    }

    public EmailDeliveryStatus sendEmailWithAttachment(
        String recipientEmail,
        String subject,
        String plainText,
        String htmlBody,
        String attachmentFilename,
        byte[] attachmentBytes,
        String attachmentMimeType
    ) {
        if (!StringUtils.hasText(recipientEmail) || !StringUtils.hasText(subject)) {
            return EmailDeliveryStatus.FAILED;
        }
        AppProperties.PasswordReset config = appProperties.getPasswordReset();
        if (config == null || !smtpHelper.isSmtpConfigured(config)) {
            log.info("Email delivery skipped (SMTP not configured) for subject '{}' to {}", subject, recipientEmail);
            return EmailDeliveryStatus.NOT_CONFIGURED;
        }

        try {
            JavaMailSenderImpl mailSender = smtpHelper.buildMailSender(config);
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");

            String fromAddress = smtpHelper.resolveFromAddress(config);
            helper.setFrom(fromAddress, "Vayu");
            helper.setTo(recipientEmail.trim());
            helper.setSubject(subject);
            helper.setText(plainText != null ? plainText : "", htmlBody != null ? htmlBody : "");

            if (attachmentBytes != null && attachmentBytes.length > 0 && StringUtils.hasText(attachmentFilename)) {
                String contentType = StringUtils.hasText(attachmentMimeType) ? attachmentMimeType : "text/csv";
                helper.addAttachment(attachmentFilename.trim(), new ByteArrayResource(attachmentBytes), contentType);
            }

            mailSender.send(message);
            log.info("Email '{}' sent via {}:{} to {}", subject, config.getSmtpHost().trim(), config.getSmtpPort(), recipientEmail);
            return EmailDeliveryStatus.SENT;
        } catch (Exception ex) {
            log.warn("Failed to send email '{}' to {}: {}", subject, recipientEmail, ex.getMessage());
            return EmailDeliveryStatus.FAILED;
        }
    }

    public String resolveFrontendBaseUrl() {
        AppProperties.PasswordReset config = appProperties.getPasswordReset();
        if (config != null && StringUtils.hasText(config.getFrontendUrl())) {
            return config.getFrontendUrl().trim().replaceAll("/+$", "");
        }
        return "http://localhost:5173";
    }

    public static String renderBrandedEmail(
        String eyebrow,
        String title,
        String subtitle,
        String headerGradientCss,
        String headerBgFallback,
        String bodyHtml,
        String footerNote
    ) {
        String safeEyebrow = HtmlUtils.htmlEscape(eyebrow != null ? eyebrow : "VAYU");
        String safeTitle = HtmlUtils.htmlEscape(title != null ? title : "");
        String subtitleHtml = StringUtils.hasText(subtitle)
            ? "<p style=\"margin:8px 0 0;font-size:14px;line-height:1.5;color:#D1FAE5;\">" + HtmlUtils.htmlEscape(subtitle) + "</p>"
            : "";
        String safeFooter = HtmlUtils.htmlEscape(
            StringUtils.hasText(footerNote) ? footerNote : "Sent by Vayu Carbon Analytics and Sustainability Platform."
        );

        return """
            <!DOCTYPE html>
            <html lang="en">
            <head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width,initial-scale=1.0" /></head>
            <body style="margin:0;padding:24px 12px;background-color:#EEF4F0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111815;">
              <table role="presentation" width="100%%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background-color:#FFFFFF;border:1px solid #CFE3D7;border-radius:14px;overflow:hidden;box-shadow:0 6px 24px rgba(13,59,46,0.08);">
                <tr>
                  <td style="padding:28px 28px 24px;background-color:%s;background:%s;">
                    <div style="display:inline-block;padding:4px 10px;border-radius:999px;background-color:rgba(255,255,255,0.14);border:1px solid rgba(242,193,78,0.55);color:#FDE68A;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;">
                      %s
                    </div>
                    <h1 style="margin:12px 0 0;font-size:22px;line-height:1.3;font-weight:700;color:#FFFFFF;">
                      %s
                    </h1>
                    %s
                  </td>
                </tr>
                <tr>
                  <td style="height:4px;background-color:#10B981;background:linear-gradient(90deg,#10B981 0%%,#F2C14E 50%%,#059669 100%%);font-size:0;line-height:0;">&nbsp;</td>
                </tr>
                <tr>
                  <td style="padding:26px 28px 22px;font-size:14.5px;line-height:1.65;color:#1F2937;">
                    %s
                  </td>
                </tr>
                <tr>
                  <td style="padding:16px 28px 22px;background-color:#F6FAF7;border-top:1px solid #E2EEE6;font-size:12px;line-height:1.5;color:#4B5563;">
                    <strong style="color:#0D3B2E;">Vayu</strong> | %s
                  </td>
                </tr>
              </table>
            </body>
            </html>
            """.formatted(
            headerBgFallback,
            headerGradientCss,
            safeEyebrow,
            safeTitle,
            subtitleHtml,
            bodyHtml != null ? bodyHtml : "",
            safeFooter
        );
    }

    public static String renderBadge(String text, String bgColor, String textColor, String borderColor) {
        return "<span style=\"display:inline-block;padding:3px 10px;border-radius:999px;background-color:"
            + bgColor + ";color:" + textColor + ";border:1px solid " + borderColor
            + ";font-size:11.5px;font-weight:700;letter-spacing:0.04em;\">"
            + HtmlUtils.htmlEscape(text != null ? text : "")
            + "</span>";
    }

    public EmailDeliveryStatus sendGoalAchievedCongratsEmail(
        User user,
        String goalTitle,
        BigDecimal targetReductionPct,
        BigDecimal actualTotalKg,
        BigDecimal allowanceTotalKg,
        LocalDate startDate,
        LocalDate endDate
    ) {
        if (user == null || !StringUtils.hasText(user.getEmail())) {
            return EmailDeliveryStatus.FAILED;
        }
        DateTimeFormatter fmt = DateTimeFormatter.ofPattern("dd/MM/yyyy");
        String safeTitle = goalTitle != null ? goalTitle : "Carbon Reduction Goal";
        String actualStr = (actualTotalKg != null ? actualTotalKg : BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP).toPlainString();
        String allowanceStr = (allowanceTotalKg != null ? allowanceTotalKg : BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP).toPlainString();
        String pctStr = (targetReductionPct != null ? targetReductionPct : BigDecimal.ZERO).setScale(0, RoundingMode.HALF_UP).toPlainString();
        String periodText = (startDate != null && endDate != null) ? (startDate.format(fmt) + " to " + endDate.format(fmt)) : "";

        String subject = "Congratulations! You reached your Vayu goal: " + safeTitle;
        String plain = """
            Congratulations %s!

            You reached your carbon reduction goal "%s" (%s).
            Target reduction: %s%%
            Actual emissions: %s kg CO2e
            Target allowance: %s kg CO2e

            Keep up the momentum in your Vayu dashboard!
            """.formatted(
            user.getName(), safeTitle, periodText, pctStr, actualStr, allowanceStr
        );

        String escName = HtmlUtils.htmlEscape(user.getName() != null ? user.getName() : "there");
        String escTitle = HtmlUtils.htmlEscape(safeTitle);
        String escPeriod = HtmlUtils.htmlEscape(periodText);
        String goalsUrl = HtmlUtils.htmlEscape(resolveFrontendBaseUrl() + "/goals");

        String bodyHtml = """
            <p style="margin:0 0 14px;">Congratulations <strong style="color:#0D3B2E;">%s</strong>,</p>
            <p style="margin:0 0 18px;">
              You successfully reached your carbon reduction goal <strong style="color:#065F46;">%s</strong> by staying within your target emission allowance.
            </p>
            <div style="margin:0 0 18px;padding:18px;background-color:#ECFDF5;background:linear-gradient(135deg,#ECFDF5 0%%,#FFFBEB 100%%);border:1px solid #A7F3D0;border-left:4px solid #F2C14E;border-radius:10px;">
              <div style="margin-bottom:8px;">%s</div>
              <div style="font-size:18px;font-weight:800;color:#064E3B;">%s</div>
              <div style="font-size:13px;color:#047857;margin-top:4px;">%s</div>
            </div>
            <table role="presentation" width="100%%" cellspacing="0" cellpadding="0" style="margin:0 0 20px;">
              <tr>
                <td width="50%%" style="padding:14px 16px;background-color:#F2FBF6;border:1px solid #D1E7DD;border-radius:10px;">
                  <div style="font-size:11.5px;font-weight:700;text-transform:uppercase;color:#047857;">Actual Emissions</div>
                  <div style="font-size:20px;font-weight:800;color:#064E3B;margin-top:4px;">%s kg CO2e</div>
                </td>
                <td width="12"></td>
                <td width="50%%" style="padding:14px 16px;background-color:#FFFBEB;border:1px solid #FDE68A;border-radius:10px;">
                  <div style="font-size:11.5px;font-weight:700;text-transform:uppercase;color:#B45309;">Target Allowance</div>
                  <div style="font-size:20px;font-weight:800;color:#78350F;margin-top:4px;">%s kg CO2e</div>
                </td>
              </tr>
            </table>
            <p style="margin:0;text-align:center;">
              <a href="%s" style="display:inline-block;padding:12px 24px;background-color:#15803D;background:linear-gradient(135deg,#15803D 0%%,#059669 100%%);color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:700;border-radius:8px;">
                View Your Goals
              </a>
            </p>
            """.formatted(
            escName,
            escTitle,
            renderBadge("GOAL ACHIEVED | " + pctStr + "% TARGET", "#FEF3C7", "#92400E", "#FCD34D"),
            escTitle,
            escPeriod,
            actualStr,
            allowanceStr,
            goalsUrl
        );

        String html = renderBrandedEmail(
            "CONGRATULATIONS",
            "Goal Reached: " + safeTitle,
            "You completed your reduction goal within target",
            "linear-gradient(135deg,#064E3B 0%,#15803D 55%,#10B981 100%)",
            "#15803D",
            bodyHtml,
            "Ready for your next milestone? Set a fresh reduction goal anytime on Vayu."
        );
        return sendEmail(user.getEmail(), subject, plain, html);
    }

    public EmailDeliveryStatus sendBadgeEarnedCongratsEmail(
        User user,
        String badgeName,
        String badgeDescription,
        String badgeCode
    ) {
        if (user == null || !StringUtils.hasText(user.getEmail())) {
            return EmailDeliveryStatus.FAILED;
        }
        String safeBadge = badgeName != null ? badgeName : "Sustainability Badge";
        String safeDesc = badgeDescription != null ? badgeDescription : "You unlocked a new sustainability milestone on Vayu.";

        String subject = "Congratulations! You earned a new Vayu badge: " + safeBadge;
        String plain = """
            Congratulations %s!

            You unlocked a new milestone badge on Vayu: %s
            %s

            Inspect your collection in the Trophy Room or Badges page!
            """.formatted(user.getName(), safeBadge, safeDesc);

        String escName = HtmlUtils.htmlEscape(user.getName() != null ? user.getName() : "there");
        String escBadge = HtmlUtils.htmlEscape(safeBadge);
        String escDesc = HtmlUtils.htmlEscape(safeDesc);
        String trophiesUrl = HtmlUtils.htmlEscape(resolveFrontendBaseUrl() + "/trophies");

        String bodyHtml = """
            <p style="margin:0 0 14px;">Congratulations <strong style="color:#0D3B2E;">%s</strong>,</p>
            <p style="margin:0 0 18px;">
              Your consistent sustainability actions just unlocked a new milestone badge on Vayu!
            </p>
            <div style="margin:0 0 22px;padding:22px 18px;background-color:#ECFDF5;background:linear-gradient(135deg,#ECFDF5 0%%,#FFFBEB 100%%);border:1.5px solid #6EE7B7;border-radius:12px;text-align:center;">
              <div style="margin-bottom:10px;">%s</div>
              <div style="font-size:21px;font-weight:800;color:#064E3B;margin-bottom:8px;">%s</div>
              <div style="font-size:14px;line-height:1.55;color:#1F2937;">%s</div>
            </div>
            <p style="margin:0;text-align:center;">
              <a href="%s" style="display:inline-block;padding:12px 24px;background-color:#15803D;background:linear-gradient(135deg,#15803D 0%%,#059669 100%%);color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:700;border-radius:8px;">
                Open Trophy Room
              </a>
            </p>
            """.formatted(
            escName,
            renderBadge("BADGE UNLOCKED", "#FEF3C7", "#92400E", "#FCD34D"),
            escBadge,
            escDesc,
            trophiesUrl
        );

        String html = renderBrandedEmail(
            "CONGRATULATIONS",
            "New Badge Earned: " + safeBadge,
            "Milestone unlocked in your Vayu Trophy Room",
            "linear-gradient(135deg,#0D3B2E 0%,#0F766E 55%,#10B981 100%)",
            "#0F766E",
            bodyHtml,
            "Every logged activity brings you closer to your next sustainability milestone."
        );
        return sendEmail(user.getEmail(), subject, plain, html);
    }
}
