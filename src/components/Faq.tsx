"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Minus, HelpCircle } from "lucide-react";
import { useLanguage } from "../context/LanguageContext"; // Import du contexte de traduction

export default function FAQ() {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const { t } = useLanguage(); // Activation du hook

  const toggleFAQ = (index: number) => {
    setActiveIndex(activeIndex === index ? null : index);
  };

  // Questions basées sur les services Reloadly (Catalogue mondial) + Paiement Local
  const faqs = [
    {
      question: t("Puis-je acheter des cartes cadeaux internationales ?", "Èske mwen ka achte kat kado entènasyonal ?"),
      answer: t(
        "Oui ! Nous proposons un vaste catalogue (Netflix, Amazon, PlayStation, Visa Virtuelle) utilisable partout dans le monde, payables en Gourdes.",
        "Wi ! Nou gen yon gwo katalòg (Netflix, Amazon, PlayStation, Visa Virtuel) ou ka itilize nenpòt kote, epi ou peye an Goud."
      )
    },
    {
      question: t("Comment recharger un téléphone (Digicel/Natcom) ?", "Kijan pou m rechaje yon telefòn (Digicel/Natcom) ?"),
      answer: t(
        "Entrez simplement le numéro de téléphone (Haïti ou étranger). Le système détecte l'opérateur automatiquement et envoie la recharge instantanément.",
        "Jis mete nimewo telefòn nan (Ayiti oswa lòt bò dlo). Sistèm nan ap wè ki konpayi li ye epi l'ap voye rechaj la touswit."
      )
    },
    {
      question: t("Quels moyens de paiement sont acceptés ?", "Ki jan mwen ka peye sou sit la ?"),
      answer: t(
        "Nous acceptons exclusivement les paiements locaux sécurisés : MonCash et NatCash. Pas besoin de carte de crédit internationale.",
        "Nou aksepte sèlman mwayen peyman lokal ki an sekirite : MonCash ak NatCash. Ou pa bezwen kat kredi entènasyonal."
      )
    },
    {
      question: t("La carte Visa Virtuelle fonctionne-t-elle partout ?", "Èske kat Visa Virtuel la mache tout kote ?"),
      answer: t(
        "Oui, nos cartes Visa prépayées fonctionnent sur la majorité des sites internationaux (AliExpress, Shein, Facebook Ads, etc.).",
        "Wi, kat Visa prepeye nou yo mache sou pifò sit entènasyonal yo (AliExpress, Shein, Facebook Ads, ak anpil lòt)."
      )
    },
    {
      question: t("Combien de temps prend la livraison ?", "Konbyen tan sa pran pou m resevwa l ?"),
      answer: t(
        "C'est immédiat. Dès que votre paiement MonCash/NatCash est confirmé, vous recevez votre code ou votre recharge en quelques secondes.",
        "Se otomatik. Depi peyman MonCash/NatCash la valide, ou resevwa kòd la oswa rechaj la nan kèk segonn."
      )
    },
    {
      question: t("Que faire si je ne reçois pas ma recharge ?", "Kisa m dwe fè si m pa resevwa rechaj la ?"),
      answer: t(
        "Notre support est disponible 7j/7 sur WhatsApp. Envoyez votre ID de transaction et nous réglerons le problème rapidement.",
        "Sèvis kliyan nou an la 7/7 sou WhatsApp. Voye nimewo tranzaksyon w lan ban nou, n'ap rezoud pwoblèm nan rapid."
      )
    }
  ];

  return (
    <section id="faq" className="w-full py-20 px-6 bg-white dark:bg-[#050505] transition-colors duration-300">
      <div className="max-w-3xl mx-auto">
        
        {/* EN-TÊTE DE SECTION */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-12"
        >
          <div className="flex items-center justify-center gap-2 mb-4">
            <HelpCircle className="w-5 h-5 text-purple-600 dark:text-cyan-400" />
            <span className="text-xs font-bold uppercase tracking-widest text-gray-500 dark:text-gray-400">
              Support
            </span>
          </div>
          
          <h2 className="text-3xl md:text-5xl font-black uppercase italic tracking-tighter text-gray-900 dark:text-white mb-4 font-[var(--font-gamer)]">
            {t("Questions", "Kesyon")} <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-600 to-cyan-500">{t("fréquentes", "Ou Poze Souvan")}</span>
          </h2>
          
          <p className="text-base md:text-lg font-medium text-gray-600 dark:text-gray-400">
            {t(
              "Tout ce que tu dois savoir sur nos services et paiements.",
              "Tout sa ou bezwen konnen sou sèvis ak peyman nou yo."
            )}
          </p>
        </motion.div>

        {/* LISTE ACCORDÉON */}
        <div className="space-y-4">
          {faqs.map((faq, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: index * 0.1 }}
              className={`
                border rounded-2xl overflow-hidden transition-all duration-300
                ${activeIndex === index 
                  ? "bg-purple-50 dark:bg-white/5 border-purple-200 dark:border-purple-500/30 shadow-md" 
                  : "bg-white dark:bg-black border-gray-100 dark:border-white/10 hover:border-gray-300 dark:hover:border-white/20"
                }
              `}
            >
              <button
                onClick={() => toggleFAQ(index)}
                className="w-full flex items-center justify-between p-6 text-left focus:outline-none"
                aria-expanded={activeIndex === index}
              >
                <span className={`text-sm md:text-base font-bold transition-colors pr-4 ${
                  activeIndex === index 
                    ? "text-purple-700 dark:text-white" 
                    : "text-gray-900 dark:text-gray-200"
                }`}>
                  {faq.question}
                </span>
                <span className={`shrink-0 transition-transform duration-300 ${activeIndex === index ? "rotate-180" : ""}`}>
                  {activeIndex === index ? (
                    <Minus className="w-5 h-5 text-purple-600 dark:text-cyan-400" />
                  ) : (
                    <Plus className="w-5 h-5 text-gray-400 dark:text-gray-500" />
                  )}
                </span>
              </button>

              <AnimatePresence>
                {activeIndex === index && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.3, ease: "easeInOut" }}
                    className="overflow-hidden"
                  >
                    <div className="px-6 pb-6 pt-0">
                      <p className="text-sm leading-relaxed text-gray-600 dark:text-gray-300 font-medium">
                        {faq.answer}
                      </p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          ))}
        </div>

      </div>
    </section>
  );
}