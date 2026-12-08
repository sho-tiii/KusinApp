import { getWelcomeEmailHtml } from "./emailTemplates";

export async function sendWelcomeEmail(email, displayName = "Chef") {
  const html = getWelcomeEmailHtml({ displayName });
  const subject = "Welcome to KusinApp!";

  const resendApiKey = import.meta.env?.VITE_RESEND_API_KEY;
  if (resendApiKey) {
    try {
      await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${resendApiKey}`,
        },
        body: JSON.stringify({
          from: "KusinApp <onboarding@resend.dev>",
          to: [email],
          subject,
          html,
        }),
      });
      return { success: true };
    } catch (err) {
      console.warn("[KusinApp Email Service] Resend API dispatch error:", err);
    }
  }

  const emailjsServiceId = import.meta.env?.VITE_EMAILJS_SERVICE_ID;
  const emailjsTemplateId =
    import.meta.env?.VITE_EMAILJS_WELCOME_TEMPLATE_ID || import.meta.env?.VITE_EMAILJS_TEMPLATE_ID;
  const emailjsPublicKey = import.meta.env?.VITE_EMAILJS_PUBLIC_KEY;
  if (emailjsServiceId && emailjsTemplateId && emailjsPublicKey) {
    try {
      await fetch("https://api.emailjs.com/api/v1.0/email/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          service_id: emailjsServiceId,
          template_id: emailjsTemplateId,
          user_id: emailjsPublicKey,
          template_params: {
            to_email: email,
            to_name: displayName,
            subject,
            message_html: html,
          },
        }),
      });
      return { success: true };
    } catch (err) {
      console.warn("[KusinApp Email Service] EmailJS dispatch error:", err);
    }
  }

  return { success: true, previewHtml: html };
}
