/**
 * Télécharge directement une photo ou vidéo publicitaire AYZENO sur mobile (Android/iPhone) & PC
 * via l'endpoint sécurisé /api/promos/download (réservé aux Revendeurs & Administrateur).
 */
export async function downloadPromoMedia(params: {
  id: string;
  title: string;
  mediaType: "image" | "video";
  mediaUrl: string;
  accessToken?: string | null;
}): Promise<{ ok: boolean; error?: string }> {
  const { id, title, mediaType, mediaUrl, accessToken } = params;

  const slug =
    title
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "promo";

  const fallbackExt = mediaType === "video" ? "mp4" : "jpg";

  const triggerBlobDownload = (blob: Blob, filename: string) => {
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objectUrl;
    a.download = filename;
    a.rel = "noopener noreferrer";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(objectUrl), 8000);
  };

  try {
    if (accessToken) {
      const res = await fetch(`/api/promos/download?id=${encodeURIComponent(id)}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (res.ok) {
        const blob = await res.blob();
        const disp = res.headers.get("content-disposition") || "";
        const match = disp.match(/filename="([^"]+)"/i);
        const filename = match ? match[1] : `ayzeno-pub-${slug}.${fallbackExt}`;
        triggerBlobDownload(blob, filename);
        return { ok: true };
      }
    }

    // Secours direct si CORS autorisé
    const directRes = await fetch(mediaUrl, { mode: "cors" });
    if (directRes.ok) {
      const blob = await directRes.blob();
      triggerBlobDownload(blob, `ayzeno-pub-${slug}.${fallbackExt}`);
      return { ok: true };
    }

    window.open(mediaUrl, "_blank", "noopener,noreferrer");
    return { ok: true };
  } catch {
    try {
      window.open(mediaUrl, "_blank", "noopener,noreferrer");
      return { ok: true };
    } catch {
      return { ok: false, error: "Impossible de télécharger ce média." };
    }
  }
}
