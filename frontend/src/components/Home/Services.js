import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { CloudSun, LocateFixed, MapPin, Mic, MicOff, RefreshCw, Sprout, Square, Volume2 } from 'lucide-react'
import { useFarm, api, Loading, useDictation, VoiceSearch } from '../../Farm'
import { actionError } from '../../actionErrors'
import { Results, useResults } from '../MarketPlace/shared'
import { useMarketHighlights } from './HomeOverview'
import { chatTopics, matchingTopics } from './chatTopics'
import { commodityCrop, cropNames, CropPicture } from '../MarketPlace/CropPicker'
import { currentAlerts, farmAlerts, weatherAdvice } from '../../weatherAlerts'
import { locationLabel, placeName } from '../../placeNames'
import PriceTrends from './PriceTrends'

function useRequest() {
  const [state, setState] = useState({})
  const latest = useRef(0)
  const run = useCallback(async load => {
    const id = ++latest.current
    setState({ busy: true })
    try {
      const data = await load()
      if (id === latest.current) setState({ data })
    } catch (error) {
      if (id === latest.current) setState({ error })
    }
  }, [])
  return { ...state, run }
}

function Feedback({ busy, error }) {
  const { t } = useFarm()
  if (busy) return <Loading />
  if (!error) return null
  if (error.message === 'Request timed out. Please try again.') return <p role="alert">{actionError(error.message, t)}</p>
  let message = t('Service unavailable. Please retry.', 'சேவை கிடைக்கவில்லை. மீண்டும் முயலவும்.', 'సేవ అందుబాటులో లేదు. మళ్లీ ప్రయత్నించండి.', 'सेवा उपलब्ध नहीं है। फिर कोशिश करें।')
  if (error.message.includes('not configured')) message = t('This service is not configured yet.', 'இந்தச் சேவை இன்னும் அமைக்கப்படவில்லை.', 'ఈ సేవ ఇంకా అమర్చబడలేదు.', 'यह सेवा अभी चालू नहीं की गई है।')
  if (error.message.includes('Location not found')) message = t('Location unavailable. Enter a nearby town.', 'இருப்பிடம் கிடைக்கவில்லை. அருகிலுள்ள நகரத்தை உள்ளிடவும்.', 'స్థానం దొరకలేదు. సమీప పట్టణం నమోదు చేయండి.', 'स्थान नहीं मिला। नज़दीकी शहर दर्ज करें।')
  if (error.message === 'geolocation-1') message = t('Location permission is blocked. Allow location access in your browser settings, then try again or enter a nearby town.', 'இருப்பிட அனுமதி தடுக்கப்பட்டுள்ளது. உலாவி அமைப்புகளில் அனுமதித்து மீண்டும் முயலவும் அல்லது அருகிலுள்ள நகரத்தை உள்ளிடவும்.', 'స్థాన అనుమతి నిరోధించబడింది. బ్రౌజర్ సెట్టింగ్‌లలో అనుమతించి మళ్లీ ప్రయత్నించండి లేదా సమీప పట్టణం నమోదు చేయండి.', 'लोकेशन की अनुमति बंद है। ब्राउज़र सेटिंग में अनुमति देकर फिर कोशिश करें या नज़दीकी शहर दर्ज करें।')
  if (error.message === 'geolocation-2') message = t('Your device could not determine its location. Check that device location services are on, or enter a nearby town.', 'சாதனத்தின் இருப்பிடத்தைக் கண்டறிய முடியவில்லை. சாதன இருப்பிடச் சேவைகள் இயங்குகிறதா பார்க்கவும் அல்லது அருகிலுள்ள நகரத்தை உள்ளிடவும்.', 'మీ పరికరం స్థానాన్ని గుర్తించలేకపోయింది. పరికర స్థాన సేవలు ఆన్‌లో ఉన్నాయో చూడండి లేదా సమీప పట్టణం నమోదు చేయండి.', 'आपका उपकरण लोकेशन नहीं ढूँढ सका। उपकरण की लोकेशन सेवाएँ चालू हैं या नहीं जाँचें या नज़दीकी शहर दर्ज करें।')
  if (error.message === 'geolocation-3') message = t('Finding your location timed out. Try again or enter a nearby town.', 'இருப்பிடத்தைக் கண்டறிய நேரம் முடிந்தது. மீண்டும் முயலவும் அல்லது அருகிலுள்ள நகரத்தை உள்ளிடவும்.', 'స్థానాన్ని గుర్తించడానికి సమయం మించిపోయింది. మళ్లీ ప్రయత్నించండి లేదా సమీప పట్టణం నమోదు చేయండి.', 'लोकेशन ढूँढने का समय समाप्त हुआ। फिर कोशिश करें या नज़दीकी शहर दर्ज करें।')
  if (error.message === 'geolocation-unsupported') message = t('Device location is not supported in this browser. Open the site in a browser with location support over HTTPS or localhost, or enter a nearby town.', 'இந்த உலாவியில் சாதன இருப்பிட வசதி இல்லை. HTTPS அல்லது localhost வழியாக இருப்பிட வசதியுள்ள உலாவியில் திறக்கவும் அல்லது அருகிலுள்ள நகரத்தை உள்ளிடவும்.', 'ఈ బ్రౌజర్‌లో పరికర స్థానం మద్దతు లేదు. HTTPS లేదా localhost ద్వారా స్థాన మద్దతున్న బ్రౌజర్‌లో తెరవండి లేదా సమీప పట్టణం నమోదు చేయండి.', 'इस ब्राउज़र में उपकरण की लोकेशन उपलब्ध नहीं है। HTTPS या localhost पर लोकेशन सुविधा वाले ब्राउज़र में खोलें या नज़दीकी शहर दर्ज करें।')
  if (error.message.includes('limit reached')) message = t('Usage limit reached. Please try again later.', 'பயன்பாட்டு வரம்பு முடிந்தது. பிறகு முயலவும்.', 'వినియోగ పరిమితి చేరింది. తర్వాత ప్రయత్నించండి.', 'सीमा पूरी हो गई है। बाद में कोशिश करें।')
  return <p role="alert">{message}</p>
}

