# Quiz & Blind Test — Domaine & Contexte Produit

Vocabulaire canonique et cadre architectural du projet de **Quiz & Blind Test personnel** (type Kahoot), conçu pour cohabiter avec **DraftMaster (LMCDEU)** sur la même infrastructure **Supabase + Railway**.

---

## 1. Vision & Intention Globale

Disposer d'une plateforme personnelle, rapide et conviviale de **Quiz interactif et Blind Test musical** pour des soirées entre amis ou en famille :
- **Un écran maître (Hôte)** projeté sur TV / écran partagé qui pilote la partie, affiche le QR code de connexion, diffuse les extraits audio du Blind Test, affiche le compte à rebours et révèle les réponses ainsi que le podium.
- **Des écrans joueurs (Manettes mobiles)** accessibles instantanément via QR code / code PIN sur smartphone, sans création de compte lourde, pour répondre au plus vite.
- **Une infrastructure mutualisée avec DraftMaster** : hébergement applicatif sur **Railway** et base PostgreSQL + Realtime dans le **même projet Supabase** que DraftMaster, ce qui évite la limite du nombre de projets et **maintient la base Supabase active** (anti-pause du plan Free).

---

## 2. Vocabulaire Canonique

**Pack de jeu (`quiz_sets`)** :
Une collection ordonnée de manches/questions pouvant mêler des questions de culture générale (Quiz) et des extraits musicaux (Blind Test).
_Éviter_ : Deck, questionnaire, playlist.

**Manche / Question (`quiz_questions`)** :
Une étape individuelle d'un Pack de jeu, caractérisée par un type (`standard_qcm`, `blind_test_qcm`, ou `blind_test_open`), un intitulé, un média éventuel (`image_url`, `audio_url`, `audio_start_sec`, `audio_duration_sec`), et les métadonnées de révélation (`reveal_title`, `reveal_artist`, `reveal_cover_url`).
_Éviter_ : Slide, carte.

**Extrait Audio** :
Le flux sonore (URL MP3/OGG dans Supabase Storage, aperçu musical externe, etc.) joué par l'Écran Hôte (et optionnellement sur les Manettes Joueurs) pendant la phase d'écoute d'une manche de Blind Test.

**Phase de révélation (`is_answer_revealed`)** :
L'état d'une manche une fois le chronomètre écoulé ou lorsque tous les joueurs ont répondu. En mode Blind Test, c'est uniquement à cet instant que le titre, l'artiste et la pochette de l'œuvre sont affichés à l'écran.

**Session de jeu (`quiz_games`)** :
Une instance d'un Pack de jeu. En **live** (`play_mode = 'live'`), lancée par l'Hôte et identifiée par un code PIN court permettant de rejoindre le Salon d'attente (`lobby`). En **solo** (`play_mode = 'solo'`), créée par un joueur seul depuis un lien.
_Éviter_ : room.

**Blind test à la carte**
Une session live hors classement avec ou sans Jokers, sur un pack temporaire tiré du catalogue musical. En Quiz, tous peuvent marquer. En Winner takes all, la première bonne réponse remporte la manche.

**Culture générale et Défi logique (D141–D143)**
Deux générateurs du Studio pour jouer en direct, hors classement, avec ou sans Jokers. Le premier répartit les questions entre les thèmes choisis à difficulté fixe. Le second augmente la difficulté au fil des manches et explique les solutions. Le podium ramène aux réglages du tirage.

**Œil de lynx (D149)**
Troisième générateur du Studio, en live hors classement. Une **scène** animée passe sur la TV, le rideau tombe, puis trois questions testent ce que chacun a retenu. Les scènes sont dessinées et tirées au sort à chaque partie.
_Éviter_ : mémory, image mystère.

**Partie solo & Écran Solo (`/solo/[setId]`)** :
Partie jouée seule, à distance, depuis un lien protégé par mot de passe. L'Écran Solo est à la fois TV et manette : il diffuse les médias et reçoit les réponses. Seule la première partie solo d'une personne est classée.

**Mode Défi 1v1 (`/defi/[id]`, D151)** :
Duel synchronisé en direct sur deux téléphones, sans TV et sans joker, hors classement. Créé depuis le Studio pour n'importe quel pack Quiz/Blind Test ou générateur à la carte (Blind test, Culture générale, Défi logique), il génère un lien d'invitation personnel sans mot de passe verrouillé à 2 joueurs maximum. Chaque téléphone diffuse les médias et reçoit les réponses comme en solo, avec face-à-face à chaque manche et revanche immédiate.

**Mode training (`quiz_games.is_training`)** :
Partie live ou solo jouée pour s'entraîner ou tester : jamais classée, puis supprimée. Les tests automatisés jouent toujours en training.

**Bots de répétition (D129, D145)**
Deux joueurs facultatifs, Casual et Compétitif, dans tous les modes live hors classement. La TV exécute leurs réponses et leurs actions, en simulation locale. En salon Jokers seulement, le serveur sollicite DeepSeek V4.1 Flash pour les deux profils et signale tout repli sur la simulation locale.

**Célébrations et changements de rang (D130, D131)**
La TV anime les variations du classement à la révélation. Au dernier récapitulatif, les téléphones proposent des figures selon le rang. Au podium, les téléphones deviennent des télécommandes de réactions. Ces événements restent éphémères, sans effet sur la progression de la session.

