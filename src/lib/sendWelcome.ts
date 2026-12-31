import nodemailer from "nodemailer";

function escapeHtml(raw: string): string {
  return String(raw || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .slice(0, 80);
}

export async function sendWelcomeEmail(email: string, name: string) {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
    return;
  }

  const safeName = escapeHtml(name || "Gamer");

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: false,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  try {
    await transporter.sendMail({
      from: `"AYZENO" <${process.env.SMTP_USER}>`,
      to: email,
      subject: "Bienvenue sur AYZENO — Power Your Play ! 🚀",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
          <div style="text-align: center; margin-bottom: 20px;">
            <h1 style="color: #06256e;">AYZENO</h1>
          </div>
          <h2>Salut ${safeName},</h2>
          <p>Merci d'avoir confirmé ton compte ! Tu fais maintenant partie de la communauté <strong>AYZENO — Power Your Play</strong>.</p>
          <p>Tu peux dès maintenant :</p>
          <ul>
            <li>🎮 Recharger Free Fire, PUBG Mobile, BloodStrike et Roblox en GDS</li>
            <li>💳 Demander la création de ta Carte de Débit Meru (passeport requis)</li>
            <li>⚡ Suivre toutes tes commandes en temps réel</li>
          </ul>
          <br/>
          <div style="text-align: center;">
            <a href="https://www.ayzeno.space/dashboard" style="background-color: #06256e; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">Accéder à mon Dashboard</a>
          </div>
          <br/>
          <p style="font-size: 12px; color: #888; text-align: center;">
            © ${new Date().getFullYear()} AYZENO — Power Your Play. Tous droits réservés.
          </p>
        </div>
      `,
    });
  } catch (error) {
    console.error("Erreur lors de l'envoi de l'email de bienvenue :", error);
  }
}
