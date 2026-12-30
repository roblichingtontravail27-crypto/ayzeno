"use client";

import { motion } from "framer-motion";
import { 
  ArrowLeft, 
  Lock, 
  Eye, 
  Database, 
  ShieldCheck, 
  UserCheck, 
  Cookie, 
  Globe, 
  CreditCard, 
  Server, 
  FileText, 
  AlertTriangle 
} from "lucide-react";
import Link from "next/link";
import { useLanguage } from "../../context/LanguageContext"; // Import du contexte

export default function PrivacyPage() {
  const { t } = useLanguage(); // Activation de la traduction
  const lastUpdated = "01 Février 2026";

  return (
    <main className="relative min-h-screen w-full bg-[#f8f9fa] dark:bg-[#050505] text-black dark:text-white transition-colors duration-300 font-sans">
      
      {/* --- BACKGROUND SUBTIL --- */}
      <div className="fixed top-0 left-0 w-full h-full overflow-hidden pointer-events-none -z-10">
        <div className="absolute top-0 left-1/4 w-[500px] h-[500px] bg-purple-600/5 blur-[120px] rounded-full" />
        <div className="absolute bottom-0 right-1/4 w-[500px] h-[500px] bg-cyan-500/5 blur-[120px] rounded-full" />
      </div>

      {/* --- NAVIGATION RETOUR --- */}
      <nav className="w-full p-6 md:p-8 flex items-center sticky top-0 z-50 bg-white/80 dark:bg-[#050505]/80 backdrop-blur-md border-b border-gray-200 dark:border-white/5">
        <div className="max-w-4xl mx-auto w-full flex items-center justify-between">
          <Link href="/" className="group flex items-center gap-3 px-4 py-2 rounded-full hover:bg-gray-100 dark:hover:bg-white/10 transition-all">
            <ArrowLeft size={18} className="text-gray-600 dark:text-gray-300 group-hover:-translate-x-1 transition-transform duration-300" />
            <span className="text-sm font-bold uppercase tracking-widest text-gray-800 dark:text-white">
              {t("Retour", "Retounen")}
            </span>
          </Link>
          <span className="text-xs font-medium text-gray-500 uppercase tracking-widest hidden sm:block">
            {t("Mise à jour :", "Mizajou :")} {lastUpdated}
          </span>
        </div>
      </nav>

      {/* --- CONTENU PRINCIPAL --- */}
      <div className="max-w-4xl mx-auto px-6 py-12 md:py-20">
        
        {/* EN-TÊTE */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="mb-16 border-b border-gray-200 dark:border-white/10 pb-10"
        >
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-cyan-100 dark:bg-cyan-900/20 text-cyan-700 dark:text-cyan-400 mb-6 border border-cyan-200 dark:border-cyan-500/20">
            <ShieldCheck size={18} />
            <span className="text-[10px] font-black uppercase tracking-widest">
              {t("Données & Vie Privée", "Done & Vi Prive")}
            </span>
          </div>
          
          <h1 className="text-3xl md:text-5xl font-black uppercase tracking-tighter mb-6 font-[var(--font-gamer)]">
            {t("Politique de", "Politik")} <br/>
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-500 to-purple-600">
              {t("Confidentialité", "Konfidansyalite")}
            </span>
          </h1>
          
          <p className="text-gray-600 dark:text-gray-400 text-lg font-medium leading-relaxed max-w-2xl">
            {t(
              "La transparence est la base de notre relation. Voici en détail comment AYZENO traite vos données, sécurise vos paiements et collabore avec ses partenaires techniques comme Reloadly.",
              "Transparans se baz relasyon nou. Men detay sou kijan AYZENO jere done w yo, sekirize peman w yo epi kolabore ak patnè teknik tankou Reloadly."
            )}
          </p>
        </motion.div>

        {/* ARTICLES DÉTAILLÉS */}
        <div className="space-y-16">
          
          {/* ARTICLE 1 */}
          <Section number="01" title={t("Collecte des Données", "Koleksyon Done yo")} icon={Database}>
            <p className="mb-4">
              {t(
                "Nous collectons uniquement les données nécessaires au bon fonctionnement du service :",
                "Nou ramase sèlman done ki nesesè pou sèvis la mache byen :"
              )}
            </p>
            <ul className="list-disc pl-5 space-y-2 text-gray-600 dark:text-gray-400 marker:text-cyan-500">
              <li>
                <strong>{t("Informations de Compte :", "Enfòmasyon Kont :")}</strong> {t("Nom, Prénom, Email (pour l'authentification et l'historique).", "Non, Siyati, Imèl (pou koneksyon ak istori kòmann).")}
              </li>
              <li>
                <strong>{t("Données de Transaction :", "Done Tranzaksyon :")}</strong> {t("Numéro de téléphone (pour les recharges mobiles), Player ID (pour les jeux), et ID de transaction.", "Nimewo telefòn (pou rechaj), ID Jwè (pou jwèt yo), ak ID tranzaksyon an.")}
              </li>
              <li>
                <strong>{t("Données Techniques :", "Done Teknik :")}</strong> {t("Adresse IP et type d'appareil pour prévenir la fraude.", "Adrès IP ak kalite aparèy ou an pou evite fwod.")}
              </li>
            </ul>
          </Section>

          {/* ARTICLE 2 */}
          <Section number="02" title={t("Utilisation des Données", "Itilizasyon Done yo")} icon={Eye}>
            <p>{t("Vos données sont traitées pour les finalités suivantes :", "Nou itilize done w yo pou rezon sa yo :")}</p>
            <ul className="list-disc pl-5 mt-2 space-y-2 text-gray-600 dark:text-gray-400 marker:text-cyan-500">
              <li>{t("Exécuter vos commandes de recharge et cartes cadeaux.", "Fè kòmann rechaj ak kat kado w yo mache.")}</li>
              <li>{t("Vous fournir un support client efficace via WhatsApp ou Email.", "Ba ou yon sèvis kliyan rapid sou WhatsApp oswa Imèl.")}</li>
              <li>{t("Améliorer nos services et prévenir les activités illicites.", "Amelyore sèvis nou yo epi anpeche aktivite ilegal.")}</li>
              <li>{t("Vous envoyer des offres promotionnelles (uniquement avec votre consentement explicite).", "Voye òf espesyal pou ou (sèlman si ou dakò).")}</li>
            </ul>
          </Section>

          {/* ARTICLE 3 */}
          <Section number="03" title={t("Partenaires API (Reloadly)", "Patnè API (Reloadly)")} icon={Server}>
            <p className="mb-3">
              {t(
                "Pour assurer la livraison instantanée de certains services (Recharges Digicel/Natcom, Cartes Cadeaux Internationales), AYZENO utilise l'API de Reloadly Inc.",
                "Pou asire livrezon rapid sèten sèvis (Rechaj Digicel/Natcom, Kat Kado Entènasyonal), AYZENO itilize sistèm Reloadly Inc."
              )}
            </p>
            <p>
              {t(
                "Lors d'une commande via ce service, les données suivantes sont transmises de manière sécurisée (chiffrée) à Reloadly :",
                "Lè w pase yon kòmann, nou voye done sa yo bay Reloadly yon fason ki byen sekirize (chifre) :"
              )}
            </p>
            <ul className="list-disc pl-5 mt-2 space-y-2 text-gray-600 dark:text-gray-400 marker:text-cyan-500">
              <li>{t("Le numéro de téléphone destinataire.", "Nimewo telefòn k ap resevwa a.")}</li>
              <li>{t("Le montant de la transaction.", "Kantite kòb tranzaksyon an.")}</li>
              <li>{t("L'identifiant unique de la transaction.", "Nimewo idantifikasyon tranzaksyon an.")}</li>
            </ul>
          </Section>

          {/* ARTICLE 4 */}
          <Section number="04" title={t("Paiements Locaux (MonCash / NatCash)", "Peyman Lokal (MonCash / NatCash)")} icon={CreditCard}>
            <p>
              {t("Pour les paiements via MonCash ou NatCash :", "Pou peyman ak MonCash oswa NatCash :")}
            </p>
            <ul className="list-disc pl-5 mt-2 space-y-2 text-gray-600 dark:text-gray-400 marker:text-cyan-500">
              <li>{t("La transaction s'effectue entièrement sur votre appareil mobile.", "Tranzaksyon an fèt nèt sou telefòn ou.")}</li>
              <li>{t("AYZENO ne collecte jamais votre code PIN.", "AYZENO pa janm pran kòd PIN ou.")}</li>
              <li>{t("Nous recevons uniquement une confirmation de paiement.", "Nou resevwa sèlman konfimasyon ki di peyman an bon.")}</li>
            </ul>
          </Section>

          {/* ARTICLE 5 */}
          <Section number="05" title={t("Paiements Internationaux", "Peyman Entènasyonal")} icon={Lock}>
            <p>
              {t("Pour les paiements par carte (Visa/Mastercard) ou PayPal :", "Pou peyman ak Kat (Visa/Mastercard) oswa PayPal :")}
            </p>
            <ul className="list-disc pl-5 mt-2 space-y-2 text-gray-600 dark:text-gray-400 marker:text-cyan-500">
              <li>{t("Nous utilisons des processeurs certifiés PCI-DSS.", "Nou itilize sistèm ki sètifye PCI-DSS.")}</li>
              <li>{t("Aucune information bancaire complète n'est stockée sur nos serveurs.", "Nou pa kenbe enfòmasyon kat bankè w sou sèvè nou yo.")}</li>
            </ul>
          </Section>

          {/* ARTICLE 6 */}
          <Section number="06" title={t("Sécurité des Données", "Sekirite Done yo")} icon={ShieldCheck}>
            <p>
              {t("Nous mettons en œuvre des mesures de sécurité robustes :", "Nou pran gwo mezi pou pwoteje done yo :")}
            </p>
            <ul className="list-disc pl-5 mt-2 space-y-2 text-gray-600 dark:text-gray-400 marker:text-cyan-500">
              <li><strong>{t("Chiffrement SSL/TLS :", "Chifreman SSL/TLS :")}</strong> {t("Toutes les communications sont chiffrées.", "Tout kominikasyon sou sit la byen pwoteje.")}</li>
              <li><strong>{t("Base de données sécurisée :", "Baz done sekirize :")}</strong> {t("Hébergement sur Supabase avec règles strictes.", "Nou itilize Supabase ak règ sekirite strik.")}</li>
            </ul>
          </Section>

          {/* ARTICLE 7 */}
          <Section number="07" title={t("Cookies & Traceurs", "Cookies & Trasè")} icon={Cookie}>
            <p>
              {t("Nous utilisons des cookies essentiels pour :", "Nou itilize cookies ki enpòtan pou :")}
            </p>
            <ul className="list-disc pl-5 mt-2 space-y-2 text-gray-600 dark:text-gray-400 marker:text-cyan-500">
              <li>{t("Maintenir votre session active.", "Kenbe w konekte sou kont ou.")}</li>
              <li>{t("Mémoriser votre panier d'achat.", "Sonje sa w mete nan panye w.")}</li>
              <li>{t("Conserver vos préférences (Mode Sombre).", "Sonje preferans ou (Mòd Nwa).")}</li>
            </ul>
          </Section>

          {/* ARTICLE 8 */}
          <Section number="08" title={t("Transferts Internationaux", "Transfè Entènasyonal")} icon={Globe}>
            <p>
              {t(
                "Certaines données techniques peuvent transiter par des serveurs situés hors d'Haïti (États-Unis/Europe) pour l'exécution du service via nos partenaires.",
                "Gen kèk done teknik ki ka pase pa sèvè ki pa an Ayiti (Etazini/Ewòp) pou nou ka ofri sèvis la avèk patnè nou yo."
              )}
            </p>
          </Section>

          {/* ARTICLE 9 */}
          <Section number="09" title={t("Durée de Conservation", "Konbyen Tan Nou Kenbe Done yo")} icon={FileText}>
            <p>
              {t("Nous conservons vos données aussi longtemps que votre compte est actif.", "Nou kenbe done w yo toutotan kont ou aktif.")}
            </p>
            <ul className="list-disc pl-5 mt-2 space-y-2 text-gray-600 dark:text-gray-400 marker:text-cyan-500">
              <li><strong>{t("Historique de commande :", "Istorik Kòmann :")}</strong> {t("Conservé 5 ans pour raisons légales.", "Nou kenbe l 5 an pou rezon legal.")}</li>
            </ul>
          </Section>

          {/* ARTICLE 10 */}
          <Section number="10" title={t("Droits des Utilisateurs", "Dwa Itilizatè yo")} icon={UserCheck}>
            <p>{t("Vous disposez des droits suivants :", "Ou gen dwa sa yo sou done w yo :")}</p>
            <ul className="list-disc pl-5 mt-2 space-y-2 text-gray-600 dark:text-gray-400 marker:text-cyan-500">
              <li>{t("Droit d'accès et de rectification.", "Dwa pou wè ak korije done w yo.")}</li>
              <li>{t("Droit à l'effacement de votre compte.", "Dwa pou efase kont ou nèt.")}</li>
            </ul>
          </Section>

          {/* ARTICLE 11 */}
          <Section number="11" title={t("Protection des Mineurs", "Pwoteksyon Timoun")} icon={AlertTriangle}>
            <p>
              {t(
                "Les utilisateurs de moins de 18 ans doivent obtenir l'autorisation d'un parent. Nous ne collectons pas sciemment de données sur des mineurs sans ce consentement.",
                "Moun ki poko gen 18 an dwe gen pèmisyon paran yo. Nou pa ramase done sou timoun san konsantman sa a."
              )}
            </p>
          </Section>

          {/* ARTICLE 12 */}
          <Section number="12" title={t("Mises à jour de la Politique", "Mizajou Politik la")} icon={FileText}>
            <p>
              {t(
                "AYZENO se réserve le droit de modifier cette politique. Les changements majeurs seront notifiés.",
                "AYZENO ka chanje politik sa a. N ap avize w si gen gwo chanjman."
              )}
            </p>
          </Section>

        </div>

        {/* FOOTER INTERNE & CONTACT */}
        <div className="mt-20 pt-10 border-t border-gray-200 dark:border-white/10 text-center">
          <h3 className="text-lg font-bold mb-2 text-gray-900 dark:text-white">
            {t("Une question sur vos données ?", "Ou gen kesyon sou done w yo ?")}
          </h3>
          <p className="text-gray-500 text-sm mb-4">
            {t("Notre Délégué à la Protection des Données est à votre disposition.", "Responsab Pwoteksyon Done nou an la pou reponn ou.")}
          </p>
          <a 
            href="mailto:privacy@AYZENO.ht" 
            className="inline-flex items-center gap-2 px-6 py-3 bg-purple-600 text-white rounded-xl font-bold hover:bg-purple-700 transition-colors shadow-lg shadow-purple-500/20"
          >
            <ShieldCheck size={18} />
            contact@AYZENO.com
          </a>
        </div>

      </div>
    </main>
  );
}

// Composant Helper pour les Sections
function Section({ number, title, icon: Icon, children }: { number: string, title: string, icon: any, children: React.ReactNode }) {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-50px" }}
      className="group relative pl-8 md:pl-0"
    >
      {/* Ligne verticale décorative mobile */}
      <div className="absolute left-0 top-0 bottom-0 w-[2px] bg-gray-200 dark:bg-white/5 md:hidden" />

      <div className="flex flex-col md:flex-row gap-6 md:gap-10">
        
        {/* Numéro et Icône */}
        <div className="shrink-0">
          <div className="hidden md:flex flex-col items-center justify-center w-16 h-16 rounded-2xl bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 text-cyan-600 dark:text-cyan-400 shadow-lg group-hover:scale-110 transition-transform duration-300">
            <Icon size={24} />
          </div>
          <span className="md:hidden text-xs font-black text-cyan-500 uppercase tracking-widest mb-2 block">
            Point {number}
          </span>
        </div>

        {/* Contenu Texte */}
        <div className="flex-1">
          <div className="flex items-baseline gap-4 mb-4">
            <span className="hidden md:block text-sm font-black text-cyan-500/20 text-[3rem] leading-none -mt-4 font-[var(--font-gamer)]">
              {number}
            </span>
            <h3 className="text-xl md:text-2xl font-bold text-gray-900 dark:text-white uppercase tracking-tight">
              {title}
            </h3>
          </div>
          
          <div className="text-gray-600 dark:text-gray-300 leading-relaxed font-medium text-base">
            {children}
          </div>
        </div>
      </div>
    </motion.div>
  );
}