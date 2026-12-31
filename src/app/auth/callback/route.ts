import { NextResponse } from "next/server";
import { waitUntil } from "@vercel/functions";
import { createClient } from "@/utils/supabase/server";
import { sendWelcomeEmail } from "@/lib/sendWelcome";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const rawNext = searchParams.get("next") || "/dashboard";
  // Empêcher toute attaque Open Redirect (autorise uniquement les chemins relatifs internes)
  const safeNext = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/dashboard";

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error && data?.user) {
      const email = data.user.email;
      const firstName =
        data.user.user_metadata?.first_name ||
        data.user.user_metadata?.full_name ||
        "Gamer";

      if (email) {
        waitUntil(
          sendWelcomeEmail(email, String(firstName)).catch((err: unknown) =>
            console.error("Erreur background email:", err)
          )
        );
      }

      return NextResponse.redirect(`${origin}${safeNext}`);
    }
  }

  return NextResponse.redirect(`${origin}/auth/auth-code-error`);
}
