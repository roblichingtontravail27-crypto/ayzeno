import nodemailer from "nodemailer";
import { metric } from "@vercel/functions";

const DEFAULT_ADMIN_RECEIPT_EMAIL = "roblichington.alazy@icloud.com";

function escapeHtml(raw: unknown): string {
  return String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .slice(0, 240);
}

export interface EmailDriverStatus {
  configured: boolean;
  driver: "resend" | "smtp" | "none";
  from: string;
  adminEmail: string;
}

export function getEmailDriverStatus(): EmailDriverStatus {
  const resendKey = (process.env.RESEND_API_KEY || "").trim();
  const smtpHost = (process.env.SMTP_HOST || "").trim();
  const smtpUser = (process.env.SMTP_USER || "").trim();
  const smtpPass = (process.env.SMTP_PASS || "").trim();
  const adminEmail = (process.env.ADMIN_RECEIPT_EMAIL || DEFAULT_ADMIN_RECEIPT_EMAIL).trim();

  if (resendKey) {
    const from = (process.env.EMAIL_FROM || "AYZENO <recus@ayzeno.space>").trim();
    return { configured: true, driver: "resend", from, adminEmail };
  }
  if (smtpHost && smtpUser && smtpPass) {
    const from = (process.env.EMAIL_FROM || `"AYZENO" <${smtpUser}>`).trim();
    return { configured: true, driver: "smtp", from, adminEmail };
  }
  return { configured: false, driver: "none", from: "", adminEmail };
}

export interface KobaraReceiptPayload {
  reference: string;
  paymentId: string;
  amountGds: number;
  currency: string;
  provider: string;
  serviceType: string;
  game?: string | null;
  packageLabel?: string | null;
  playerId?: string | null;
  playerNickname?: string | null;
  customerEmail?: string | null;
  customerName?: string | null;
  topixStatus?: string | null;
  topixOrderId?: string | null;
  paidAtIso?: string;
}

function formatProviderLabel(raw: string): string {
  const p = String(raw || "kobara").toLowerCase();
  if (p.includes("moncash")) return "MonCash (Kobara)";
  if (p.includes("natcash")) return "NatCash (Kobara)";
  if (p.includes("paypal")) return "PayPal (Kobara)";
  if (p.includes("card") || p.includes("carte")) return "Carte Bancaire (Kobara)";
  return "Kobara";
}

function formatHaitiDate(iso?: string): string {
  try {
    return new Intl.DateTimeFormat("fr-FR", {
      timeZone: "America/Port-au-Prince",
      dateStyle: "medium",
      timeStyle: "short",
    }).format(iso ? new Date(iso) : new Date());
  } catch {
    return new Date().toISOString();
  }
}

