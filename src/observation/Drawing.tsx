import { memo } from 'react'
import { Actor, Animal, animals, colors, Gag, Hat, Held, Place, Scene } from './scene'

const ink = '#2b2140'
const line = { stroke: ink, strokeWidth: 5, strokeLinejoin: 'round', strokeLinecap: 'round' } as const
const star = (r: number) => Array.from({ length: 10 }, (_, i) => {
  const a = Math.PI * (i / 5 - 0.5), d = i % 2 ? r * 0.5 : r
  return `${(Math.cos(a) * d).toFixed(1)},${(Math.sin(a) * d).toFixed(1)}`
}).join(' ')

/* ------------------------------------------------------------------ Têtes */

const fur: Record<Animal, string> = {
  fox: '#f2762e', bear: '#9a6238', rabbit: '#e9e2ea', cat: '#8d93a8',
  pig: '#ffa9bd', frog: '#6cc24a', panda: '#ffffff', mouse: '#c3b8c9',
}

function Ears({ animal }: { animal: Animal }) {
  const c = fur[animal]
  const pair = (left: React.ReactNode) => <>{left}<g transform="scale(-1 1)">{left}</g></>
  switch (animal) {
    case 'fox': return pair(<><path d="M-72-20-70-104-14-62Z" fill={c} {...line} /><path d="M-60-44-60-82-34-60Z" fill={ink} /></>)
    case 'cat': return pair(<><path d="M-70-20-64-98-16-62Z" fill={c} {...line} /><path d="M-56-46-55-78-32-59Z" fill="#ffb7c5" /></>)
    case 'rabbit': return pair(<><ellipse cx="-36" cy="-104" rx="20" ry="56" fill={c} transform="rotate(-12 -36 -60)" {...line} /><ellipse cx="-36" cy="-102" rx="9" ry="38" fill="#ffb7c5" transform="rotate(-12 -36 -60)" /></>)
    case 'bear': return pair(<><circle cx="-54" cy="-52" r="25" fill={c} {...line} /><circle cx="-54" cy="-52" r="11" fill="#e2b184" /></>)
    case 'panda': return pair(<circle cx="-54" cy="-52" r="25" fill={ink} {...line} />)
    case 'mouse': return pair(<><circle cx="-66" cy="-46" r="38" fill={c} {...line} /><circle cx="-66" cy="-46" r="22" fill="#ffb7c5" /></>)
    case 'pig': return pair(<path d="M-66-26-78-84-22-64Z" fill="#ff8fa9" {...line} />)
    case 'frog': return pair(<circle cx="-38" cy="-60" r="27" fill={c} {...line} />)
  }
}

