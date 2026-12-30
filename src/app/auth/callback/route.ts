import { NextResponse } from "next/server";
// Utilisation de @/ pour pointer directement vers la racine src/
import { createClient } from "@/utils/supabase/server"; 
import { sendWelcomeEmail } from "../../../lib/sendWelcome";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/dashboard";

  if (code) {
    const supabase = await createClient();
    
    // 1. On échange le code temporaire contre une session valide
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error && data?.user) {
      // ✅ SUCCÈS : L'email est confirmé !
      
      const email = data.user.email;
      // On essaie de récupérer le prénom, sinon on met "Gamer"
      const firstName = data.user.user_metadata?.first_name || "Gamer";

      // 2. On déclenche l'envoi de l'email de bienvenue
      if (email) {
        // Astuce : on ne met pas 'await' pour ne pas faire attendre l'utilisateur.
        // L'email partira en arrière-plan pendant que l'utilisateur est redirigé.
        // Correction ici : (err: any) pour satisfaire TypeScript
        sendWelcomeEmail(email, firstName).catch((err: any) => 
          console.error("Erreur background email:", err)
        );
      }

      // 3. Redirection vers le Dashboard
      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  // Si le code est invalide ou expiré
  return NextResponse.redirect(`${origin}/auth/auth-code-error`);
}