export function locate() {
  return new Promise((resolve, reject) => {
    const unavailable = error => reject(new Error(`geolocation-${error.code}`))
    if (!navigator.geolocation) {
      reject(new Error('geolocation-unsupported'))
      return
    }
    navigator.geolocation.getCurrentPosition(({ coords }) => resolve({
      latitude: coords.latitude.toFixed(2), longitude: coords.longitude.toFixed(2)
    }), unavailable, { timeout: 10000, maximumAge: 300000 })
  })
}

export function Weather() {
  const { t, lang, area, user, setWeatherNotice } = useFarm()
  const { data, run, ...status } = useRequest()
  const advice = weatherAdvice(t)
  const alerts = data && !data.stale ? currentAlerts(data) : []
  useEffect(() => {
    if (!user || !data || data.stale) {
      if (status.error || data?.stale) setWeatherNotice(null)
      return
    }
    const important = currentAlerts(data).filter(key => ['wind', 'heat', 'rain'].includes(key))
    const id = `${data.location}:${data.time.slice(0, 10)}:${important.join(',')}`
    setWeatherNotice(previous => important.length ? {
      id, location: data.location, time: data.time, alerts: important,
      read: previous?.id === id && previous.read, expires: Date.now() + 3600000
    } : null)
  }, [data, status.error, user, setWeatherNotice])
  const [town, setTown] = useState(area.district)
  const [selected, setSelected] = useState(null)
  const [editing, setEditing] = useState(false)
  const [showHint, setShowHint] = useState(false)
  const [locating, setLocating] = useState(false)
  const query = town.trim()
  const checking = status.busy && !editing
  const towns = useResults(editing && query.length >= 2 ? `/weather/towns?q=${encodeURIComponent(query)}` : null, 0, 350)
  useEffect(() => {
    if (area.district) run(() => api(`/weather?${new URLSearchParams({ location: area.district, state: area.state })}`))
  }, [area.district, area.state, run])
  function load(params, place) {
    setShowHint(false)
    setEditing(false)
    run(async () => {
      const report = await api(`/weather?${new URLSearchParams(await params)}`)
      return place ? { ...report, location: [place.label, place.detail].filter(Boolean).join(', ') } : report
    })
  }
  function submit(event) {
    event.preventDefault()
    if (checking) return
    if (query.length < 2) {
      setShowHint(true)
      event.currentTarget.querySelector('input').focus()
      return
    }
    check(selected)
  }
  function check(place) {
    if (!place) return load({ location: query, state: query === area.district ? area.state : '' })
    setTown(place.label)
    setSelected(place)
    load({ latitude: place.latitude, longitude: place.longitude }, place)
  }
  function checkLocation() {
    setLocating(true)
    load(locate().finally(() => setLocating(false)))
  }
  const date = new Intl.DateTimeFormat(lang, { weekday: 'short', day: 'numeric', month: 'short' })
  const label = t('Town in India', 'இந்திய நகரம்', 'భారతదేశంలోని పట్టణం', 'भारत में शहर')
  return <section className="weather-card">
    <div className="weather-header">
      <h2><CloudSun aria-hidden="true" /> {t('Local weather', 'உள்ளூர் வானிலை', 'స్థానిక వాతావరణం', 'स्थानीय मौसम')}</h2>
      <button className="farm-soft" disabled={status.busy} onClick={checkLocation}><LocateFixed size={16} /> {locating
        ? t('Locating…', 'இருப்பிடம் தேடுகிறது…', 'స్థానాన్ని గుర్తిస్తోంది…', 'लोकेशन ढूँढ रहे हैं…')
        : t('Use my location', 'என் இருப்பிடம்', 'నా స్థానం', 'मेरा स्थान')}</button>
    </div>
    <div className="weather-controls">
      <form className="farm-row" onSubmit={submit}>
        <VoiceSearch label={label} value={town} maxLength={80} suggestions={towns.rows} onSelect={check}
          onChange={value => { setTown(value); setSelected(null); setEditing(true); setShowHint(value.trim().length < 2) }} />
        <button disabled={checking}>{checking
          ? t('Checking…', 'பார்க்கிறோம்…', 'చూస్తున్నాం…', 'जाँच रहे हैं…')
          : t('Check', 'பார்க்க', 'చూడండి', 'देखें')}</button>
      </form>
    </div>
    {showHint && <p role="alert">{t('Type at least 2 letters of your town, for example Khammam.', 'உங்கள் ஊரின் பெயரில் குறைந்தது 2 எழுத்துகளை உள்ளிடவும்.', 'మీ ఊరి పేరులో కనీసం 2 అక్షరాలు నమోదు చేయండి.', 'अपने शहर के नाम के कम से कम 2 अक्षर लिखें।')}</p>}
    {towns.error && <p role="status">{t('Suggestions unavailable. Enter a town and press Check.', 'நகரத்தை உள்ளிட்டு பார்க்கவும்.', 'పట్టణం నమోదు చేసి చూడండి.', 'शहर दर्ज करके देखें।')}</p>}
    {!showHint && !editing && (status.error?.message.includes('limit reached')
      ? <p role="alert">{t('The weather service is busy. No recent forecast is saved for this location. Try again later.', 'வானிலை சேவை இப்போது கிடைக்கவில்லை. இந்த இடத்திற்கு சமீபத்திய முன்னறிவிப்பு சேமிக்கப்படவில்லை. பிறகு முயலவும்.', 'వాతావరణ సేవ ప్రస్తుతం అందుబాటులో లేదు. ఈ ప్రాంతానికి తాజా అంచనా నిల్వలో లేదు. తర్వాత ప్రయత్నించండి.', 'मौसम सेवा अभी व्यस्त है। इस स्थान का हाल का पूर्वानुमान सहेजा नहीं गया है। बाद में कोशिश करें।')}</p>
      : status.error?.message.startsWith('Provider unavailable') || status.error?.message.startsWith('Provider timed out')
      ? <p role="alert">{t('Cannot reach the weather service. Check the network connection and try again.', 'வானிலை சேவையை அணுக முடியவில்லை. இணைய இணைப்பைச் சரிபார்த்து மீண்டும் முயலவும்.', 'వాతావరణ సేవ అందుబాటులో లేదు. నెట్‌వర్క్ తనిఖీ చేసి మళ్లీ ప్రయత్నించండి.', 'मौसम सेवा से संपर्क नहीं हुआ। नेटवर्क जाँचकर फिर कोशिश करें।')}</p>
      : <Feedback {...status} />)}
    {data && <div aria-live="polite" className="weather-report">
      {data.stale && <p role="status">{t('Live weather unavailable. Saved forecast from', 'நேரடி வானிலை கிடைக்கவில்லை. சேமித்த முன்னறிவிப்பு நேரம்', 'ప్రస్తుత వాతావరణ సమాచారం అందుబాటులో లేదు. అంచనా సేవ్ చేసిన సమయం', 'ताज़ा मौसम उपलब्ध नहीं है। पूर्वानुमान सहेजने का समय')}: {new Date(data.cachedAt).toLocaleString(lang)}</p>}
      <div className="weather-current">
        <h3>{locationLabel(data.location, t)} · {data.temperature}°C</h3>
        <small>{data.time.replace('T', ' ')} · {t('Local time', 'உள்ளூர் நேரம்', 'స్థానిక సమయం', 'स्थानीय समय')}</small>
      </div>
      <div className="weather-metrics">
        <div>{t('Humidity', 'ஈரப்பதம்', 'తేమ', 'नमी')}<strong>{data.humidity}%</strong></div>
        <div>{t('Wind', 'காற்று', 'గాలి', 'हवा')}<strong>{data.wind} km/h</strong></div>
        <div>{t('Precipitation', 'மழைப்பொழிவு', 'వర్షపాతం', 'वर्षण')}<strong>{data.precipitation} mm</strong></div>
      </div>
      {alerts.length > 0 && <section className="weather-advice">
        <strong>{t('Farm reminders','பண்ணை நினைவூட்டல்கள்','వ్యవసాయ సూచనలు','खेती के सुझाव')}</strong>
        <ul>{alerts.map(key => <li key={key}>{advice[key]}</li>)}</ul>
        <small>{t('Planning tips, not official warnings.', 'திட்டமிட உதவும் குறிப்புகள், அதிகாரப்பூர்வ எச்சரிக்கைகள் அல்ல.', 'ఇవి ప్రణాళిక సూచనలు, అధికారిక హెచ్చరికలు కావు.', 'ये योजना के सुझाव हैं, आधिकारिक चेतावनियाँ नहीं।')}</small>
      </section>}
      {data.forecast.length > 0 && <details>
        <summary>{t('Forecast · rain chance', 'முன்னறிவிப்பு · மழை வாய்ப்பு', 'సూచన · వర్షం అవకాశం', 'पूर्वानुमान · बारिश की संभावना')}</summary>
        <div className="week-forecast">{data.forecast.map(day => <div key={day.date}>
          <strong><time dateTime={day.date}>{date.format(new Date(`${day.date}T12:00`))}</time></strong>
          <span>{day.low}–{day.high}°C · {day.rain}%</span>
          {Number.isFinite(day.wind) && <small>{t('Max wind','அதிகபட்ச காற்று','గరిష్ఠ గాలి','अधिकतम हवा')}: {day.wind} km/h</small>}
          {!data.stale && farmAlerts(day).map(key => <small key={key}>{advice[key]}</small>)}
        </div>)}</div>
        <small><a href="/weather-sources.txt" target="_blank" rel="noreferrer">{t('Data sources', 'தரவு ஆதாரங்கள்', 'డేటా మూలాలు', 'डेटा स्रोत')}</a></small>
      </details>}
    </div>}
  </section>
}