function Head({ animal, quirk }: { animal: Animal, quirk?: Actor['quirk'] }) {
  const c = fur[animal]
  const frog = animal === 'frog'
  const eyeY = frog ? -60 : -12
  const eyeX = frog ? 38 : 28
  const asleep = quirk === 'sleep'
  return <g>
    <Ears animal={animal} />
    <ellipse rx="80" ry="70" fill={c} {...line} />
    {animal === 'fox' && <path d="M-74 14Q-30 0 0 26 30 0 74 14 52 66 0 68-52 66-74 14Z" fill="#fff" />}
    {animal === 'panda' && [-1, 1].map((s) => <ellipse key={s} cx={s * 30} cy="-10" rx="21" ry="25" fill={ink} transform={`rotate(${s * 25} ${s * 30} -10)`} />)}
    {[-1, 1].map((s) => asleep
      ? <path key={s} d={`M${s * eyeX - 13} ${eyeY}q13 13 26 0`} fill="none" {...line} stroke={animal === 'panda' ? '#fff' : ink} />
      : <g key={s} className="obs-blink">
        <circle cx={s * eyeX} cy={eyeY} r="14" fill="#fff" />
        <circle cx={s * eyeX} cy={eyeY + 1} r="8.5" fill={ink} />
        <circle cx={s * eyeX + 3} cy={eyeY - 3} r="3" fill="#fff" />
      </g>)}
    {animal === 'pig'
      ? <><ellipse cy="20" rx="25" ry="18" fill="#ff8fa9" {...line} /><circle cx="-8" cy="20" r="4" fill={ink} /><circle cx="8" cy="20" r="4" fill={ink} /></>
      : !frog && <ellipse cy="14" rx="11" ry="8" fill={animal === 'mouse' || animal === 'rabbit' || animal === 'cat' ? '#ff7f9c' : ink} />}
    {quirk === 'tongue'
      ? <><path d="M-24 34q24 18 48 0" fill={ink} {...line} /><path className="obs-tongue" d="M-10 42h22v18a11 11 0 0 1-22 0Z" fill="#ff5777" {...line} /></>
      : asleep
        ? <ellipse cy="42" rx="8" ry="10" fill={ink} />
        : <path d={frog ? 'M-42 18q42 38 84 0' : 'M-20 32q20 17 40 0'} fill="none" {...line} />}
    {(animal === 'cat' || animal === 'mouse') && [-1, 1].map((s) =>
      <path key={s} d={`M${s * 46} 16l${s * 46}-8M${s * 46} 26l${s * 46} 6`} stroke={ink} strokeWidth="3" />)}
    <circle cx="-54" cy="22" r="10" fill="#ff6f8f" opacity=".45" /><circle cx="54" cy="22" r="10" fill="#ff6f8f" opacity=".45" />
  </g>
}

/* --------------------------------------------------- Chapeaux (posés à y = 0) */

function HatArt({ hat }: { hat: Hat }) {
  switch (hat) {
    case 'crown': return <><path d="M-48 4-56-56-26-28 0-68 26-28 56-56 48 4Z" fill="#ffc928" {...line} /><circle cy="-14" r="8" fill="#e5383b" /><circle cx="-28" cy="-10" r="5" fill="#2b7fff" /><circle cx="28" cy="-10" r="5" fill="#2b7fff" /></>
    case 'tophat': return <><path d="M-38 0-44-84H44L38 0Z" fill="#3b3352" {...line} /><path d="M-40-26H40L38-6H-38Z" fill="#c9c3dd" /><ellipse cy="0" rx="68" ry="11" fill="#3b3352" {...line} /></>
    case 'cap': return <><path d="M-54 4a54 50 0 0 1 108 0Z" fill="#35b6c9" {...line} /><path d="M30-8q56-2 70 18-40 6-80-4Z" fill="#1d8796" {...line} /><circle cy="-47" r="6" fill="#1d8796" /></>
    case 'egg': return <><path d="M-66-2q-14-26 18-28 6-24 36-16 26-20 44 6 36-2 32 26-2 22-34 18-22 12-44 4-40 10-52-10Z" fill="#fff" {...line} /><ellipse cy="-22" rx="25" ry="19" fill="#ffb700" /><ellipse cx="-8" cy="-29" rx="7" ry="4" fill="#fff" opacity=".8" /></>
    case 'duck': return <><path d="M-50-20q0 30 46 28 46 0 52-44-18 14-34 8-34 0-64 8Z" fill="#ffe04a" {...line} /><circle cx="-26" cy="-46" r="25" fill="#ffe04a" {...line} /><path d="M-48-48l-26 6 24 10Z" fill="#ff8a1f" {...line} /><circle cx="-32" cy="-52" r="4.5" fill={ink} /></>
    case 'cactus': return <><path d="M-18-22v-22q0-10-12-10t-12 10q0 34 24 34M18-14q24 0 24-30 0-10-12-10t-12 10" fill="#3fae5a" {...line} /><rect x="-19" y="-92" width="38" height="84" rx="19" fill="#4cc26a" {...line} /><path d="M-6-76v50M7-70v44" stroke="#2c8543" strokeWidth="4" /><circle cy="-94" r="10" fill="#ff6fae" {...line} /><path d="M-32-12H32L24 8H-24Z" fill="#c8693a" {...line} /></>
    case 'melon': return <><path d="M-70 0a70 62 0 0 1 140 0Z" fill="#2c9b4b" {...line} /><path d="M-38-2q-2-30 14-48M0-2V-58M38-2q2-30-14-48" stroke="#176330" strokeWidth="8" fill="none" /><path d="M-70 0H70L66 9H-66Z" fill="#ff5b6b" {...line} /></>
  }
}

