import { useState } from 'react'
import { LocateFixed, MapPin } from 'lucide-react'
import { useFarm } from '../../Farm'
import { placeName } from '../../placeNames'
import { locate } from './Services'

// Approximate reference towns, not district boundaries. GeoNames CC BY 4.0.
const towns = {
  'Tamil Nadu': {
    Salem: [11.65, 78.16], Coimbatore: [11.01, 76.97], Ariyalur: [11.14, 79.08],
    Chennai: [13.09, 80.28], Madurai: [9.92, 78.12]
  },
  'Andhra Pradesh': { Guntur: [16.30, 80.46] },
  Karnataka: { Mysuru: [12.30, 76.64] },
  Maharashtra: { Pune: [18.52, 73.86] },
  Punjab: { Ludhiana: [30.91, 75.85] },
  'Uttar Pradesh': { Lucknow: [26.84, 80.92] },
  Telangana: {
    Adilabad: [19.67, 78.54], 'Bhadradri Kothagudem': [17.55, 80.62, 'kothagudem'],
    Hanumakonda: [18, 79.58], Hyderabad: [17.38, 78.46], Jagtial: [18.79, 78.92],
    Jangaon: [17.73, 79.15], 'Jayashankar Bhupalpally': [18.43, 79.86, 'bhoopalapally'],
    'Jogulamba Gadwal': [16.24, 77.8, 'gadwal'], Kamareddy: [18.32, 78.34],
    Karimnagar: [18.44, 79.13], Khammam: [17.25, 80.14], 'Kumuram Bheem': [19.36, 79.28, 'asifabad'],
    Mahabubabad: [17.60, 80, 'mahabubabad'], Mahabubnagar: [16.74, 77.99, 'mahabubnagar'],
    Mancherial: [18.87, 79.43], Medak: [18.05, 78.26], 'Medchal-Malkajgiri': [17.63, 78.48],
    Mulugu: [18.19, 79.94], Nagarkurnool: [16.48, 78.32], Nalgonda: [17.05, 79.27],
    Narayanpet: [16.75, 77.5], Nirmal: [19.10, 78.34], Nizamabad: [18.67, 78.10],
    Peddapalli: [18.61, 79.37], 'Rajanna Sircilla': [18.39, 78.81, 'rajannasircilla'],
    'Ranga Reddy': [17.25, 78.42, 'rangareddy'], Sangareddy: [17.62, 78.09],
    Siddipet: [18.10, 78.85], Suryapet: [17.14, 79.62], Vikarabad: [17.34, 77.90],
    Wanaparthy: [16.37, 78.07], Warangal: [18, 79.58], 'Yadadri Bhuvanagiri': [17.52, 78.89, 'yadadri']
  }
}

function nearby(areas, latitude, longitude) {
  const matches = []
  for (const area of areas) {
    const point = towns[area.state]?.[area.district]
    if (!Array.isArray(point)) continue
    const [lat, lon] = point
    const km = 111.2 * Math.hypot(latitude - lat, (longitude - lon) * Math.cos(lat * Math.PI / 180))
    if (km <= 60) matches.push({ area, km })
  }
  return matches.sort((a, b) => a.km - b.km).slice(0, 3)
}

