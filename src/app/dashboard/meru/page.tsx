"use client";

import { useState, useEffect, Suspense } from "react";
import Image from "next/image";
import { CreditCard, CheckCircle2, AlertCircle, Loader2, ShieldAlert } from "lucide-react";
import { supabase } from "@/utils/supabase/client";
import { useAuth } from "@/context/AuthContext";
import KobaraPaymentSelector, { type KobaraDirectMethod } from "@/components/KobaraPaymentSelector";
import { formatGds, MERU_CREATE_FEE_GDS } from "@/lib/catalog";

type MeruPayMethod = KobaraDirectMethod;

function makeMeruRef() {
  return `AYZ-MRU-${Date.now().toString(36).toUpperCase().slice(-6)}`;
}

function MeruContent() {
  const { user, profile } = useAuth();

  const [fullName, setFullName] = useState(profile?.full_name || "");
  const [email, setEmail] = useState(profile?.email || "");
  const [phone, setPhone] = useState(profile?.phone || "");
  const [city, setCity] = useState("");
  const [hasPassport, setHasPassport] = useState(false);
  const [createPayMethod, setCreatePayMethod] = useState<MeruPayMethod>("moncash");

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (profile?.full_name && !fullName) setFullName(profile.full_name);
    if (profile?.email && !email) setEmail(profile.email);
    if (profile?.phone && !phone) setPhone(profile.phone);
  }, [profile, fullName, email, phone]);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!fullName.trim() || !email.trim() || !phone.trim()) {
      setErrorMsg("Remplis ton nom complet, ton email et ton numéro WhatsApp.");
      return;
    }

    if (!hasPassport) {
      setErrorMsg(
        "NB : Tu dois obligatoirement posséder un passeport valide comme pièce d'identité pour créer une Carte Meru."
      );
      return;
    }

    setSubmitting(true);
    try {
      const reference = makeMeruRef();
      const { error } = await supabase.from("ayzeno_requests").insert({
        reference,
        user_id: user?.id || null,
        service_type: "meru_card",
        status: "recue",
        full_name: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        country: city.trim() ? `Haïti — ${city.trim()}` : "Haïti",
        card_purpose: "Création carte de débit Meru",
        package_label: `Création de carte Meru — ${formatGds(MERU_CREATE_FEE_GDS)}`,
        note: "Passeport valide confirmé comme pièce d'identité par le client.",
        amount_gds: MERU_CREATE_FEE_GDS,
        payment_method: createPayMethod,
        payment_status: "en_attente",
        consent: true,
      });

      if (error) throw error;

      const res = await fetch("/api/kobara/create-payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reference,
          packId: "meru-create",
          amountGds: MERU_CREATE_FEE_GDS,
          provider: createPayMethod,
          customerName: fullName.trim(),
          customerEmail: email.trim(),
          customerPhone: phone.trim(),
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }
      throw new Error(data?.message || "Impossible d'ouvrir le paiement Kobara pour le moment.");
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Impossible d'envoyer la demande.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-8 space-y-6">
      <div>
        <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-blue-600 dark:text-emerald-400">
          <CreditCard size={12} /> Service Officiel Meru
        </span>
        <h1 className="text-3xl font-black uppercase font-[var(--font-gamer)] tracking-tighter mt-1">
          Création Carte de Débit <span className="text-blue-600 dark:text-emerald-400">Meru</span>
        </h1>
      </div>

      {/* NB OBLIGATOIRE : PASSEPORT */}
      <div className="rounded-2xl bg-[#050811] text-white border-2 border-emerald-500/50 p-4 sm:p-5 flex items-start gap-3.5 shadow-lg">
        <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
          <ShieldAlert size={20} />
        </div>
        <div className="space-y-0.5 text-sm">
          <p className="font-black uppercase tracking-wider text-emerald-400 text-xs">
            NB — Pièce d&apos;identité obligatoire
          </p>
          <p className="text-gray-200 font-semibold leading-relaxed">
            Le client doit obligatoirement avoir un <strong className="text-white underline">passeport</strong> comme pièce d&apos;identité pour la création de la Carte de Débit Meru.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 bg-white dark:bg-[#0b101d] border border-gray-200 dark:border-blue-500/20 rounded-3xl p-6 md:p-8 shadow-xl">
          {errorMsg && (
            <div className="mb-5 p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-500 text-xs font-bold flex items-start gap-2">
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}
          {successMsg && (
            <div className="mb-5 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs font-bold flex items-start gap-2">
              <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleCreateSubmit} className="space-y-5">
            <div>
              <h2 className="text-xl font-black uppercase font-[var(--font-gamer)]">
                Demande de Création de Carte Meru
              </h2>
              <p className="text-xs text-gray-500 mt-1">
                Frais de service fixe : <strong className="text-blue-600 dark:text-emerald-400">{formatGds(MERU_CREATE_FEE_GDS)}</strong>
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                  Nom complet (tel que sur le passeport) *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Jean Baptiste"
                  className="w-full bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-3 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                  Email *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="vous@exemple.com"
                  className="w-full bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-3 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                  Téléphone / WhatsApp *
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+509 3XXX-XXXX"
                  className="w-full bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-3 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                  Ville
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Port-au-Prince, Cap-Haïtien..."
                  className="w-full bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-3 text-sm"
                />
              </div>
            </div>

            <label className="flex items-start gap-3 p-3.5 rounded-2xl bg-blue-600/10 border border-blue-500/30 cursor-pointer">
              <input
                type="checkbox"
                checked={hasPassport}
                onChange={(e) => setHasPassport(e.target.checked)}
                className="mt-1 h-4 w-4 accent-emerald-500 shrink-0"
                required
              />
              <span className="text-xs font-bold text-gray-800 dark:text-gray-200 leading-relaxed">
                <strong>NB :</strong> Je confirme disposer d&apos;un <strong>passeport valide</strong> comme pièce d&apos;identité pour la création de ma Carte Meru.
              </span>
            </label>

            <KobaraPaymentSelector value={createPayMethod} onChange={setCreatePayMethod} />

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-4 rounded-2xl bg-gradient-to-r from-blue-600 to-emerald-500 text-white font-black uppercase tracking-widest text-xs shadow-lg flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="animate-spin" size={18} />
              ) : (
                `Payer via Kobara (${createPayMethod === "natcash" ? "NatCash" : "MonCash"}) • ${formatGds(MERU_CREATE_FEE_GDS)}`
              )}
            </button>
          </form>
        </div>

        <div className="lg:col-span-4 flex flex-col items-center bg-white dark:bg-[#0b101d] border border-gray-200 dark:border-blue-500/20 rounded-3xl p-6 shadow-xl space-y-5">
          <div className="relative w-56 aspect-[640/989] rounded-2xl overflow-hidden shadow-2xl ring-1 ring-emerald-500/25">
            <Image
              src="/assets/games/meru/meru-card.jpg"
              alt="Carte Meru VISA Corporate"
              fill
              className="object-cover"
            />
          </div>
          <div className="text-center space-y-2">
            <p className="font-black text-sm uppercase font-[var(--font-gamer)]">
              Carte de Débit VISA Meru
            </p>
            <p className="text-xs font-black text-emerald-600 dark:text-emerald-400">
              Création : {formatGds(MERU_CREATE_FEE_GDS)}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              NB : Un <strong>passeport valide</strong> est obligatoire comme pièce d&apos;identité. Paiement sécurisé via Kobara (MonCash &amp; NatCash).
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function MeruPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-gray-400">Chargement Carte Meru...</div>}>
      <MeruContent />
    </Suspense>
  );
}
