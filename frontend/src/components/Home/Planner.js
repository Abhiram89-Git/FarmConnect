import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useFarm } from '../../Farm'
import { locationLabel } from '../../placeNames'
import { farmAlerts, weatherAdvice } from '../../weatherAlerts'
import { cropGuide, soilName } from '../Crops'
import { Results, rupees, useResults } from '../MarketPlace/shared'
import { farmGuides } from './Guides'

function CropMatch() {
  const { t, area } = useFarm()
  const [season, setSeason] = useState('')
  const [soil, setSoil] = useState('')
  const [expanded, setExpanded] = useState(false)
  const crops = cropGuide(t)
  const soils = [...new Set(crops.flatMap(crop => crop.soilType))]
    .filter(name => !['Well-drained', 'All types', 'Loamy Soil'].includes(name))
  const local = crop => area.district === 'Coimbatore' && ['Cotton', 'Millets', 'Sugarcane'].includes(crop.name)
  const regional = crop => crop.suitableDist.split(', ').includes(area.state)
  const rank = crop => local(crop) ? 2 : Number(regional(crop))
  const matches = crops.filter(crop =>
    (!season || crop.category.includes(season) || crop.category === 'Year-round') &&
    (!soil || crop.soilType.includes(soil) || (soil === 'Loamy' && crop.soilType.includes('Loamy Soil'))))
    .sort((a, b) => rank(b) - rank(a))
  return <section className="trade-panel trade-stack">
    <h2>{t('Compare crops','பயிர்களை ஒப்பிடுக','పంటల పోలిక','फ़सलों की तुलना')}</h2>
    <div className="trade-fields">
      <label>{t('Growing season','பருவம்','పంట కాలం','फ़सल का मौसम')}
        <select value={season} onChange={event => setSeason(event.target.value)}>
          <option value="">{t('All seasons','எல்லா பருவங்களும்','అన్ని కాలాలు','सभी मौसम')}</option>
          <option value="Kharif">{t('Kharif · Monsoon','காரிஃப் · மழைக்காலம்','ఖరీఫ్ · వానాకాలం','खरीफ · मानसून')}</option>
          <option value="Rabi">{t('Rabi · Winter','ரபி · குளிர்காலம்','రబీ · శీతాకాలం','रबी · सर्दी')}</option>
        </select>
      </label>
      <label>{t('Soil type','மண் வகை','నేల రకం','मिट्टी का प्रकार')}
        <select value={soil} onChange={event => setSoil(event.target.value)}>
          <option value="">{t('Not sure · Show all','தெரியவில்லை · அனைத்தும்','తెలియదు · అన్నీ','पता नहीं · सभी')}</option>
          {soils.map(name => <option key={name} value={name}>{soilName(name, t)}</option>)}
        </select>
      </label>
    </div>
    <small>{t('Guide examples only. Regional examples appear first when available. Confirm local sowing dates, drainage and water supply before planting.',
      'வழிகாட்டி எடுத்துக்காட்டுகள் மட்டும். உள்ளூர் உதாரணங்கள் இருந்தால் முதலில் வரும். விதைப்பு நேரம், வடிகால் மற்றும் நீர் வசதியை உறுதி செய்யவும்.',
      'ఇవి ఉదాహరణలు మాత్రమే. అందుబాటులో ఉంటే ప్రాంతీయ పంటలు మొదట కనిపిస్తాయి. విత్తే సమయం, నీటి పారుదల, లభ్యత నిర్ధారించండి.',
      'सिर्फ़ उदाहरण। उपलब्ध होने पर क्षेत्रीय उदाहरण पहले हैं। बुवाई से पहले स्थानीय समय, जल निकासी और पानी की उपलब्धता जाँचें।')}</small>
    <div id="planner-matches">{(expanded ? matches : matches.slice(0, 3)).map(crop =>
      <Link key={crop.id} to={`/crops?q=${crop.name}`}>
        <strong>{t(crop.name, ...crop.names)} →</strong>
        <span>{crop.season} · {crop.soilType.filter(name => name !== 'All types').map(name => soilName(name, t)).join(', ')}</span>
        <small>{local(crop) ? locationLabel(area.district, t) : regional(crop) ? locationLabel(area.state, t) :
          t('General example','பொது உதாரணம்','సాధారణ ఉదాహరణ','सामान्य उदाहरण')}</small>
      </Link>)}</div>
    {matches.length > 3 && <button className="trade-button" aria-controls="planner-matches" aria-expanded={expanded}
      onClick={() => setExpanded(!expanded)}>
      {expanded ? t('Show fewer crops','குறைவாகக் காட்டு','తక్కువ చూపించు','कम फ़सलें दिखाएँ')
        : `${t('Show all crops','அனைத்து பயிர்கள்','అన్ని పంటలు','सभी फ़सलें')} (${matches.length})`}
    </button>}
    {!matches.length && <div role="status" className="trade-stack">
      {t('No exact guide match. This does not rule out local varieties.', 'பொருத்தம் இல்லை. உள்ளூர் ரகங்கள் இருக்கலாம்.',
        'సరిపోలిన ఉదాహరణ లేదు. స్థానిక రకాలు ఉండవచ్చు.', 'सटीक उदाहरण नहीं मिला। स्थानीय किस्में संभव हैं।')}
      <button className="trade-button" onClick={() => { setSoil(''); setSeason('') }}>{t('Show all crops','அனைத்து பயிர்கள்','అన్ని పంటలు','सभी फ़सलें')}</button>
    </div>}
    {area.district === 'Coimbatore' && <a href="https://coimbatore.nic.in/agriculture/" target="_blank" rel="noopener noreferrer">
      {t('Coimbatore agriculture department','கோவை வேளாண் துறை','కోయంబత్తూరు వ్యవసాయ శాఖ','कोयंबटूर कृषि विभाग')} ↗</a>}
  </section>
}

