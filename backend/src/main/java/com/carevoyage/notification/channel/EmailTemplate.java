package com.carevoyage.notification.channel;



/** One plain layout for every email. Emails never contain medical details, only a reason to sign in. */
public final class EmailTemplate {
    private EmailTemplate() {
    }

    public static String text(String body, String url) {
        return url == null ? body : body + "\n\n" + url;
    }

    public static String html(String title, String body, String url) {
        String button = url == null ? "" : """
                <p style="margin:28px 0"><a href="%s" style="background:#0a0c1f;color:#ffffff;text-decoration:none;padding:13px 26px;border-radius:99px;font-weight:600;display:inline-block">CareVoyage</a></p>"""
                .formatted(escape(url));
        return """
                <!doctype html><html><body style="margin:0;background:#eceefc;font-family:Segoe UI,Helvetica,Arial,sans-serif;color:#0a0c1f" dir="auto">
                <table role="presentation" width="100%%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
                <table role="presentation" width="100%%" style="max-width:560px;background:#ffffff;border-radius:24px;border:1px solid #dfe2f4"><tr><td style="padding:32px">
                <p style="margin:0 0 20px;font-weight:700;color:#4a40e8">CareVoyage</p>
                <h1 style="font-size:21px;line-height:1.35;margin:0 0 14px">%s</h1>
                <p style="font-size:15px;line-height:1.65;margin:0;white-space:pre-line">%s</p>%s
                <p style="font-size:12px;line-height:1.6;color:#535a7c;margin:24px 0 0">This email contains no medical information. In an emergency, contact your local emergency services.</p>
                </td></tr></table></td></tr></table></body></html>""".formatted(escape(title), escape(body), button);
    }

    private static String escape(String text) {
        return text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;");
    }
}