export function Prices() {
  const { t, lang, area, areas, user } = useFarm()
  const [quote, setQuote] = useState(null)
  const { data: index, run: loadStates, ...indexStatus } = useRequest()
  const { data, run, ...status } = useRequest()
  const [state, setState] = useState('')
  const [district, setDistrict] = useState('')
  const [commodity, setCommodity] = useState('')
  const [market, setMarket] = useState('')
  const [limit, setLimit] = useState(12)
  const [preferredDistrict, setPreferredDistrict] = useState(area.district)
  useEffect(() => { loadStates(() => api('/prices/states')) }, [loadStates])
  useEffect(() => {
    if (!index) return
    setQuote(null)
    const match = index.states.find(name => name.toLowerCase() === area.state.toLowerCase()) || ''
    setState(match)
    setPreferredDistrict(area.district)
    setDistrict('')
    setCommodity('')
    setMarket('')
    setLimit(12)
    run(() => match && index.configured !== false ? api(`/prices?${new URLSearchParams({ state: match })}`) : null)
  }, [index, area.state, area.district, run])
  const rows = data?.records || []
  const districts = new Set(rows.map(row => row.district).filter(Boolean))
  const directory = state === 'Telangana' ? areas.filter(place => place.state === state).map(place => place.district) : []
  const missing = directory.filter(name => !districts.has(name))
  const cachedAt = data?.cachedAt || index?.cachedAt
  const todayIST = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10)
  const coverageNote = (index && area.state && !state) || (preferredDistrict && rows.length > 0 &&
    !rows.some(row => row.district?.toLowerCase() === preferredDistrict.toLowerCase()))
  const local = rows.filter(row => !district || row.district === district)
  const crops = local.filter(row => !commodity || row.commodity === commodity)
  const results = crops.filter(row => !market || row.market === market)
  const names = cropNames(t)
  function commodityLabel(value) {
    const crop = value.toLowerCase().replaceAll(' ', '-')
    return lang !== 'en' && Object.hasOwn(names, crop)
      ? `${names[crop]} (${value})` : value
  }
  const all = t('All', 'அனைத்தும்', 'అన్నీ', 'सभी')
  function options(records, field) {
    return [...new Set(records.map(row => row[field]).filter(Boolean))].sort()
      .map(value => <option key={value} value={value}>{field === 'commodity' ? commodityLabel(value) : placeName(value, t)}</option>)
  }
  const fields = {
    state: t('State', 'மாநிலம்', 'రాష్ట్రం', 'राज्य'),
    district: t('District', 'மாவட்டம்', 'జిల్లా', 'ज़िला'),
    commodity: t('Commodity', 'விளைபொருள்', 'పంట', 'उपज')
  }
  function chooseState(value) {
    setQuote(null)
    setPreferredDistrict('')
    setState(value)
    setDistrict('')
    setCommodity('')
    setMarket('')
    setLimit(12)
    run(() => api(`/prices?${new URLSearchParams({ state: value })}`))
  }
  function refresh() {
    setQuote(null)
    if (!index || indexStatus.error || index.configured === false || !state) return loadStates(() => api('/prices/states'))
    run(() => api(`/prices?${new URLSearchParams({ state })}`))
  }
  return <section className="farm-panel trade-panel mandi-panel" aria-labelledby="mandi-title">
    <div className="trade-row">
      <div className="mandi-heading">
        <h2 id="mandi-title">{t('Mandi prices', 'சந்தை விலைகள்', 'మార్కెట్ ధరలు', 'मंडी भाव')}</h2>
        <p>{t('Latest published daily market prices', 'சமீபத்தில் வெளியான தினசரி சந்தை விலைகள்', 'తాజాగా ప్రచురించిన రోజువారీ మార్కెట్ ధరలు', 'नवीनतम प्रकाशित दैनिक मंडी भाव')}</p>
      </div>
      <button className="trade-button" disabled={indexStatus.busy || status.busy} onClick={refresh}>
        <RefreshCw size={17} aria-hidden="true" />{t('Refresh prices', 'விலைகளைப் புதுப்பி', 'ధరలను నవీకరించండి', 'भाव ताज़ा करें')}
      </button>
    </div>
    {index?.configured === false && <p className="farm-warning" role="alert">{t(
      'Daily prices are not connected yet. Configure DATA_GOV_IN_API_KEY on the backend, restart it, then refresh prices. No sample or mirror prices are shown.',
      'தினசரி விலைகள் இன்னும் இணைக்கப்படவில்லை. பின்தளத்தில் DATA_GOV_IN_API_KEY அமைத்து, மறுதொடக்கம் செய்து விலைகளைப் புதுப்பிக்கவும். மாதிரி விலைகள் காட்டப்படவில்லை.',
      'రోజువారీ ధరలు ఇంకా అనుసంధానించబడలేదు. బ్యాకెండ్‌లో DATA_GOV_IN_API_KEY అమర్చి, పునఃప్రారంభించి ధరలను నవీకరించండి. నమూనా లేదా మిర్రర్ ధరలు చూపబడవు.',
      'दैनिक भाव अभी जुड़े नहीं हैं। बैकएंड पर DATA_GOV_IN_API_KEY सेट करके उसे फिर शुरू करें और भाव ताज़ा करें। नमूना या मिरर भाव नहीं दिखाए जाते।')}</p>}
    {coverageNote && <p role="status">{placeName(preferredDistrict, t)} · {state
      ? t('No local reports. Showing other districts in this state.', 'உள்ளூர் தகவல் இல்லை. பிற மாவட்ட விலைகள்.', 'స్థానిక సమాచారం లేదు. ఇతర జిల్లాల ధరలు.', 'स्थानीय रिपोर्ट नहीं है। राज्य के अन्य ज़िलों के भाव दिखाए गए हैं।')
      : t('No reports for this state. Choose another state.', 'இந்த மாநிலத்திற்கு தகவல் இல்லை. வேறு மாநிலம் தேர்வு செய்யவும்.', 'ఈ రాష్ట్రానికి సమాచారం లేదు. మరో రాష్ట్రం ఎంచుకోండి.', 'इस राज्य की रिपोर्ट नहीं है। दूसरा राज्य चुनें।')}</p>}
    <p>{t('Modal (typical) price per quintal (100 kg). Daily reports, not real-time trading prices. Check each report date.', 'குவிண்டாலுக்கு (100 கிலோ) பொதுவான விலை. தினசரி பதிவுகள்; நேரடி வர்த்தக விலைகள் அல்ல. தேதியைச் சரிபார்க்கவும்.', 'క్వింటాల్‌కు (100 కిలోలు) సాధారణ ధర. రోజువారీ నివేదికలు, రియల్‌టైమ్ ట్రేడింగ్ ధరలు కావు. నివేదిక తేదీని చూడండి.', 'प्रति क्विंटल (100 किलो) सामान्य भाव। दैनिक रिपोर्ट, रियल-टाइम व्यापार भाव नहीं। रिपोर्ट की तारीख जाँचें।')}</p>
    <form className="farm-row" onSubmit={e => e.preventDefault()} onChange={() => { setLimit(12); setQuote(null) }}>
      <label>{fields.state}<select value={state} disabled={!index || index.configured === false || status.busy} onChange={e => chooseState(e.target.value)}>
        <option value="" disabled>{t('Select state', 'மாநிலம் தேர்வு', 'రాష్ట్రం ఎంచుకోండి', 'राज्य चुनें')}</option>
        {index?.states.map(name => <option key={name} value={name}>{placeName(name, t)}</option>)}
      </select></label>
      <label>{fields.district}<select value={district} disabled={!rows.length} onChange={e => {
        setDistrict(e.target.value); setCommodity(''); setMarket(''); setPreferredDistrict('')
      }}><option value="">{all}</option>{options(rows, 'district')}
        {missing.map(name => <option key={name} value={name}>{placeName(name, t)} · {t('No report','தகவல் இல்லை','నివేదిక లేదు','रिपोर्ट नहीं')}</option>)}
      </select></label>
      <label>{fields.commodity}<select value={commodity} disabled={!local.length} onChange={e => {
        setCommodity(e.target.value); setMarket('')
      }}><option value="">{all}</option>{options(local, 'commodity')}</select></label>
      <label>{t('Mandi', 'சந்தை', 'మండి', 'मंडी')}<select value={market} disabled={!crops.length} onChange={e => setMarket(e.target.value)}>
        <option value="">{all}</option>{options(crops, 'market')}
      </select></label>
    </form>
    <Feedback {...indexStatus} />
    <Feedback {...status} />
    {cachedAt && <div className="farm-warning" role="status">
      {t('Source unavailable. Saved data from','சேவை கிடைக்கவில்லை. சேமித்த தகவல்','సేవ అందుబాటులో లేదు. భద్రపరిచిన సమాచారం','स्रोत उपलब्ध नहीं। सहेजा गया डेटा')} {new Date(cachedAt).toLocaleString(`${lang}-IN`, { timeZone: 'Asia/Kolkata' })} IST
      <button onClick={refresh}>{t('Retry','மீண்டும்','మళ్లీ ప్రయత్నించండి','फिर कोशिश करें')}</button>
    </div>}
    {data?.fetchedAt && !cachedAt && <small>{t('Fetched', 'பெறப்பட்டது', 'పొందిన సమయం', 'प्राप्त किया')}: {new Date(data.fetchedAt).toLocaleString(`${lang}-IN`, { timeZone: 'Asia/Kolkata' })} IST</small>}
    {index && index.configured !== false && !state && <p role="status">{t('Choose a state to see daily mandi prices.', 'தினசரி சந்தை விலைகளைக் காண மாநிலத்தைத் தேர்வு செய்க.', 'రోజువారీ మండీ ధరల కోసం రాష్ట్రాన్ని ఎంచుకోండి.', 'दैनिक मंडी भाव देखने के लिए राज्य चुनें।')}</p>}
    {data && <p>{placeName(state, t)} · {fields.district}: {districts.size} · {fields.commodity}: {new Set(rows.map(row => row.commodity)).size} · {t('Matching reports','பொருந்தும் பதிவுகள்','సరిపోలిన నివేదికలు','मिलती रिपोर्टें')}: {results.length}</p>}
    {data && directory.length > 0 && <details>
      <summary>{t('District coverage','மாவட்டப் பதிவுகள்','జిల్లాల సమాచారం','ज़िला कवरेज')}: {directory.length - missing.length}/{directory.length}</summary>
      {!!missing.length && <p>{t('Not in this report','இந்த அறிக்கையில் இல்லை','ఈ నివేదికలో లేవు','इस रिपोर्ट में नहीं')}: {missing.join(', ')}</p>}
    </details>}
    {(indexStatus.error || status.error) && <button onClick={refresh}>{t('Retry', 'மீண்டும் முயலவும்', 'మళ్లీ ప్రయత్నించండి', 'फिर कोशिश करें')}</button>}
    {data?.limited && <p>{t('Only part of the state report is available.', 'சில பதிவுகள் மட்டுமே உள்ளன.', 'కొన్ని నివేదికలు మాత్రమే అందుబాటులో ఉన్నాయి.', 'कुछ ही रिपोर्ट उपलब्ध हैं।')}</p>}
    {index && index.configured !== false && <PriceTrends key={user?.id || 'guest'} quote={quote}
      setQuote={setQuote} state={state} rows={rows} commodityLabel={commodityLabel} />}
    {data && <div className="mandi-grid" aria-live="polite">
      {!results.length && <p>{district && `${placeName(district, t)} · `}{t('No reports. Try fewer filters.', 'பதிவுகள் இல்லை. வடிகட்டிகளைக் குறைக்கவும்.', 'నివేదికలు లేవు. ఫిల్టర్లు తగ్గించండి.', 'कोई रिपोर्ट नहीं। कम फ़िल्टर आज़माएँ।')}</p>}
      {results.slice(0, limit).map((row, i) => {
        const reportDay = row.date?.replace(/^(\d{2})\/(\d{2})\/(\d{4})$/, '$3-$2-$1')
        return <article className="mandi-card" key={i}>
        <figure>
          <CropPicture crop={commodityCrop(row.commodity)} name={`${commodityLabel(row.commodity)} · ${t('Illustration', 'விளக்கப்படம்', 'నమూనా చిత్రం', 'चित्रण')}`} />
          <figcaption>{t('Crop illustration', 'பயிர் விளக்கப்படம்', 'పంట నమూనా చిత్రం', 'फसल का चित्रण')}</figcaption>
        </figure>
        <div className="mandi-card-content">
        <h3>{commodityLabel(row.commodity)}</h3>
        {row.variety && <small>{row.variety}</small>}
        {row.grade && <small>{row.grade}</small>}
        <div className="mandi-price"><strong>₹{row.modal.toLocaleString(`${lang}-IN`)}</strong><span> / {t('quintal', 'குவிண்டால்', 'క్వింటాల్', 'क्विंटल')}</span></div>
        {row.min != null && row.max != null && <div className="mandi-range">
          {t('Min–Max','குறைந்த–அதிக','కనిష్ఠ–గరిష్ఠ','न्यूनतम–अधिकतम')}: ₹{row.min.toLocaleString(`${lang}-IN`)}–₹{row.max.toLocaleString(`${lang}-IN`)}
        </div>}
        <p className="mandi-market"><MapPin size={16} aria-hidden="true" />{[row.market, row.district, row.state].filter(Boolean).map(name => placeName(name, t)).join(', ')}</p>
        <div className="mandi-report-date">{row.date
          ? <>{t('Reported', 'பதிவு தேதி', 'నివేదిక తేదీ', 'रिपोर्ट की तारीख')}: <time dateTime={reportDay}>{row.date}</time></>
          : t('Report date unavailable', 'பதிவு தேதி இல்லை', 'నివేదిక తేదీ అందుబాటులో లేదు', 'रिपोर्ट की तारीख उपलब्ध नहीं')}</div>
        {reportDay === todayIST && !cachedAt && <small className="mandi-today">{t('Reported today', 'இன்றைய பதிவு', 'నేటి నివేదిక', 'आज की रिपोर्ट')}</small>}
        {reportDay && reportDay < todayIST && <small className="mandi-older">{t('Earlier report · not today’s price','முந்தைய பதிவு · இன்றைய விலை அல்ல','గత నివేదిక · నేటి ధర కాదు','पुरानी रिपोर्ट · आज का भाव नहीं')}</small>}
        {reportDay && row.district && <button className="trade-button" onClick={() => setQuote({ ...row, state })}>
          {t('Trends & value','விலைப் போக்கு மற்றும் மதிப்பு','ధరల ధోరణి, విలువ','भाव और अनुमानित मूल्य')}
        </button>}
        </div>
      </article>})}
    </div>}
    {results.length > limit && <button onClick={() => setLimit(limit + 12)}>{t('Show more', 'மேலும்', 'మరిన్ని', 'और देखें')}</button>}
  </section>
}