/* -------------------------------------------------- Objets (tenus en 0, 0) */

function HeldArt({ held }: { held: Held }) {
  switch (held) {
    case 'balloon': return <><path d="M0 0Q14-40 2-84" fill="none" stroke={ink} strokeWidth="3" /><path d="M2-88l-9 12h18Z" fill="#ff4f8b" {...line} /><ellipse cx="2" cy="-132" rx="38" ry="46" fill="#ff4f8b" {...line} /><ellipse cx="-11" cy="-150" rx="8" ry="13" fill="#fff" opacity=".6" /></>
    case 'icecream': return <><path d="M-20-36H20L0 20Z" fill="#e0a257" {...line} /><circle cx="-12" cy="-48" r="20" fill="#fff3d6" {...line} /><circle cx="13" cy="-48" r="20" fill="#8a5a3c" {...line} /><circle cy="-72" r="20" fill="#ff9ec2" {...line} /></>
    case 'guitar': return <g transform="rotate(24)"><rect x="-7" y="-118" width="14" height="90" fill="#6b4226" {...line} /><rect x="-13" y="-138" width="26" height="24" rx="5" fill="#3d2817" {...line} /><path d="M0-40c30 0 28 22 20 32 24 12 18 54-20 54s-44-42-20-54c-8-10-10-32 20-32Z" fill="#d98a3d" {...line} /><circle cy="4" r="11" fill={ink} /></g>
    case 'umbrella': return <><path d="M0-110V24q0 16 14 16t14-14" fill="none" {...line} /><path d="M-76-64a76 62 0 0 1 152 0q-19-16-38 0-19-16-38 0-19-16-38 0-19-16-38 0Z" fill="#17a398" {...line} /><path d="M0-126v-10" {...line} /></>
    case 'book': return <g transform="rotate(-8)"><path d="M-36-52H34V28H-36Z" fill="#b3263a" {...line} /><path d="M-26-52V28" stroke="#fff" strokeWidth="4" /><path d="M-10-32H22M-10-18H14" stroke="#ffd98a" strokeWidth="6" strokeLinecap="round" /></g>
    case 'fish': return <g transform="rotate(-70)"><path d="M40 0 74-24V24Z" fill="#4aa3df" {...line} /><ellipse rx="48" ry="25" fill="#62bdf2" {...line} /><circle cx="-26" cy="-5" r="6" fill="#fff" /><circle cx="-27" cy="-5" r="3" fill={ink} /><path d="M-6-14q12 14 0 28M12-14q12 14 0 28" stroke="#3585bd" strokeWidth="4" fill="none" /></g>
    case 'bread': return <g transform="rotate(16)"><rect x="-17" y="-110" width="34" height="150" rx="17" fill="#dd9a4b" {...line} /><path d="M-9-78l18-12M-9-50l18-12M-9-22l18-12M-9 6l18-12" stroke="#fbe0a8" strokeWidth="7" strokeLinecap="round" /></g>
  }
}

/* ------------------------------------------- Personnage (pieds en 0, 0 ; haut ≈ -400) */