export function DistrictFinder() {
  const { t, areas, selectArea } = useFarm()
  const [busy, setBusy] = useState(false)
  const [matches, setMatches] = useState(null)
  const [failed, setFailed] = useState(false)
  async function find() {
    setBusy(true)
    setFailed(false)
    setMatches(null)
    try {
      const { latitude, longitude } = await locate()
      setMatches(nearby(areas, Number(latitude), Number(longitude)))
    } catch (error) {
      if (!error.message.startsWith('geolocation-')) throw error
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }
  return <div className="district-finder">
    <button className="farm-soft" disabled={busy || !areas.length} onClick={find}>
      <LocateFixed size={18} />{busy ? t('Locating…','தேடுகிறது…','వెతుకుతోంది…','खोज जारी…')
        : t('Find nearby districts','அருகிலுள்ள மாவட்டங்கள்','సమీప జిల్లాలు','आसपास के ज़िले')}
    </button>
    {failed && <p role="alert">{t('Location unavailable. Allow access or select a district above.',
      'இருப்பிடம் கிடைக்கவில்லை. அனுமதி அளிக்கவும் அல்லது மேலே மாவட்டத்தைத் தேர்வு செய்யவும்.',
      'స్థానం అందుబాటులో లేదు. అనుమతి ఇవ్వండి లేదా పైన జిల్లా ఎంచుకోండి.',
      'स्थान नहीं मिला। अनुमति दें या ऊपर ज़िला चुनें।')}</p>}
    {matches && <div className="district-options">
      <small role="status">{matches.length ? t('Approximate matches · Choose your district',
        'தோராயமான முடிவுகள் · மாவட்டத்தைத் தேர்வு செய்யவும்','సుమారు అంచనా · మీ జిల్లా ఎంచుకోండి','अनुमानित नतीजे · अपना ज़िला चुनें')
        : t('No supported town within 60 km. Select manually above.',
          '60 கி.மீ.க்குள் பதிவு செய்த ஊர் இல்லை. மேலே தேர்வு செய்யவும்.',
          '60 కి.మీ.లో మద్దతున్న పట్టణం లేదు. పైన ఎంచుకోండి.',
          '60 किमी में कोई सूचीबद्ध शहर नहीं मिला। ऊपर ज़िला चुनें।')}</small>
      {matches.map(({ area }) => <button className="farm-soft" key={`${area.state}:${area.district}`}
        onClick={() => { selectArea(area); setMatches(null) }}>
        {placeName(area.district, t)}, {placeName(area.state, t)}
      </button>)}
      <small>© <a href="https://www.geonames.org/" target="_blank" rel="noopener noreferrer">GeoNames</a> · <a
        href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a></small>
    </div>}
  </div>
}

const farmsUrl = 'https://agrimachinery.nic.in/Index/farmsapp'

export function MachineryLink() {
  const { t } = useFarm()
  return <a className="trade-button" href={farmsUrl} target="_blank" rel="noopener noreferrer">
    {t('FARMS · Government machinery hire','FARMS · அரசு இயந்திர வாடகை','FARMS · ప్రభుత్వ యంత్రాల అద్దె','FARMS · सरकारी यंत्र किराया')} ↗
  </a>
}

function DistrictResources({ state, district, t }) {
  const links = []
  if (state === 'Telangana') {
    const point = towns.Telangana[district]
    if (Array.isArray(point)) {
      const host = point[2] || district.toLowerCase()
      links.push([`https://${host}.telangana.gov.in/`, `${placeName(district, t)} · ${t('District portal','மாவட்ட தளம்','జిల్లా పోర్టల్','ज़िला पोर्टल')}`])
    }
    if (district === 'Nizamabad') {
      links.push(['https://nizamabad.telangana.gov.in/departments/agriculture/', t('Soil testing · Nizamabad & AMC Bodhan',
        'மண் பரிசோதனை · நிஜாமாபாத் & AMC போதன்','భూసార పరీక్షలు · నిజామాబాద్, AMC బోధన్','मिट्टी जाँच · निज़ामाबाद व AMC बोधन')])
    }
    if (district === 'Jagtial') {
      links.push(['https://jagtial.telangana.gov.in/agriculture-department/', t('Input supply, inspections & training',
        'இடுபொருட்கள், ஆய்வு மற்றும் பயிற்சி','వ్యవసాయ సామగ్రి, తనిఖీలు, శిక్షణ','कृषि सामग्री, निरीक्षण और प्रशिक्षण')])
    }
    links.push(['https://www.telangana.gov.in/departments/agriculture-and-co-operation/', t('Telangana agriculture contacts',
      'தெலங்கானா வேளாண் தொடர்புகள்','తెలంగాణ వ్యవసాయ శాఖ సంప్రదింపులు','तेलंगाना कृषि विभाग संपर्क')])
    links.push(['tel:+914023232107', t('State agriculture office','மாநில வேளாண் அலுவலகம்','రాష్ట్ర వ్యవసాయ కార్యాలయం','राज्य कृषि कार्यालय') + ' · 040-23232107'])
  } else if (state === 'Tamil Nadu' && district === 'Coimbatore') {
    links.push(['https://coimbatore.nic.in/agriculture/', t('District crops · Coconut, millets, cotton & sugarcane',
      'மாவட்டப் பயிர்கள் · தென்னை, சிறுதானியம், பருத்தி, கரும்பு','జిల్లా పంటలు · కొబ్బరి, చిరుధాన్యాలు, పత్తి, చెరకు','ज़िले की फ़सलें · नारियल, मोटे अनाज, कपास और गन्ना')])
  }
  links.push(['https://www.myscheme.gov.in/search', t('Find government schemes','அரசுத் திட்டங்களைத் தேடு','ప్రభుత్వ పథకాలు వెతకండి','सरकारी योजनाएँ खोजें')])
  links.push(['https://ppqs.gov.in/divisions/cib-rc/major-uses-of-pesticides', t('PPQS · Pesticide use reference',
    'PPQS · பூச்சிக்கொல்லி பயன்பாட்டுத் தகவல்','PPQS · పురుగుమందుల వినియోగ సమాచారం','PPQS · कीटनाशक उपयोग संदर्भ')])
  return links.map(([url, label]) => <a className="trade-button" key={url} href={url}
    target={url.startsWith('tel:') ? undefined : '_blank'} rel="noopener noreferrer">{label} ↗</a>)
}

export default function LocalServices() {
  const { area: { state, district }, t } = useFarm()
  const searches = [
    ['agricultural market yard', t('Market yards','சந்தைகள்','మార్కెట్ యార్డులు','मंडियाँ')],
    ['agricultural seed fertilizer shop', t('Farm supply shops','வேளாண் கடைகள்','వ్యవసాయ దుకాణాలు','कृषि दुकानें')],
    ['farm equipment rental', t('Machinery rental','இயந்திர வாடகை','యంత్రాల అద్దె','यंत्र किराया')],
    ['agriculture department office', t('Agriculture offices','வேளாண் அலுவலகங்கள்','వ్యవసాయ కార్యాలయాలు','कृषि कार्यालय')]
  ]
  return <details className="trade trade-panel local-services">
    <summary><MapPin size={21} /> {t('Local farm services','உள்ளூர் வேளாண் சேவைகள்','స్థానిక వ్యవసాయ సేవలు','स्थानीय कृषि सेवाएँ')}
      {district && ` · ${placeName(district, t)}`}</summary>
    <div className="trade-stack">
    {district ? <>
      <small>{t('Search Google Maps by district. Check licences, prices and availability directly.',
        'மாவட்டம் மூலம் Google Maps இல் தேடுங்கள். உரிமம், விலை, இருப்பை நேரடியாகச் சரிபார்க்கவும்.',
        'జిల్లాతో Google Maps లో వెతకండి. లైసెన్స్, ధర, లభ్యత నేరుగా నిర్ధారించండి.',
        'Google Maps पर ज़िले से खोजें। लाइसेंस, कीमत और उपलब्धता सीधे जाँचें।')}</small>
      <div className="trade-row">{searches.map(([query, label]) => <a className="trade-button" key={query}
        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${query}, ${district}, ${state}, India`)}`}
        target="_blank" rel="noopener noreferrer">{label} ↗</a>)}</div>
    </> : <p>{t('Choose a district above to find markets, shops and equipment.',
      'சந்தைகள், கடைகள், கருவிகளுக்கு மேலே மாவட்டம் தேர்வு செய்யவும்.',
      'మార్కెట్లు, దుకాణాలు, పరికరాల కోసం పైన జిల్లా ఎంచుకోండి.',
      'मंडी, दुकानें और यंत्र खोजने के लिए ऊपर ज़िला चुनें।')}</p>}
    <div className="trade-row"><DistrictResources state={state} district={district} t={t} /><MachineryLink /></div>
    </div>
  </details>
}