export function Assistant({ cycle }) {
  const { user, lang, t, aiConfigured, aiProvider, mode } = useFarm()
  const [guides, setGuides] = useState(false)
  if (mode === 'loading') return <Feedback busy />
  const useAI = aiConfigured && !guides
  return <>
    {aiConfigured && <div className="chat-modes">
      <button className="farm-soft" aria-pressed={useAI} onClick={() => setGuides(false)}>{aiProvider}</button>
      <button className="farm-soft" aria-pressed={guides} onClick={() => setGuides(true)}>
        {t('Built-in guides','வழிகாட்டிகள்','అంతర్గత గైడ్‌లు','स्थानीय गाइड')}
      </button>
    </div>}
    {useAI && !user ? <Link to="/account">{t('Sign in to ask the AI assistant', 'AI உதவியாளரைக் கேட்க உள்நுழைக', 'AI సహాయకుడిని అడగడానికి లాగిన్ అవ్వండి', 'AI सहायक से पूछने के लिए साइन इन करें')} →</Link>
      : <Conversation key={useAI ? aiProvider : 'guides'} useAI={useAI} lang={lang} cycle={cycle} />}
  </>
}

function useReplyVoice() {
  const { t } = useFarm()
  const synth = window.speechSynthesis
  const current = useRef(null)
  const [playing, setPlaying] = useState(null)
  const [error, setError] = useState('')
  const stop = useCallback(() => {
    if (current.current) {
      current.current.onend = current.current.onerror = null
      current.current = null
      synth.cancel()
    }
    setPlaying(null)
    setError('')
  }, [synth])

  function play(item) {
    stop()
    if (playing === item) return
    const unavailable = t('Cannot read this reply aloud. Check the voices installed for this language.',
      'வாசிக்க முடியவில்லை. இந்த மொழிக்கான குரலைச் சரிபார்க்கவும்.',
      'చదవడం సాధ్యం కాలేదు. ఈ భాషకు అందుబాటులో ఉన్న వాయిస్‌లను తనిఖీ చేయండి.',
      'जवाब पढ़ा नहीं जा सका। इस भाषा के लिए उपलब्ध आवाज़ें जाँचें।')
    try {
      const utterance = new SpeechSynthesisUtterance(item.content)
      utterance.lang = `${item.lang}-IN`
      utterance.onend = () => { current.current = null; setPlaying(null) }
      utterance.onerror = () => { current.current = null; setPlaying(null); setError(unavailable) }
      current.current = utterance
      setPlaying(item)
      synth.speak(utterance)
    } catch (err) {
      current.current = null
      setPlaying(null)
      setError(`${unavailable} ${err.message}`)
    }
  }
  return { supported: Boolean(synth && window.SpeechSynthesisUtterance), playing, play, stop, error }
}