export function Character({ actor, live = false }: { actor: Actor, live?: boolean }) {
  const { animal, sweater, quirk } = actor
  const c = fur[animal]
  return <g className={live && quirk === 'flip' ? 'obs-flip' : undefined}>
    <path d="M-30-40V-6M30-40V-6" stroke={ink} strokeWidth="30" strokeLinecap="round" />
    <ellipse cx="-38" cy="-4" rx="30" ry="14" fill={ink} /><ellipse cx="38" cy="-4" rx="30" ry="14" fill={ink} />
    <path d="M-50-136Q-92-110-84-66" fill="none" stroke={ink} strokeWidth="34" strokeLinecap="round" />
    <path d="M-50-136Q-92-110-84-66" fill="none" stroke={colors[sweater].hex} strokeWidth="24" strokeLinecap="round" />
    <circle cx="-84" cy="-58" r="16" fill={c} {...line} />
    <path d="M-58-150Q0-182 58-150L66-34Q0-20-66-34Z" fill={colors[sweater].hex} {...line} />
    <path d="M-64-52Q0-38 64-52" fill="none" stroke={ink} strokeWidth="3" opacity=".45" />
    <g transform="translate(108 -128)">
      <g className={quirk === 'sleep' ? undefined : 'obs-wave'}><HeldArt held={actor.held} /></g>
    </g>
    <path d="M48-134Q78-104 100-122" fill="none" stroke={ink} strokeWidth="34" strokeLinecap="round" />
    <path d="M48-134Q78-104 100-122" fill="none" stroke={colors[sweater].hex} strokeWidth="24" strokeLinecap="round" />
    <circle cx="106" cy="-126" r="16" fill={c} {...line} />
    <g transform="translate(0 -222)">
      <g className={quirk === 'sleep' ? 'obs-nod' : undefined}>
        <Head animal={animal} quirk={quirk} />
        <g transform={animal === 'frog' ? 'translate(0 -78)' : 'translate(0 -58)'}><HatArt hat={actor.hat} /></g>
      </g>
      {quirk === 'sleep' && <g className="obs-zzz" fill="#fff" stroke={ink} strokeWidth="8" paintOrder="stroke" fontWeight="900" fontFamily="system-ui, sans-serif">
        <text x="-112" y="-52" fontSize="44">Z</text><text x="-152" y="-92" fontSize="58">Z</text>
      </g>}
    </g>
  </g>
}

/* ------------------------------------------------ Gags (centrés, ≈ 220 px) */

