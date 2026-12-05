/**
 * Décor SVG original et animé de « 🎁 L'Emballage de trop » chez Selfridges (D100) :
 * - Boutique londonienne de luxe à Noël : arches vitrées sur la neige, lustres en cristal,
 *   enseigne dorée « SELFRIDGES • GIFT WRAP », vitrines à bijoux illuminées,
 *   arbre de Noël scintillant derrière lequel passe la silhouette de Karen.
 * - Comptoir en acajou & laiton avec Rufus, vendeur ultra-appliqué au nœud papillon.
 * - Paquet évolutif en 10 couches (écrin -> papier de soie -> boîte -> ruban -> double nœud
 *   -> paillettes -> sac doré -> clochette -> sceau de cire -> couronne absolue).
 * - Arrivée dramatique de Karen (manteau bordeaux, sacs de shopping, regard perçant).
 *
 * Dessins originaux en SVG (aucune photo d'acteurs, aucun végétal mentionné = zéro spoil Q14).
 */
import type React from 'react'
import type { KarenAlertState, KarenProximity } from '@/wrap'

/** Silhouette / portrait de Karen :
 * - `feint` : de profil vers les vitrines (distraite, fausse alerte lisible)
 * - `spotting` : pivote face au comptoir, regard perçant (VRAIE ALERTE -> fenêtre réflexe !)
 * - `busted` : devant le comptoir, bras croisés
 */
export function KarenFigure({
  mode,
  className = '',
  box,
}: {
  mode: 'feint' | 'spotting' | 'busted'
  className?: string
  box?: { x: number; y: number; width: number; height: number }
}) {
  const isBusted = mode === 'busted'
  const isSpotting = mode === 'spotting'
  const isFeint = mode === 'feint'
  const isThreat = isBusted || isSpotting

  return (
    <svg
      viewBox="0 0 120 220"
      className={className}
      {...box}
      aria-hidden="true"
      data-testid="wrap-karen-figure"
      data-mode={mode}
    >
      {/* Halo dramatique si menace (spotting ou busted) */}
      {isThreat && (
        <ellipse
          cx="60"
          cy="105"
          rx="58"
          ry="98"
          fill="#ef4444"
          opacity={isSpotting ? 0.34 : 0.24}
        />
      )}
      {/* Point d'exclamation rouge vif quand elle repère le comptoir */}
      {isSpotting && (
        <g transform="translate(60, 0)">
          <circle cx="0" cy="4" r="14" fill="#dc2626" stroke="#fef08a" strokeWidth="2.5" />
          <text x="0" y="10" textAnchor="middle" fontSize="18" fontWeight="900" fill="#ffffff">
            !
          </text>
        </g>
      )}
      {/* Carré blond chic */}
      <path
        d="M32 42 Q32 14 60 14 Q88 14 88 42 L91 72 Q76 76 60 72 Q44 76 29 72 Z"
        fill="#d6b46c"
      />
      {/* Visage */}
      <ellipse cx={isFeint ? 64 : 60} cy="48" rx="17" ry="20" fill="#f5d5be" />
      {/* Mèche frontale */}
      <path
        d="M42 36 Q60 22 78 36 Q68 30 60 32 Q50 30 42 36 Z"
        fill="#c59e50"
      />
      {isFeint ? (
        <>
          {/* Profil distrait regardant vers la droite (les vitrines) */}
          <line x1="60" y1="40" x2="72" y2="39" stroke="#785b2c" strokeWidth="2.2" strokeLinecap="round" />
          <ellipse cx="69" cy="46.5" rx="2.3" ry="2" fill="#1e293b" />
          <circle cx="70" cy="46" r="0.7" fill="#ffffff" />
          <path d="M76 48 L80 53 L75 54" stroke="#d4a688" strokeWidth="1.5" fill="none" />
          {/* Sourire détendu */}
          <path d="M64 59 Q70 63 75 59" stroke="#9f1239" strokeWidth="2" fill="none" strokeLinecap="round" />
        </>
      ) : (
        <>
          {/* Sourcils très froncés face au comptoir */}
          <line x1="46" y1="39" x2="56" y2="43.5" stroke="#785b2c" strokeWidth="2.6" strokeLinecap="round" />
          <line x1="74" y1="39" x2="64" y2="43.5" stroke="#785b2c" strokeWidth="2.6" strokeLinecap="round" />
          {/* Yeux braqués sur le comptoir */}
          <ellipse cx="51.5" cy="47.5" rx={isSpotting ? 3 : 2.3} ry={isSpotting ? 2.6 : 1.9} fill="#ffffff" />
          <ellipse cx="68.5" cy="47.5" rx={isSpotting ? 3 : 2.3} ry={isSpotting ? 2.6 : 1.9} fill="#ffffff" />
          <circle cx={isSpotting ? 50.5 : 51.5} cy="47.5" r="1.8" fill="#111827" />
          <circle cx={isSpotting ? 67.5 : 68.5} cy="47.5" r="1.8" fill="#111827" />
          <path d="M59.5 50 L58.5 55 L61.5 55" stroke="#d4a688" strokeWidth="1.4" fill="none" />
          <path
            d={isSpotting ? 'M54 61 Q60 56 66 61' : 'M52 60 Q60 56 68 60'}
            stroke="#9f1239"
            strokeWidth="2.4"
            fill="none"
            strokeLinecap="round"
          />
        </>
      )}
      {/* Écharpe crème & manteau bordeaux chic */}
      <path d="M44 68 Q60 78 76 68 L74 84 Q60 92 46 84 Z" fill="#fef3c7" />
      <path
        d="M26 86 Q34 74 48 76 L60 88 L72 76 Q86 74 94 86 L100 184 L20 184 Z"
        fill="#881337"
      />
      {/* Revers & boutons dorés */}
      <path d="M48 76 L60 104 L42 98 Z" fill="#6b0f2b" />
      <path d="M72 76 L60 104 L78 98 Z" fill="#6b0f2b" />
      <circle cx="54" cy="116" r="2.6" fill="#fbbf24" />
      <circle cx="66" cy="116" r="2.6" fill="#fbbf24" />
      <circle cx="54" cy="136" r="2.6" fill="#fbbf24" />
      <circle cx="66" cy="136" r="2.6" fill="#fbbf24" />
      {/* Bras croisés si busted, pointe vers le comptoir si spotting, sac si feint */}
      {isBusted ? (
        <>
          <path d="M26 92 L22 126 Q34 134 58 124 L54 110 L36 116 Z" fill="#9f1239" />
          <path d="M94 92 L98 126 Q86 134 62 124 L66 110 L84 116 Z" fill="#9f1239" />
          <ellipse cx="56" cy="119" rx="5.5" ry="4" fill="#f5d5be" />
          <ellipse cx="64" cy="119" rx="5.5" ry="4" fill="#f5d5be" />
        </>
      ) : isSpotting ? (
        <>
          {/* Main pointée vers le comptoir ! */}
          <path d="M28 96 L4 108 L10 120 L34 110 Z" fill="#9f1239" />
          <ellipse cx="4" cy="113" rx="6" ry="4.5" fill="#f5d5be" />
        </>
      ) : (
        <>
          {/* Sac jaune Selfridges à la main (elle fait tranquillement du shopping) */}
          <rect x="86" y="128" width="24" height="32" rx="2" fill="#facc15" stroke="#ca8a04" strokeWidth="1.5" />
          <path d="M92 128 Q98 118 104 128" stroke="#1f2937" strokeWidth="2" fill="none" />
          <text x="98" y="149" textAnchor="middle" fontSize="11" fontWeight="900" fill="#111827">S</text>
        </>
      )}
      {/* Bottes */}
      <rect x="42" y="184" width="12" height="24" fill="#1e293b" />
      <rect x="66" y="184" width="12" height="24" fill="#1e293b" />
      <ellipse cx="47" cy="210" rx="10" ry="4.5" fill="#0f172a" />
      <ellipse cx="73" cy="210" rx="10" ry="4.5" fill="#0f172a" />
    </svg>
  )
}

