import Link from 'next/link'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Règles du mode Jokers · Quiz & Blind Test',
  description:
    'Esprit Mario Kart pour les quiz et blind tests live : Pari, Fusée, Bouclier, 50/50 et bonus du plus rapide (Sablier, Peau de banane, Champi).',
}

const SPRITE_POSITIONS = {
  bet: '0 0',
  attack: '100% 0',
  shield: '0 100%',
  half: '100% 100%',
} as const

function SpriteIcon({ kind }: { kind: keyof typeof SPRITE_POSITIONS }) {
  return (
    <span
      aria-hidden
      className="inline-block w-12 h-12 shrink-0 drop-shadow-lg"
      style={{
        backgroundImage: 'url(/jokers.webp)',
        backgroundSize: '200% 200%',
        backgroundPosition: SPRITE_POSITIONS[kind],
      }}
    />
  )
}

export default function JokersRulesPage() {
  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-950 via-indigo-950 to-slate-950 text-white px-4 py-8 md:py-12">
      <div className="max-w-4xl mx-auto space-y-8">
        <header className="text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-violet-500/20 border border-violet-400/40 text-violet-200 text-xs font-black uppercase tracking-widest">
            🃏 Mode Jokers · Live hors classement
          </div>
          <h1 className="text-3xl sm:text-5xl font-black italic text-amber-300 drop-shadow">
            L’esprit Mario Kart dans vos Quiz &amp; Blind Tests
          </h1>
          <p className="text-slate-300 text-base sm:text-lg max-w-2xl mx-auto">
            La culture générale reste reine, mais entre chaque manche vous
            voyez le thème suivant et pouvez lancer des coups tactiques sur le
            canapé !
          </p>
        </header>

        {/* Déroulé en 4 étapes */}
        <section className="rounded-3xl bg-slate-900/80 border border-white/10 p-5 sm:p-6 space-y-4">
          <h2 className="text-xl font-black text-white">
            🎬 Comment se déroule une partie ?
          </h2>
          <ol className="grid sm:grid-cols-2 gap-3 text-sm sm:text-base text-slate-200">
            <li className="rounded-2xl bg-slate-950/70 border border-white/10 p-4">
              <span className="font-black text-amber-300">1. Manche 1 normale</span>
              <p className="mt-1 text-slate-300">
                Tout le monde démarre avec 1 exemplaire des 4 jokers de base
                (et peut même mettre son <b>selfie</b> en avatar dans le salon !).
              </p>
            </li>
            <li className="rounded-2xl bg-slate-950/70 border border-white/10 p-4">
              <span className="font-black text-emerald-300">
                2. Bonus du plus rapide &amp; thème suivant
              </span>
              <p className="mt-1 text-slate-300">
                À la révélation (sauf après la dernière question), le plus
                rapide des bonnes réponses décroche un <b>bonus aléatoire</b> et
                la TV annonce le prochain thème.
              </p>
            </li>
            <li className="rounded-2xl bg-slate-950/70 border border-white/10 p-4">
              <span className="font-black text-violet-300">
                3. Bouclier à l’aveugle
              </span>
              <p className="mt-1 text-slate-300">
                Tu te sens visé ? Joue ton bouclier ou garde-le pour plus tard.
                Ton choix est définitif. Les attaques restent secrètes.
              </p>
            </li>
            <li className="rounded-2xl bg-slate-950/70 border border-white/10 p-4">
              <span className="font-black text-cyan-300">
                4. Choisis ton joker
              </span>
              <p className="mt-1 text-slate-300">
                Joue ensuite un autre joker ou passe. Quand l’hôte clôt les
                jokers, la manche suivante démarre et tu découvres qui t’a visé.
                Sans choix, tu gardes ton bouclier.
              </p>
            </li>
          </ol>
        </section>

        {/* Les 4 jokers de départ */}
        <section className="space-y-4">
          <h2 className="text-2xl font-black text-white">
            🎒 Les 4 jokers de départ (1 de chaque)
          </h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-amber-950/70 border border-amber-400/35 p-5 flex gap-4 items-start">
              <SpriteIcon kind="bet" />
              <div>
                <h3 className="text-lg font-black text-amber-300">
                  Pari (×1,5 / ×2)
                </h3>
                <p className="text-sm text-slate-200 mt-1">
                  Bonne réponse en <b>2 secondes ou moins</b> après l’apparition
                  des choix : <b>×2</b> (~2 050 pts). Plus tard : <b>×1,5</b>{' '}
                  (~1 530 pts). Erreur ou abstention : <b>−500 pts</b>.
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-rose-950/70 border border-rose-400/35 p-5 flex gap-4 items-start">
              <SpriteIcon kind="attack" />
              <div>
                <h3 className="text-lg font-black text-rose-300">
                  Fusée (Blocage 5 s)
                </h3>
                <p className="text-sm text-slate-200 mt-1">
                  Vise un adversaire (la couronne 👑 désigne le leader) : ses
                  boutons sont bloqués pendant les <b>5 premières secondes</b>{' '}
                  des choix. Idéal pour casser un Pari éclair !
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-violet-950/70 border border-violet-400/35 p-5 flex gap-4 items-start">
              <SpriteIcon kind="half" />
              <div>
                <h3 className="text-lg font-black text-violet-300">
                  50/50 (Rechargeable)
                </h3>
                <p className="text-sm text-slate-200 mt-1">
                  Ton téléphone n’affiche que <b>2 choix</b> (la bonne réponse
                  et un leurre). Si tu es <b>seul à trouver</b> la bonne réponse
                  dans le groupe, tu regagnes +1 ticket (max 2 en réserve).
                </p>
                <p className="text-sm text-violet-200 mt-2">
                  En <b>Winner takes all</b>, tu gardes un seul ticket de départ.
                  La première bonne réponse rapporte 1 000 points avant les effets
                  des Jokers et donne un indice sur la prochaine piste.
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-cyan-950/70 border border-cyan-400/35 p-5 flex gap-4 items-start">
              <SpriteIcon kind="shield" />
              <div>
                <h3 className="text-lg font-black text-cyan-300">
                  Bouclier (Renvoi indépendant)
                </h3>
                <p className="text-sm text-slate-200 mt-1">
                  Utilisable <b>une fois</b>, avant ton autre joker.
                  Il <b>renvoie</b> toutes les attaques
                  reçues (Fusée, Sablier, Peau de banane) à leurs
                  expéditeurs. <b>Si personne ne te vise, ton bouclier est perdu.</b>
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Les 3 bonus du plus rapide */}
        <section className="space-y-4">
          <div>
            <h2 className="text-2xl font-black text-emerald-300">
              🏎️ Les 3 bonus du plus rapide
            </h2>
            <p className="text-sm text-slate-300 mt-1">
              Après chaque manche (sauf la dernière), le joueur le plus rapide
              parmi les bonnes réponses gagne aléatoirement l’un de ces trois
              bonus. <b>Il doit être joué tout de suite</b> sur cet intermanche
              (il n’est pas conservé pour les manches suivantes).
            </p>
          </div>
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-orange-950/70 border border-orange-400/35 p-5 space-y-2">
              <div className="text-3xl">⏱️</div>
              <h3 className="text-lg font-black text-orange-300">
                Sablier (8 s)
              </h3>
              <p className="text-sm text-slate-200">
                Envoie la pression à un adversaire : il n’a que{' '}
                <b>8 secondes</b> après l’apparition des choix pour répondre,
                après quoi ses boutons se verrouillent. Renvoyable au Bouclier !
              </p>
            </div>

            <div className="rounded-2xl bg-yellow-950/70 border border-yellow-400/35 p-5 space-y-2">
              <div className="text-3xl">🍌</div>
              <h3 className="text-lg font-black text-yellow-300">
                Peau de banane
              </h3>
              <p className="text-sm text-slate-200">
                Glisse une peau de banane sous les pieds d’un adversaire : ses
                boutons sont <b>inversés</b> et leurs <b>couleurs mélangées</b>{' '}
                par rapport à la TV. Gare aux clics par réflexe ! Renvoyable au
                Bouclier.
              </p>
            </div>

            <div className="rounded-2xl bg-emerald-950/70 border border-emerald-400/35 p-5 space-y-2">
              <div className="text-3xl">🍄</div>
              <h3 className="text-lg font-black text-emerald-300">
                Champi 2e chance
              </h3>
              <p className="text-sm text-slate-200">
                Bonus perso : si tu cliques une mauvaise réponse, elle s’efface
                et tu as droit à un <b>second essai pour 500 points</b> ! Si tu
                trouves du 1er coup, tu marques tes points normaux.
              </p>
            </div>
          </div>
        </section>

        {/* Cumul & Bouclier */}
        <section className="rounded-3xl bg-slate-900/80 border border-cyan-400/25 p-5 sm:p-6 space-y-3">
          <h2 className="text-xl font-black text-cyan-300">
            ⚖️ Cumul des attaques &amp; Bouclier
          </h2>
          <ul className="grid sm:grid-cols-3 gap-3 text-sm text-slate-200">
            <li className="rounded-2xl bg-slate-950/70 border border-white/10 p-4">
              <span className="font-black text-rose-300">
                Même attaque : pas de cumul
              </span>
              <p className="mt-1 text-slate-300">
                Si plusieurs joueurs envoient la <b>Fusée</b> sur la même cible,
                le blocage reste à <b>5 s</b> (jamais 10 s ni 15 s). Idem pour
                le Sablier (8 s) et la Peau de banane.
              </p>
            </li>
            <li className="rounded-2xl bg-slate-950/70 border border-white/10 p-4">
              <span className="font-black text-amber-300">
                Attaques différentes : cumul possible
              </span>
              <p className="mt-1 text-slate-300">
                Des effets distincts peuvent se cumuler sur une même cible (ex.
                <b> Fusée 5 s + Sablier 8 s</b> = 3 s pour répondre, ou Fusée +
                Peau de banane).
              </p>
            </li>
            <li className="rounded-2xl bg-slate-950/70 border border-white/10 p-4">
              <span className="font-black text-cyan-300">
                Bouclier unique, zéro ricochet
              </span>
              <p className="mt-1 text-slate-300">
                Ton unique Bouclier protège et renvoie <b>toutes</b> les
                attaques reçues sur la manche. Un coup renvoyé ne rebondit pas
                une seconde fois.
              </p>
            </li>
          </ul>
        </section>

        {/* Blind Test & Hors classement */}
        <section className="grid sm:grid-cols-2 gap-4 text-sm text-slate-300">
          <div className="rounded-2xl bg-slate-900/70 border border-white/10 p-4">
            <h3 className="font-black text-white mb-1">🎵 En Blind Test</h3>
            <p>
              La TV diffuse seule la musique ou la vidéo. Les délais (2 s du
              Pari, 5 s de la Fusée, 8 s du Sablier) démarrent{' '}
              <b>à l’apparition des choix</b>, après le temps d’écoute.
            </p>
          </div>
          <div className="rounded-2xl bg-slate-900/70 border border-white/10 p-4">
            <h3 className="font-black text-white mb-1">
              🏆 Hors classement officiel
            </h3>
            <p>
              Le classement live et le podium fonctionnent normalement pour la
              soirée, mais aucune partie Jokers n’entre dans les records des
              packs (sessions temporaires comme le Training).
            </p>
          </div>
        </section>

        <footer className="flex flex-wrap justify-center gap-3 pt-2">
          <Link
            href="/host/dashboard"
            className="px-5 py-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-black text-sm shadow-lg transition"
          >
            🎛️ Retour au Studio Hôte
          </Link>
          <Link
            href="/"
            className="px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-sm transition"
          >
            🏠 Accueil
          </Link>
        </footer>
      </div>
    </main>
  )
}
