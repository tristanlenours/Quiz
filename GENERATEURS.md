# Culture générale, Défi logique et Œil de lynx

Dans le Studio, les générateurs se trouvent sous le blind test. Ouvrir **Configurer le quiz**, **Configurer le défi** ou **Configurer le jeu**, choisir la durée et les Jokers, puis lancer le salon. Les joueurs rejoignent la partie avec le QR code ou le PIN.

## Culture générale

Choisir **Facile** ou **Difficile**. Les six thèmes sont cochés au départ. Pour une soirée à thème, utiliser **Tout désélectionner**, puis choisir les matières à garder.

Chaque niveau propose 12 questions par thème. Un thème permet donc de jouer jusqu’à 12 manches, deux jusqu’à 24 et trois ou plus jusqu’à 30. Le tirage fait le tour des thèmes dans un ordre aléatoire avant de recommencer. Avec quatre thèmes et dix questions, chacun apparaît deux ou trois fois.

## Défi logique

De 2 à 30 énigmes, sans élimination. La partie commence au premier palier et finit au cinquième. Les paliers indiquent une difficulté estimée. Aucune statistique de réussite du public n’est supposée. La solution est expliquée au récapitulatif sur la TV et le téléphone.

La banque propose six mécanismes par palier. Plusieurs font varier leurs données à chaque tirage. Un même mécanisme ne revient jamais deux fois dans une partie.

## Œil de lynx

Une scène animée passe à la télé, le rideau tombe, et trois questions arrivent : 🐣 une évidente, 🦊 une moyenne, 🦉 un détail du fond. Compter environ deux minutes par scène.

| Niveau | Personnages | Temps pour regarder |
| :--- | :--- | :--- |
| Tranquille | 4 | 15 s |
| Coriace | 6 | 9 s |

De 1 à 6 scènes, chacune dans un lieu différent : marché de Noël, plage, salon, forêt, Lune, boum. Tout est tiré au sort, y compris pour la personne qui organise. Chaque réponse porte un pictogramme pour les enfants qui lisent peu. Pendant la scène, les téléphones renvoient vers la télé. La scène entière ne réapparaît qu'après sa troisième question. Le son de la scène est joué par la TV.

## Règles communes

Après la scène éventuelle, les joueurs ont 5 secondes de lecture avant de voir les quatre choix, puis 20 ou 30 secondes pour répondre. Le barème live s’applique, avec 1 000 points par bonne réponse et jusqu’à 25 points de rapidité avant les éventuels [Jokers](./JOKERS.md). Le podium concerne la partie en cours. **Nouveau tirage** ramène aux réglages de ce générateur.

Le navigateur hôte conserve les préférences et les identifiants des dernières questions. La priorité va aux questions inédites dans chaque thème ou palier, puis aux plus anciennes. En navigation privée, cet historique peut disparaître. Les tirages sont temporaires et ne figurent ni dans les packs à éditer ni dans le classement permanent.

## Références de la banque

Les formulations et les distracteurs sont propres au jeu. Les sources ci-dessous servent à contrôler les faits de [la banque de culture générale](./src/app/api/quiz-mix/culture.ts). Les calculs et les [énigmes](./src/app/api/quiz-mix/logic.ts) se résolvent à partir de leur énoncé.

