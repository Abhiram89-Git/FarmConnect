function Wheel({ x, y, r }) {
  return <g transform={`translate(${x} ${y}) scale(${r / 20})`}>
    <circle r="19" fill="#263743" strokeDasharray="4 3" strokeWidth="4" />
    <circle r="12" fill="#ced9db" />
    <circle r="6" fill="#f59f32" />
  </g>
}

function Hitch() {
  return <path d="M82 86L120 25h11l37 61h-15l-28-46-28 46Z" fill="#e34a2b" />
}

function Rotor({ x, y }) {
  return <g transform={`translate(${x} ${y})`}>
    {[0, 60, 120, 180, 240, 300].map(angle =>
      <path key={angle} transform={`rotate(${angle})`} d="M0 0L-4-17 7-21 1-15 5 0" fill="#73858d" />)}
    <circle r="7" fill="#ffb52e" />
  </g>
}

const artwork = {
  tractor: <>
    <path d="M51 96V60h12V24h62l12 40h66l9 34Z" fill="#df4629" />
    <path d="M73 32h45l10 32H73Z" fill="#a8e3ee" />
    <path d="M56 22h76m37 41V36m19 39h14m-14 8h14" strokeWidth="6" />
    <Wheel x={77} y={96} r={37} /><Wheel x={185} y={110} r={22} />
  </>,
  groundnut: <>
    <Wheel x={74} y={103} r={16} />
    <path d="M51 65L156 42 226 74 111 117Z" fill="#536573" />
    <path d="M51 65L156 42 226 74 111 117Z" stroke="#e14b31" strokeWidth="9" />
    {Array.from({ length: 14 }, (_, i) =>
      <path key={i} d={`M${59 + 7.3 * i} ${66 - 1.55 * i}l55 ${45 - 0.86 * i}`} stroke="#c4d4d7" strokeWidth="3" />)}
    <path d="M24 98L61 52 179 82 155 129 24 98Z" fill="none" stroke="#b92f23" strokeWidth="8" />
    <path d="M35 96L98 22 159 122M98 22L158 49" fill="none" stroke="#f55732" strokeWidth="8" />
    <path d="M17 92L159 122 149 134 11 103Z" fill="#768d98" />
    <path d="M207 82v25" strokeWidth="7" />
    <Wheel x={207} y={115} r={15} />
    <circle cx="98" cy="22" r="5" fill="white" />
  </>,
  planter: <>
    <Wheel x={184} y={99} r={24} />
    <path d="M43 78H187L206 30h18M32 92l35-14" fill="none" strokeWidth="7" />
    {[86, 119, 152].map(x => <path key={x} d={`M${x} 65v49l-13 10h23V65Z`} fill="#889da1" />)}
    <path d="M54 31H177L161 74H71Z" fill="#13835f" />
    <path d="M54 31l18-12h121l-16 12Z" fill="#80d3a1" />
    <path d="M177 31l16-12-14 45-18 10Z" fill="#075849" />
    <path d="M68 44h98" stroke="#ffd163" strokeWidth="6" />
    <Wheel x={61} y={104} r={28} />
  </>,
  rotary: <>
    <path d="M70 90L173 30l43-8m-92 44 59-17h36" fill="none" strokeWidth="7" />
    <rect x="41" y="48" width="76" height="46" rx="7" fill="#43535c" />
    <rect x="38" y="35" width="82" height="29" rx="8" fill="#ed4937" />
    <path d="M55 44h46" stroke="#ffb450" strokeWidth="5" />
    <Rotor x={150} y={111} /><Rotor x={183} y={111} />
    <path d="M88 83h99l21 15h-95Z" fill="#ed4937" />
    <Wheel x={78} y={104} r={29} />
  </>,
  combine: <>
    <rect x="81" y="90" width="131" height="42" rx="21" fill="#303d49" />
    {[103,139,175,193].map(x => <circle key={x} cx={x} cy="111" r="12" fill="#92a5ae" />)}
    <path d="M84 91L98 29h45v43h61v26H84Z" fill="#f9bb25" />
    <path d="M94 69l10-34h30v34Z" fill="#70c5db" />
    <path d="M145 44h67l-6 42h-61Z" fill="#13815a" />
    <path d="M93 24h56M160 60h36M160 68h36" strokeWidth="5" />
    <path d="M15 124l41-39 40-12-18 53Z" fill="#da462d" />
    <Rotor x={52} y={92} />
    <path d="M12 127H82" strokeWidth="6" />
  </>,
  chisel: <>
    <Hitch />
    <path d="M53 73h138v18H53Z" fill="#e34324" />
    <path d="M116 81h28l4 38-48 10 25-16Z" fill="#61727e" />
    <path d="M96 124l56-11v10l-67 11Z" fill="#253c47" />
    {[68,129,176].map(x => <circle key={x} cx={x} cy="82" r="4" fill="#ffcf60" />)}
  </>,
  turmeric: <>
    <Hitch />
    <path d="M43 70h162v12H43Zm6 12h10v34H49Zm142 0h10v34h-10Z" fill="#e45924" />
    {Array.from({ length: 7 }, (_, i) =>
      <path key={i} d={`M${57 + i * 22} 112l19-22`} strokeWidth="5" />)}
    <path d="M40 106h167v13H40Z" fill="#ef9531" />
    {[42,76,110,144,178].map(x => <path key={x} d={`M${x} 119l-8 15 29-15Z`} fill="#778e9b" />)}
  </>,
  broadcaster: <>
    <path d="M75 53Q117-27 170 53" strokeWidth="7" fill="none" />
    <path d="M61 42h115l-35 62H97Z" fill="#e45922" />
    <ellipse cx="118" cy="42" rx="57" ry="10" fill="#ffbf4c" />
    <path d="M78 59h82l-6 11H84Z" fill="#ffe5a3" stroke="none" />
    <path d="M119 100v19m1-14h61V85h21" strokeWidth="7" fill="none" />
    <ellipse cx="119" cy="119" rx="51" ry="10" fill="#69808c" />
    <path d="M92 113l24 7 24-7" fill="none" strokeWidth="4" />
  </>,
  thresher: <>
    <path d="M60 130V53h116v76M60 99h116" strokeWidth="8" fill="none" />
    <path d="M82 51L54 18h103l-13 33Z" fill="#ecae20" />
    <path d="M43 47h137v42H43Z" fill="#0c946c" />
    <circle cx="173" cy="68" r="27" fill="#13624e" />
    <circle cx="173" cy="68" r="16" fill="#71c6a1" />
    <path d="M63 62h61M63 71h61" stroke="#f5cc60" strokeWidth="4" />
    <path d="M108 99h59l41 25h-61Z" fill="#aabac0" />
    <Wheel x={76} y={112} r={20} />
  </>,
  cono: <>
    <path d="M80 97L185 21h25M55 104l25-24h67l16 29" fill="none" strokeWidth="7" />
    <path d="M26 119l18 9h133" fill="none" stroke="#00886a" strokeWidth="7" />
    <path d="M49 91l51 12v12l-51 10Zm108 0-51 12v12l51 10Z" fill="#ed782d" />
    {[60,74,88,118,132,146].map(x => <path key={x} d={`M${x} 96v24`} strokeWidth="3" />)}
  </>,
  trencher: <>
    <Hitch />
    <path d="M39 67h171v14H39ZM65 81h14v31H65Zm99 0h14v37h-14Z" fill="#147d9e" />
    <path d="M88 88Q66 115 31 108L24 119Q91 129 98 97ZM158 96Q182 122 216 116l6 11Q154 141 146 106Z" fill="#8ea5b4" />
  </>,
  dryland: <>
    <path d="M57 108l40-20 105-65M180 16l43 15M93 90l25 35" stroke="#147458" fill="none" strokeWidth="8" />
    <path d="M97 121h46l-12 10H84Z" fill="#637883" />
    <Rotor x={57} y={108} />
  </>,
  iron: <>
    <path d="M21 53l137 41" stroke="#965931" strokeWidth="11" />
    <path d="M123 118l37-26 31-65h22M130 84l34 35" strokeWidth="8" fill="none" />
    <path d="M100 128l38-23q37 20 53-15-5 47-91 38Z" fill="#57859a" />
    <circle cx="157" cy="92" r="7" fill="#dc6634" />
  </>
}

export default function MachineImage({ id, name }) {
  return <svg viewBox="0 0 250 150" role="img" aria-label={name}>
    <ellipse cx="125" cy="130" rx="99" ry="8" fill="#183d38" opacity=".12" />
    <g stroke="#253642" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round">
      {artwork[id]}
    </g>
  </svg>
}