function buildReceiptHtml(data: KobaraReceiptPayload, isAdminCopy: boolean): string {
  const ref = escapeHtml(data.reference);
  const payId = escapeHtml(data.paymentId);
  const amount = `${Math.round(Number(data.amountGds || 0)).toLocaleString("fr-FR")} GDS`;
  const provider = escapeHtml(formatProviderLabel(data.provider));
  const dateStr = escapeHtml(formatHaitiDate(data.paidAtIso));
  const product = escapeHtml(
    data.packageLabel ||
      (data.game ? `${data.game} Top-Up` : data.serviceType === "meru_card" ? "Création Carte Meru" : "Service AYZENO")
  );
  const customer = escapeHtml(data.customerName || data.customerEmail || "Client AYZENO");
  const customerMail = escapeHtml(data.customerEmail || "—");
  const playerRow = data.playerId
    ? `<tr>
        <td style="padding:10px 0;border-bottom:1px solid #1e293b;color:#94a3b8;font-size:13px;">ID Joueur</td>
        <td style="padding:10px 0;border-bottom:1px solid #1e293b;color:#ffffff;font-size:13px;font-weight:700;text-align:right;font-family:monospace;">${escapeHtml(data.playerId)}${data.playerNickname ? ` (${escapeHtml(data.playerNickname)})` : ""}</td>
      </tr>`
    : "";
  const deliveryStatus =
    data.topixStatus === "successful"
      ? "Livré automatiquement ✓"
      : data.serviceType === "wallet_topup"
      ? "Portefeuille crédité ✓"
      : "Paiement confirmé • Traitement en cours";

  const heading = isAdminCopy ? "Nouveau paiement Kobara reçu" : "Reçu de paiement confirmé";
  const intro = isAdminCopy
    ? `Un paiement Kobara vient d'être confirmé sur <strong>AYZENO</strong> pour <strong>${customer}</strong> (${customerMail}).`
    : `Bonjour <strong>${customer}</strong>, ton paiement sur <strong>AYZENO</strong> a bien été confirmé par Kobara. Voici ton reçu officiel :`;

  return `
  <div style="margin:0;padding:24px 12px;background-color:#050811;font-family:Arial,Helvetica,sans-serif;color:#ffffff;">
    <div style="max-width:580px;margin:0 auto;background-color:#0b1222;border:1px solid #10b98155;border-radius:18px;overflow:hidden;">
      <div style="background:linear-gradient(90deg,#06256e,#10b981);padding:22px 24px;text-align:center;">
        <div style="font-size:22px;font-weight:900;letter-spacing:2px;color:#ffffff;">AYZENO</div>
        <div style="font-size:11px;font-weight:700;letter-spacing:1.5px;color:#d1fae5;margin-top:4px;">POWER YOUR PLAY • REÇU OFFICIEL KOBARA</div>
      </div>

      <div style="padding:26px 24px;">
        <div style="display:inline-block;padding:5px 12px;border-radius:999px;background-color:#064e3b;color:#34d399;font-size:11px;font-weight:800;letter-spacing:1px;text-transform:uppercase;margin-bottom:12px;">
          PAIEMENT CONFIRMÉ
        </div>
        <h1 style="margin:0 0 10px 0;font-size:20px;color:#ffffff;">${heading}</h1>
        <p style="margin:0 0 20px 0;font-size:14px;line-height:1.55;color:#cbd5e1;">${intro}</p>

        <div style="background-color:#050811;border:1px solid #1e293b;border-radius:14px;padding:16px 18px;margin-bottom:20px;">
          <table style="width:100%;border-collapse:collapse;">
            <tr>
              <td style="padding:10px 0;border-bottom:1px solid #1e293b;color:#94a3b8;font-size:13px;">Référence</td>
              <td style="padding:10px 0;border-bottom:1px solid #1e293b;color:#34d399;font-size:13px;font-weight:800;text-align:right;font-family:monospace;">${ref}</td>
            </tr>
            <tr>
              <td style="padding:10px 0;border-bottom:1px solid #1e293b;color:#94a3b8;font-size:13px;">Transaction Kobara</td>
              <td style="padding:10px 0;border-bottom:1px solid #1e293b;color:#e2e8f0;font-size:12px;font-weight:700;text-align:right;font-family:monospace;">${payId}</td>
            </tr>
            <tr>
              <td style="padding:10px 0;border-bottom:1px solid #1e293b;color:#94a3b8;font-size:13px;">Service / Pack</td>
              <td style="padding:10px 0;border-bottom:1px solid #1e293b;color:#ffffff;font-size:13px;font-weight:700;text-align:right;">${product}</td>
            </tr>
            ${playerRow}
            <tr>
              <td style="padding:10px 0;border-bottom:1px solid #1e293b;color:#94a3b8;font-size:13px;">Moyen de paiement</td>
              <td style="padding:10px 0;border-bottom:1px solid #1e293b;color:#ffffff;font-size:13px;font-weight:700;text-align:right;">${provider}</td>
            </tr>
            <tr>
              <td style="padding:10px 0;border-bottom:1px solid #1e293b;color:#94a3b8;font-size:13px;">Statut</td>
              <td style="padding:10px 0;border-bottom:1px solid #1e293b;color:#34d399;font-size:13px;font-weight:700;text-align:right;">${escapeHtml(deliveryStatus)}</td>
            </tr>
            <tr>
              <td style="padding:10px 0;border-bottom:1px solid #1e293b;color:#94a3b8;font-size:13px;">Date (Haïti)</td>
              <td style="padding:10px 0;border-bottom:1px solid #1e293b;color:#cbd5e1;font-size:12px;text-align:right;">${dateStr}</td>
            </tr>
            <tr>
              <td style="padding:14px 0 4px 0;color:#ffffff;font-size:15px;font-weight:800;">Montant payé</td>
              <td style="padding:14px 0 4px 0;color:#34d399;font-size:20px;font-weight:900;text-align:right;">${amount}</td>
            </tr>
          </table>
        </div>

        <div style="text-align:center;margin-top:22px;">
          <a href="${isAdminCopy ? "https://www.ayzeno.space/dashboard/admin" : "https://www.ayzeno.space/dashboard/orders"}"
             style="display:inline-block;padding:12px 24px;border-radius:12px;background:linear-gradient(90deg,#2563eb,#10b981);color:#ffffff;font-size:13px;font-weight:800;text-decoration:none;text-transform:uppercase;letter-spacing:1px;">
            ${isAdminCopy ? "Ouvrir le Dashboard Admin" : "Voir mes commandes AYZENO"}
          </a>
        </div>
      </div>

      <div style="padding:14px 24px;background-color:#050811;border-top:1px solid #1e293b;text-align:center;font-size:11px;color:#64748b;">
        © ${new Date().getFullYear()} AYZENO — www.ayzeno.space • Conserve ce reçu pour ton suivi.
      </div>
    </div>
  </div>`;
}