function FieldWeather() {
  const { t, area: { district, state } } = useFarm()
  const result = useResults(district ? `/weather?${new URLSearchParams({ location: district, state })}` : null, 0)
  const advice = weatherAdvice(t)
  const fallback = t('Check local weather and root-zone moisture before fieldwork.', 'வயல் வேலைக்கு முன் உள்ளூர் வானிலை மற்றும் வேர் பகுதி ஈரத்தைப் பார்க்கவும்.',
    'పొలం పనికి ముందు స్థానిక వాతావరణం, వేర్ల వద్ద తేమ చూడండి.', 'काम से पहले स्थानीय मौसम और जड़ों के पास नमी जाँचें।')
  return <section className="trade-panel trade-stack">
    <h2>{t('Weather and fieldwork','வானிலையும் வயல் பணியும்','వాతావరణం, పొలం పనులు','मौसम और खेत का काम')}</h2>
    {!district ? t('Choose a district above for forecast checks.', 'முன்னறிவிப்புக்கு மேலே மாவட்டம் தேர்வு செய்யவும்.',
      'సూచనలకు పైన జిల్లా ఎంచుకోండి.', 'पूर्वानुमान के लिए ऊपर ज़िला चुनें।') :
      <Results result={result}>{report => report.stale || !report.forecast.length
        ? <p>{t('No fresh forecast.', 'புதிய முன்னறிவிப்பு இல்லை.', 'తాజా సూచన లేదు.', 'ताज़ा पूर्वानुमान नहीं मिला।')} {fallback}</p>
        : <div className="trade-fields">{report.forecast.slice(0, 3).map(day => {
          const alerts = farmAlerts(day)
          return <article key={day.date} className="trade-stack">
            <strong>{locationLabel(district, t)} · {day.date}</strong>
            <span>{day.low}–{day.high}°C · {t('Rain chance','மழை வாய்ப்பு','వర్ష సూచన','बारिश की संभावना')} {day.rain}%</span>
            {alerts.length ? alerts.map(key => <span key={key}>{advice[key]}</span>) : fallback}
          </article>
        })}</div>}</Results>}
    {result.rows && <a href="/weather-sources.txt" target="_blank" rel="noreferrer">
      {t('Data sources', 'தரவு ஆதாரங்கள்', 'డేటా మూలాలు', 'डेटा स्रोत')} · {result.rows.source}</a>}
  </section>
}