- **Histoire** — [Repères de l’histoire de France](https://www.superprof.fr/ressources/histoire/histoire-4eme/chronologie-francaise-historique.html), [frise du dossier pédagogique de Montpoupon](https://www.montpoupon.com/wp-content/uploads/2018/02/Dossier-pe%CC%81dagogique-Cycle-3-.pdf#page=3), [élection de 1848](https://www.assemblee-nationale.fr/dyn/histoire-et-patrimoine/deuxieme-republique/election-presidentielle-et-victoire-de-louis-napoleon-bonaparte), [loi de 1905](https://www.assemblee-nationale.fr/dyn/histoire/separation-des-eglises-et-de-l-etat), [vote des Françaises](https://www.vie-publique.fr/fiches/23925-grandes-etapes-de-la-conquete-du-droit-de-vote-des-femmes), [appel du 18 juin](https://www.cheminsdememoire.gouv.fr/fr/la-ligne-de-demarcation-0) et [opération Overlord](https://www.cheminsdememoire.gouv.fr/fr/revue/1944-operation-overlord). À l’international, [déclaration d’indépendance](https://www.archives.gov/milestone-documents/declaration-of-independence), [traité de Versailles](https://www.larousse.fr/encyclopedie/divers/trait%C3%A9_de_Versailles/148669) et [chute du mur de Berlin](https://www.vie-publique.fr/files/rapport/pdf/297583.pdf#page=50).
- **Géographie** — [Capitales du monde](https://fr.wikipedia.org/wiki/Liste_des_capitales_du_monde), [capitales et fleuves en Europe](https://connaissance.org/geographie/capitales-europeennes/), [relief](https://www.larousse.fr/encyclopedie/divers/relief/87042), [Andes](https://www.larousse.fr/encyclopedie/mont/Andes/105382), [Kilimandjaro](https://www.larousse.fr/encyclopedie/mont/Kilimandjaro/127482), [Pacifique](https://www.larousse.fr/encyclopedie/divers/oc%C3%A9an_Pacifique/136718) et [Gibraltar](https://www.larousse.fr/dictionnaires/college/d%C3%A9troit_de_Gibraltar/18158).
- **Sciences** — [Tableau périodique du CEA](https://www.cea.fr/multimedia/Documents/infographies/archive/affiche_infographie_cea_tableau_elements.pdf), [planètes](https://science.nasa.gov/solar-system/planets/), [Soleil](https://science.nasa.gov/sun/facts/), [Vénus](https://science.nasa.gov/venus/venus-facts/), [Saturne](https://science.nasa.gov/saturn/facts/), [Phobos](https://science.nasa.gov/mars/moons/phobos/) et [Hubble](https://science.nasa.gov/mission/hubble/). Pour le vivant, [hémoglobine](https://www.inserm.fr/c-est-quoi/bon-sang-mais-cest-bien-sur-cest-quoi-lhemoglobine/), [photosynthèse](https://planet-vie.ens.fr/thematiques/manipulations-en-svt/la-photosynthese-generalites), [chiroptères](https://www.larousse.fr/dictionnaires/college/chiropt%C3%A8re/7738) et [ornithorynque](https://www.larousse.fr/dictionnaires/junior/ornithorynque/13007).
- **Sport** — [Villes hôtes du CIO](https://gstatic.olympics.com/s3/mc2026/documents/Education%20Programme/OVEP/French%20Toolkit/OVEP-Fundamentals-2023-French%20%281%29.pdf#page=38), [Rio 2016](https://www.olympics.com/ioc/news/rio-2016-sets-records-on-the-field-of-play-and-online), [Teddy Riner](https://www.olympics.com/ioc/news/teddy-riner-judo-weight-defeats-medals-paris-2024), [décathlon](https://worldathletics.org/disciplines/combinedevents/decathlon), palmarès du [football](https://www.lequipe.fr/Football/coupe-du-monde/page-palmares-equipes/par-annee) et du [rugby](https://www.world.rugby/news/617532/tournament-history?lang=fr), profils Roland-Garros de [Nadal](https://www.rolandgarros.com/fr-fr/players/7792-r.nadal), [Federer](https://www.rolandgarros.com/fr-fr/players/2508-r.federer/) et [Świątek](https://www.rolandgarros.com/fr-fr/players/40613-i.swiatek/).
- **Littérature** — [Liste des ouvrages du Secrétariat d’État suisse à la formation](https://www.sbfi.admin.ch/dam/fr/sd-web/ELIzrG7GrlSM/EBMP_Liste%20literarischer%20Werke_f.pdf#page=4), [auteurs, personnages et chronologie](https://preparation-concours-dgfip.fr/culture-litteraire-auteurs-oeuvres/) et [Jules Verne dans Gallica](https://gallica.bnf.fr/selections/fr/html/le-tour-du-monde-en-80-jours-en-feuilleton).