function ChatContext({ cycle }) {
  const { t, area } = useFarm()
  const { state, district } = area
  const weather = useResults(district ? `/weather?${new URLSearchParams({ location: district, state })}` : null, 0)
  const { result } = useMarketHighlights(area)
  const option = text => <label key={text}>
    <input type="checkbox" name="detail" value={text} />{text}
  </label>
  return <div className="chat-context">
    <small>{t('Only checked details go with Send. They can appear in follow-ups until New chat.',
      'தேர்ந்தெடுத்த தகவல்கள் மட்டும் அனுப்பப்படும். புதிய உரையாடல் வரை அவை தொடரலாம்.',
      'ఎంచుకున్న వివరాలే పంపబడతాయి. కొత్త చాట్ వరకు తదుపరి ప్రశ్నల్లో అవి ఉండవచ్చు.',
      'भेजने पर सिर्फ़ चुने हुए विवरण जाएँगे। नई चैट तक वे आगे के सवालों में शामिल हो सकते हैं।')}</small>
    {cycle && option(`${cropNames(t)[cycle.crop]} · ${cycle.today} · ${t('Planned time elapsed, not observed growth','கடந்த திட்டக் காலம், உண்மையான வளர்ச்சி அல்ல','గడిచిన ప్రణాళిక కాలం, వాస్తవ పెరుగుదల కాదు','बीता नियोजित समय, वास्तविक वृद्धि नहीं')}: ${cycle.percent}%`)}
    {!district ? <small>{t('Choose a district on Home for weather and prices, or describe conditions below.',
      'வானிலை, விலைக்கு முகப்பில் மாவட்டத்தைத் தேர்ந்தெடுக்கவும் அல்லது கீழே விவரிக்கவும்.',
      'వాతావరణం, ధరలకు హోమ్‌లో జిల్లా ఎంచుకోండి లేదా కింద వివరించండి.',
      'मौसम और भाव के लिए होम पर ज़िला चुनें या नीचे स्थिति लिखें।')}</small> : <>
      <Results result={weather}>{report => {
        if (report.stale || !Number.isFinite(report.temperature) || !report.time) return <small>{t(
          'No fresh weather. Describe local conditions below.', 'புதிய வானிலை இல்லை. நிலையை கீழே விவரிக்கவும்.',
          'తాజా వాతావరణం లేదు. స్థానిక పరిస్థితులు రాయండి.', 'ताज़ा मौसम नहीं मिला। स्थानीय स्थिति नीचे लिखें।')}</small>
        const day = report.forecast?.find(item => item.date === report.time.slice(0, 10))
        const rain = Number.isFinite(day?.rain) ? ` · ${t('Rain chance','மழை வாய்ப்பு','వర్ష సూచన','बारिश की संभावना')} ${day.rain}%` : ''
        return option(`${locationLabel(`${district}, ${state}`, t)} · ${report.time} · ${report.temperature}°C${rain}`)
      }}</Results>
      <Results result={result}>{rows => rows.length ? rows.map(row => option([
        t('Saved modal price','சேமித்த பொதுவான விலை','నిల్వ చేసిన సాధారణ ధర','सहेजा गया सामान्य भाव'),
        row.commodity, row.variety, row.grade, row.market, row.district, state, row.date, `₹${row.modal}/100 kg`
      ].filter(Boolean).join(' · '))) : <small>{t('No recent prices. Enter a market and dated quote below.',
        'சமீபத்திய விலை இல்லை. சந்தை, தேதி மற்றும் விலையை கீழே எழுதவும்.',
        'తాజా ధరలు లేవు. మార్కెట్, తేదీ, ధర కింద రాయండి.', 'हाल के भाव नहीं मिले। नीचे मंडी, तारीख और भाव लिखें।')}</small>}</Results>
    </>}
  </div>
}