/** Rufus, le vendeur méticuleux au nœud papillon et aux sourcils expressifs */
function RufusClerk({
  layer,
  karenAlert,
}: {
  layer: number
  karenAlert: KarenAlertState
}) {
  const innocent = karenAlert === 'busted'
  const intense = layer >= 6 && !innocent
  return (
    <g
      className={intense ? 'wrap-rufus-busy' : undefined}
      transform="translate(520, 128)"
    >
      {/* Cheveux bruns plaqués sur le côté */}
      <ellipse cx="80" cy="40" rx="26" ry="24" fill="#1f1a17" />
      <path d="M54 38 Q80 12 106 38 Q92 24 80 28 Q68 24 54 38 Z" fill="#120f0d" />
      {/* Oreilles expressives */}
      <ellipse cx="55" cy="49" rx="4.5" ry="7" fill="#efc5a8" />
      <ellipse cx="105" cy="49" rx="4.5" ry="7" fill="#efc5a8" />
      {/* Visage */}
      <ellipse cx="80" cy="52" rx="22" ry="26" fill="#f5d1b6" />
      {/* Sourcils mythiques très arqués */}
      <path
        d={innocent ? 'M64 38 Q71 33 77 38' : 'M63 39 Q71 31 78 39'}
        stroke="#1c1917"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d={innocent ? 'M83 38 Q89 33 96 38' : 'M82 39 Q89 31 97 39'}
        stroke="#1c1917"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
      {/* Grands yeux ronds appliqués */}
      <ellipse cx="71" cy="47" rx="4.2" ry="4.6" fill="#ffffff" />
      <ellipse cx="89" cy="47" rx="4.2" ry="4.6" fill="#ffffff" />
      <circle cx={innocent ? 73 : 71} cy={innocent ? 46 : 48.5} r="2.2" fill="#111827" />
      <circle cx={innocent ? 91 : 89} cy={innocent ? 46 : 48.5} r="2.2" fill="#111827" />
      {/* Nez */}
      <path d="M80 48 Q84 56 78 59" stroke="#cfa184" strokeWidth="2" fill="none" strokeLinecap="round" />
      {/* Sourire ravi et appliqué */}
      <path
        d={innocent ? 'M72 67 Q80 71 88 67' : 'M69 65 Q80 74 91 65'}
        stroke="#7c2d12"
        strokeWidth="2.4"
        fill="none"
        strokeLinecap="round"
      />
      {/* Costume chic de grand magasin + chemise blanche + nœud papillon bordeaux */}
      <path
        d="M36 92 Q52 78 80 82 Q108 78 124 92 L132 170 L28 170 Z"
        fill="#1e293b"
      />
      {/* Gilet anthracite */}
      <path d="M58 84 L80 132 L102 84 Z" fill="#f8fafc" />
      <path d="M62 84 L80 112 L98 84" fill="#e2e8f0" />
      {/* Revers satinés */}
      <path d="M54 84 L74 134 L46 124 Z" fill="#0f172a" />
      <path d="M106 84 L86 134 L114 124 Z" fill="#0f172a" />
      {/* Nœud papillon bordeaux */}
      <polygon points="80,91 68,85 68,97" fill="#be123c" />
      <polygon points="80,91 92,85 92,97" fill="#be123c" />
      <circle cx="80" cy="91" r="3.4" fill="#fbbf24" />
      {/* Badge doré Selfridges sur la poitrine */}
      <rect x="97" y="108" width="16" height="8" rx="2" fill="#f59e0b" />
      {/* Mains levées en train d'ajuster le ruban avec délicatesse */}
      <g className={innocent ? undefined : 'wrap-hands-flourish'}>
        <ellipse cx="44" cy="144" rx="10" ry="7" fill="#f5d1b6" stroke="#d4a688" strokeWidth="1" />
        <ellipse cx="116" cy="144" rx="10" ry="7" fill="#f5d1b6" stroke="#d4a688" strokeWidth="1" />
      </g>
    </g>
  )
}

