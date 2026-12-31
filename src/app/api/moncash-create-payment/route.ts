import { jsonNoStore } from "@/lib/moncash";

/**
 * Ancienne route MonCash directe désactivée — tous les paiements AYZENO
 * passent désormais exclusivement par Kobara (/api/kobara/create-payment).
 */
export async function GET() {
  return jsonNoStore(
    { ok: false, error: "Endpoint remplacé par /api/kobara/create-payment." },
    410
  );
}

export async function POST() {
  return jsonNoStore(
    { ok: false, error: "Endpoint remplacé par /api/kobara/create-payment." },
    410
  );
}
