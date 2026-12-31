import { jsonNoStore } from "@/lib/moncash";

/**
 * Ancienne route de vérification MonCash désactivée — les confirmations de paiement
 * passent exclusivement par le webhook signé Kobara (/api/webhooks/kobara).
 */
export async function GET() {
  return jsonNoStore(
    { ok: false, error: "Endpoint désactivé : utilisez le flux Kobara sécurisé." },
    410
  );
}

export async function POST() {
  return jsonNoStore(
    { ok: false, error: "Endpoint désactivé : utilisez le flux Kobara sécurisé." },
    410
  );
}