/**
 * Le paquet cadeau qui grossit et s'embellit en temps réel (couches 1 à 10).
 * 100 % sans végétaux (zéro spoil de la Q14 du Grand Quiz).
 */
export function GiftStackGraphic({
  layer,
  className = '',
  inSvg = false,
}: {
  layer: number
  className?: string
  inSvg?: boolean
}) {
  const inner = (
    <>
      <defs>
        <radialGradient id="wrap-gold-aura" cx="50%" cy="55%" r="55%">
          <stop offset="0%" stopColor="#fde047" stopOpacity={layer >= 6 ? 0.55 : 0.2} />
          <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="wrap-box-cream" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fffbeb" />
          <stop offset="100%" stopColor="#fde68a" />
        </linearGradient>
        <linearGradient id="wrap-bag-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fde047" />
          <stop offset="50%" stopColor="#eab308" />
          <stop offset="100%" stopColor="#ca8a04" />
        </linearGradient>
      </defs>

      {/* Aura lumineuse qui s'amplifie avec les couches */}
      <ellipse
        cx="130"
        cy="128"
        rx={48 + layer * 7}
        ry={40 + layer * 6}
        fill="url(#wrap-gold-aura)"
      />

      {/* Couche 10 : Rayons de gloire du Chef-d'œuvre Absolu */}
      {layer >= 10 && (
        <g className="wrap-layer-pop" opacity="0.9">
          {Array.from({ length: 12 }, (_, i) => {
            const angle = (i * 30 * Math.PI) / 180
            const x1 = 130 + Math.cos(angle) * 74
            const y1 = 115 + Math.sin(angle) * 74
            const x2 = 130 + Math.cos(angle) * 108
            const y2 = 115 + Math.sin(angle) * 108
            return (
              <line
                key={i}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="#fde047"
                strokeWidth="4"
                strokeLinecap="round"
              />
            )
          })}
        </g>
      )}

      {/* Ombre portée sur le comptoir */}
      <ellipse cx="130" cy="196" rx={36 + Math.min(layer, 7) * 8} ry="10" fill="#1c0f08" opacity="0.45" />

      {/* Couche 7+ : Grand sac doré Selfridges qui enveloppe l'ensemble */}
      {layer >= 7 && (
        <g key="layer-7" className="wrap-layer-pop">
          {/* Anses en cordon noir */}
          <path d="M96 80 Q130 34 164 80" stroke="#1e293b" strokeWidth="4.5" fill="none" />
          <path d="M104 82 Q130 44 156 82" stroke="#334155" strokeWidth="3.5" fill="none" />
          {/* Corps du sac doré */}
          <polygon
            points="64,78 196,78 206,196 54,196"
            fill="url(#wrap-bag-gold)"
            stroke="#a16207"
            strokeWidth="2.5"
          />
          {/* Pli latéral */}
          <polygon points="186,78 196,78 206,196 190,196" fill="#a16207" opacity="0.3" />
          <text
            x="130"
            y="184"
            textAnchor="middle"
            fontSize="13"
            fontWeight="900"
            letterSpacing="3"
            fill="#422006"
          >
            SELFRIDGES
          </text>
        </g>
      )}

      {/* Couche 1 : Écrin velours rouge (visible au début puis mis dans la boîte) */}
      {layer >= 1 && layer < 3 && (
        <g key="layer-1" className="wrap-layer-pop">
          <rect x="98" y="142" width="64" height="48" rx="8" fill="#9f1239" stroke="#fbbf24" strokeWidth="2.5" />
          <rect x="96" y="132" width="68" height="18" rx="6" fill="#be123c" stroke="#fde047" strokeWidth="2" />
          <circle cx="130" cy="152" r="5" fill="#fde047" />
        </g>
      )}

      {/* Couche 2 : Papier de soie doré qui déborde */}
      {layer >= 2 && (
        <g key="layer-2" className="wrap-layer-pop">
          <polygon
            points="84,116 102,78 124,104 140,74 162,102 178,82 184,118"
            fill="#fef08a"
            stroke="#eab308"
            strokeWidth="1.5"
            opacity="0.92"
          />
        </g>
      )}

      {/* Couche 3+ : Grande boîte cadeau luxe crème */}
      {layer >= 3 && (
        <g key="layer-3" className="wrap-layer-pop">
          <rect
            x="76"
            y="112"
            width="108"
            height="80"
            rx="6"
            fill="url(#wrap-box-cream)"
            stroke="#d97706"
            strokeWidth="2.5"
          />
          {/* Couvercle */}
          <rect
            x="70"
            y="102"
            width="120"
            height="20"
            rx="5"
            fill="#fffbeb"
            stroke="#d97706"
            strokeWidth="2.5"
          />
        </g>
      )}

      {/* Couche 4+ : Ruban satiné cramoisi croisé */}
      {layer >= 4 && (
        <g key="layer-4" className="wrap-layer-pop">
          <rect x="120" y="102" width="20" height="90" fill="#dc2626" />
          <rect x="76" y="142" width="108" height="16" fill="#dc2626" />
          <line x1="123" y1="102" x2="123" y2="192" stroke="#fca5a5" strokeWidth="1.5" opacity="0.7" />
          <line x1="137" y1="102" x2="137" y2="192" stroke="#991b1b" strokeWidth="1.5" opacity="0.7" />
        </g>
      )}

      {/* Couche 5+ : Double nœud baroque géant */}
      {layer >= 5 && (
        <g key="layer-5" className="wrap-layer-pop">
          <path d="M130 102 C102 68 78 86 96 104 C108 112 122 106 130 102 Z" fill="#e11d48" stroke="#9f1239" strokeWidth="2" />
          <path d="M130 102 C158 68 182 86 164 104 C152 112 138 106 130 102 Z" fill="#e11d48" stroke="#9f1239" strokeWidth="2" />
          <path d="M130 102 C112 62 92 70 108 98 Z" fill="#fb7185" />
          <path d="M130 102 C148 62 168 70 152 98 Z" fill="#fb7185" />
          <circle cx="130" cy="101" r="9" fill="#be123c" stroke="#fde047" strokeWidth="2" />
        </g>
      )}

      {/* Couche 6+ : Pluie de paillettes scintillantes */}
      {layer >= 6 && (
        <g key="layer-6" className="wrap-layer-pop">
          {[
            { x: 56, y: 90, s: 7 },
            { x: 204, y: 88, s: 8 },
            { x: 46, y: 146, s: 6 },
            { x: 214, y: 140, s: 7 },
            { x: 88, y: 58, s: 6 },
            { x: 174, y: 56, s: 7 },
            { x: 130, y: 42, s: 8 },
          ].map((sp, i) => (
            <polygon
              key={i}
              points={`${sp.x},${sp.y - sp.s} ${sp.x + sp.s * 0.3},${sp.y - sp.s * 0.3} ${sp.x + sp.s},${sp.y} ${sp.x + sp.s * 0.3},${sp.y + sp.s * 0.3} ${sp.x},${sp.y + sp.s} ${sp.x - sp.s * 0.3},${sp.y + sp.s * 0.3} ${sp.x - sp.s},${sp.y} ${sp.x - sp.s * 0.3},${sp.y - sp.s * 0.3}`}
              fill={i % 2 === 0 ? '#fde047' : '#ffffff'}
              className="groove-twinkle"
              style={{ animationDelay: `${i * 0.25}s` }}
            />
          ))}
        </g>
      )}

      {/* Couche 8+ : Clochette en argent brillante */}
      {layer >= 8 && (
        <g key="layer-8" className="wrap-layer-pop" transform="translate(154, 108)">
          <line x1="0" y1="-6" x2="0" y2="4" stroke="#facc15" strokeWidth="2" />
          <path
            d="M-12 22 C-12 8 -8 2 0 2 C8 2 12 8 12 22 L16 26 L-16 26 Z"
            fill="#e2e8f0"
            stroke="#64748b"
            strokeWidth="2"
          />
          <circle cx="0" cy="27" r="4" fill="#fbbf24" />
          <path d="M-5 8 Q-3 15 -4 20" stroke="#ffffff" strokeWidth="2" fill="none" strokeLinecap="round" />
        </g>
      )}

      {/* Couche 9+ : Sceau de cire royal cramoisi */}
      {layer >= 9 && (
        <g key="layer-9" className="wrap-layer-pop" transform="translate(130, 150)">
          <circle cx="0" cy="0" r="15" fill="#9f1239" stroke="#fbbf24" strokeWidth="2.2" />
          <circle cx="0" cy="0" r="11" fill="#be123c" stroke="#fde68a" strokeWidth="1.2" strokeDasharray="3 2" />
          <text x="0" y="5" textAnchor="middle" fontSize="13" fontWeight="900" fill="#fde047">
            ★
          </text>
        </g>
      )}

      {/* Couche 10 : Couronne dorée au sommet */}
      {layer >= 10 && (
        <g key="layer-10" className="wrap-layer-pop" transform="translate(130, 56)">
          <polygon
            points="-26,18 -32,-6 -12,6 0,-14 12,6 32,-6 26,18"
            fill="#facc15"
            stroke="#a16207"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <circle cx="0" cy="-14" r="4" fill="#ef4444" />
          <circle cx="-32" cy="-6" r="3.5" fill="#38bdf8" />
          <circle cx="32" cy="-6" r="3.5" fill="#38bdf8" />
        </g>
      )}
    </>
  )

  if (inSvg) return <g data-testid="wrap-gift-stack" data-layer={layer}>{inner}</g>

  return (
    <svg
      viewBox="0 0 260 220"
      className={className}
      aria-hidden="true"
      data-testid="wrap-gift-stack"
      data-layer={layer}
    >
      {inner}
    </svg>
  )
}

