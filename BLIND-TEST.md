# Blind test à la carte

Dans le [Studio Hôte](/host/dashboard#blind-test), ouvrez **Configurer le blind test**. Choisissez de 2 à 30 morceaux, une difficulté et éventuellement une famille musicale. Lancez le tirage sur l’écran qui diffusera le son. Les téléphones rejoignent la partie par le QR code ou le PIN.

| Difficulté | Réponse attendue | Sélection |
| --- | --- | --- |
| Facile | Artiste ou groupe | Les trois premiers titres retenus par artiste |
| Normal | Titre | Jusqu’à douze titres par artiste, choix du même univers musical en QCM |
| Difficile | Titre | Jusqu’à trente titres par artiste, quatre titres du même artiste en QCM |

Le rang de recherche iTunes France donne une approximation de la notoriété. Le catalogue (~100 artistes) est resserré autour des playlists principales de l’auteur (*bubble gum pop*, *dance*, *soirées - electro*, *Latin & Afro House*, *Roadtrip tranquilou bilou*, *gros festoche*, *Jesus, God & holly stuff*) et de ses incontournables de soirée compatibles, sans les artistes mal notés sur SensCritique. Cinq ambiances sont proposées : **Pop & Bubble Gum**, **Eurodance & Électro soirée**, **Latin & Afro House**, **Rock & Indé** et **FR & Roadtrip**. Le tirage évite de répéter un artiste ou un titre dans la partie. Le navigateur hôte mémorise les 2 000 derniers morceaux tirés pour privilégier les nouveautés. Le bouton **Nouveau tirage** du podium ramène aux réglages précédents.

## Jouer à l’oral

1. Sélectionnez **Oral avec arbitre**. Après le scan, chacun indique son prénom et choisit **Joueur** ou **Arbitre**. Le salon attend exactement un arbitre et au moins un joueur.
2. L’arbitre lance la partie depuis son téléphone. Il garde son écran pour lui, car il voit le titre et l’artiste dès le début de l’extrait.
3. Appuyez sur **Répondre** pour prendre la main. La musique se met en pause et la TV annonce qui peut répondre à voix haute.
4. L’arbitre valide la réponse pour 1 000 points ou la refuse. Après un refus, la musique reprend et les autres joueurs peuvent buzzer. Chaque joueur a un essai par extrait.
5. Si personne ne trouve, l’arbitre peut passer sans attribuer de point. Après la révélation, il lance la piste suivante ou affiche le podium. L’arbitre reste hors classement.

En cas de rechargement, rouvrez la partie sur le même navigateur avec ses cookies. Si la TV bloque la lecture automatique, appuyez sur **Lire l’extrait**. Le rythme est contrôlé par l’arbitre, sans limite de réponse ni Jokers.

## Jouer en QCM

Après cinq secondes d’écoute, les quatre choix apparaissent. La limite de réponse est de 20 ou 30 secondes. L’aperçu musical dure environ 30 secondes au total et peut finir avant la fin du chrono.

- **Quiz** permet à chacun de marquer 1 000 points et jusqu’à 25 points de rapidité.
- **Winner takes all** clôt la manche à la première bonne réponse enregistrée et rapporte 1 000 points de base à son auteur. Une erreur laisse les autres répondre.
- Les [Jokers](./JOKERS.md) sont facultatifs dans les deux QCM. En Winner takes all, chaque joueur garde son 50/50 initial. Le vainqueur obtient un indice pour la manche suivante à la place du ticket supplémentaire.

Tous les tirages ont un podium de partie et restent hors des classements permanents.

## Animer la soirée

Sur la TV, chaque récapitulatif signale les plus grandes remontées et dégringolades. Après le dernier morceau, chacun peut choisir sa célébration sur son téléphone. Le premier peut arroser le deuxième, qui peut dégainer un parapluie ou riposter. Le troisième peut sortir la boule à facettes ou décoller. Les autres peuvent applaudir ou envoyer des cœurs.

L’hôte ou l’arbitre lance le podium quand il le souhaite. Les joueurs sans choix ont une entrée standard. Pendant le podium, les téléphones envoient des bravos, des rires et des cœurs sur la TV. Les choix sont temporaires et disparaissent si la TV est rechargée.

Pour répéter, ajoutez les [bots Casual et Compétitif](./JOKERS.md) dans le salon TV, avec ou sans Jokers. En mode oral, ils buzzent et leur réponse s’écrit à l’écran : un téléphone doit prendre le rôle d’arbitre pour la valider ou la refuser.

## Entretenir le catalogue

Les artistes sont regroupés dans `scripts/blind-artists.json`. La commande `node scripts/blind-catalog.mjs` actualise `src/blind/catalog.json` à partir des métadonnées de recherche iTunes France, à raison d’une recherche toutes les quelques secondes. Elle ne télécharge aucun fichier musical. Relire les changements et exécuter `npm test` avant livraison. Actualiser le catalogue entre les soirées pour préserver les références des parties orales en cours.
