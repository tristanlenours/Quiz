# Jokers · Quiz et blind test en live

<img src="./public/jokers.webp" width="240" alt="Éclair du pari, fusée d’attaque, bouclier et ticket 50/50">

Page web dédiée aux règles : **`/jokers`** (accessible depuis le Studio Hôte et le Salon TV).

## Répéter avec des bots

Dans le Studio, lancez une partie **Jokers**. Sur la TV, ajoutez ou retirez **Casual** et **Compétitif** avant de démarrer. Les deux peuvent jouer seuls ou avec des humains. La TV reste ouverte et l’hôte clôt les Jokers comme d’habitude. Aucun score n’entre dans les records. Les deux bots existent aussi dans les autres modes live lancés en training, dans Dernier Buzz et dans les deux mini-jeux, en simulation locale (D145).

Casual hésite et privilégie les aides. Compétitif répond plus vite et vise le leader. Ils peuvent se tromper, utiliser leur stock de Jokers, subir des attaques et jouer leur bouclier à l’aveugle. Le badge TV indique **DeepSeek V4.1** ou **Simulation locale** si le modèle est indisponible. Une demande par manche contient le texte et les quatre propositions. La reconnaissance des médias est simulée.

Le serveur utilise `DEEPSEEK_API_KEY` ou, via OpenRouter, `OPENROUTER_PREMIUM_API_KEY` puis `OPENROUTER_API_KEY` selon les clés présentes. Le test `npx playwright test tests/e2e/blind-bots.spec.ts` peut déclencher deux appels facturés si une clé est configurée.

## À lire à voix haute avant de commencer

> La première manche se joue normalement. Ensuite, regardez le thème annoncé sur la TV. À chaque manche (sauf la dernière), le plus rapide des bonnes réponses gagne aléatoirement un bonus **à jouer tout de suite** (non conservable) : **Sablier**, **Peau de banane** ou **Champi**. Sur votre téléphone, vous pouvez miser sur votre réponse, attaquer un adversaire, utiliser un 50/50, croquer un Champi ou passer. La couronne montre qui est en tête. Vous vous sentez visé ? Jouez votre unique bouclier à l’aveugle, avant de choisir un autre joker. Si personne ne vous attaque, il est perdu ! Un joueur de la moitié basse recevra l’unique Onde de choc (+500 pts bonus) dans le dernier tiers. Si vous êtes seul à trouver la bonne réponse, vous gagnez un 50/50 !

## Piloter la soirée

Dans **Blind test à la carte**, le mode Quiz conserve les règles ci-dessus. En **Winner takes all**, la première bonne réponse clôt la manche et rapporte 1 000 points avant les effets des Jokers. Un pari perdu ou sans réponse coûte 500 points. Chacun a un seul ticket 50/50. Le gagnant reçoit un indice sur la prochaine piste à la place du ticket supplémentaire.

1. Dans le **Studio Hôte**, choisissez le pack puis **🃏 Jokers · hors classement** (le bouton **📖 Règles Jokers** ouvre `/jokers`). Les joueurs rejoignent le Salon par PIN ou QR code — avec un avatar de l’univers ou leur propre **📸 selfie**. Le mode est réservé au live.
2. Faites jouer la première question. À la révélation, la TV affiche le classement, le bonus remporté par le plus rapide et un indice sur la manche suivante. Les joueurs qui ont encore leur bouclier choisissent d’abord **Jouer mon bouclier** ou **Le garder**. Ce choix est définitif. Chacun peut ensuite jouer un autre joker ou passer.
3. Surveillez le nombre de joueurs prêts sur la TV. Les choix restent secrets. Cliquez sur **Clore les jokers** quand le groupe est prêt. Si plus personne n’a de joker en réserve, l’étape joker est passée automatiquement.
4. La clôture lance directement la manche suivante. Sans décision, le bouclier est conservé. S’il a été joué, il reste engagé même sans autre joker. Chaque téléphone révèle alors les attaques reçues et les renvois.
5. Le dernier récapitulatif ne distribue aucun bonus et mène directement au podium. **Rejouer ce Pack** redonne à chacun son stock initial.

