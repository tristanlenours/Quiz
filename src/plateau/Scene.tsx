// Illustrations d’indices. Aucun nom de fichier ou titre de film dans le DOM.
export default function Scene({scene}:{scene:string}) {
  const ink='#11162e', gold='#ffc357', light='#effaff', red='#f44a45'
  const ocean=['liner','shark','island'].includes(scene)
  return <svg className="db-scene" viewBox="0 0 640 300" role="img" aria-label="Indice illustré">
    <defs>
      <linearGradient id="sky" x2="0" y2="1">
        <stop stopColor={ocean?'#093267':'#311d5c'}/>
        <stop offset="1" stopColor={ocean?'#6de6fa':'#fa675e'}/>
      </linearGradient>
      <linearGradient id="sea" x2="0" y2="1"><stop stopColor="#0d9fc6"/><stop offset="1" stopColor="#001c40"/></linearGradient>
    </defs>
    <path d="M0 0h640v300H0z" fill="url(#sky)"/>
    {Array.from({length:48},(_,i)=><circle key={i} cx={(i*147)%640} cy={(i*i*73)%220} r={i%3+0.5} fill={light} opacity=".45"/>)}
    <circle cx="480" cy="88" r="52" fill={scene==='liner'?light:gold} opacity=".9"/>
    <path d="M0 231L115 130L143 155L198 120L320 230L467 157L571 202L640 152V300H0Z" fill={ink} opacity=".55"/>
    <path d="M0 220H640V300H0Z" fill={ocean?'url(#sea)':ink}/>
    {ocean && Array.from({length:25},(_,i)=><path key={i} d={`M${(i*57)%640} ${225+i*3}h${12+(i*3)%48}`} stroke={light} opacity=".5" strokeWidth="3"/>)}
    {scene==='liner' && <>
      <path d="M50 169H437L389 224H84Z" fill={ink}/>
      <path d="M86 169V143H119V122H346V143H391V169" fill={light}/>
      {[135,190,245,300].map(x=><g key={x} transform={`translate(${x} 122)skewX(12)`}><path d="M0 0V-55H28V0" fill={gold}/><path d="M0 -43V-59H28V-43" fill={ink}/></g>)}
      <path d="M90 154H386" stroke={ink} strokeWidth="8" strokeDasharray="9 6"/>
      <path d="M90 189H390" stroke={gold} strokeWidth="5" strokeDasharray="5 8"/>
      <path d="M452 228L486 172L508 186L553 98L630 228Z" fill={light}/>
      <path d="M496 228L553 98L543 205L582 173L630 228Z" fill="#91d2fa"/>
    </>}
    {scene==='shark' && <>
      <path d="M0 90Q70 102 160 90T320 90T480 90T640 90V300H0Z" fill="url(#sea)"/>
      <path d="M195 300Q254 148 320 107Q386 148 445 300Z" fill="#8bbacc"/>
      <path d="M230 300Q320 47 410 300Z" fill={ink}/>
      {[0,1,2,3,4,5].map(i=><path key={i} transform={`translate(320 300)rotate(${i*15-38})`} d="M-12 -123L0 -87L12 -123" fill={light}/>)}
      <path d="M210 78Q280 92 430 74Q395 104 235 98Z" fill={red}/>
    </>}
    {scene==='cafe' && <>
      <path d="M0 0H640V220H0Z" fill="#53373a"/>
      {Array.from({length:10},(_,i)=><path key={i} d={`M0 ${i*22}H640`} stroke={ink} strokeWidth="4" opacity=".35"/>)}
      <rect x="134" y="92" width="372" height="136" rx="50" fill="#d46820" stroke={gold} strokeWidth="7"/>
      <path d="M165 166H475M267 99V166M374 99V166" stroke="#873518" strokeWidth="6"/>
      {[115,459].map(x=><rect key={x} x={x} y="139" width="66" height="104" rx="28" fill="#fa9332"/>)}
      <path d="M194 237H446V257H194Z" fill="#a16b46"/>
      {[206,246,286,326,366,406].map(x=><g key={x} transform={`translate(${x} 215)`}><circle cx="26" cy="9" r="6" fill="none" stroke={light} strokeWidth="4"/><path d="M0 0H26V20H0Z" fill={light}/></g>)}
      <path d="M320 0V42" stroke={ink} strokeWidth="7"/><path d="M260 68L297 31H343L380 68Z" fill={gold}/>
    </>}
    {scene==='park' && <>
      <path d="M0 220L60 42L74 109L112 10L160 205L205 170V300H0M640 220L590 55L555 145L514 38L450 300H640" fill="#07423b"/>
      <path d="M176 300V82Q320 0 464 82V300H413V117Q320 66 227 117V300Z" fill="#885338" stroke={ink} strokeWidth="9"/>
      <path d="M280 300Q290 211 335 192L331 115L307 91L369 117L357 158L372 151L435 175L376 205L350 193L333 247L383 259L364 264L325 262L319 300Z" fill={ink}/>
      {[201,439].map(x=><path key={x} transform={`translate(${x} 103)`} d="M-10 48Q-40 20 0 -21Q0 21 21 0Q41 55 -10 48" fill={gold}/>)}
    </>}
    {scene==='lights' && <>
      <path d="M0 0H640V300H0Z" fill="#352336"/>
      {['ABCDEFGH','IJKLMNOPQ','RSTUVWXYZ'].map((letters,i)=><g key={i} transform={`translate(0 ${i*90})`}>
        <path d="M0 5Q320 68 640 5" fill="none" stroke="#130b17" strokeWidth="6"/>
        {letters.split('').map((letter,j)=><g key={j} transform={`translate(${66+62*j} ${44-(j-4)**2})`}>
          <ellipse rx="9" ry="14" fill={[red,gold,'#70edcd','#7fbcff'][(j+i)%4]}/>
          <text y="47" fill={light} textAnchor="middle" fontSize="31" fontWeight="bold">{letter}</text>
        </g>)}
      </g>)}
    </>}
    {scene==='clock' && <>
      <path d="M156 215L245 55H395L480 215Z" fill={ink}/>
      <circle cx="320" cy="102" r="74" fill={light} stroke={gold} strokeWidth="9"/>
      <path d="M320 46V102L274 106" stroke={ink} strokeWidth="7" fill="none"/>
      <path d="M456 0L376 125H414L350 241L481 88H425L548 0Z" fill="#91f3ff"/>
      <path d="M114 185H387V265H114Z" fill={ink} stroke={red} strokeWidth="5"/>
      <text x="144" y="246" fill={red} fontFamily="monospace" fontSize="64" fontWeight="bold">88 mph</text>
    </>}
    {scene==='island' && <>
      <path d="M82 251Q311 144 565 251Z" fill={gold}/>
      <path d="M237 211Q280 73 143 101Q179 60 226 71Q203 10 126 58Q186 -13 253 46Q357 14 378 78Q300 52 280 80Q344 93 332 156Q305 104 264 100L269 215Z" fill="#13473d"/>
      <circle cx="390" cy="181" r="54" fill={light}/><path d="M369 159L379 193L400 190L411 153M379 143L389 172L399 136" fill="none" stroke={red} strokeWidth="10"/>
    </>}
    {scene==='shapes' && <>
      <path d="M0 0H640V300H0Z" fill={ink}/>
      <g fill="none" stroke="#ff4483" strokeWidth="16">
        <circle cx="133" cy="146" r="68"/><path d="M241 211L320 73L399 211Z"/><rect x="445" y="81" width="130" height="130"/>
      </g>
    </>}
    {scene==='ring' && <>
      <path d="M-8 300L181 95L240 92L405 300Z" fill={ink}/>
      <path d="M194 98L135 206L201 164L182 252L228 138L255 178L233 98Z" fill={red}/>
      <ellipse cx="423" cy="183" rx="128" ry="63" transform="rotate(-23 423 183)" fill="none" stroke={gold} strokeWidth="33"/>
      <ellipse cx="423" cy="183" rx="129" ry="64" transform="rotate(-23 423 183)" fill="none" stroke={light} strokeWidth="5"/>
    </>}
    {scene==='dream' && <>
      {Array.from({length:15},(_,i)=><rect key={i} x={i*44} y="0" width="40" height={20+(i*31)%82} fill={ink}/>)}
      <path d="M309 95H331V144L408 181L377 199L320 251L263 199L232 181L309 144Z" fill="#c6d3e2" stroke={ink} strokeWidth="5"/>
      <path d="M233 182Q320 218 407 182L320 251Z" fill="#596b8b"/>
      <ellipse cx="320" cy="254" rx="78" ry="5" fill="#7382ad"/>
    </>}
  </svg>
}