export function GagArt({ gag }: { gag: Gag }) {
  switch (gag) {
    case 'ghost': return <><path d="M-70 90V-20a70 78 0 0 1 140 0V90L46 68 24 92 0 68-24 92-46 68Z" fill="#fff" {...line} /><circle cx="-24" cy="-26" r="12" fill={ink} /><circle cx="26" cy="-26" r="12" fill={ink} /><ellipse cy="12" rx="15" ry="21" fill={ink} /><path d="M-66 10-104-14M66 10l38-24" {...line} strokeWidth="14" stroke="#fff" /></>
    case 'ufo': return <><path d="M-46 24-76 100H76L46 24Z" fill="#fff59b" opacity=".6" /><path d="M-52-14a52 56 0 0 1 104 0Z" fill="#a8ecff" {...line} /><circle cy="-32" r="22" fill="#7bd651" {...line} /><circle cx="-7" cy="-36" r="5" fill={ink} /><circle cx="8" cy="-36" r="5" fill={ink} /><ellipse cy="6" rx="110" ry="32" fill="#9b8cd8" {...line} />{[-70, -24, 24, 70].map((x) => <circle key={x} cx={x} cy="8" r="9" fill="#ffe04a" />)}</>
    case 'pizza': return <><g className="obs-flap"><path d="M-40-30q-40-60-90-30 6 50 84 56Z" fill="#fff" {...line} /></g><g className="obs-flap"><path d="M40-30q40-60 90-30-6 50-84 56Z" fill="#fff" {...line} /></g><path d="M-74-46Q0-80 74-46L0 96Z" fill="#ffd257" {...line} /><path d="M-80-44Q0-88 80-44" fill="none" stroke={ink} strokeWidth="28" strokeLinecap="round" /><path d="M-80-44Q0-88 80-44" fill="none" stroke="#d98a3d" strokeWidth="18" strokeLinecap="round" /><circle cx="-24" cy="-16" r="13" fill="#d8392f" /><circle cx="24" cy="-8" r="13" fill="#d8392f" /><circle cy="38" r="12" fill="#d8392f" /></>
    case 'sock': return <><path d="M-16 66-32 104M30 66l16 38" {...line} strokeWidth="10" /><path d="M-40-96H28V6q0 14 22 20 36 10 30 32-6 18-40 16H-6q-34 0-34-36Z" fill="#ff5b6b" {...line} /><path d="M-40-96H28v22h-68ZM-40-46H28v20h-68Z" fill="#fff" {...line} /><circle cx="-18" cy="6" r="9" fill="#fff" /><circle cx="10" cy="6" r="9" fill="#fff" /><circle cx="-16" cy="7" r="4.5" fill={ink} /><circle cx="12" cy="7" r="4.5" fill={ink} /></>
    case 'snail': return <><path d="M-96 66q14-24 50-22H60q8-60 40-62 26 2 20 40-6 46-50 46H-88Z" fill="#ffd9a0" {...line} /><path d="M90-14 82-58M108-12l12-42" {...line} /><circle cx="82" cy="-62" r="8" fill={ink} /><circle cx="121" cy="-58" r="8" fill={ink} /><circle cx="-8" cy="-4" r="64" fill="#c77bd9" {...line} /><path d="M-8-4q18-16 20 6t-34 14-22-46 56-14 20 64" fill="none" {...line} /><path d="M100 18q10 8 16-2" fill="none" {...line} /></>
    case 'dino': return <><path d="M-34 60v34M22 60v34" {...line} strokeWidth="22" stroke="#4ea64b" /><path d="M-112 34q36 4 48-34Q-40-46 10-44V-66q0-32 38-32H92q26 0 26 26v14q0 14-16 14H68q4 60-14 94-20 30-60 30-60 0-106-46Z" fill="#6cc24a" {...line} /><path d="M-62 0l-8-26 26 4 0-28 26 12 8-26 20 18" fill="#ffb03a" {...line} /><circle cx="66" cy="-76" r="9" fill="#fff" /><circle cx="68" cy="-76" r="5" fill={ink} /><path d="M76-46l8 10 8-10 8 10 8-10" fill="#fff" {...line} strokeWidth="3" /><path d="M58-6 82 4" {...line} strokeWidth="10" /></>
  }
}

/* --------------------------------- Lieux : décor neutre, élément coloré, objets à compter */

