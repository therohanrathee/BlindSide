/**
 * Branded responsive email template for student ID verification outcomes.
 * Supports light and dark mode email clients.
 */

interface VerificationEmailParams {
  firstName: string;
  universityName: string;
  outcome: "approved" | "rejected" | "revoked";
  adminNotes?: string | null;
  appUrl?: string;
}

export function generateVerificationEmailHtml({
  firstName,
  universityName,
  outcome,
  adminNotes,
  appUrl,
}: VerificationEmailParams): { subject: string; html: string; text: string } {
  const targetUrl = appUrl || "https://blindside.in/dashboard";
  const name = firstName ? firstName.trim() : "there";

  const isApproved = outcome === "approved";
  const isRevoked = outcome === "revoked";

  const subject = isApproved
    ? `You're verified for ${universityName} on BlindSide!`
    : isRevoked
    ? `Action needed: Your BlindSide campus verification was updated`
    : `Action needed: Please re-upload your ${universityName} ID card`;

  const badgeText = isApproved
    ? "Campus Verified"
    : isRevoked
    ? "Verification Updated"
    : "Re-upload Needed";

  const accentColor = isApproved ? "#2ebd6e" : isRevoked ? "#f0a030" : "#e83a72";
  const headline = isApproved
    ? `Welcome to ${universityName} on BlindSide, ${name}!`
    : isRevoked
    ? `Hi ${name}, please re-verify your student ID`
    : `Hi ${name}, we couldn't verify your ID card`;

  const bodyCopy = isApproved
    ? `Your student ID card for <strong>${universityName}</strong> has been verified. You can now unlock blind date matching within your campus, nearby campuses, or across all universities.`
    : isRevoked
    ? `Your campus verification status for <strong>${universityName}</strong> was recently reverted by our moderation team. Matching is paused until you submit a new, clear photo of your valid student ID card.`
    : `We reviewed your student ID card submission for <strong>${universityName}</strong> and need a clearer or updated photo before unlocking matching.`;

  const ctaLabel = isApproved ? "Open BlindSide Dashboard →" : "Submit New ID Card →";

  const reasonBlock =
    !isApproved && adminNotes && adminNotes.trim()
      ? `<div style="background: rgba(232, 58, 114, 0.08); border: 1px solid rgba(232, 58, 114, 0.25); border-radius: 10px; padding: 14px 16px; margin: 16px 0; font-size: 13px; color: #cbd5e1;">
          <strong style="color: #fb7185; display: block; margin-bottom: 4px;">Reviewer note:</strong>
          ${adminNotes.replace(/</g, "&lt;").replace(/>/g, "&gt;")}
         </div>`
      : "";

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="light dark">
  <title>${subject}</title>
</head>
<body style="margin: 0; padding: 28px 12px; background-color: #0e1117; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #f2f2f2;">
  <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" align="center">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="max-width: 500px; background-color: #171c28; border-radius: 18px; border: 1px solid #2a2f3d; overflow: hidden;">
          <tr>
            <td align="center" style="padding: 32px 28px 12px 28px;">
              <span style="font-size: 22px; font-weight: 900; letter-spacing: -0.03em; color: #e83a72; text-transform: uppercase;">BLINDSIDE</span>
              <div style="font-size: 11px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: #949aab; margin-top: 4px;">Campus Verification</div>
            </td>
          </tr>
          <tr>
            <td style="padding: 12px 32px 28px 32px;">
              <div style="text-align: center; margin-bottom: 18px;">
                <span style="display: inline-block; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.08em; color: ${accentColor}; background: rgba(255,255,255,0.06); border: 1px solid ${accentColor}; border-radius: 9999px; padding: 5px 14px;">
                  ${badgeText}
                </span>
              </div>
              <h2 style="font-size: 20px; font-weight: 800; color: #ffffff; margin: 0 0 12px 0; line-height: 1.3;">${headline}</h2>
              <p style="font-size: 14px; line-height: 1.65; color: #cbd5e1; margin: 0 0 16px 0;">${bodyCopy}</p>
              ${reasonBlock}
              <div style="text-align: center; margin-top: 24px;">
                <a href="${targetUrl}" style="display: inline-block; padding: 13px 28px; background: linear-gradient(135deg, #e83a72, #7c5ce8); color: #ffffff; text-decoration: none; font-weight: 700; font-size: 14px; border-radius: 9999px;">
                  ${ctaLabel}
                </a>
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding: 16px 32px 24px 32px; border-top: 1px solid #2a2f3d; text-align: center; font-size: 12px; color: #636877;">
              BlindSide • Verified Campus Blind Dating
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = `${headline}\n\n${
    isApproved
      ? `Your student ID card for ${universityName} has been verified. Open ${targetUrl} to start matching!`
      : `Please submit a clear photo of your valid ${universityName} student ID card at ${targetUrl}.${
          adminNotes ? `\nNote: ${adminNotes}` : ""
        }`
  }`;

  return { subject, html, text };
}
