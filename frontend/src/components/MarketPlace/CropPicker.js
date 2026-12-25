import { useFarm } from '../../Farm'

export function cropNames(t) {
  return {
    cotton: t('Cotton','பருத்தி','పత్తి','कपास'),
    chilli: t('Chilli','மிளகாய்','మిరప','मिर्च'),
    maize: t('Maize','மக்காச்சோளம்','మొక్కజొన్న','मक्का'),
    paddy: t('Paddy','நெல்','వరి','धान'),
    'green-gram': t('Green gram','பாசிப்பயறு','పెసర','मूंग'),
    'black-gram': t('Black gram','உளுந்து','మినుము','उड़द'),
    'red-gram': t('Red gram','துவரை','కంది','अरहर'),
    groundnut: t('Groundnut','நிலக்கடலை','వేరుశనగ','मूंगफली'),
    turmeric: t('Turmeric','மஞ்சள்','పసుపు','हल्दी'),
    soybean: t('Soybean','சோயா','సోయాబీన్','सोयाबीन'),
    sugarcane: t('Sugarcane','கரும்பு','చెరకు','गन्ना'),
    wheat: t('Wheat','கோதுமை','గోధుమ','गेहूँ'),
    millets: t('Millets','சிறுதானியங்கள்','చిరుధాన్యాలు','मोटे अनाज'),
    tomato: t('Tomato','தக்காளி','టమాటా','टमाटर'),
    onion: t('Onion','வெங்காயம்','ఉల్లి','प्याज़'),
  }
}

function CropArt({ crop }) {
  if (crop === 'cotton') return <g>
    <path d="M79 103Q85 77 68 54M79 82L111 52" fill="none" stroke="#775532" strokeWidth="5"/>
    {[[63,44],[110,54]].map(([x,y]) => <g key={x} transform={`translate(${x} ${y})`}>
      <path d="M-28 3L0 29 27 3 3 13Z" fill="#98713d"/>
      <path d="M-3 17C-35 21-30-11-15-10C-12-33 16-34 16-10C37-4 23 24 0 17Z" fill="#fff" stroke="#ccd4cd" strokeWidth="2"/>
      <path d="M-14-10Q-2-5-4 13M15-10Q6-3 7 9" stroke="#e1e6e4" strokeWidth="3" fill="none"/>
    </g>)}
  </g>
  if (crop === 'chilli') return <g>
    {[0,1].map(i => <g key={i} transform={`translate(${i*30} ${i*8}) rotate(${i*15} 80 60)`}>
      <path d="M75 29C113 27 89 88 29 93Q57 78 62 47Q63 35 75 29" fill={i ? '#d83124':'#f45328'}/>
      <path d="M68 35L79 23Q80 12 93 9L96 13Q84 17 86 26L95 41 80 33Z" fill="#28753f"/>
      <path d="M71 43Q70 59 56 73" stroke="#ff9a6c" strokeWidth="4" fill="none"/>
    </g>)}
  </g>
  if (crop === 'maize') return <g transform="rotate(28 80 60)">
    <rect x="63" y="12" width="36" height="83" rx="18" fill="#e59915"/>
    {Array.from({length:8}, (_,i) => <path key={i} d={`M69 ${22+i*9}h27`} stroke="#ffdb50" strokeWidth="7" strokeDasharray="7 2"/>)}
    <path d="M81 108Q47 90 50 40Q74 55 81 90Q85 54 112 38Q111 88 81 108" fill="#398341"/>
    <path d="M81 108L56 56 83 88 106 52Z" fill="#80b540"/>
  </g>
  if (crop === 'paddy' || crop === 'wheat' || crop === 'millets') return <g>
    {[-28,0,28].map(angle => <g key={angle} transform={`rotate(${angle} 80 96)`}>
      <path d="M80 104V20" stroke="#99702e" strokeWidth="3"/>
      {Array.from({length:5}, (_,i) => <path key={i} transform={`translate(80 ${23+i*10})`} d="M0 9Q-13 9-12-5Q0-3 0 9Q0-3 12-5Q13 9 0 9" fill="#e7a525"/>)}
    </g>)}
  </g>
  if (crop === 'tomato') return <g>
    <ellipse cx="80" cy="64" rx="46" ry="38" fill="#e83d27"/>
    <path d="M46 31L72 34 64 17 82 28 96 13 92 31 118 32 93 41 91 53 78 43 55 49 67 37Z" fill="#307844"/>
    <path d="M47 65Q48 56 54 54" stroke="#ff9872" strokeWidth="7" strokeLinecap="round" fill="none"/>
  </g>
  if (crop === 'onion') return <g>
    <path d="M80 12C78 36 36 33 36 70C36 114 124 114 124 70C124 33 82 36 80 12" fill="#ae4371"/>
    <path d="M79 28Q34 76 73 99M83 28Q127 76 87 99M81 35V99" stroke="#e59bb7" strokeWidth="4" fill="none"/>
  </g>
  if (crop === 'sugarcane') return <g>
    {[-22,0,22].map(angle => <g key={angle} transform={`rotate(${angle} 80 95)`}>
      <rect x="71" y="13" width="18" height="88" rx="4" fill="#568338"/>
      <path d="M73 18V99" stroke="#a4b54b" strokeWidth="7"/>
      <path d="M69 35h22M69 56h22M69 77h22" stroke="#d9c780" strokeWidth="5"/>
    </g>)}
  </g>
  if (crop === 'turmeric' || crop === 'groundnut') return <g>
    {[0,1,2].map(i => <g key={i} transform={`translate(${49+32*i} 57) rotate(${i*25-19})`}>
      <path d="M-14-19C-14-42 14-42 14-19Q9-1 14 14C22 46-20 46-14 14Q-8-1-14-19" fill={crop === 'turmeric' ? '#f69d1a' : '#dbac61'} stroke="#b67629" strokeWidth="2"/>
      <path d="M-12-19q13 5 24 0M-10-6q10 4 20 0M-11 9q10 4 22 0M-13 22q13 4 26 0" stroke="#b67629" strokeWidth="2" fill="none"/>
    </g>)}
  </g>
  const bean = { 'green-gram':'#72a839', 'red-gram':'#b05a32', 'black-gram':'#34343c', soybean:'#dcad50' }[crop]
  if (bean) return <g>
    <path d="M20 60H140Q133 104 80 104Q28 104 20 60" fill="#b96532"/>
    <ellipse cx="80" cy="60" rx="60" ry="16" fill="#804526"/>
    {Array.from({length:18}, (_,i) => <g key={i} transform={`translate(${35+i%6*17+Math.sin(i)*4} ${39+Math.floor(i/6)*12}) rotate(${i*47})`}>
      <ellipse rx="10" ry="8" fill={bean} stroke="#263d2244" strokeWidth="2"/>
      <path d="M-4-2Q0-5 4-2" stroke="#ffedbe" strokeWidth="2" fill="none"/>
    </g>)}
  </g>
  return <path fill="#378752" d="M76 103V76Q24 81 24 27Q75 25 80 66Q85 15 139 17Q135 73 84 74V103Z"/>
}