export function Decor({ place, color }: { place: Place, color: string }) {
  switch (place) {
    case 'market': return <g transform="translate(800 250)">
      <rect x="-190" y="-20" width="380" height="250" fill="#a86c3f" {...line} /><rect x="-140" y="40" width="280" height="110" fill="#ffe7a8" {...line} />
      <path d="M-240-10-130-170H130L240-10Z" fill={color} {...line} strokeWidth="7" />
      <path d="M-140-156Q-90-178-40-162 10-184 60-162 110-178 140-156L126-176H-126Z" fill="#fff" />
      {[-180, -108, -36, 36, 108, 180].map((x) => <circle key={x} cx={x} cy="0" r="11" fill="#ffe04a" className="obs-twinkle" />)}
    </g>
    case 'beach': return <g transform="translate(800 290)"><g className="obs-rock">
      <path d="M0 40V-210" {...line} strokeWidth="9" /><path d="M12-206Q150-80 140 26H12Z" fill={color} {...line} strokeWidth="7" />
      <path d="M-10-150Q-80-50-90 26H-10Z" fill={color} {...line} strokeWidth="7" /><path d="M-150 44H170L124 100H-108Z" fill="#8c5a36" {...line} />
    </g></g>
    case 'living': return <g transform="translate(800 230)">
      <rect x="-190" y="-150" width="380" height="270" fill="#223a6b" {...line} /><path d="M0-150V120M-190-14H190" stroke="#fff" strokeWidth="10" />
      <circle cx="104" cy="-86" r="26" fill="#fff6c8" />
      <path d="M-250-176H-60Q-86-20-200 60L-190 170H-262Z" fill={color} {...line} strokeWidth="7" /><path d="M250-176H60Q86-20 200 60L190 170H262Z" fill={color} {...line} strokeWidth="7" />
      <path d="M-290-180H290" {...line} strokeWidth="16" stroke="#7a4b2a" />
    </g>
    case 'forest': return <g transform="translate(800 200)"><g className="obs-float">
      <path d="M-44 104-34 160M44 104l-10 56" {...line} /><path d="M0-150c96 0 134 72 116 138C102 50 48 78 40 110H-40C-48 78-102 50-116-12-134-78-96-150 0-150Z" fill={color} {...line} strokeWidth="7" />
      <path d="M-40 110Q-84-20 0-150 84-20 40 110" fill="none" stroke={ink} strokeWidth="4" opacity=".45" /><rect x="-40" y="158" width="80" height="50" rx="8" fill="#b67a3e" {...line} />
    </g></g>
    case 'moon': return <g transform="translate(800 210)"><g className="obs-float">
      <path d="M-26 150Q0 230 26 150Z" fill="#ffb03a" {...line} /><path d="M-60 70-116 156H-46ZM60 70l56 86H46Z" fill="#6f6a8f" {...line} />
      <path d="M0-176C84-104 84 60 50 152H-50C-84 60-84-104 0-176Z" fill={color} {...line} strokeWidth="7" /><circle cy="-30" r="32" fill="#a8ecff" {...line} strokeWidth="8" />
    </g></g>
    case 'disco': return <g>
      {[0, 1].map((s) => <g key={s} transform={s ? 'translate(1600 0) scale(-1 1)' : undefined}>
        <path d="M0 0H330Q300 200 210 330 190 470 220 640H0Z" fill={color} {...line} strokeWidth="7" />
        <path d="M80 0Q90 300 60 636M170 0Q170 260 130 420 116 520 140 636M260 0Q236 190 176 316" fill="none" stroke={ink} strokeWidth="4" opacity=".4" />
      </g>)}
      <path d="M0 0H1600V44Q1500 96 1400 44 1300 96 1200 44 1100 96 1000 44 900 96 800 44 700 96 600 44 500 96 400 44 300 96 200 44 100 96 0 44Z" fill={color} {...line} strokeWidth="7" />
    </g>
  }
}

