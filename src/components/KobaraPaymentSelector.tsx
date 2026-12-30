"use client";

import Image from "next/image";
import { ShieldCheck, CheckCircle2 } from "lucide-react";

export type KobaraDirectMethod = "moncash" | "natcash";

interface KobaraPaymentSelectorProps {
  value: KobaraDirectMethod;
  onChange: (method: KobaraDirectMethod) => void;
}

const METHODS: {
  id: KobaraDirectMethod;
  initials: string;
  name: string;
  subtitle: string;
  logo: string;
  accentActive: string;
  badgeBg: string;
}[] = [
  {
    id: "moncash",
    initials: "MC",
    name: "MonCash",
    subtitle: "Digicel • Direct sur Kobara",
    logo: "/logo/moncash.png",
    accentActive: "bg-emerald-500/12 border-emerald-500 ring-2 ring-emerald-500/25",
    badgeBg: "bg-red-600 text-white",
  },
  {
    id: "natcash",
    initials: "NC",
    name: "NatCash",
    subtitle: "Natcom • Direct sur Kobara",
    logo: "/logo/natcash.png",
    accentActive: "bg-blue-600/12 border-blue-500 ring-2 ring-blue-500/25",
    badgeBg: "bg-blue-600 text-white",
  },
];

export default function KobaraPaymentSelector({
  value,
  onChange,
}: KobaraPaymentSelectorProps) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-[#050811] text-white border border-emerald-500/25">
        <span className="inline-flex items-center gap-2 text-[11px] font-black uppercase tracking-wider text-emerald-400">
          <ShieldCheck size={15} />
          Paiement sécurisé Kobara
        </span>
        <span className="text-[10px] font-bold text-blue-300 uppercase tracking-wider">
          MonCash &amp; NatCash
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {METHODS.map((m) => {
          const active = value === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => onChange(m.id)}
              className={`relative p-4 rounded-2xl border text-left flex items-center gap-3.5 transition-all ${
                active
                  ? m.accentActive
                  : "bg-gray-50 dark:bg-black/40 border-gray-200 dark:border-white/10 hover:border-blue-500/40"
              }`}
            >
              <div className="relative w-12 h-12 rounded-xl bg-white p-1.5 shadow-sm ring-1 ring-black/10 shrink-0 flex items-center justify-center overflow-hidden">
                <Image
                  src={m.logo}
                  alt={`${m.name} (${m.initials})`}
                  fill
                  className="object-contain p-1"
                />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-black tracking-wider ${m.badgeBg}`}
                  >
                    {m.initials}
                  </span>
                  <span className="font-black text-sm text-gray-900 dark:text-white">
                    {m.name}
                  </span>
                </div>
                <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5 truncate">
                  {m.subtitle}
                </p>
              </div>

              {active && (
                <CheckCircle2
                  size={18}
                  className={m.id === "moncash" ? "text-emerald-500 shrink-0" : "text-blue-500 shrink-0"}
                />
              )}
            </button>
          );
        })}
      </div>

      <p className="text-[11px] text-gray-500 dark:text-gray-400">
        En payant avec <strong>MonCash (MC)</strong> ou <strong>NatCash (NC)</strong>, le règlement est encaissé directement sur <strong>Kobara</strong> avec validation automatique.
      </p>
    </div>
  );
}