function Conversation({ useAI, lang, cycle }) {
  const { t, aiProvider, area } = useFarm()
  const [crop, setCrop] = useState(cycle?.crop || '')
  const [sharing, setSharing] = useState(false)
  const [tooLong, setTooLong] = useState(false)
  const [history, setHistory] = useState([])
  const [message, setMessage] = useState('')
  const { run, busy, error } = useRequest()
  const log = useRef(null)
  const [autoRead, setAutoRead] = useState(false)
  const voice = useReplyVoice()
  const mic = useDictation(transcript => {
    const draft = [message.trim(), transcript].filter(Boolean).join(' ')
    if (draft.length > 1500) {
      mic.setError(t('Question too long. Shorten it and try again.', 'கேள்வியைச் சுருக்கி மீண்டும் முயலவும்.', 'ప్రశ్నను కుదించి మళ్లీ ప్రయత్నించండి.', 'सवाल छोटा करके फिर कोशिश करें।'))
    } else {
      setMessage(draft)
    }
  })
  const { cancel: cancelDictation } = mic
  const { stop: stopPlayback } = voice
  const playbackSession = useRef(0)
  const stopVoice = useCallback(() => {
    playbackSession.current++
    cancelDictation()
    stopPlayback()
  }, [cancelDictation, stopPlayback])
  useEffect(() => {
    const dialog = log.current.closest('dialog')
    function close() {
      stopVoice()
      setSharing(false)
      setTooLong(false)
    }
    dialog.addEventListener('close', close)
    return () => {
      dialog.removeEventListener('close', close)
      stopVoice()
    }
  }, [lang, stopVoice])
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight
  }, [history, busy])
  const topics = chatTopics(t, lang)
  const common = topics.filter(topic => topic.keywords)
  const query = message.trim().toLowerCase()
  const matches = matchingTopics(topics, query)
  const partial = query.length >= 2 ? topics.filter(topic => topic.question.toLowerCase().includes(query)) : []
  const remaining = [...common, ...topics.filter(topic => !topic.keywords)]
    .filter(topic => !history.some(item => item.content === topic.detail || item.content === topic.question))
  const suggestions = [...new Set([...matches, ...partial, ...remaining])]

  function send(question, details = []) {
    if (busy || mic.listening || !question.trim()) return
    const content = [question.trim(), ...details].join('\n')
    if (content.length > 1500) {
      setTooLong(true)
      return
    }
    setTooLong(false)
    stopVoice()
    const session = playbackSession.current
    setMessage(question)
    run(async () => {
      const context = history.filter(item => !item.declined).slice(-6)
        .map(({ role, content }) => ({ role, content: content.slice(0, 800) }))
      const { reply, declined } = useAI
        ? await api('/chat', { method: 'POST', body: { message: content, lang, crop, history: context } })
        : { reply: matchingTopics(topics, question)[0]?.detail || t(
          'I don’t have a built-in answer for that. Try one of the farming questions below.',
          'இதற்கான பதில் வழிகாட்டியில் இல்லை. கீழே ஒரு கேள்வியைத் தேர்ந்தெடுக்கவும்.',
          'దీనికి గైడ్‌లో సమాధానం లేదు. కింద ఒక ప్రశ్న ఎంచుకోండి.',
          'इसका जवाब गाइड में नहीं है। नीचे खेती का कोई सवाल चुनें।') }
      const answer = { role: 'assistant', content: reply, declined, lang }
      setHistory([...history, { role: 'user', content, declined }, answer])
      setSharing(false)
      setMessage('')
      if (autoRead && session === playbackSession.current && log.current?.closest('dialog')?.open) voice.play(answer)
    })
  }
  const label = t('Ask a farming question', 'வேளாண்மை கேள்வி கேட்கவும்', 'వ్యవసాయ ప్రశ్న అడగండి', 'खेती से जुड़ा सवाल पूछें')
  return <>
    <small>{useAI
      ? t(`Messages go to ${aiProvider}. Avoid personal details and verify advice locally.`, `செய்திகள் ${aiProvider} க்கு அனுப்பப்படும். தனிப்பட்ட தகவல்களைத் தவிர்த்து உள்ளூரில் ஆலோசனையைச் சரிபார்க்கவும்.`, `సందేశాలు ${aiProvider} కి వెళ్తాయి. వ్యక్తిగత వివరాలు వద్దు. సలహాను స్థానికంగా ధృవీకరించండి.`, `संदेश ${aiProvider} को जाते हैं। निजी जानकारी न दें और सलाह की स्थानीय पुष्टि करें।`)
      : t('Built-in guides · AI is off. Ask about crops, fertilizer, watering, pests, markets or schemes.', 'AI இயங்கவில்லை. பயிர், உரம், நீர், பூச்சி, சந்தை அல்லது திட்டம் பற்றிக் கேளுங்கள்.', 'AI ఆఫ్‌లో ఉంది. పంటలు, ఎరువులు, నీరు, పురుగులు, మార్కెట్ లేదా పథకాల గురించి అడగండి.', 'AI बंद है। फ़सल, खाद, सिंचाई, कीट, बाज़ार या योजनाओं के बारे में पूछें।')}</small>
    {useAI && <select className="chat-crop" disabled={busy || history.length > 0} value={crop} onChange={event => setCrop(event.target.value)}
      aria-label={t('Chat crop','அரட்டைக்கான பயிர்','చాట్ పంట','चैट की फ़सल')}>
      <option value="">{t('Choose a crop (optional)','பயிரைத் தேர்ந்தெடுக்கவும் (விருப்பம்)','పంటను ఎంచుకోండి (ఐచ్ఛికం)','फ़सल चुनें (वैकल्पिक)')}</option>
      {Object.entries(cropNames(t)).map(([id, name]) => <option value={id} key={id}>{name}</option>)}
    </select>}
    {useAI && !crop && !history.length && !busy && <p>{t('What’s happening on your farm? Tell me which crop or animal you’re caring for.', 'உங்கள் பண்ணையில் என்ன பிரச்சினை? பயிர் அல்லது கால்நடை பற்றிச் சொல்லுங்கள்.', 'మీ పొలంలో ఏం జరుగుతోంది? పంట లేదా పశువు గురించి చెప్పండి.', 'आपके खेत में क्या हो रहा है? अपनी फ़सल या पशु के बारे में बताइए।')}</p>}
    <div role="log" className="farm-log" ref={log}>
      {history.map((item, i) => <p key={i}><strong>{item.role === 'assistant' ? (useAI ? 'AI' : t('Guide','வழிகாட்டி','గైడ్','गाइड')) : t('You', 'நீங்கள்', 'మీరు', 'आप')}: </strong>{item.content}
        {item.role === 'assistant' && voice.supported && <button className="farm-soft reply-voice" disabled={mic.listening || busy} onClick={() => voice.play(item)}>
          {voice.playing === item ? <><Square size={16} />{t('Stop reading','நிறுத்து','చదవడం ఆపండి','पढ़ना रोकें')}</>
            : <><Volume2 size={16} />{t('Listen','கேளுங்கள்','వినండి','सुनें')}</>}
        </button>}
      </p>)}
      {busy && <p>{message}</p>}
    </div>
    {busy && <small role="status">{t('Thinking…', 'யோசிக்கிறேன்…', 'ఆలోచిస్తున్నాను…', 'सोच रहा हूँ…')}</small>}
    <Feedback error={error} />
    {voice.supported && <label className="chat-auto-read">
      <input type="checkbox" checked={autoRead} disabled={busy} onChange={event => {
        setAutoRead(event.target.checked)
        if (!event.target.checked) voice.stop()
      }} />
      {t('Read replies aloud','பதில்களை வாசிக்கவும்','సమాధానాలు చదివి వినిపించండి','जवाब पढ़कर सुनाएँ')}
    </label>}
    {mic.supported && <small>{t('Your browser may process speech online. Check the text before sending.',
      'உலாவி குரலை இணையத்தில் செயலாக்கலாம். அனுப்பும் முன் சரிபார்க்கவும்.',
      'బ్రౌజర్ మీ మాటలను ఆన్‌లైన్‌లో ప్రాసెస్ చేయవచ్చు. పంపే ముందు చూడండి.',
      'ब्राउज़र आवाज़ ऑनलाइन प्रोसेस कर सकता है। भेजने से पहले पाठ जाँचें।')}</small>}
    {mic.listening && <small role="status">{t('Listening…','கேட்கிறது…','వింటోంది…','सुन रहे हैं…')}</small>}
    {(mic.error || voice.error) && <small role="alert">{mic.error || voice.error}</small>}
    {useAI && <button className="farm-soft chat-add-details" aria-expanded={sharing} disabled={busy} onClick={() => {
      setSharing(!sharing)
      setTooLong(false)
    }}>{t('Add details (optional)','தகவல் சேர்க்க (விருப்பம்)','వివరాలు జోడించండి (ఐచ్ఛికం)','विवरण जोड़ें (वैकल्पिक)')}</button>}
    {tooLong && <small role="alert">{t('Shorten the question or select fewer details.', 'கேள்வியைச் சுருக்கவும் அல்லது தகவலைக் குறைக்கவும்.', 'ప్రశ్నను కుదించండి లేదా తక్కువ వివరాలు ఎంచుకోండి.', 'सवाल छोटा करें या कम विवरण चुनें।')}</small>}
    <form onSubmit={event => {
      event.preventDefault()
      send(message, new FormData(event.currentTarget).getAll('detail'))
    }} className="farm-row">
      {sharing && <fieldset disabled={busy} className="chat-details" onChange={() => setTooLong(false)}>
        <ChatContext key={`${area.state}:${area.district}:${crop}:${lang}`} cycle={cycle?.crop === crop ? cycle : null} />
      </fieldset>}
      <input aria-label={label} placeholder={label} readOnly={busy || mic.listening} required maxLength={1500} value={message} onChange={e => { mic.setError(''); setMessage(e.target.value) }} />
      {mic.supported && <button className="farm-soft" type="button" disabled={busy} aria-pressed={mic.listening}
        onClick={() => { voice.stop(); mic.toggle() }}>
        {mic.listening ? <><MicOff size={18} />{t('Stop listening','நிறுத்து','ఆపండి','रोकें')}</>
          : <><Mic size={18} />{t('Speak','பேசவும்','మాట్లాడండి','बोलें')}</>}
      </button>}
      <button disabled={busy || mic.listening || !message.trim()}><Sprout size={18} /> {t('Send', 'அனுப்பு', 'పంపండి', 'भेजें')}</button>
    </form>
    {!busy && !mic.listening && !sharing && (!useAI || !history.length || query) && <div className="chat-suggestions">
      {suggestions.slice(0, 3).map(({ question }) =>
        <button className="farm-soft" key={question} onClick={() => send(question)}>{question}</button>)}
    </div>}
    {history.length > 0 && <button className="farm-soft" disabled={busy} onClick={() => { stopVoice(); setHistory([]); setMessage(''); setCrop(''); setSharing(false); setTooLong(false) }}>
      {t('New chat','புதிய உரையாடல்','కొత్త చాట్','नई चैट')}
    </button>}
  </>
}
