import type { Factory, Puzzle } from './draw'

const pick = <T>(...items: T[]) => items[Math.floor(Math.random() * items.length)]

function numberPuzzle(question: string, answer: number, explanation: string, offsets: [number, number, number] = [-1, 1, 2]): Puzzle {
  const [b, c, d] = offsets.map(n => String(answer + n))
  return [question, String(answer), b, c, d, explanation]
}

// Un tirage utilise chaque mécanisme au plus une fois, même si ses paramètres changent.
export const puzzles: Factory[][] = [
  [
    () => {
      const word = pick('BANANE', 'PAPAYE', 'SALAMANDRE', 'ANANAS')
      const count = word.split('A').length - 1
      return numberPuzzle('Combien de A voyez-vous dans « ' + word + ' » ?', count,
        word.replaceAll('A', '[A]') + ' contient ' + count + ' fois la lettre A.')
    },
    () => {
      const n = pick(3, 4, 5, 6)
      return numberPuzzle('Vous doublez la personne classée ' + n + 'e. Quelle place occupez-vous maintenant ?', n,
        'Vous prenez sa place. Les ' + (n - 1) + ' personnes devant elle y restent.', [-2, -1, 1])
    },
    () => {
      const word = pick('ROSE', 'LION', 'PORT', 'LUNE')
      const [a, b, c, d] = word.split('')
      return ['Lisez « ' + word + ' » de droite à gauche. Quel mot obtenez-vous ?',
        d+c+b+a, d+b+c+a, c+d+b+a, d+c+a+b, 'En partant de la fin, on lit ' + [d,c,b,a].join(' · ') + '.']
    },
    () => {
      const n = pick(7, 8, 9, 10)
      const directions = ['Haut', 'Droite', 'Bas', 'Gauche']
      const i = (n-1)%4
      return ['Un robot répète « haut, droite, bas, gauche ». Quelle est sa direction au mouvement ' + n + ' ?',
        directions[i], directions[(i+1)%4], directions[(i+2)%4], directions[(i+3)%4],
        'Le cycle recommence tous les quatre mouvements. Le mouvement ' + n + ' correspond au numéro ' + (i+1) + ' du cycle.']
    },
    () => {
      const total = pick(7, 9, 11)
      const taken = pick(2, 3)
      return ['Sur ' + total + ' jetons, vous en prenez ' + taken + '. Combien en avez-vous pris ?',
        String(taken), String(total - taken), String(total), String(total + taken),
        'On demande le nombre pris (' + taken + '), pas le nombre restant sur la table (' + (total - taken) + ').']
    },
    () => ['Dans « QUEL MOT EST AU MILIEU », quel mot occupe la place centrale ?',
      'EST', 'MOT', 'AU', 'MILIEU', 'Il y a cinq mots. EST est le troisième, avec deux mots de chaque côté.'],
  ],
  [
    () => {
      const n = pick(4, 5, 6, 7)
      return numberPuzzle('Une bougie brûle en 30 min. On en allume ' + n + ' identiques en même temps. Combien de minutes avant leur extinction ?',
        30, 'Les bougies brûlent en parallèle. Chacune dure les mêmes 30 minutes.', [-15, 30, 30 * (n - 1)])
    },
    () => {
      const n = pick(5, 7, 8, 9)
      return numberPuzzle('Sur un banc, Lila est ' + n + 'e en comptant de chaque extrémité. Combien de personnes sont assises ?',
        2*n - 1, (n-1) + ' à gauche, Lila, puis ' + (n-1) + ' à droite. On ne la compte qu’une fois.')
    },
    () => {
      const word = pick('LAPIN', 'TIGRE', 'PIANO')
      const [a,b,c,d,e] = word.split('')
      return ['Quelle suite utilise exactement toutes les lettres de ' + word + ' une fois ?',
        b+d+e+a+c, d+b+d+a+c, b+e+c+e+a, c+d+a+b+a, 'Seule la suite ' + (b+d+e+a+c) + ' ne répète aucune lettre.']
    },
    () => {
      const n = pick(5, 7, 9)
      return numberPuzzle('Une corde est coupée en ' + n + ' morceaux. Combien de coupes, sans plier ni superposer ?',
        n - 1, 'On part d’un morceau. Chaque coupe ajoute un seul morceau.')
    },
    () => ['Hier, Tom a dit « demain, je pars ». Quel jour comptait-il partir, vu d’aujourd’hui ?',
      'Aujourd’hui', 'Hier', 'Demain', 'Après-demain', 'Le lendemain d’hier, c’est aujourd’hui.'],
    () => ['Mina est plus grande que Lou. Noé est plus petit que Lou. Zoé dépasse Mina. Qui est deuxième en taille, du plus grand au plus petit ?',
      'Mina', 'Lou', 'Zoé', 'Noé', 'Du plus grand au plus petit, on obtient Zoé, Mina, Lou, Noé.'],
  ],
  [
    () => {
      const n = pick(4, 5, 6)
      return numberPuzzle('Il faut ' + n + ' secondes pour sonner ' + (n+1) + ' coups réguliers, du premier au dernier. Et pour ' + (2*n) + ' coups, en secondes ?',
        2*n-1, 'Les ' + (n+1) + ' coups délimitent ' + n + ' intervalles de 1 s. Il faut un intervalle de moins que de coups.')
    },
    () => {
      const n = pick(3, 4, 5)
      return numberPuzzle('À la maison, ' + n + ' sœurs ont chacune les deux mêmes frères. Il n’y a pas d’autre enfant. Combien d’enfants en tout ?',
        n+2, 'Les deux frères sont communs aux ' + n + ' sœurs. On les ajoute une seule fois.', [-1, n-2, 2*n-2])
    },
    () => {
      const day = pick(12, 16, 20, 24)
      return numberPuzzle('Une tache double de surface chaque jour. Elle couvre le mur entier au jour ' + day + '. À quel jour couvrait-elle un quart du mur ?',
        day-2, 'En remontant le temps, la moitié au jour ' + (day-1) + ', puis le quart au jour ' + (day-2) + '.', [1, 2-day/2, -2])
    },
    () => ['Chaque lettre vaut un chiffre. Si MIEL donne 3142 et LIME donne 2134, que donne MILLE ?',
      '31224', '31442', '32114', '31242', 'M vaut 3, I vaut 1, L vaut 2 et E vaut 4. Les deux L donnent donc 22.'],
    () => {
      const n = pick(3, 4, 5, 6)
      return numberPuzzle('On pioche des chaussettes de ' + n + ' couleurs à l’aveugle. Combien au minimum pour garantir deux de même couleur ?',
        n+1, 'Au pire, les ' + n + ' premières sont toutes différentes. La suivante répète forcément une couleur.', [-1, 1, n-1])
    },
    () => ['Retirez la première lettre de chaque suite. Laquelle se lit alors dans les deux sens ?',
      'CRADAR', 'RADARS', 'REVERS', 'MIRAGE', 'Sans le C, il reste RADAR. Les autres donnent ADARS, EVERS et IRAGE.'],
  ],
  [
    () => {
      const n = pick(5, 6, 7, 8)
      const pairs = n*(n-1)/2
      return numberPuzzle(n + ' invités trinquent chacun une fois avec chaque autre invité. Combien de chocs de verres ?',
        pairs, 'Chaque invité trinque ' + (n-1) + ' fois. On divise ' + n*(n-1) + ' par deux pour ne compter chaque paire qu’une fois.', [-n+1, n, pairs])
    },
    () => {
      const n = pick(4, 5, 6)
      return numberPuzzle('Un livre coûte ' + n + ' € de plus qu’un stylo. Ensemble, ils coûtent ' + (n+4) + ' €. Quel est le prix du stylo en euros ?',
        2, 'En retirant les ' + n + ' € de différence, il reste 4 € pour deux fois le prix du stylo.')
    },
    () => {
      const n = pick(12, 15, 18)
      return numberPuzzle('Un escargot grimpe de 4 m le jour et glisse de 1 m la nuit. Quel jour atteint-il le sommet à ' + (n+1) + ' m ?',
        n/3, 'Après ' + (n/3-1) + ' nuits, il est à ' + (n-3) + ' m. Il arrive en haut le jour suivant, avant de glisser.')
    },
    () => ['Un coffre est dans A, B ou C. Une seule inscription est vraie. A dit « Ici ». B dit « Pas ici ». C dit « Pas dans A ». Où est le coffre ?',
      'B', 'A', 'C', 'Impossible à savoir', 'A et C disent le contraire. Une des deux est vraie, donc B ment. Le coffre est dans B.'],
    () => {
      const d = pick(2, 3, 4, 5)
      return numberPuzzle('Combien de fois écrit-on le chiffre ' + d + ' en numérotant les pages de 1 à 99 ?',
        20, 'Dix fois aux unités et dix fois aux dizaines. La page ' + d + d + ' compte deux fois.', [-10, -1, 1])
    },
    () => ['On plie une feuille en deux, en hauteur puis en largeur. On la perce hors des plis. Combien de trous et de plis une fois dépliée ?',
      '4 trous et 2 plis', '2 trous et 2 plis', '4 trous et 4 plis', '8 trous et 2 plis', 'Chaque épaisseur reçoit un trou. Les deux pliages tracent une ligne horizontale et une verticale.'],
  ],
  [
    () => {
      const legs = pick(26, 28, 32, 34)
      return numberPuzzle('Dix animaux, poules à deux pattes et lapins à quatre pattes, totalisent ' + legs + ' pattes. Si deux lapins sortent, combien de poules restent ?',
        (40-legs)/2, 'Dix lapins auraient 40 pattes. Chaque poule en retire deux. Le départ des lapins ne change pas le nombre de poules.')
    },
    () => ['Dans une file de quatre, Ada est avant Ben mais après Cy. Dan est juste après Ben. Qui est troisième ?',
      'Ben', 'Ada', 'Cy', 'Dan', 'Cy précède Ada, puis viennent Ben et Dan. Ben est donc troisième.'],
    () => {
      const age = pick(4, 5, 6, 7)
      return numberPuzzle('Dans ' + age + ' ans, Ana aura deux fois l’âge de Jo. Aujourd’hui elle a trois fois son âge. Quel âge a Ana aujourd’hui ?',
        3*age, 'Jo a ' + age + ' ans et Ana ' + 3*age + '. Dans ' + age + ' ans, ils auront ' + 2*age + ' et ' + 4*age + ' ans.', [-2*age, -age, age])
    },
    () => {
      const n = pick(3, 4, 5)
      return numberPuzzle('On peint les six faces d’un cube puis on le découpe en ' + n + ' × ' + n + ' × ' + n + ' petits cubes. Combien ont exactement deux faces peintes ?',
        12*(n-2), 'Il faut être sur une arête, hors des coins. Il y a 12 arêtes et ' + (n-2) + ' cube(s) à compter par arête.', [-4, 6, 12])
    },
    () => ['Trois chiffres de somme 13. Le premier vaut le double du dernier et dépasse le deuxième de 2. Quel est le code ?',
      '643', '652', '634', '823', 'Le dernier chiffre vaut 3. Son double donne 6 et on retire 2 pour obtenir 4 au milieu. La somme vaut bien 13.'],
    () => ['Cartes lettre au recto, nombre au verso. On voit A, K, 4 et 7. Que retourner au minimum pour vérifier « toute voyelle a un nombre pair au dos » ?',
      'A et 7', 'A et 4', 'A seulement', 'Les quatre', 'Vérifiez que A cache un nombre pair et que 7 ne cache pas de voyelle. La règle ne dit rien sur le dos de K ou de 4.'],
  ],
]