const Backdrop = memo(function Backdrop({ place }: { place: Place }) {
  const scatter = (i: number, k: number) => { const v = Math.sin((i + 1) * k) * 43758.5; return v - Math.floor(v) }
  const dots = (n: number, h: number) => Array.from({ length: n }, (_, i) =>
    [Math.round(scatter(i, 12.99) * 1600), Math.round(scatter(i, 78.23) * h), 2 + (i % 3)])
  switch (place) {
    case 'market': return <>
      <rect width="1600" height="900" fill="#25306b" /><path d="M0 470Q260 330 520 460T1040 430 1600 470V900H0Z" fill="#4b5aa6" />
      {[150, 330, 1270, 1450].map((x, i) => <path key={x} d={`M${x} ${330 + (i % 2) * 40}l70 120h-34l48 90H${x - 84}l48-90h-34Z`} fill="#1f6b52" {...line} />)}
      <rect y="600" width="1600" height="300" fill="#eef4ff" /><path d="M0 610Q400 570 800 606T1600 600V640H0Z" fill="#eef4ff" />
      <g className="obs-snow" fill="#fff">{[...dots(46, 900), ...dots(46, 900).map(([x, y, r]) => [x, y - 900, r])].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r + 2} opacity=".85" />)}</g>
    </>
    case 'beach': return <>
      <rect width="1600" height="900" fill="#8fdcff" /><circle cx="250" cy="150" r="76" fill="#fff0a0" /><g className="obs-float" fill="#fff"><ellipse cx="1250" cy="130" rx="110" ry="34" /><ellipse cx="1310" cy="104" rx="66" ry="40" /></g>
      <rect y="360" width="1600" height="280" fill="#2f9fd0" /><path d="M0 430q50-22 100 0t100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0" fill="none" stroke="#bfeeff" strokeWidth="7" />
      <path d="M0 600Q200 566 400 600T800 600 1200 600 1600 600V900H0Z" fill="#fbdf9d" />
    </>
    case 'living': return <>
      <rect width="1600" height="620" fill="#f3d3b3" />{Array.from({ length: 20 }, (_, i) => <rect key={i} x={i * 80} width="40" height="620" fill="#efc7a1" />)}
      <rect y="600" width="1600" height="300" fill="#a9683f" /><path d="M0 604H1600" stroke="#7a4b2a" strokeWidth="18" /><ellipse cx="800" cy="770" rx="760" ry="112" fill="#d8c7e8" stroke="#a78fc4" strokeWidth="10" />
      <path d="M250 150 370 400H300L400 590H100L200 400H130Z" fill="#2c8a57" {...line} /><polygon points={star(38)} transform="translate(250 140)" fill="#ffe04a" {...line} />
      <rect x="1290" y="150" width="190" height="150" fill="#fff" {...line} strokeWidth="12" stroke="#7a4b2a" /><path d="M1306 284l50-70 40 44 30-30 40 56Z" fill="#8ecae6" />
    </>
    case 'forest': return <>
      <rect width="1600" height="900" fill="#c9f0dd" />{[60, 230, 400, 1190, 1370, 1540].map((x, i) => <g key={x}><rect x={x - 20} y="330" width="40" height="300" fill="#8a5a3c" {...line} /><circle cx={x} cy={260 + (i % 2) * 50} r="112" fill={i % 2 ? '#3f9d63' : '#53b577'} {...line} /></g>)}
      <path d="M0 590Q300 550 700 590T1600 580V900H0Z" fill="#83cc6d" />
    </>
    case 'moon': return <>
      <rect width="1600" height="900" fill="#17133a" />{dots(70, 560).map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="#fff" className={i % 4 ? undefined : 'obs-twinkle'} />)}
      <circle cx="1330" cy="180" r="100" fill="#3f9be0" {...line} /><path d="M1260 130q50-40 80 0t-20 50-60-50ZM1340 220q40-20 60 10t-50 30Z" fill="#62c46f" />
      <path d="M0 590Q400 540 800 580T1600 570V900H0Z" fill="#cfcbe0" /><g fill="#b0aac8"><ellipse cx="200" cy="670" rx="90" ry="22" /><ellipse cx="900" cy="640" rx="120" ry="24" /><ellipse cx="1420" cy="700" rx="100" ry="24" /></g>
    </>
    case 'disco': return <>
      <rect width="1600" height="900" fill="#3a1a5e" /><g className="obs-lights"><path d="M800 60 300 620H620Z" fill="#ff5fc4" opacity=".28" /><path d="M800 60 640 620H960Z" fill="#6fe8ff" opacity=".25" /><path d="M800 60 980 620H1300Z" fill="#fff17a" opacity=".25" /></g>
      <path d="M800 0V90" {...line} /><circle cx="800" cy="150" r="66" fill="#dfe4f5" {...line} /><path d="M738 130H862M738 170H862M780 88q-24 62 0 124M820 88q24 62 0 124" fill="none" stroke="#8d93b8" strokeWidth="5" />
      <rect y="600" width="1600" height="300" fill="#5b2f8a" />{Array.from({ length: 16 }, (_, i) => <rect key={i} x={(i % 8) * 200 + (i > 7 ? 100 : 0)} y={i > 7 ? 750 : 600} width="100" height="150" fill="#7a45b0" />)}
    </>
  }
})