/**
 * Grande scène principale TV du rayon bijouterie & emballage de Selfridges London.
 */
export function SelfridgesCounterScene({
  layer,
  karenAlert,
  karenProximity = 'far',
  feintLine = '🧣 « Oh, joli cachemire… »',
  reflexWindowMs = null,
  rufusLine,
  currentPoints,
  className = '',
  style,
}: {
  layer: number
  karenAlert: KarenAlertState
  karenProximity?: KarenProximity
  feintLine?: string
  reflexWindowMs?: number | null
  rufusLine: string
  currentPoints: number
  className?: string
  style?: React.CSSProperties
}) {
  const isBusted = karenAlert === 'busted'
  const isSpotting = karenAlert === 'spotting'
  const isFeint = karenAlert === 'feint'
  const isDangerBg = isBusted || isSpotting

  return (
    <svg
      viewBox="0 0 1200 390"
      preserveAspectRatio="xMidYMid meet"
      className={className}
      style={style}
      aria-hidden="true"
      data-testid="selfridges-scene"
      data-karen-alert={karenAlert}
      data-karen-proximity={karenProximity}
      data-layer={layer}
    >
      <defs>
        <linearGradient id="self-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={isDangerBg ? '#580a0a' : '#102a24'} />
          <stop offset="65%" stopColor={isDangerBg ? '#330814' : '#1f1622'} />
          <stop offset="100%" stopColor="#140e12" />
        </linearGradient>
        <linearGradient id="self-brass" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#92400e" />
          <stop offset="35%" stopColor="#fde68a" />
          <stop offset="65%" stopColor="#d97706" />
          <stop offset="100%" stopColor="#92400e" />
        </linearGradient>
        <linearGradient id="self-mahogany" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#6b2b14" />
          <stop offset="100%" stopColor="#3b1408" />
        </linearGradient>
        <radialGradient id="self-spotlight" cx="50%" cy="28%" r="55%">
          <stop offset="0%" stopColor={isDangerBg ? '#ef4444' : '#fef08a'} stopOpacity={isDangerBg ? 0.42 : 0.24} />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="self-night-window" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0f172a" />
          <stop offset="100%" stopColor="#1e3a5f" />
        </linearGradient>
      </defs>

      {/* Mur profond du grand magasin */}
      <rect x="0" y="0" width="1200" height="390" fill="url(#self-wall)" />
      <rect x="0" y="0" width="1200" height="390" fill="url(#self-spotlight)" />

      {/* Arches vitrées londoniennes (gauche & droite) avec neige dehors */}
      {[75, 955].map((wx, idx) => (
        <g key={idx}>
          <path
            d={`M${wx} 270 L${wx} 96 A85 74 0 0 1 ${wx + 170} 96 L${wx + 170} 270 Z`}
            fill="url(#self-night-window)"
            stroke="url(#self-brass)"
            strokeWidth="6"
          />
          {/* Croisillons dorés */}
          <line x1={wx + 85} y1="22" x2={wx + 85} y2="270" stroke="#b45309" strokeWidth="3" opacity="0.65" />
          <line x1={wx} y1="120" x2={wx + 170} y2="120" stroke="#b45309" strokeWidth="3" opacity="0.65" />
          <line x1={wx} y1="190" x2={wx + 170} y2="190" stroke="#b45309" strokeWidth="3" opacity="0.65" />
          {/* Flocons dehors */}
          {[24, 52, 98, 134, 152, 68, 118].map((fx, fi) => (
            <circle
              key={fi}
              cx={wx + fx}
              cy={58 + ((fi * 31 + idx * 17) % 160)}
              r={2 + (fi % 2)}
              fill="#e2e8f0"
              opacity="0.7"
            />
          ))}
        </g>
      ))}

      {/* Colonnes art-déco en marbre & laiton */}
      {[290, 880].map((cx) => (
        <g key={cx}>
          <rect x={cx} y="0" width="30" height="295" fill="#2c1d18" stroke="#78350f" strokeWidth="2" />
          <rect x={cx + 5} y="0" width="4" height="295" fill="#fbbf24" opacity="0.35" />
          <rect x={cx + 21} y="0" width="4" height="295" fill="#fbbf24" opacity="0.2" />
          <rect x={cx - 6} y="0" width="42" height="14" fill="url(#self-brass)" />
        </g>
      ))}

      {/* Enseigne dorée SELFRIDGES • GIFT WRAP en haut */}
      <g transform="translate(385, 18)">
        <rect
          x="0"
          y="0"
          width="430"
          height="54"
          rx="10"
          fill="#1a0f12"
          stroke="url(#self-brass)"
          strokeWidth="3.5"
        />
        <text
          x="215"
          y="25"
          textAnchor="middle"
          fontSize="20"
          fontWeight="900"
          letterSpacing="5"
          fill="#fde68a"
        >
          SELFRIDGES • LONDON
        </text>
        <text
          x="215"
          y="44"
          textAnchor="middle"
          fontSize="11"
          fontWeight="800"
          letterSpacing="4"
          fill="#f59e0b"
        >
          COMPTOIR CADEAUX DE NOËL
        </text>
      </g>

      {/* Lustres en cristal chaleureux */}
      {[365, 835].map((lx) => (
        <g key={lx}>
          <line x1={lx} y1="0" x2={lx} y2="48" stroke="#d97706" strokeWidth="2.5" />
          <path d={`M${lx - 26} 48 L${lx + 26} 48 L${lx + 16} 76 L${lx - 16} 76 Z`} fill="#fef08a" opacity="0.28" />
          {[-20, -10, 0, 10, 20].map((dx) => (
            <circle
              key={dx}
              cx={lx + dx}
              cy={56 + Math.abs(dx) * 0.45}
              r="3.2"
              fill="#fef08a"
              className="groove-twinkle"
            />
          ))}
        </g>
      ))}

      {/* Vitrine bijouterie gauche (colliers sur bustes de velours) */}
      <g transform="translate(335, 118)">
        <rect x="0" y="0" width="128" height="145" rx="8" fill="#1e1320" stroke="url(#self-brass)" strokeWidth="3" />
        <rect x="8" y="8" width="112" height="129" rx="4" fill="#3b0764" opacity="0.35" />
        {/* 2 bustes à colliers */}
        {[36, 92].map((bx, i) => (
          <g key={i}>
            <polygon points={`${bx - 16},128 ${bx + 16},128 ${bx + 10},82 ${bx - 10},82`} fill="#111827" />
            <path d={`M${bx - 11} 92 Q${bx} 112 ${bx + 11} 92`} stroke="#fde047" strokeWidth="2.5" fill="none" />
            <circle cx={bx} cy={104} r="3.5" fill={i === 0 ? '#f43f5e' : '#38bdf8'} />
          </g>
        ))}
        {/* Reflet vitre */}
        <line x1="16" y1="16" x2="48" y2="60" stroke="#ffffff" strokeWidth="2.5" opacity="0.18" />
      </g>

      {/* Allée droite + Arbre de Noël illuminé derrière lequel Karen passe (D101) */}
      <g transform="translate(745, 92)">
        {/* Silhouette lointaine dans l'allée quand elle se rapproche (aisle) */}
        {karenProximity === 'aisle' && karenAlert === 'calm' && (
          <g opacity="0.58" transform="translate(86, 56) scale(0.58)">
            <KarenFigure mode="feint" box={{ x: 0, y: 0, width: 92, height: 170 }} />
          </g>
        )}

        {/* FAUSSE ALERTE : Karen passe de profil vers les vitrines (droite), souriante et distraite */}
        {isFeint && (
          <g className="wrap-karen-peek" transform="translate(64, 16)">
            <KarenFigure mode="feint" box={{ x: 0, y: 0, width: 96, height: 174 }} />
          </g>
        )}

        {/* VRAIE ALERTE (SPOTTING) : Karen pivote FACE AU COMPTOIR (gauche), regard perçant ! */}
        {isSpotting && (
          <g className="wrap-karen-bust" transform="translate(-44, 6)">
            <KarenFigure mode="spotting" box={{ x: 0, y: 0, width: 112, height: 196 }} />
          </g>
        )}

        {/* Arbre de Noël chic doré & rouge */}
        <g className={isSpotting ? 'groove-rattle' : undefined}>
          <rect x="52" y="158" width="16" height="22" fill="#78350f" />
          <polygon points="60,18 22,74 98,74" fill="#14532d" />
          <polygon points="60,46 14,114 106,114" fill="#166534" />
          <polygon points="60,82 4,160 116,160" fill="#15803d" />
          <path d="M32 64 Q60 78 88 60 M22 104 Q60 120 98 98 M12 146 Q60 162 108 138" stroke="#fde047" strokeWidth="2.4" fill="none" />
          {[
            { x: 46, y: 62, c: '#f43f5e' },
            { x: 74, y: 68, c: '#fde047' },
            { x: 38, y: 100, c: '#fde047' },
            { x: 64, y: 96, c: '#f43f5e' },
            { x: 84, y: 106, c: '#38bdf8' },
            { x: 30, y: 140, c: '#f43f5e' },
            { x: 60, y: 136, c: '#fde047' },
            { x: 90, y: 144, c: '#f43f5e' },
          ].map((b, i) => (
            <circle key={i} cx={b.x} cy={b.y} r="4.2" fill={b.c} className="groove-twinkle" style={{ animationDelay: `${i * 0.22}s` }} />
          ))}
          <polygon points="60,2 64,13 76,13 66,20 70,31 60,24 50,31 54,20 44,13 56,13" fill="#fde047" />
        </g>

        {/* Bulle douce si FAUSSE ALERTE (elle regarde la vitrine, pas le comptoir !) */}
        {isFeint && (
          <g transform="translate(26, -12)">
            <rect x="0" y="0" width="215" height="34" rx="17" fill="#fef3c7" stroke="#f59e0b" strokeWidth="2" />
            <text x="107" y="22" textAnchor="middle" fontSize="13" fontWeight="900" fill="#78350f">
              {feintLine}
            </text>
          </g>
        )}

        {/* Soulagement après fausse alerte */}
        {karenAlert === 'false_alarm' && (
          <g transform="translate(-40, -10)">
            <rect x="0" y="0" width="210" height="32" rx="16" fill="#065f46" stroke="#6ee7b7" strokeWidth="2" />
            <text x="105" y="21" textAnchor="middle" fontSize="12.5" fontWeight="900" fill="#ecfdf5">
              😮‍💨 Elle continue son shopping !
            </text>
          </g>
        )}

        {/* VRAIE ALERTE ROUGE + JAUGE RÉFLEXE QUI SE VIDE ! */}
        {isSpotting && (
          <g transform="translate(-95, -20)">
            <rect x="0" y="0" width="270" height="52" rx="14" fill="#dc2626" stroke="#fef08a" strokeWidth="3" />
            <text x="135" y="24" textAnchor="middle" fontSize="17" fontWeight="900" fill="#ffffff">
              👀 ELLE REGARDE ICI ! FUIS !
            </text>
            <rect x="16" y="34" width="238" height="10" rx="5" fill="#450a0a" />
            <rect
              key={`reflex-${layer}-${reflexWindowMs}`}
              x="16"
              y="34"
              width="238"
              height="10"
              rx="5"
              fill="#fde047"
              className="wrap-reflex-bar"
              style={{ animationDuration: `${reflexWindowMs ?? 700}ms` }}
            />
          </g>
        )}
      </g>

      {/* Radar de position de Karen (en haut à droite) pour lire son approche en direct */}
      <g transform="translate(886, 18)" data-testid="wrap-karen-radar">
        <rect
          x="0"
          y="0"
          width="284"
          height="54"
          rx="12"
          fill="#0f172a"
          fillOpacity="0.92"
          stroke={isDangerBg ? '#f87171' : karenProximity === 'near' ? '#fbbf24' : '#34d399'}
          strokeWidth="2.5"
        />
        <text x="142" y="18" textAnchor="middle" fontSize="10.5" fontWeight="900" letterSpacing="1.6" fill="#cbd5e1">
          RADAR KAREN DANS LE MAGASIN
        </text>
        {/* 3 paliers */}
        {[
          { key: 'far', x: 14, label: '🛍️ Loin', active: karenProximity === 'far' && !isDangerBg, col: '#10b981' },
          { key: 'aisle', x: 100, label: '👠 Allée', active: karenProximity === 'aisle' && !isDangerBg, col: '#f59e0b' },
          { key: 'near', x: 186, label: isDangerBg ? '🚨 ICI !' : '👀 Proche', active: karenProximity === 'near' || isDangerBg, col: isDangerBg ? '#ef4444' : '#f97316' },
        ].map((step) => (
          <g key={step.key} transform={`translate(${step.x}, 25)`}>
            <rect
              x="0"
              y="0"
              width="84"
              height="21"
              rx="7"
              fill={step.active ? step.col : '#1e293b'}
              opacity={step.active ? 1 : 0.55}
            />
            <text
              x="42"
              y="14.5"
              textAnchor="middle"
              fontSize="11"
              fontWeight="900"
              fill={step.active ? '#ffffff' : '#94a3b8'}
            >
              {step.label}
            </text>
          </g>
        ))}
      </g>

      {/* Rufus derrière le comptoir central */}
      <RufusClerk layer={layer} karenAlert={karenAlert} />

      {/* Bulle de dialogue de Rufus */}
      <g transform="translate(360, 82)">
        <rect
          x="0"
          y="0"
          width="480"
          height="34"
          rx="17"
          fill={isBusted ? '#7f1d1d' : '#111827'}
          fillOpacity="0.9"
          stroke={isBusted ? '#f87171' : '#fbbf24'}
          strokeWidth="2"
        />
        <text
          x="240"
          y="22"
          textAnchor="middle"
          fontSize="14"
          fontWeight="800"
          fill={isBusted ? '#fecaca' : '#fef3c7'}
        >
          {isBusted ? '« Oh… bonjour Madame ! Un paquet superbe, n’est-ce pas ? »' : rufusLine}
        </text>
      </g>

      {/* Comptoir acajou & laiton au premier plan */}
      <g transform="translate(0, 272)">
        {/* Plateau de comptoir doré */}
        <rect x="40" y="0" width="1120" height="16" rx="6" fill="url(#self-brass)" />
        {/* Façade acajou */}
        <rect x="52" y="16" width="1096" height="102" fill="url(#self-mahogany)" />
        {/* Moulures dorées sur la façade */}
        {[95, 365, 635, 905].map((mx) => (
          <rect
            key={mx}
            x={mx}
            y="30"
            width="200"
            height="72"
            rx="6"
            fill="none"
            stroke="#d97706"
            strokeWidth="2.5"
            opacity="0.55"
          />
        ))}
        {/* Clochette de service à gauche du comptoir */}
        <g transform="translate(220, -16)">
          <rect x="-18" y="12" width="36" height="5" rx="2" fill="#78350f" />
          <path d="M-15 12 C-15 -4 15 -4 15 12 Z" fill="#fbbf24" stroke="#b45309" strokeWidth="1.5" />
          <circle cx="0" cy="-3" r="3" fill="#fde68a" />
        </g>
        {/* Dévidoir de ruban doré à droite */}
        <g transform="translate(960, -24)">
          <rect x="-20" y="18" width="40" height="7" rx="2" fill="#78350f" />
          <circle cx="0" cy="6" r="14" fill="#dc2626" stroke="#fde047" strokeWidth="3" />
          <circle cx="0" cy="6" r="5" fill="#451a03" />
          <path d="M14 6 Q32 4 36 20" stroke="#dc2626" strokeWidth="4" fill="none" />
        </g>
      </g>

      {/* Le Paquet Cadeau Évolutif au centre du comptoir */}
      <g transform="translate(470, 142)">
        <GiftStackGraphic layer={layer} inSvg />
      </g>

      {/* Étiquette prix / cagnotte dorée posée sur le comptoir */}
      <g transform="translate(230, 304)">
        <rect x="0" y="0" width="210" height="62" rx="12" fill="#0f172a" stroke="#fbbf24" strokeWidth="2.5" />
        <text x="105" y="21" textAnchor="middle" fontSize="11" fontWeight="800" letterSpacing="2" fill="#fcd34d">
          VALEUR DU PAQUET
        </text>
        <text x="105" y="50" textAnchor="middle" fontSize="26" fontWeight="900" fill="#ffffff">
          +{currentPoints.toLocaleString('fr-FR')} pts
        </text>
      </g>

      {/* Compteur de couches à droite sur le comptoir */}
      <g transform="translate(760, 304)">
        <rect x="0" y="0" width="210" height="62" rx="12" fill="#0f172a" stroke="#fbbf24" strokeWidth="2.5" />
        <text x="105" y="21" textAnchor="middle" fontSize="11" fontWeight="800" letterSpacing="2" fill="#fcd34d">
          COUCHES DE RUFUS
        </text>
        <text x="105" y="50" textAnchor="middle" fontSize="25" fontWeight="900" fill="#fde047">
          {layer} / 10
        </text>
      </g>

      {/* ARRIVÉE DRAMATIQUE DE KAREN AU PREMIER PLAN SI BUSTED */}
      {isBusted && (
        <g className="wrap-karen-bust" transform="translate(910, 118)">
          <KarenFigure mode="busted" box={{ x: 0, y: 0, width: 170, height: 265 }} />
          <g transform="translate(-85, 8)">
            <rect x="0" y="0" width="205" height="44" rx="12" fill="#dc2626" stroke="#fecaca" strokeWidth="3" />
            <text x="102" y="29" textAnchor="middle" fontSize="19" fontWeight="900" fill="#ffffff">
              🚨 KAREN EST LÀ !
            </text>
          </g>
        </g>
      )}
    </svg>
  )
}