## Les quatre jokers de départ

| Objet | Effet sur la prochaine manche |
| --- | --- |
| ⚡ **Pari** | Bonne réponse en 2 secondes ou moins après l’apparition des choix, **×2** (~2 050 pts). Plus tard, **×1,5** (~1 530 pts). Erreur ou abstention, **−500 points**. |
| 🚀 **Fusée** | Sélectionnez un adversaire puis touchez **Bloquer 3 s**. Ses boutons sont visibles mais inactifs pendant les trois premières secondes. Le chrono commun continue. Plusieurs attaques ne prolongent jamais ce blocage. |
| 🛡️ **Bouclier** | Touchez **Jouer mon bouclier** sans savoir si vous êtes ciblé (Fusée, Sablier, Peau de banane ou Onde). Il est consommé même à vide. Chaque attaquant subit sa propre attaque en retour. Le bouclier est indépendant : utilisable une seule fois par partie, en plus du joker principal. Un renvoi ne peut pas rebondir de nouveau. |
| 🎟️ **50/50** | Votre téléphone garde la bonne réponse et une mauvaise, avec leurs couleurs habituelles. La TV et les autres téléphones conservent leurs choix. |

**Seul à trouver ?** À partir de deux joueurs, une seule bonne réponse dans le groupe rapporte un ticket 50/50 supplémentaire à son auteur, utilisable dès ce récapitulatif. Maximum deux tickets en réserve.

## Les trois bonus du plus rapide

La première bonne réponse enregistrée par la base gagne, même à score égal. Les multiplicateurs et le 50/50 ne changent pas cet ordre. Sans bonne réponse ou à la dernière manche, aucun bonus spécial.

À la fin de chaque manche (sauf la dernière), le joueur le plus rapide parmi les bonnes réponses reçoit aléatoirement l’un de ces trois bonus **à jouer tout de suite** sur cet intermanche (non conservé pour les manches suivantes) :

| Bonus | Effet sur la prochaine manche |
| --- | --- |
| ⏱️ **Sablier** | Vise un adversaire : il n’a que **8 secondes** après l’apparition des choix pour répondre, puis ses boutons se verrouillent. Renvoyable au Bouclier. |
| 🍌 **Peau de banane** | Vise un adversaire : ses boutons sont **inversés** et leurs **couleurs mélangées** par rapport à la TV. Renvoyable au Bouclier. |
| 🍄 **Champi 2e chance** | Bonus personnel : si votre premier clic est faux, le bouton s’efface et vous avez droit à un **second essai pour 500 points**. Si vous trouvez du premier coup, vous marquez vos points normaux. |

## Le butin du dernier tiers

<img src="./public/onde.webp" width="112" alt="Onde de choc verte">

**Une seule Onde de choc par partie** dès deux joueurs et deux manches. Après la 3ᵉ question sur 5, la 8ᵉ sur 12 ou la 13ᵉ sur 20, la TV annonce le bénéficiaire tiré au sort dans la moitié basse du classement.

Le bénéficiaire peut jouer l’onde immédiatement ou la garder pour une manche ultérieure, même s’il remonte en tête. Elle bloque **tous ses adversaires pendant 3 secondes** (sauf ceux qui ont joué leur bouclier) **et** lui offre un **Boost Étoile de +500 points** s’il donne la bonne réponse.

## En blind test

L’indice peut annoncer une époque, un style ou une scène. La TV diffuse seule l’extrait. Les délais (2 s du pari, 3 s de la fusée/onde, 8 s du sablier) commencent **quand les choix apparaissent**, après le temps de lecture ou d’écoute.

## Où vont les scores ?

Le classement de la soirée et le podium restent visibles pendant la partie. Aucun résultat n’entre dans les records du pack. Comme en Training, la session et ses réponses sont temporaires. Le Studio nettoie les sessions de plus de 24 heures à son ouverture.