async function dispatchEmail(params: {
  to: string;
  subject: string;
  html: string;
  status: EmailDriverStatus;
}): Promise<boolean> {
  const { to, subject, html, status } = params;
  if (!status.configured || !to) return false;

  if (status.driver === "resend") {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${(process.env.RESEND_API_KEY || "").trim()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: status.from,
        to: [to],
        subject,
        html,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      console.error(`[email-receipt] Resend HTTP ${res.status}: ${txt.slice(0, 180)}`);
      return false;
    }
    return true;
  }

  if (status.driver === "smtp") {
    const port = Number(process.env.SMTP_PORT) || 587;
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
    await transporter.sendMail({
      from: status.from,
      to,
      subject,
      html,
    });
    return true;
  }

  return false;
}

/**
 * Envoie automatiquement le reçu de paiement Kobara par email :
 * 1) Au client (s'il a un email connu)
 * 2) À l'administrateur AYZENO (ADMIN_RECEIPT_EMAIL ou email admin par défaut)
 */
export async function sendKobaraPaymentReceipts(payload: KobaraReceiptPayload) {
  const status = getEmailDriverStatus();
  if (!status.configured) {
    metric("email.kobara_receipt", 1, { driver: "none", recipient_type: "all", outcome: "not_configured" });
    return { sentAdmin: false, sentClient: false, driver: "none" as const };
  }

  const amountStr = `${Math.round(Number(payload.amountGds || 0)).toLocaleString("fr-FR")} GDS`;
  const clientEmail = (payload.customerEmail || "").trim().toLowerCase();
  const adminEmail = status.adminEmail.trim().toLowerCase();

  let sentAdmin = false;
  let sentClient = false;

  // 1) Reçu Administrateur
  if (adminEmail) {
    try {
      sentAdmin = await dispatchEmail({
        to: adminEmail,
        subject: `[AYZENO] Paiement Kobara reçu : ${amountStr} (${payload.reference})`,
        html: buildReceiptHtml(payload, true),
        status,
      });
      metric("email.kobara_receipt", 1, {
        driver: status.driver,
        recipient_type: "admin",
        outcome: sentAdmin ? "sent" : "failed",
      });
    } catch (err) {
      console.error("[email-receipt] admin send error:", err instanceof Error ? err.message : err);
      metric("email.kobara_receipt", 1, {
        driver: status.driver,
        recipient_type: "admin",
        outcome: "error",
      });
    }
  }

  // 2) Reçu Client (éviter doublon si l'admin fait un test avec son propre email)
  if (clientEmail && clientEmail !== adminEmail && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clientEmail)) {
    try {
      sentClient = await dispatchEmail({
        to: clientEmail,
        subject: `Reçu AYZENO — Paiement confirmé (${amountStr} • ${payload.reference})`,
        html: buildReceiptHtml(payload, false),
        status,
      });
      metric("email.kobara_receipt", 1, {
        driver: status.driver,
        recipient_type: "client",
        outcome: sentClient ? "sent" : "failed",
      });
    } catch (err) {
      console.error("[email-receipt] client send error:", err instanceof Error ? err.message : err);
      metric("email.kobara_receipt", 1, {
        driver: status.driver,
        recipient_type: "client",
        outcome: "error",
      });
    }
  }

  return { sentAdmin, sentClient, driver: status.driver };
}
