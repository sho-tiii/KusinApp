/**
 * KusinApp Transactional Email Templates
 * Styled after the KusinApp warm Filipino kitchen palette:
 * - Warm cream background (#faf7f2)
 * - Golden Amber: #f59e0b / #b45309
 * - Chili Red Accent: #dc2626
 * - Espresso ink text: #1c1917 (primary) & #57534e (secondary)
 * - Bulletproof HTML table layout tested for Gmail, Apple Mail, and Outlook.
 */

/**
 * Generates the "Welcome to KusinApp" branded HTML email notification.
 */
export function getWelcomeEmailHtml({ displayName = "Chef" }) {
  const firstName = displayName.split(" ")[0] || "Chef";

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Welcome to KusinApp</title>
</head>
<body style="margin: 0; padding: 0; background-color: #faf7f2; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; color: #1c1917;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #faf7f2; padding: 36px 14px;">
    <tr>
      <td align="center">
        <!-- Main Container Card -->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 580px; background-color: #ffffff; border-radius: 20px; box-shadow: 0 8px 30px rgba(28, 25, 23, 0.08); overflow: hidden; border: 1px solid #eae4d8;">
          
          <!-- Header with Logo -->
          <tr>
            <td align="center" style="padding: 32px 32px 20px;">
              <div style="font-size: 32px; font-weight: 800; letter-spacing: -0.03em; line-height: 1.2;">
                <span style="color: #b45309;">Kusin</span><span style="color: #dc2626;">App</span>
              </div>
              <div style="font-size: 13px; font-weight: 600; color: #57534e; margin-top: 4px;">
                Smart Filipino Meal Planning &amp; Pantry System
              </div>
            </td>
          </tr>

          <!-- Hero Greeting -->
          <tr>
            <td align="center" style="padding: 0 32px 20px;">
              <h1 style="margin: 0; font-size: 26px; font-weight: 800; color: #1c1917; letter-spacing: -0.02em;">
                Welcome to KusinApp!
              </h1>
            </td>
          </tr>

          <!-- Warm Banner -->
          <tr>
            <td style="padding: 0 32px 28px;">
              <div style="background-color: #1c1917; border-radius: 16px; padding: 28px 24px; text-align: center; color: #ffffff;">
                <div style="font-size: 20px; font-weight: 800; line-height: 1.35; margin-bottom: 8px; color: #fde68a;">
                  Lasang Pinoy sa Bawat Luto — Sustansya at Badyet
                </div>
                <div style="font-size: 13.5px; color: #e7e5e4; line-height: 1.55; max-width: 440px; margin: 0 auto;">
                  Personalized Filipino meal suggestions, balanced local nutrition, and smart pantry management designed for your household.
                </div>
              </div>
            </td>
          </tr>

          <!-- Body Content -->
          <tr>
            <td style="padding: 0 32px 32px; font-size: 15px; line-height: 1.6; color: #44403c;">
              <p style="margin: 0 0 16px; font-size: 16px; font-weight: 700; color: #1c1917;">
                Mabuhay, ${firstName}!
              </p>
              <p style="margin: 0 0 16px;">
                Your KusinApp account is officially ready. Whether you're cooking for yourself or planning family meals for the week, KusinApp helps you balance flavor, nutrition, and market costs.
              </p>

              <!-- Feature Highlights -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 20px 0; background-color: #fdf8ee; border: 1px solid #eae4d8; border-radius: 12px; padding: 16px 20px;">
                <tr>
                  <td style="padding: 8px 0; vertical-align: top; width: 22px; color: #b45309; font-size: 16px; font-weight: bold;">•</td>
                  <td style="padding: 8px 0; font-size: 14px; color: #44403c;">
                    <strong style="color: #1c1917;">Health-Tailored Recipes:</strong> Customized Filipino dishes aligned with your BMI, BMR, and dietary goals.
                  </td>
                </tr>
                <tr>
                  <td style="padding: 8px 0; vertical-align: top; width: 22px; color: #b45309; font-size: 16px; font-weight: bold;">•</td>
                  <td style="padding: 8px 0; font-size: 14px; color: #44403c;">
                    <strong style="color: #1c1917;">Dietary Restrictions:</strong> Automated ingredient alerts for hypertension (low sodium), diabetes, allergies, and acid reflux.
                  </td>
                </tr>
                <tr>
                  <td style="padding: 8px 0; vertical-align: top; width: 22px; color: #b45309; font-size: 16px; font-weight: bold;">•</td>
                  <td style="padding: 8px 0; font-size: 14px; color: #44403c;">
                    <strong style="color: #1c1917;">Pantry &amp; Budget Tracker:</strong> Log in-stock ingredients to eliminate food waste and estimate grocery bills.
                  </td>
                </tr>
              </table>

              <p style="margin: 0 0 24px; font-size: 14px; color: #57534e;">
                Ready to begin? Complete your quick 4-step health profile whenever you're ready to unlock custom calorie suggestions.
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #faf7f2; border-top: 1px solid #eae4d8; padding: 22px 32px; text-align: center; font-size: 12px; color: #57534e; line-height: 1.5;">
              <p style="margin: 0 0 6px; font-weight: 600; color: #1c1917;">
                © 2026 KusinApp · Lasang Pinoy sa Bawat Luto.
              </p>
              <p style="margin: 0;">
                You received this confirmation email because you registered on KusinApp.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();
}