function ItemArt({ place }: { place: Place }) {
  switch (place) {
    case 'market': return <><circle cy="-22" r="26" fill="#fff" {...line} /><circle cy="-62" r="18" fill="#fff" {...line} /><path d="M0-62l22 5-22 4Z" fill="#ff8a1f" /><circle cx="-6" cy="-68" r="3" fill={ink} /><circle cx="6" cy="-68" r="3" fill={ink} /></>
    case 'beach': return <polygon points={star(38)} transform="translate(0 -32) rotate(12)" fill="#ff7a59" {...line} />
    case 'living': return <><rect x="-34" y="-56" width="68" height="56" rx="4" fill="#e0457b" {...line} /><path d="M0-56V0M-34-30H34" stroke="#ffe04a" strokeWidth="10" /><path d="M0-56q-34-30-22 0Zq34-30 22 0Z" fill="#ffe04a" {...line} /></>
    case 'forest': return <><path d="M-13 0V-34H13V0Z" fill="#fff3d6" {...line} /><path d="M-40-32a40 38 0 0 1 80 0Z" fill="#d8392f" {...line} /><circle cx="-15" cy="-46" r="7" fill="#fff" /><circle cx="14" cy="-50" r="6" fill="#fff" /></>
    case 'moon': return <><path d="M-22 0V-84" {...line} strokeWidth="7" /><path d="M-20-84Q8-96 40-80V-40Q8-54-20-42Z" fill="#ff5fa8" {...line} /></>
    case 'disco': return <><path d="M0-50-26-84-6-72 0-96 6-72 26-84Z" fill="#3fae5a" {...line} /><ellipse cy="-28" rx="24" ry="30" fill="#ffc22e" {...line} /><path d="M-17-42 13-6M17-42-13-6" stroke="#b97a12" strokeWidth="4" /></>
  }
}

/** Scène complète, 1600 × 900. `live` joue le salto et le passage du gag, calés sur `seconds`. */
export function SceneArt({ scene, live = false, seconds = 10, focus, highlightItems = false, className }: {
  scene: Scene, live?: boolean, seconds?: number
  /** Personnage à éclairer, une fois la dernière réponse révélée. */
  focus?: number, highlightItems?: boolean, className?: string
}) {
  const n = scene.cast.length
  const step = 1480 / n
  const scale = n > 5 ? 0.88 : n > 4 ? 0.98 : 1.08
  return <svg viewBox="0 0 1600 900" className={className} role="img" aria-label="Scène à observer"
    style={{ '--obs-gag': seconds * 0.38 + 's', '--obs-flip': seconds * 0.7 + 's' } as React.CSSProperties}>
    <Backdrop place={scene.place} />
    <Decor place={scene.place} color={colors[scene.decor].hex} />
    {scene.cast.map((actor, i) => {
      const x = 60 + step * (i + 0.5) - 22
      return <g key={actor.animal} transform={`translate(${x} ${i % 2 ? 768 : 788}) scale(${scale})`} data-animal={animals[actor.animal].label}>
        {focus === i && <ellipse cy="-190" rx="170" ry="250" fill="#fff17a" opacity=".55" className="obs-halo" />}
        <g className="obs-sway" style={{ animationDelay: -i * 0.37 + 's' }}><Character actor={actor} live={live} /></g>
      </g>
    })}
    {scene.spots.map((spot) => <g key={spot} transform={`translate(${130 + spot * 223} 886)`}>
      {highlightItems && <circle cy="-40" r="58" fill="#fff17a" opacity=".8" className="obs-halo" />}
      <ItemArt place={scene.place} />
    </g>)}
    {live && <g className="obs-cross"><g className="obs-bounce"><g transform="scale(1.35)"><GagArt gag={scene.gag} /></g></g></g>}
  </svg>
}
