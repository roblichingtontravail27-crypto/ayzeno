"use client";

import { motion } from "framer-motion";
import { 
  ArrowLeft, 
  ShieldAlert, 
  FileText, 
  Scale, 
  RefreshCcw, 
  Lock, 
  UserCheck, 
  Server, 
  AlertTriangle, 
  Gavel 
} from "lucide-react";
import Link from "next/link";
import { useLanguage } from "../../context/LanguageContext"; // Import du contexte

export default function TermsPage() {
  const { t } = useLanguage(); // Activation de la traduction
  const lastUpdated = "01 Février 2026";

  return (
    <main className="relative min-h-screen w-full bg-[#f8f9fa] dark:bg-[#050505] text-black dark:text-white transition-colors duration-300 font-sans">
      
      {/* --- BACKGROUND SUBTIL --- */}
      <div className="fixed top-0 left-0 w-full h-full overflow-hidden pointer-events-none -z-10">
        <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-purple-600/5 blur-[120px] rounded-full" />
        <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-cyan-500/5 blur-[120px] rounded-full" />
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
            {t("Mise à jour : ", "Mizajou : ")} {lastUpdated}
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
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-purple-100 dark:bg-purple-900/20 text-purple-600 dark:text-purple-300 mb-6">
            <Scale size={18} />
            <span className="text-[10px] font-black uppercase tracking-widest">
              {t("Juridique", "Legal")}
            </span>
          </div>
          
          <h1 className="text-4xl md:text-5xl font-black uppercase tracking-tighter mb-6 font-[var(--font-gamer)]">
            {t("Conditions", "Kondisyon")} <br/>
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-600 to-cyan-500">
              {t("d'utilisation", "Itilizasyon")}
            </span>
          </h1>
          
          <p className="text-gray-600 dark:text-gray-400 text-lg font-medium leading-relaxed max-w-2xl">
            {t(
              "Bienvenue sur AYZENO. En utilisant nos services de recharge, vous acceptez les règles suivantes destinées à protéger notre communauté.",
              "Byenveni sou AYZENO. Lè ou itilize sèvis rechaj nou yo, ou aksepte règleman sa yo ki la pou pwoteje kominote nou an."
            )}
          </p>
        </motion.div>

        {/* ARTICLES */}
        <div className="space-y-12">
          
          {/* ARTICLE 1 */}
          <Section 
            number="01" 
            title={t("Objet du service", "Objektif Sèvis la")} 
            icon={FileText}
          >
            <p>
              {t(
                "AYZENO est une plateforme intermédiaire facilitant l'achat de monnaies virtuelles (diamants, crédits, UC) pour des jeux vidéo tiers. Nous ne sommes ni les développeurs ni les propriétaires de ces jeux.",
                "AYZENO se yon platfòm ki ede w achte monnen vityèl (djamant, kredi, UC) pou jwèt videyo. Nou pa devlopè ni mèt jwèt sa yo."
              )}
            </p>
          </Section>

          {/* ARTICLE 2 */}
          <Section 
            number="02" 
            title={t("Création de Compte", "Kreye Kont")} 
            icon={UserCheck}
          >
            <p>
              {t(
                "Pour accéder à certaines fonctionnalités, vous devez créer un compte. Vous êtes responsable de la confidentialité de vos identifiants. Toute activité effectuée depuis votre compte est réputée être de votre fait.",
                "Pou jwenn aksè ak tout sèvis yo, ou dwe kreye yon kont. Ou responsab pou kenbe modpas ou sekrè. Tout sa ki fèt sou kont ou, se responsablite pa w."
              )}
            </p>
          </Section>

          {/* ARTICLE 3 */}
          <Section 
            number="03" 
            title={t("Responsabilité de l'utilisateur", "Responsablite Itilizatè a")} 
            icon={ShieldAlert}
          >
            <p className="mb-4">
              {t(
                "L'utilisateur est seul responsable de l'exactitude des informations fournies, notamment l'Identifiant Joueur (Player ID).",
                "Se itilizatè a sèl ki responsab si li bay move enfòmasyon, sitou ID Jwè a (Player ID)."
              )}
            </p>
            <ul className="list-disc pl-5 space-y-2 text-gray-600 dark:text-gray-400 marker:text-purple-500">
              <li>
                {t("Si vous fournissez un ID incorrect, la recharge sera perdue.", "Si ou bay yon move ID, rechaj la ap pèdi.")}
              </li>
              <li>
                {t("Vous certifiez être titulaire du moyen de paiement utilisé.", "Ou sètifye ke kat oswa kont ou itilize pou peye a se pou ou li ye.")}
              </li>
            </ul>
          </Section>

          {/* ARTICLE 4 */}
          <Section 
            number="04" 
            title={t("Paiements et Tarifs", "Peyman ak Pri")} 
            icon={Lock}
          >
            <p>
              {t(
                "Les paiements sont acceptés via MonCash, NatCash et cartes bancaires. AYZENO se réserve le droit de modifier les prix à tout moment selon le taux de change, mais les produits seront facturés au tarif en vigueur lors de la commande.",
                "Nou aksepte peyman pa MonCash, NatCash ak kat labank. AYZENO ka chanje pri yo nenpòt ki lè selon to dola a, men w ap peye pri ki te afiche lè w t ap fè kòmann nan."
              )}
            </p>
          </Section>

          {/* ARTICLE 5 */}
          <Section 
            number="05" 
            title={t("Livraison des Services", "Livrezon Sèvis yo")} 
            icon={Server}
          >
            <p>
              {t(
                "Les recharges sont généralement instantanées (1 à 5 minutes). En cas de maintenance des serveurs de jeu ou de problème réseau, ce délai peut s'allonger jusqu'à 24h.",
                "Rechaj yo fèt rapid (1 a 5 minit). Si gen antretyen sou sèvè jwèt yo oswa pwoblèm rezo, sa ka pran jiska 24èdtan."
              )}
            </p>
          </Section>

          {/* ARTICLE 6 */}
          <Section 
            number="06" 
            title={t("Politique de Remboursement", "Politik Ranbousman")} 
            icon={RefreshCcw}
          >
            <p>
              {t(
                "Compte tenu de la nature numérique des produits, aucun remboursement n'est possible une fois la recharge livrée avec succès. Un remboursement sera effectué uniquement si nous sommes dans l'incapacité technique de livrer la commande.",
                "Piske pwodwi yo dijital, nou pa ka fè ranbousman depi rechaj la fin rive. N ap remèt ou kòb ou sèlman si nou gen yon pwoblèm teknik ki anpeche nou voye rechaj la."
              )}
            </p>
          </Section>

          {/* ARTICLE 7 */}
          <Section 
            number="07" 
            title={t("Disponibilité du Système", "Disponibilite Sistèm nan")} 
            icon={AlertTriangle}
          >
            <p>
              {t(
                "Nous nous efforçons de maintenir le service accessible 24/7. Toutefois, l'accès peut être suspendu pour maintenance ou en cas de force majeure sans préavis.",
                "N ap fè tout sa n kapab pou sèvis la mache 24/7. Men, li ka koupe pou antretyen oswa si gen gwo pwoblèm (fòs majè) san nou pa avize."
              )}
            </p>
          </Section>

          {/* ARTICLE 8 */}
          <Section 
            number="08" 
            title={t("Propriété Intellectuelle", "Pwopriyete Entelektyèl")} 
            icon={FileText}
          >
            <p>
              {t(
                "Tous les logos, marques (Free Fire, PUBG, etc.) appartiennent à leurs propriétaires respectifs. Le design et le code de AYZENO sont notre propriété exclusive.",
                "Tout logo ak mak (Free Fire, PUBG, elatriye) se pou mèt yo. Design ak kòd sit AYZENO la se byen pa nou sèlman."
              )}
            </p>
          </Section>

          {/* ARTICLE 9 */}
          <Section 
            number="09" 
            title={t("Protection des Données", "Pwoteksyon Done")} 
            icon={Lock}
          >
            <p>
              {t(
                "Vos données personnelles sont traitées conformément à notre Politique de Confidentialité. Nous ne vendons jamais vos informations à des tiers.",
                "Nou trete done pèsonèl ou yo selon Politik Konfidansyalite nou an. Nou pa janm vann enfòmasyon w bay lòt moun."
              )}
            </p>
          </Section>

          {/* ARTICLE 10 */}
          <Section 
            number="10" 
            title={t("Modifications des Termes", "Chanjman nan Kondisyon yo")} 
            icon={Gavel}
          >
            <p>
              {t(
                "AYZENO peut modifier ces conditions à tout moment. Il est de votre responsabilité de les consulter régulièrement.",
                "AYZENO ka chanje kondisyon sa yo nenpòt ki lè. Se responsablite w pou w verifye yo detanzantan."
              )}
            </p>
          </Section>

        </div>

        {/* FOOTER INTERNE */}
        <div className="mt-20 pt-10 border-t border-gray-200 dark:border-white/10 text-center">
          <p className="text-gray-500 text-sm">
            {t("Une question sur ces conditions ?", "Ou gen kesyon sou kondisyon sa yo ?")} <a href="mailto:legal@AYZENO.ht" className="text-purple-600 font-bold hover:underline">contact@AYZENO.com</a>
          </p>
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
          <div className="hidden md:flex flex-col items-center justify-center w-16 h-16 rounded-2xl bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 text-purple-600 dark:text-purple-400 shadow-lg group-hover:scale-110 transition-transform duration-300">
            <Icon size={24} />
          </div>
          <span className="md:hidden text-xs font-black text-purple-500 uppercase tracking-widest mb-2 block">
            Article {number}
          </span>
        </div>

        {/* Contenu Texte */}
        <div className="flex-1">
          <div className="flex items-baseline gap-4 mb-4">
            <span className="hidden md:block text-sm font-black text-purple-500/50 text-[3rem] leading-none -mt-4 font-[var(--font-gamer)]">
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