export function commodityCrop(name) {
  const normalized = name.toLowerCase().replace(/[^a-z]/g, '')
  const aliases = [
    ['paddy', ['paddy', 'rice']],
    ['chilli', ['chilli', 'chili']],
    ['maize', ['maize', 'corn']],
    ['green-gram', ['greengram', 'moong']],
    ['black-gram', ['blackgram', 'urad']],
    ['turmeric', ['turmeric']],
    ['red-gram', ['redgram', 'arhar', 'tur']],
    ...['cotton', 'groundnut', 'soybean', 'sugarcane', 'wheat', 'millets', 'tomato', 'onion'].map(crop => [crop, [crop]])
  ]
  return aliases.find(([, names]) => names.some(alias => normalized.startsWith(alias)))?.[0]
}

export function CropPicture({ crop, name }) {
  return <svg viewBox="0 0 160 116" role="img" aria-label={name} className="crop-art">
    <ellipse cx="80" cy="102" rx="52" ry="6" fill="#314e3520"/>
    <CropArt crop={crop} />
  </svg>
}

export function CropPicker({ value, onChange, marketplace = false }) {
  const { t } = useFarm()
  const names = Object.entries(cropNames(t))
  return <div className="crop-picker" role="group" aria-label={t('Filter by crop','பயிர் தேர்வு','పంట ఎంపిక','फसल चुनें')}>
    {names.filter(([id], i) => i < 5 || id === 'tomato').map(([id, name]) => <button key={id} type="button" aria-label={name} aria-pressed={value === id}
      onClick={() => onChange(value === id ? '' : id)}>
      <CropPicture crop={id} name={name} />
      <span>{name}</span>
    </button>)}
    <select className="trade-button" aria-label={t('Choose crop','பயிரைத் தேர்வு செய்க','పంట ఎంచుకోండి','फसल का चयन')} value={value} onChange={e => onChange(e.target.value)}>
      <option value="">{t('All crops','அனைத்துப் பயிர்கள்','అన్ని పంటలు','सभी फसलें')}</option>
      {names.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      {marketplace && <option value="other">{t('Other crops','பிற பயிர்கள்','ఇతర పంటలు','अन्य फसलें')}</option>}
    </select>
  </div>
}
