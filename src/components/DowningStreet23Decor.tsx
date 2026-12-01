/**
 * Décor « 23 Downing Street » pour le Salon TV Love Actually (D98) :
 * clin d'œil au n° 23 de l'auteur et au 10 Downing Street du Premier ministre.
 * Dessins SVG originaux, purement décoratifs (aria-hidden), positions déterministes.
 */

/** La porte noire laquée londonienne portant le n° 23, sa couronne de Noël et sa lanterne. */
export function DowningStreet23Door({
  className = '',
}: {
  className?: string
}) {
  return (
    <svg
      viewBox="0 0 150 205"
      className={className}
      aria-hidden="true"
      data-testid="lobby-23-downing-door"
    >
      <defs>
        <radialGradient id="ds23-lantern-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fef08a" stopOpacity="0.9" />
          <stop offset="50%" stopColor="#f59e0b" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="ds23-fanlight" cx="50%" cy="90%" r="75%">
          <stop offset="0%" stopColor="#fef3c7" />
          <stop offset="65%" stopColor="#fbbf24" />
          <stop offset="100%" stopColor="#b45309" />
        </radialGradient>
        <linearGradient id="ds23-door-gloss" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1e293b" />
          <stop offset="35%" stopColor="#0b0f19" />
          <stop offset="100%" stopColor="#020617" />
        </linearGradient>
        <linearGradient id="ds23-brass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="50%" stopColor="#d97706" />
          <stop offset="100%" stopColor="#fef08a" />
        </linearGradient>
      </defs>

      {/* Façade en briques londoniennes sombres */}
      <rect x="6" y="18" width="138" height="176" rx="6" fill="#27211f" stroke="#443833" strokeWidth="1.5" />
      {/* Lignes de briques subtiles */}
      <g stroke="#1b1614" strokeWidth="1" opacity="0.55">
        <line x1="8" y1="36" x2="142" y2="36" />
        <line x1="8" y1="54" x2="142" y2="54" />
        <line x1="8" y1="72" x2="142" y2="72" />
        <line x1="8" y1="90" x2="142" y2="90" />
        <line x1="8" y1="108" x2="142" y2="108" />
        <line x1="8" y1="126" x2="142" y2="126" />
        <line x1="8" y1="144" x2="142" y2="144" />
        <line x1="8" y1="162" x2="142" y2="162" />
        <line x1="8" y1="180" x2="142" y2="180" />
      </g>

      {/* Halo de la lanterne victorienne */}
      <circle cx="75" cy="24" r="30" fill="url(#ds23-lantern-glow)" className="groove-twinkle" />

      {/* Encadrement en pierre blanche géorgienne */}
      <path d="M26 194 L26 62 A49 46 0 0 1 124 62 L124 194 Z" fill="#e7e5e4" />
      <path d="M31 194 L31 64 A44 41 0 0 1 119 64 L119 194 Z" fill="#d6d3d1" />

      {/* Neige sur l'arche en pierre */}
      <path
        d="M27 56 A49 46 0 0 1 123 56 Q112 48 100 50 Q88 38 75 39 Q62 38 50 50 Q38 48 27 56 Z"
        fill="#f8fafc"
        opacity="0.92"
      />

      {/* Imposte demi-lune illuminée (chaleur du salon) */}
      <path d="M36 68 A39 34 0 0 1 114 68 Z" fill="url(#ds23-fanlight)" />
      {/* Croisillons géorgiens de l'imposte */}
      <g stroke="#f8fafc" strokeWidth="1.6" fill="none">
        <path d="M36 68 A39 34 0 0 1 114 68" />
        <line x1="36" y1="68" x2="114" y2="68" />
        <line x1="75" y1="68" x2="75" y2="34" />
        <line x1="75" y1="68" x2="48" y2="44" />
        <line x1="75" y1="68" x2="102" y2="44" />
        <path d="M55 68 A20 17 0 0 1 95 68" />
      </g>

      {/* Lanterne victorienne au sommet */}
      <rect x="72" y="6" width="6" height="6" rx="1" fill="#1e293b" />
      <polygon points="66,14 84,14 81,28 69,28" fill="#fef3c7" stroke="#0f172a" strokeWidth="1.6" />
      <polygon points="64,14 75,7 86,14" fill="#0f172a" />
      <rect x="70" y="28" width="10" height="3" rx="1" fill="#0f172a" />

      {/* Vantail de la célèbre porte noire brillante */}
      <rect x="36" y="70" width="78" height="124" fill="url(#ds23-door-gloss)" stroke="#334155" strokeWidth="1.2" />

      {/* Moulures classiques 6 panneaux */}
      <g fill="none" stroke="#1e293b" strokeWidth="1.5">
        <rect x="43" y="78" width="28" height="32" rx="1.5" />
        <rect x="79" y="78" width="28" height="32" rx="1.5" />
        <rect x="43" y="116" width="28" height="30" rx="1.5" />
        <rect x="79" y="116" width="28" height="30" rx="1.5" />
        <rect x="43" y="152" width="28" height="34" rx="1.5" />
        <rect x="79" y="152" width="28" height="34" rx="1.5" />
      </g>

      {/* Grand numéro « 23 » blanc typographie Downing Street */}
      <text
        x="75"
        y="99"
        textAnchor="middle"
        fill="#ffffff"
        fontFamily="Georgia, 'Times New Roman', serif"
        fontWeight="700"
        fontSize="26"
        letterSpacing="1"
      >
        23
      </text>

      {/* Couronne de Noël en sapin, baies de houx et nœud rouge */}
      <g transform="translate(75 128)">
        <circle r="15" fill="none" stroke="#14532d" strokeWidth="6.5" />
        <circle r="15" fill="none" stroke="#15803d" strokeWidth="4" strokeDasharray="5 3" />
        {/* Baies rouges & petites lumières dorées */}
        <circle cx="-13" cy="-6" r="2" fill="#ef4444" />
        <circle cx="13" cy="-5" r="2" fill="#ef4444" />
        <circle cx="-11" cy="10" r="2" fill="#fbbf24" className="groove-twinkle" />
        <circle cx="11" cy="10" r="2" fill="#fbbf24" className="groove-twinkle" />
        <circle cx="0" cy="-15" r="2" fill="#ef4444" />
        {/* Nœud ruban rouge au bas de la couronne */}
        <polygon points="0,12 -8,18 -4,10" fill="#dc2626" />
        <polygon points="0,12 8,18 4,10" fill="#dc2626" />
        <path d="M-2 14 L-6 24 L-1 21 Z" fill="#b91c1c" />
        <path d="M2 14 L6 24 L1 21 Z" fill="#b91c1c" />
        <circle cx="0" cy="13" r="2.6" fill="#ef4444" />
      </g>

      {/* Boîte aux lettres en laiton doré */}
      <rect x="61" y="156" width="28" height="7" rx="1.5" fill="url(#ds23-brass)" stroke="#78350f" strokeWidth="0.9" />
      <line x1="64" y1="159.5" x2="86" y2="159.5" stroke="#451a03" strokeWidth="1.2" />

      {/* Poignée / bouton de porte en laiton */}
      <circle cx="103" cy="148" r="3.4" fill="url(#ds23-brass)" stroke="#78350f" strokeWidth="0.8" />

      {/* Grilles victoriennes en fer forgé sur les côtés */}
      <g stroke="#0f172a" strokeWidth="2.2">
        <line x1="12" y1="146" x2="12" y2="194" />
        <line x1="20" y1="146" x2="20" y2="194" />
        <line x1="130" y1="146" x2="130" y2="194" />
        <line x1="138" y1="146" x2="138" y2="194" />
        <line x1="8" y1="154" x2="24" y2="154" />
        <line x1="126" y1="154" x2="142" y2="154" />
      </g>
      {/* Pointes dorées des grilles */}
      <g fill="#f59e0b">
        <polygon points="12,139 9.5,146 14.5,146" />
        <polygon points="20,139 17.5,146 22.5,146" />
        <polygon points="130,139 127.5,146 132.5,146" />
        <polygon points="138,139 135.5,146 140.5,146" />
      </g>

      {/* Perron en pierre et neige au pied de la porte */}
      <rect x="20" y="192" width="110" height="8" rx="2" fill="#cbd5e1" />
      <rect x="10" y="198" width="130" height="6" rx="2" fill="#94a3b8" />
      <path d="M22 192 Q45 189 65 192 Q90 190 128 192 Z" fill="#ffffff" opacity="0.85" />
    </svg>
  )
}

/** Plaque de rue londonienne façon City of Westminster : « 23 DOWNING STREET SW1 ». */
export function DowningStreet23Plaque({
  className = '',
}: {
  className?: string
}) {
  return (
    <div
      data-testid="lobby-23-downing-plaque"
      className={`inline-flex items-center gap-3 px-4 py-1.5 rounded-md bg-stone-100 text-slate-950 border-2 border-slate-900 shadow-[0_6px_18px_rgba(0,0,0,0.45)] ring-2 ring-stone-200/80 ${className}`}
    >
      <div className="flex flex-col leading-none text-left">
        <span className="text-[9px] font-black tracking-[0.22em] text-red-700 uppercase">
          City of Westminster
        </span>
        <span className="text-sm md:text-base font-black tracking-[0.14em] text-slate-950 uppercase mt-0.5">
          23 Downing Street
        </span>
      </div>
      <span className="text-xs font-black tracking-wider text-red-700 border-l-2 border-slate-300 pl-2.5">
        SW1
      </span>
    </div>
  )
}
