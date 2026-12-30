"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Image from "next/image";
import { CreditCard, CheckCircle2, AlertCircle, Loader2, Smartphone, ShieldCheck } from "lucide-react";
import { supabase } from "@/utils/supabase/client";
import { useAuth } from "@/context/AuthContext";
import {
  formatGds,
  MERU_BASE_RATE_GDS,
  MERU_CREATE_FEE_GDS,
  MERU_FEE_PERCENT,
  MERU_MIN_GDS,
  MERU_MIN_USD,
} from "@/lib/catalog";

type MeruPayMethod = "kobara" | "moncash" | "natcash" | "manuel";

function makeMeruRef() {
  return `AYZ-MRU-${Date.now().toString(36).toUpperCase().slice(-6)}`;
}

function MeruContent() {
  const searchParams = useSearchParams();
  const { user, profile } = useAuth();

  const [activeTab, setActiveTab] = useState<"create" | "recharge">(
    searchParams.get("tab") === "recharge" ? "recharge" : "create"
  );

  // Onglet Création (2 000 GDS)
  const [fullName, setFullName] = useState(profile?.full_name || "");
  const [email, setEmail] = useState(profile?.email || "");
  const [phone, setPhone] = useState(profile?.phone || "");
  const [city, setCity] = useState("");
  const [createPayMethod, setCreatePayMethod] = useState<MeruPayMethod>("kobara");

  // Onglet Recharge (Min 4 USD, 1 USD = 139.5 GDS, 23% frais Meru)
  const [meruAccount, setMeruAccount] = useState("");
  const [usdInput, setUsdInput] = useState("5");
  const [gdsInput, setGdsInput] = useState(
    String(Math.ceil(5 * MERU_BASE_RATE_GDS * (1 + MERU_FEE_PERCENT)))
  );
  const [rechargePhone, setRechargePhone] = useState(profile?.phone || "");
  const [rechargePayMethod, setRechargePayMethod] = useState<MeruPayMethod>("kobara");

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    const t = searchParams.get("tab");
    if (t === "recharge" || t === "create") setActiveTab(t);
  }, [searchParams]);

  useEffect(() => {
    if (profile?.full_name && !fullName) setFullName(profile.full_name);
    if (profile?.email && !email) setEmail(profile.email);
    if (profile?.phone && !phone) setPhone(profile.phone);
    if (profile?.phone && !rechargePhone) setRechargePhone(profile.phone);
  }, [profile, fullName, email, phone, rechargePhone]);

  const parsedUsd = Math.max(0, Number(usdInput) || 0);
  const baseGds = parsedUsd * MERU_BASE_RATE_GDS;
  const feeGds = baseGds * MERU_FEE_PERCENT;
  const totalGds = parsedUsd > 0 ? Math.ceil(baseGds + feeGds) : 0;

  const handleUsdChange = (val: string) => {
    setUsdInput(val);
    const num = Number(val);
    if (Number.isFinite(num) && num > 0) {
      setGdsInput(String(Math.ceil(num * MERU_BASE_RATE_GDS * (1 + MERU_FEE_PERCENT))));
    } else {
      setGdsInput("");
    }
  };

  const handleGdsChange = (val: string) => {
    setGdsInput(val);
    const num = Number(val);
    if (Number.isFinite(num) && num > 0) {
      const usd = num / (MERU_BASE_RATE_GDS * (1 + MERU_FEE_PERCENT));
      setUsdInput(usd.toFixed(2));
    } else {
      setUsdInput("");
    }
  };

  const triggerKobaraCheckout = async ({
    reference,
    packId,
    amountGds,
    provider,
    customerName,
    customerEmail,
    customerPhone,
  }: {
    reference: string;
    packId: string;
    amountGds: number;
    provider: MeruPayMethod;
    customerName: string;
    customerEmail?: string;
    customerPhone: string;
  }) => {
    const res = await fetch("/api/kobara/create-payment", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        reference,
        packId,
        amountGds,
        provider,
        customerName,
        customerEmail,
        customerPhone,
      }),
    });
    const data = await res.json().catch(() => null);
    if (res.ok && data?.checkoutUrl) {
      window.location.href = data.checkoutUrl;
      return { redirected: true, message: "" };
    }
    return {
      redirected: false,
      message: data?.message || "L'équipe AYZENO va te contacter sur WhatsApp pour finaliser.",
    };
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!fullName.trim() || !email.trim() || !phone.trim()) {
      setErrorMsg("Remplis ton nom complet, ton email et ton numéro WhatsApp.");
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
        amount_gds: MERU_CREATE_FEE_GDS,
        payment_method: createPayMethod,
        payment_status: "en_attente",
        consent: true,
      });

      if (error) throw error;

      if (createPayMethod !== "manuel") {
        const kb = await triggerKobaraCheckout({
          reference,
          packId: "meru-create",
          amountGds: MERU_CREATE_FEE_GDS,
          provider: createPayMethod,
          customerName: fullName.trim(),
          customerEmail: email.trim(),
          customerPhone: phone.trim(),
        });
        if (kb.redirected) return;
        setSuccessMsg(`Demande de création Carte Meru enregistrée (${reference}) — ${kb.message}`);
      } else {
        setSuccessMsg(
          `Demande de création Carte Meru enregistrée (${reference}) ! Frais de service : ${formatGds(MERU_CREATE_FEE_GDS)}.`
        );
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Impossible d'envoyer la demande.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRechargeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!meruAccount.trim()) {
      setErrorMsg("Indique ton email ou ton $tag Meru.");
      return;
    }
    if (parsedUsd < MERU_MIN_USD || totalGds < MERU_MIN_GDS) {
      setErrorMsg(
        `Le montant minimum de recharge Meru est de ${MERU_MIN_USD} USD (${formatGds(MERU_MIN_GDS)}).`
      );
      return;
    }
    if (!rechargePhone.trim()) {
      setErrorMsg("Indique ton numéro WhatsApp pour le suivi.");
      return;
    }

    setSubmitting(true);
    try {
      const reference = makeMeruRef();
      const customerName = profile?.full_name || meruAccount.trim();
      const { error } = await supabase.from("ayzeno_requests").insert({
        reference,
        user_id: user?.id || null,
        service_type: "meru_card",
        status: "recue",
        full_name: customerName,
        email: meruAccount.trim(),
        phone: rechargePhone.trim(),
        card_purpose: "Recharge carte Meru",
        package_label: `Recharge Meru ${parsedUsd.toFixed(2)} USD (${formatGds(totalGds)}) — ${meruAccount.trim()}`,
        amount_gds: totalGds,
        note: `Montant reçu Meru: ${parsedUsd.toFixed(2)} USD | Taux: ${MERU_BASE_RATE_GDS} GDS | Frais Meru: 23%`,
        payment_method: rechargePayMethod,
        payment_status: "en_attente",
        consent: true,
      });

      if (error) throw error;

      if (rechargePayMethod !== "manuel") {
        const kb = await triggerKobaraCheckout({
          reference,
          packId: "meru-recharge",
          amountGds: totalGds,
          provider: rechargePayMethod,
          customerName,
          customerEmail: profile?.email || user?.email || undefined,
          customerPhone: rechargePhone.trim(),
        });
        if (kb.redirected) return;
        setSuccessMsg(
          `Recharge Meru (${parsedUsd.toFixed(2)} USD / ${formatGds(totalGds)}) enregistrée (${reference}) — ${kb.message}`
        );
      } else {
        setSuccessMsg(
          `Recharge Meru (${parsedUsd.toFixed(2)} USD / ${formatGds(totalGds)}) enregistrée (${reference}) !`
        );
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Erreur lors de la recharge Meru.");
    } finally {
      setSubmitting(false);
    }
  };

  const renderPaymentOptions = (
    value: MeruPayMethod,
    onChange: (m: MeruPayMethod) => void
  ) => (
    <div className="grid grid-cols-2 gap-3">
      <button
        type="button"
        onClick={() => onChange("kobara")}
        className={`p-3.5 rounded-xl border text-left flex items-center gap-2.5 ${
          value === "kobara"
            ? "bg-purple-600/15 border-purple-500"
            : "bg-gray-50 dark:bg-black/30 border-gray-200 dark:border-white/10"
        }`}
      >
        <CreditCard className="text-purple-500 shrink-0" size={18} />
        <span className="text-xs font-black">Kobara (Tous)</span>
      </button>
      <button
        type="button"
        onClick={() => onChange("moncash")}
        className={`p-3.5 rounded-xl border text-left flex items-center gap-2.5 ${
          value === "moncash"
            ? "bg-red-500/10 border-red-500"
            : "bg-gray-50 dark:bg-black/30 border-gray-200 dark:border-white/10"
        }`}
      >
        <Smartphone className="text-red-500 shrink-0" size={18} />
        <span className="text-xs font-black">MonCash</span>
      </button>
      <button
        type="button"
        onClick={() => onChange("natcash")}
        className={`p-3.5 rounded-xl border text-left flex items-center gap-2.5 ${
          value === "natcash"
            ? "bg-blue-500/10 border-blue-500"
            : "bg-gray-50 dark:bg-black/30 border-gray-200 dark:border-white/10"
        }`}
      >
        <Smartphone className="text-blue-500 shrink-0" size={18} />
        <span className="text-xs font-black">NatCash</span>
      </button>
      <button
        type="button"
        onClick={() => onChange("manuel")}
        className={`p-3.5 rounded-xl border text-left flex items-center gap-2.5 ${
          value === "manuel"
            ? "bg-cyan-500/10 border-cyan-500"
            : "bg-gray-50 dark:bg-black/30 border-gray-200 dark:border-white/10"
        }`}
      >
        <ShieldCheck className="text-cyan-500 shrink-0" size={18} />
        <span className="text-xs font-black">WhatsApp</span>
      </button>
    </div>
  );

  return (
    <div className="max-w-6xl mx-auto px-6 py-8 space-y-8">
      <div>
        <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-purple-600 dark:text-cyan-400">
          <CreditCard size={12} /> Service Officiel Meru
        </span>
        <h1 className="text-3xl font-black uppercase font-[var(--font-gamer)] tracking-tighter mt-1">
          Carte de Débit <span className="text-purple-600 dark:text-cyan-400">Meru</span>
        </h1>
      </div>

      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => {
            setActiveTab("create");
            setErrorMsg(null);
            setSuccessMsg(null);
          }}
          className={`px-6 py-3 rounded-2xl text-xs font-black uppercase tracking-wider transition-all ${
            activeTab === "create"
              ? "bg-gradient-to-r from-purple-600 to-cyan-500 text-white shadow-lg"
              : "bg-white dark:bg-[#111] border border-gray-200 dark:border-white/10 text-gray-500"
          }`}
        >
          Créer une carte ({formatGds(MERU_CREATE_FEE_GDS)})
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab("recharge");
            setErrorMsg(null);
            setSuccessMsg(null);
          }}
          className={`px-6 py-3 rounded-2xl text-xs font-black uppercase tracking-wider transition-all ${
            activeTab === "recharge"
              ? "bg-gradient-to-r from-purple-600 to-cyan-500 text-white shadow-lg"
              : "bg-white dark:bg-[#111] border border-gray-200 dark:border-white/10 text-gray-500"
          }`}
        >
          Recharger ma carte (Min. {MERU_MIN_USD} USD)
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 bg-white dark:bg-[#111] border border-gray-200 dark:border-white/10 rounded-3xl p-6 md:p-8 shadow-xl">
          {errorMsg && (
            <div className="mb-5 p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-500 text-xs font-bold flex items-start gap-2">
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}
          {successMsg && (
            <div className="mb-5 p-4 rounded-xl bg-green-500/10 border border-green-500/30 text-green-600 dark:text-green-400 text-xs font-bold flex items-start gap-2">
              <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {activeTab === "create" ? (
            <form onSubmit={handleCreateSubmit} className="space-y-5">
              <div>
                <h2 className="text-xl font-black uppercase font-[var(--font-gamer)]">
                  Création de Carte Meru
                </h2>
                <p className="text-xs text-gray-500 mt-1">
                  Frais de service fixe : <strong>{formatGds(MERU_CREATE_FEE_GDS)}</strong>
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                    Nom complet *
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

              {renderPaymentOptions(createPayMethod, setCreatePayMethod)}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-4 rounded-2xl bg-gradient-to-r from-purple-600 to-cyan-500 text-white font-black uppercase tracking-widest text-xs shadow-lg flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="animate-spin" size={18} />
                ) : createPayMethod === "manuel" ? (
                  `Demander ma carte Meru • ${formatGds(MERU_CREATE_FEE_GDS)}`
                ) : (
                  `Payer via Kobara • ${formatGds(MERU_CREATE_FEE_GDS)}`
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRechargeSubmit} className="space-y-5">
              <div>
                <h2 className="text-xl font-black uppercase font-[var(--font-gamer)]">
                  Recharge Meru
                </h2>
                <p className="text-xs text-gray-500 mt-1">
                  Minimum {MERU_MIN_USD} USD ({formatGds(MERU_MIN_GDS)})
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                  Email ou $tag Meru *
                </label>
                <input
                  type="text"
                  required
                  value={meruAccount}
                  onChange={(e) => setMeruAccount(e.target.value)}
                  placeholder="email@exemple.com ou $tag"
                  className="w-full bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-3 text-sm font-medium"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                    Montant à recevoir (USD)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={MERU_MIN_USD}
                    value={usdInput}
                    onChange={(e) => handleUsdChange(e.target.value)}
                    placeholder={`Minimum ${MERU_MIN_USD}`}
                    className="w-full bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-3 text-sm font-black"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                    Ton budget (GDS / HTG)
                  </label>
                  <input
                    type="number"
                    min={MERU_MIN_GDS}
                    value={gdsInput}
                    onChange={(e) => handleGdsChange(e.target.value)}
                    placeholder={`Minimum ${MERU_MIN_GDS} HTG`}
                    className="w-full bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-3 text-sm font-black"
                  />
                </div>
              </div>

              <div className="rounded-2xl bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 p-4 space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-500">Tu recevras sur Meru</span>
                  <span className="font-black text-green-500">
                    {parsedUsd > 0 ? `$${parsedUsd.toFixed(2)} USD` : "—"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Taux de base</span>
                  <span className="font-bold">1 USD = {MERU_BASE_RATE_GDS} G</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Montant recharge</span>
                  <span className="font-bold">{parsedUsd > 0 ? formatGds(baseGds) : "—"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Frais Meru (23 %)</span>
                  <span className="font-bold">{parsedUsd > 0 ? formatGds(feeGds) : "—"}</span>
                </div>
                <div className="flex justify-between pt-2.5 border-t border-gray-200 dark:border-white/10 text-base font-black">
                  <span>Total à payer</span>
                  <span className="text-purple-600 dark:text-cyan-400">
                    {totalGds > 0 ? formatGds(totalGds) : "—"}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                  Téléphone / WhatsApp *
                </label>
                <input
                  type="tel"
                  required
                  value={rechargePhone}
                  onChange={(e) => setRechargePhone(e.target.value)}
                  placeholder="+509 3XXX-XXXX"
                  className="w-full bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-3 text-sm"
                />
              </div>

              {renderPaymentOptions(rechargePayMethod, setRechargePayMethod)}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-4 rounded-2xl bg-gradient-to-r from-purple-600 to-cyan-500 text-white font-black uppercase tracking-widest text-xs shadow-lg flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="animate-spin" size={18} />
                ) : rechargePayMethod === "manuel" ? (
                  `Recharger Meru • ${totalGds > 0 ? formatGds(totalGds) : "—"}`
                ) : (
                  `Payer via Kobara • ${totalGds > 0 ? formatGds(totalGds) : "—"}`
                )}
              </button>
            </form>
          )}
        </div>

        <div className="lg:col-span-4 flex flex-col items-center bg-white dark:bg-[#111] border border-gray-200 dark:border-white/10 rounded-3xl p-6 shadow-xl space-y-5">
          <div className="relative w-56 aspect-[640/989] rounded-2xl overflow-hidden shadow-2xl ring-1 ring-white/15">
            <Image
              src="/assets/games/meru/meru-card.jpg"
              alt="Carte Meru VISA Corporate"
              fill
              className="object-cover"
            />
          </div>
          <div className="text-center space-y-1.5">
            <p className="font-black text-sm uppercase font-[var(--font-gamer)]">
              Carte de Débit VISA Meru
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Paiement sécurisé via Kobara (MonCash, NatCash, Carte, PayPal) et recharges rapides en Gourdes.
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
