"use client";

import { motion } from "framer-motion";
import { Lock, ShieldCheck, CheckCircle2 } from "lucide-react";
import Image from "next/image";
import { useLanguage } from "../context/LanguageContext"; // Import du contexte

// Configuration des méthodes de paiement
const paymentMethods = [
  {
    name: "MonCash",
    image: "/logo/moncash.png",
  },
  {
    name: "NatCash",
    image: "/logo/natcash.png",
  },
  {
    name: "Visa",
    image: "/logo/visa.png",
  },
  {
    name: "Mastercard",
    image: "/logo/mastercard.png",
  },
  {
    name: "Paypal",
    image: "/logo/paypal.png",
  }
];

export default function TrustSection() {
  const { t } = useLanguage(); // Activation de la traduction

  return (
    <section className="w-full py-20 px-6 border-t border-gray-200 dark:border-white/5 bg-gradient-to-b from-gray-50/50 to-white dark:from-black/20 dark:to-black/40 overflow-hidden">
      <div className="max-w-6xl mx-auto">
        
        <div className="flex flex-col lg:flex-row items-center gap-12 lg:gap-20">
          
          {/* COLONNE GAUCHE : VISUEL 3D & TEXTE */}
          <div className="flex-1 text-center lg:text-left relative z-10">
            
            {/* Badge Sécurité */}
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-green-100 dark:bg-green-900/20 text-green-700 dark:text-green-400 mb-6 border border-green-200 dark:border-green-500/20"
            >
              <ShieldCheck size={16} />
              <span className="text-[10px] font-black uppercase tracking-widest">
                {t("Transactions Sécurisées", "Tranzaksyon Sekirize")}
              </span>
            </motion.div>

            <motion.h2 
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
              className="text-3xl md:text-5xl font-black uppercase tracking-tight text-gray-900 dark:text-white mb-6 font-[var(--font-gamer)] leading-[0.95]"
            >
              {t("Paiements", "Peyman")} <br/>
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-emerald-500">
                {t("Certifiés & Rapides", "Sètifye & Rapid")}
              </span>
            </motion.h2>

            <motion.p 
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              transition={{ delay: 0.2 }}
              className="text-sm md:text-base font-medium text-gray-600 dark:text-gray-400 mb-8 leading-relaxed max-w-md mx-auto lg:mx-0"
            >
              {t(
                "Nous utilisons les passerelles de paiement officielles. Vos données bancaires ne sont jamais stockées sur nos serveurs.",
                "Nou itilize sèlman mwayen ofisyèl. Nou pa janm kenbe enfòmasyon bankè ou."
              )}
            </motion.p>

            {/* Illustration 3D Flottante */}
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ delay: 0.3 }}
              animate={{ y: [0, -15, 0] }} // Animation de flottaison
              // @ts-ignore
              transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
              className="relative w-64 h-64 md:w-80 md:h-80 mx-auto lg:mx-0 lg:-ml-8"
            >
              {/* Glow derrière l'image */}
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-40 h-40 bg-emerald-500/30 blur-[80px] rounded-full" />
              
              <Image
                src="/logo/3d-hand.png" 
                alt="Paiement sécurisé mobile"
                fill
                className="object-contain drop-shadow-2xl z-10"
              />
            </motion.div>
          </div>

          {/* COLONNE DROITE : GRILLE DES LOGOS */}
          <div className="flex-1 w-full max-w-md">
            <motion.div 
              initial={{ opacity: 0, x: 50 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              className="grid grid-cols-2 gap-4"
            >
              {paymentMethods.map((method, index) => (
                <motion.div
                  key={index}
                  whileHover={{ y: -5, scale: 1.02 }}
                  className="relative aspect-[4/3] rounded-3xl flex items-center justify-center p-6
                    bg-white dark:bg-zinc-900/60 backdrop-blur-xl
                    border border-gray-100 dark:border-white/10 
                    shadow-xl shadow-blue-900/5 dark:shadow-none 
                    group overflow-hidden transition-all duration-300"
                >
                  <div className="absolute inset-0 bg-gradient-to-br from-blue-500/5 to-emerald-500/5 opacity-0 group-hover:opacity-100 transition-opacity" />
                  
                  <div className="relative w-full h-full">
                    <Image
                      src={method.image}
                      alt={`Logo ${method.name}`}
                      fill
                      className="object-contain grayscale group-hover:grayscale-0 transition-all duration-500"
                      sizes="(max-width: 768px) 50vw, 25vw"
                    />
                  </div>

                  {/* Indicateur de statut "Actif" */}
                  <div className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                    <div className="w-2 h-2 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]" />
                  </div>
                </motion.div>
              ))}
            </motion.div>

            {/* Note de bas de grille */}
            <motion.div 
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              transition={{ delay: 0.5 }}
              className="mt-8 flex items-center justify-center gap-2 text-gray-400"
            >
              <Lock size={12} />
              <span className="text-[10px] font-bold uppercase tracking-widest">
                {t("Encryptions SSL 256-bit", "Chifreman SSL 256-bit")}
              </span>
              <span className="text-gray-300 dark:text-gray-700">•</span>
              <span className="text-[10px] font-bold uppercase tracking-widest flex items-center gap-1">
                <CheckCircle2 size={12} className="text-green-500" />
                {t("Vérifié", "Verifye")}
              </span>
            </motion.div>
          </div>

        </div>
      </div>
    </section>
  );
}