function SoilReport() {
  const { t } = useFarm()
  const [ph, setPh] = useState('')
  const [levels, setLevels] = useState({})
  const nutrients = {
    N: t('Nitrogen','தழைச்சத்து','నత్రజని','नाइट्रोजन'),
    P: t('Phosphorus','மணிச்சத்து','భాస్వరం','फॉस्फोरस'),
    K: t('Potassium','சாம்பல் சத்து','పొటాషియం','पोटैशियम')
  }
  const valid = ph !== '' && Number(ph) >= 0 && Number(ph) <= 14
  const list = level => Object.keys(nutrients).filter(key => levels[key] === level).join(', ')
  return <section className="trade-panel trade-stack">
    <h2>{t('Read a soil report','மண் அறிக்கையைப் புரிந்துகொள்ள','భూసార నివేదిక','मिट्टी की रिपोर्ट समझें')}</h2>
    <small>{t('Use the ratings printed by your lab. These entries stay on this page.', 'ஆய்வக மதிப்பீடுகளை உள்ளிடவும். இவை இந்தப் பக்கத்தில் மட்டுமே இருக்கும்.',
      'ల్యాబ్ ఇచ్చిన స్థాయులు వాడండి. వివరాలు ఈ పేజీలోనే ఉంటాయి.', 'लैब की दी हुई श्रेणियाँ चुनें। जानकारी इसी पन्ने पर रहती है।')}</small>
    <div className="trade-fields">
      <label>pH<input type="number" inputMode="decimal" min="0" max="14" step="any" placeholder="0–14" value={ph} onChange={event => setPh(event.target.value)} /></label>
      {Object.entries(nutrients).map(([key, name]) => <label key={key}>{name} ({key})
        <select value={levels[key] || ''} onChange={event => setLevels({ ...levels, [key]: event.target.value })}>
          <option value="">{t('Not tested','சோதிக்கவில்லை','పరీక్షించలేదు','जाँच नहीं हुई')}</option>
          <option value="low">{t('Low','குறைவு','తక్కువ','कम')}</option>
          <option value="medium">{t('Medium','நடுத்தரம்','మధ్యస్థం','मध्यम')}</option>
          <option value="high">{t('High','அதிகம்','అధికం','अधिक')}</option>
        </select>
      </label>)}
    </div>
    <div className="trade-stack" aria-live="polite">
      {ph !== '' && (!valid ? <span role="alert">{t('Enter pH from 0 to 14.', 'pH 0 முதல் 14 வரை.', 'pH 0 నుండి 14 వరకు.', 'pH 0 से 14 तक भरें।')}</span> :
        <strong>pH {ph} · {Number(ph) < 7 ? t('Acidic','அமிலம்','ఆమ్లం','अम्लीय') : Number(ph) > 7 ? t('Alkaline','காரம்','క్షారం','क्षारीय') : t('Neutral','நடுநிலை','తటస్థం','उदासीन')}</strong>)}
      {list('low') && <span>{list('low')} · {t('Low: ask the lab for a crop-specific nutrient plan.', 'குறைவு: பயிருக்கான சத்துத் திட்டத்தை ஆய்வகத்தில் கேட்கவும்.', 'తక్కువ: పంటకు పోషక ప్రణాళిక అడగండి.', 'कम: लैब से फ़सल के लिए पोषण योजना लें।')}</span>}
      {list('medium') && <span>{list('medium')} · {t('Medium: review crop needs with the lab.', 'நடுத்தரம்: பயிர் தேவையை ஆய்வகத்தில் கேட்கவும்.', 'మధ్యస్థం: పంట అవసరాలు ల్యాబ్‌తో చర్చించండి.', 'मध्यम: लैब से फ़सल की ज़रूरत पूछें।')}</span>}
      {list('high') && <span>{list('high')} · {t('High: check before adding more.', 'அதிகம்: மேலும் இடும் முன் சரிபார்க்கவும்.', 'అధికం: మరింత వేసే ముందు నిర్ధారించండి.', 'अधिक: और डालने से पहले जाँचें।')}</span>}
    </div>
    <small>{t('pH alone cannot determine fertilizer or lime rates. Use your Soil Health Card or consult a soil lab.',
      'pH மட்டும் உரம் அல்லது சுண்ணாம்பு அளவைத் தீர்மானிக்காது. மண் வள அட்டை அல்லது ஆய்வக ஆலோசனையைப் பயன்படுத்தவும்.',
      'pH ఒక్కటే ఎరువు లేదా సున్నం మోతాదును నిర్ణయించదు. భూసార కార్డు లేదా ల్యాబ్ సలహా తీసుకోండి.',
      'सिर्फ़ pH से खाद या चूने की मात्रा तय नहीं होती। मृदा स्वास्थ्य कार्ड या लैब की सलाह लें।')}</small>
  </section>
}

