import "server-only";
import type { Locale } from "@/lib/i18n/messages";
import { LOGIN_LINK_MINUTES } from "./auth";

export function emailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim());
}

const COPY = {
  fr: {
    subject: "Ton lien de connexion DeckDive",
    lead: "Clique pour te connecter à DeckDive.",
    button: "Me connecter",
    note: `Le lien marche une seule fois, pendant ${LOGIN_LINK_MINUTES} minutes. Si tu n'as rien demandé, ignore ce message.`,
  },
  en: {
    subject: "Your DeckDive sign-in link",
    lead: "Click to sign in to DeckDive.",
    button: "Sign me in",
    note: `The link works once, for ${LOGIN_LINK_MINUTES} minutes. If you did not ask for it, ignore this email.`,
  },
} as const;

function html(link: string, copy: (typeof COPY)[Locale]): string {
  return `<!doctype html><html><body style="margin:0;background:#07101f;padding:32px 16px;font-family:ui-monospace,Menlo,Consolas,monospace;color:#e7f6ff">
<table role="presentation" width="100%" style="max-width:480px;margin:0 auto;background:#0d1b33;border:2px solid #4de3ff;padding:28px">
<tr><td style="font-size:26px;letter-spacing:4px;color:#ff5d8f;font-weight:bold">DECKDIVE</td></tr>
<tr><td style="padding:18px 0;font-size:16px;line-height:1.5">${copy.lead}</td></tr>
<tr><td><a href="${link}" style="display:inline-block;background:#ff5d8f;color:#07101f;padding:14px 22px;font-size:16px;font-weight:bold;letter-spacing:2px;text-decoration:none;text-transform:uppercase">${copy.button}</a></td></tr>
<tr><td style="padding-top:20px;font-size:13px;line-height:1.5;color:#8fb3c9">${copy.note}</td></tr>
</table></body></html>`;
}

/**
 * Sends a sign-in link through Resend. Without a key, the link is printed in
 * the server log instead, which is enough to sign in on a local copy.
 */
export async function sendLoginEmail(to: string, link: string, lang: Locale): Promise<boolean> {
  const copy = COPY[lang];
  const key = process.env.RESEND_API_KEY?.trim();
  if (!key) {
    console.info(`[auth] sign-in link for ${to}: ${link}`);
    return true;
  }
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM?.trim() || "DeckDive <onboarding@resend.dev>",
        to: [to],
        subject: copy.subject,
        html: html(link, copy),
        text: `${copy.lead}\n\n${link}\n\n${copy.note}`,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) console.error("[auth] Resend refused the email:", response.status);
    return response.ok;
  } catch (error) {
    console.error("[auth] could not reach Resend:", error instanceof Error ? error.message : "unknown");
    return false;
  }
}
