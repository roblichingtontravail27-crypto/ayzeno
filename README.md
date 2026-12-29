# AYZENO — POWER YOUR PLAY

Application web moderne, responsive et prête pour la production dédiée aux deux services principaux d’**AYZENO** :
- **Gaming Top-Up** (Free Fire, eFootball et autres jeux)
- **Accompagnement pour demande de création de carte de débit Meru**

---

## Structure du projet

```text
AYZENO/
├── index.html               # Application SPA complète (4 vues + modales + PWA)
├── manifest.webmanifest     # Manifeste web installable (icône & raccourcis)
├── vercel.json              # Configuration sécurité & en-têtes Vercel
├── .gitignore               # Fichiers exclus de Git
├── assets/
│   └── ayzeno-icon.svg      # Icône vectorielle AYZENO
├── css/
│   ├── tokens.css           # Design System AYZENO (noir, bleu électrique, violet)
│   ├── base.css             # Reset, typographie & accessibilité
│   ├── layout.css           # Header glassmorphism, nav desktop & mobile
│   ├── components.css       # Boutons, cartes, formulaires, toasts
│   ├── home.css             # Page d'accueil (Hero, Services, Étapes, FAQ)
│   ├── topup.css            # Module Gaming Top-Up
│   ├── meru.css             # Module Carte de débit Meru
│   └── account.css          # Espace client, filtres & modales
├── js/
│   ├── supabase-config.js   # Configuration URL + clé publique (anon) Supabase
│   ├── storage.js           # Couche de données localStorage + API/RPC Supabase
│   ├── router.js            # Routage par hash (#home, #topup, #meru, #account)
│   ├── home.js              # Interactions Accueil & FAQ
│   ├── topup.js             # Logique Gaming Top-Up
│   ├── meru.js              # Logique Carte Meru & aperçu interactif
│   ├── views.js             # Espace client, suivi par référence & modales
│   └── app.js               # Initialisation de l'application
└── supabase/
    └── schema.sql           # Script SQL complet (table, RLS, fonction RPC)
```

---

## 1. Configurer Supabase

1. Ouvrez votre projet dans [Supabase](https://supabase.com/dashboard).
2. Allez dans **SQL Editor → New query**, copiez tout le contenu de `supabase/schema.sql` et cliquez sur **Run**.
3. Allez dans **Project Settings → API** et récupérez :
   - **Project URL** (`https://votre-projet.supabase.co`)
   - **anon / public key** (clé publique uniquement)
4. Ouvrez `js/supabase-config.js` et renseignez `SUPABASE_URL` et `SUPABASE_ANON_KEY`.
5. Pour suivre et traiter les demandes : ouvrez **Table Editor → `ayzeno_requests`** dans Supabase. Modifier la colonne `status` (`recue`, `en_cours`, `terminee`, `annulee`) met immédiatement à jour le suivi client par référence sur le site.

> **Sécurité :** n’utilisez **jamais** la clé `service_role` dans `js/supabase-config.js`. Les politiques RLS protègent la confidentialité des clients en empêchant la lecture publique de la table.

---

## 2. Publier sur GitHub

### Option A — Avec Git installé
```powershell
git init
git add .
git commit -m "feat: application web AYZENO v1"
git branch -M main
git remote add origin https://github.com/VOTRE_USERNAME/ayzeno.git
git push -u origin main
```

### Option B — Sans Git (interface web)
Créez un dépôt sur GitHub puis utilisez **Add file → Upload files** et importez tous les fichiers du projet (vous pouvez laisser `AYZENO_app.html` en local si vous le souhaitez).

---

## 3. Déployer sur Vercel

1. Connectez-vous sur [vercel.com](https://vercel.com) → **Add New… → Project**.
2. Importez votre dépôt GitHub **AYZENO**.
3. Laissez **Framework Preset** sur **Other**, **Build Command** vide et **Output Directory** vide.
4. Cliquez sur **Deploy** : `vercel.json` applique automatiquement les en-têtes de sécurité et de cache.