function SchemeMatch() {
  const { t, lang } = useFarm()
  const [goal, setGoal] = useState('soil')
  const [income, insurance, soil, credit] = farmGuides(t, lang).schemes
  const options = {
    soil: [t('Soil testing','மண் பரிசோதனை','భూసార పరీక్ష','मिट्टी की जाँच'), soil],
    insurance: [t('Crop insurance','பயிர் காப்பீடு','పంట బీమా','फ़सल बीमा'), insurance],
    credit: [t('Farm credit','வேளாண் கடன்','వ్యవసాయ రుణం','कृषि ऋण'), credit],
    income: [t('Landholding family support','நிலமுள்ள குடும்ப உதவி','భూమి ఉన్న కుటుంబ సహాయం','भूमिधारक परिवार सहायता'), income]
  }
  const [, scheme] = options[goal]
  return <section className="trade-panel trade-stack">
    <h2>{t('Find a scheme','திட்டம் தேடுக','పథకం వెతకండి','योजना खोजें')}</h2>
    <label>{t('What do you need?', 'உங்கள் தேவை என்ன?', 'మీకు ఏం కావాలి?', 'आपको क्या चाहिए?')}
      <select value={goal} onChange={event => setGoal(event.target.value)}>
        {Object.entries(options).map(([key, [name]]) => <option key={key} value={key}>{name}</option>)}
      </select>
    </label>
    <strong aria-live="polite">{scheme.title}</strong>
    {scheme.detail}
    <a href={scheme.url} target="_blank" rel="noopener noreferrer">{scheme.action} ↗</a>
    <a href="https://www.myscheme.gov.in/search" target="_blank" rel="noopener noreferrer">
      {t('Verify eligibility and explore other schemes','தகுதி மற்றும் பிற திட்டங்களை அறிய','అర్హత, ఇతర పథకాలు చూడండి','पात्रता और अन्य योजनाएँ जाँचें')} · myScheme ↗</a>
  </section>
}

function Profitability() {
  const { t, lang } = useFarm()
  const [estimate, setEstimate] = useState(null)
  function calculate(event) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const hundredths = key => Math.round(Number(data.get(key)) * 100)
    const harvest = hundredths('acres') * hundredths('yield')
    const costs = hundredths('costs')
    const revenue = Math.round(harvest * hundredths('price') / 10000)
    setEstimate({ kg: harvest / 10000, revenue: revenue / 100, profit: (revenue - costs) / 100,
      breakEven: Math.ceil(costs * 10000 / harvest) / 100 })
  }
  const number = { type: 'number', min: '0.01', max: '1000000', step: '0.01', required: true }
  return <section className="trade-panel trade-stack">
    <h2>{t('Crop profitability calculator','பயிர் லாபக் கணக்கீடு','పంట లాభాల కాలిక్యులేటర్','फ़सल लाभ कैलकुलेटर')}</h2>
    <form className="trade-stack" onSubmit={calculate} onChange={() => setEstimate(null)}>
      <div className="trade-fields">
        <label>{t('Area (acres)','பரப்பு (ஏக்கர்)','విస్తీర్ణం (ఎకరాలు)','क्षेत्र (एकड़)')}<input {...number} name="acres" max="10000" /></label>
        <label>{t('Expected yield (kg/acre)','விளைச்சல் (கிலோ/ஏக்கர்)','దిగుబడి (కిలోలు/ఎకరం)','उपज (किलो/एकड़)')}<input {...number} name="yield" /></label>
        <label>{t('Total season costs (₹)','மொத்த பருவச் செலவு (₹)','మొత్తం సీజన్ ఖర్చు (₹)','मौसम का कुल खर्च (₹)')}<input {...number} min="0" max="1000000000" name="costs" /></label>
        <label>{t('Selling price (₹/kg)','விற்பனை விலை (₹/கிலோ)','అమ్మకపు ధర (₹/కిలో)','बिक्री भाव (₹/किलो)')}<input {...number} max="10000" name="price" /></label>
      </div>
      <button className="trade-button trade-primary">{t('Estimate profit','லாபம் கணக்கிடு','లాభం అంచనా','लाभ का अनुमान')}</button>
    </form>
    {estimate && <output className="trade-stack">
      <span>{t('Harvest','அறுவடை','దిగుబడి','उपज')}: {estimate.kg} kg</span>
      <span>{t('Revenue','வருவாய்','ఆదాయం','आय')}: {rupees(estimate.revenue, lang)}</span>
      <strong>{estimate.profit < 0 ? t('Estimated loss','மதிப்பிட்ட நஷ்டம்','అంచనా నష్టం','अनुमानित नुकसान')
        : t('Estimated profit','மதிப்பிட்ட லாபம்','అంచనా లాభం','अनुमानित लाभ')}: {rupees(Math.abs(estimate.profit), lang)}</strong>
      <span>{t('Break-even price','செலவை ஈடுசெய்யும் விலை','ఖర్చు తిరిగి వచ్చే ధర','लागत वसूली भाव')}: {rupees(estimate.breakEven, lang)}/kg</span>
    </output>}
  </section>
}

export default function Planner() {
  return <div className="trade trade-stack farm-planner">
    <CropMatch />
    <Profitability />
    <FieldWeather />
    <SoilReport />
    <SchemeMatch />
  </div>
}
