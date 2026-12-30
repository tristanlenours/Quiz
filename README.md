# 🎵 Quiz & Blind Test Perso (Kahoot-like)

Plateforme personnelle de **Quiz interactif & Blind Test musical** en temps réel, propulsée par **Next.js 16 et React 19**, **Supabase Realtime** et **Tailwind CSS**, conçue pour partager la base Supabase et le compte **Railway** de **DraftMaster (LMCDEU)**.

**[Jokers · Règles du quiz et du blind test en live](./JOKERS.md)** — Lancement hors classement, objets, duel et conseils d’animation.

---

## 🧭 Gouvernance Intent-Driven & Journal des Micro-Décisions

Ce dépôt est piloté par les intentions :
- **[`DECISIONS.md`](./DECISIONS.md)** : Registre des intentions de l'auteur (`I01`–`I05`), des micro-décisions adoptées (`D01`–`D09`) et journal chronologique détaillé (ADR).
- **[`CONTEXT.md`](./CONTEXT.md)** : Vocabulaire canonique du domaine (Pack de jeu, Manche, Extrait Audio, Révélation, Écran Hôte, Manette Joueur) et architecture mutualisée avec DraftMaster.
- **[`AGENTS.md`](./AGENTS.md)** & **[`.specify/constitution.md`](./.specify/constitution.md)** : Règles de contribution et invariants non-négociables.

---

## 🚀 Mise en route rapide (Local & Supabase partagé)

### 1. Créer les tables `quiz_*` dans le projet Supabase de DraftMaster
Dans le **SQL Editor** de ton projet Supabase DraftMaster, copie-colle et exécute :
- **[`supabase/schema_shared_draftmaster.sql`](./supabase/schema_shared_draftmaster.sql)**

Puis exécute les fichiers `supabase/migrations/` datés d’octobre 2026 et après, dans l’ordre (le dernier limite les droits de la clé publique, D137).

Toutes les tables sont préfixées par `quiz_` (`quiz_sets`, `quiz_questions`, `quiz_choices`, `quiz_games`, `quiz_participants`, `quiz_answers`, `quiz_game_results`) : **aucune table de DraftMaster n'est modifiée**.

### 2. Lancer le serveur de développement
Le fichier `.env.local` est déjà pré-configuré avec les clés Supabase de DraftMaster :
```bash
npm run dev
```
- **Accès Joueur (Code PIN)** : `http://localhost:3000`
- **Studio Hôte (Création de packs, Recherche iTunes Blind Test, Lancement sur TV)** : `http://localhost:3000/host/dashboard`
*(Connexion avec un compte ayant le droit `quiz`. En secours, adresse vide et `SITE_PASSWORD`, à définir dans `.env.local` et sur Railway, sans valeur par défaut. `SUPABASE_SERVICE_ROLE_KEY` est requise côté serveur pour toute écriture du Studio et de la TV, D137.)*