**Jokers (D115, D116, D139, D140)**
Variante du live en training. Sur le récapitulatif, la TV annonce le prochain thème et chaque joueur décide d’abord à l’aveugle de jouer ou de garder son bouclier, puis choisit son joker ou passe. Les attaques et les renvois se découvrent à la manche suivante. Voir [les règles](./JOKERS.md).

**Tableau des scores (`/scores/[setId]`)** :
Classement d'un pack, parties live et solo confondues, chaque ligne indiquant le mode (🏠 Solo / 🎉 Live) et la date.

**Écran Hôte (`/host`)** :
L'interface grand écran (TV / ordinateur branché au son) qui orchestre la Session de jeu, joue les Extraits Audio et projette le classement.
_Éviter_ : Back-office, admin (réservé à l'éditeur de packs).

**Manette Joueur (`/game/[id]`)** :
L'interface mobile minimaliste du participant, focalisée sur la rapidité de réponse au pouce.

**Score de rapidité** :
Calcul de points récompensant à la fois l'exactitude et la vitesse de réponse par rapport au début effectif de la question ou de l'Extrait Audio (de 0 à 1 000 points par manche).

**Avatar Exclusif (`src/avatars.ts`, `quiz_participants.avatar_id`)** :
Personnage issu du thème associé au pack (par défaut *Love Actually* et ses 15 personnages emblématiques) choisi par un participant dans le Salon d'attente. Dès qu'un personnage est sélectionné dans une Session de jeu, il est verrouillé en temps réel pour les autres participants et accompagne le joueur à tous les étages (salon, bandeau joueur, mini-podium de manche, grand Podium Top 3 final).

**Débrief du Réalisateur & Trophées Spéciaux (`/api/game-analysis`, `/api/solo-analysis`, `src/gemini.ts`)** :
Analyse humoristique de fin de partie générée à partir des statistiques réelles des joueurs (vitesse en % du chrono, précision, séries, remontada, photo-finish), combinant des **Trophées déterministes** (*Lucky Luke du Buzzer*, *Sniper de Downing Street*, *Prix Mr Bean de l'Emballage*, *Sprint Final à Heathrow*) et une **chronique personnalisée** propulsée par **Gemini 4 Hydrogen** (`GEMINI_API_KEY`, `thinkingLevel: 'low'`) avec replis rapides et repli déterministe automatique.

**Downing Street Groove (`/host/groove/[id]`, `/groove/[id]`, `src/groove.ts`)** :
Mini-jeu de soirée (style *Lapins Crétins*) sur le thème *Love Actually* : course de 100 m (60 s max) dans les couloirs du 10 Downing Street projetée sur l'Écran Hôte (TV), avec deux variantes au choix avant de démarrer — **Aux pouces** (alterner GAUCHE / DROITE sur la Manette mobile) ou **Téléphone en poche** (glisser son téléphone écran allumé en poche ou contre la hanche et se déhancher de droite à gauche) — tout en s'arrêtant net dès que la secrétaire ouvre la porte (« 1, 2, 3 Soleil »).

**L'Emballage de trop (`/host/wrap/[id]`, `/wrap/[id]`, `src/wrap.ts`)** :
Second mini-jeu de soirée sur le thème *Love Actually* (scène de Rufus chez Selfridges, *Stop ou Encore* en 5 manches) : la TV affiche le comptoir de Noël où Rufus empile des couches d'emballage de plus en plus extravagantes pendant que la cagnotte grimpe, et chaque joueur appuie sur le gros bouton de son téléphone pour « Prendre le paquet et fuir » avant que Karen ne surgisse au comptoir (sinon 0 pt sur la manche). Zéro spoil du Grand Quiz.

---

## 3. Architecture & Cohabitation Supabase / Railway

**Dernier Buzz (D120 à D123)** est un plateau TV distinct des packs classés. Une manche du plateau regroupe plusieurs questions d’une épreuve. Chaque joueur individuel ou équipe joue sur un téléphone, au buzzer ou en simultané. Les quatre manches s’enchaînent automatiquement, sans élimination.

```text
[TV / PC : Écran Hôte]          [Smartphones : Manettes Joueurs]
         |                                     |
         +------------------+------------------+
                            |
                            v
         [Application Next.js / React sur Railway]
                            |
                            v
         [Projet Supabase partagé avec DraftMaster]
           |-- Tables DraftMaster : magiciens_profiles, draft_records, tournaments...
           |-- Tables Quiz        : quiz_sets, quiz_questions, quiz_choices,
           |                        quiz_games, quiz_participants, quiz_answers
           |-- Vue Quiz           : quiz_game_results
           |-- Supabase Realtime  : synchronisation live des états de manche et réponses
           |-- Supabase Storage   : bucket public/signé pour extraits audio & images
```

### Invariants de cohabitation :
1. **Isolation par préfixe `quiz_`** : Toutes les tables, vues et fonctions SQL créées pour ce projet portent le préfixe `quiz_` afin de ne jamais entrer en collision avec les tables de DraftMaster et de rester immédiatement identifiables dans Supabase Studio.
2. **Maintien d'activité (Keep-Alive)** : L'utilisation croisée de DraftMaster et du Quiz sur la même base Supabase génère du trafic PostgreSQL régulier empêchant la mise en veille automatique du projet Supabase.
