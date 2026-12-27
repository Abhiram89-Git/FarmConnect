import { useEffect, useState } from 'react'
import { Download, WifiOff, Wheat } from 'lucide-react'
import { languages, useFarm } from './Farm'
import Crops from './components/Crops'
import { guideTools } from './components/Home'
import { Guides, Loan } from './components/Home/Guides'

const offlineTitle = t => t('Offline guides','இணையமில்லா வழிகாட்டிகள்','ఆఫ్‌లైన్ గైడ్‌లు','ऑफ़लाइन गाइड')

export function AppAccess({ home }) {
  const { t } = useFarm()
  const [online, setOnline] = useState(navigator.onLine)
  const [install, setInstall] = useState(null)
  const [failed, setFailed] = useState(false)
  const [ready, setReady] = useState(!!navigator.serviceWorker?.controller)
  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    const prompt = event => {
      event.preventDefault()
      setInstall(event)
    }
    const installed = () => setInstall(null)
    const unavailable = () => setFailed(true)
    const active = () => setReady(!!navigator.serviceWorker.controller)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    window.addEventListener('beforeinstallprompt', prompt)
    window.addEventListener('appinstalled', installed)
    window.addEventListener('farm-offline-error', unavailable)
    navigator.serviceWorker?.addEventListener('controllerchange', active)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
      window.removeEventListener('beforeinstallprompt', prompt)
      window.removeEventListener('appinstalled', installed)
      window.removeEventListener('farm-offline-error', unavailable)
      navigator.serviceWorker?.removeEventListener('controllerchange', active)
    }
  }, [])
  if (online && !home) return null
  return <div className="trade trade-row app-access">
    {!online && <strong role="status"><WifiOff size={18} /> {t('Offline · Reconnect to save changes.',
      'இணையம் இல்லை · சேமிக்க மீண்டும் இணையவும்.', 'ఆఫ్‌లైన్ · సేవ్ చేయడానికి మళ్లీ కనెక్ట్ అవ్వండి.', 'ऑफ़लाइन · बदलाव सहेजने के लिए दोबारा जुड़ें।')}</strong>}
    {ready && <a className="trade-button" href="/offline" target="_blank" rel="noopener noreferrer">{offlineTitle(t)}</a>}
    {failed && <span role="alert">{t('Offline setup failed. Reload to retry.', 'இணையமில்லா அமைப்பு தோல்வி. மீண்டும் ஏற்றவும்.',
      'ఆఫ్‌లైన్ ఏర్పాటు విఫలమైంది. మళ్లీ లోడ్ చేయండి.', 'ऑफ़लाइन सेटअप विफल। पेज फिर लोड करें।')}</span>}
    {online && install && <button className="trade-button trade-primary" onClick={async () => {
      setInstall(null)
      await install.prompt()
    }}><Download size={18} />{t('Install FarmConnect','FarmConnect நிறுவு','FarmConnect ఇన్‌స్టాల్ చేయండి','FarmConnect इंस्टॉल करें')}</button>}
  </div>
}

export default function Offline() {
  const { t, lang, setLang } = useFarm()
  const [section, setSection] = useState('calendar')
  const tools = [['crops', Wheat, t('Crop guide','பயிர் வழிகாட்டி','పంటల గైడ్','फ़सल गाइड')], ...guideTools(t)]
  useEffect(() => {
    document.title = `${offlineTitle(t)} | FarmConnect`
    document.body.classList.toggle('dark-mode', localStorage.getItem('darkMode') === 'true')
  }, [t])
  return <div className={`farm-app${localStorage.getItem('farmLargeText') === 'true' ? ' large-text' : ''}`}>
    <main className="site-main farm-home trade trade-stack offline-library">
      <div className="trade-row">
        <img src="/farmconnect.svg" alt="FarmConnect" width="44" height="44" />
        <h1>{offlineTitle(t)}</h1>
        <select className="trade-button" aria-label={t('Language','மொழி','భాష','भाषा')} value={lang} onChange={e => setLang(e.target.value)}>
          {Object.entries(languages).map(([code, name]) => <option key={code} value={code} lang={code}>{name}</option>)}
        </select>
      </div>
      <p>{t('Account, live data and external links need internet. Changes are not saved here.',
        'கணக்கு, நேரடித் தகவல் மற்றும் வெளி இணைப்புகளுக்கு இணையம் தேவை. மாற்றங்கள் இங்கு சேமிக்கப்படாது.',
        'ఖాతా, తాజా సమాచారం, బయటి లింకులకు ఇంటర్నెట్ అవసరం. మార్పులు ఇక్కడ సేవ్ కావు.',
        'खाते, ताज़ा जानकारी और बाहरी लिंक के लिए इंटरनेट चाहिए। यहाँ बदलाव सहेजे नहीं जाते।')}</p>
      <div className="trade-row">
        <a className="trade-button" href="/">{t('Return online','மீண்டும் இணையவும்','ఆన్‌లైన్‌కు తిరిగి','ऑनलाइन लौटें')} →</a>
        {tools.map(([id, Icon, name]) => <button key={id} aria-pressed={section === id}
          className={`trade-button ${section === id ? 'trade-primary' : ''}`} onClick={() => setSection(id)}>
          <Icon size={18} />{name}
        </button>)}
      </div>
      <section className="farm-panel">
        <h2>{tools.find(([id]) => id === section)[2]}</h2>
        {section === 'crops' ? <Crops initialQuery="" /> : section === 'loan' ? <Loan /> : <Guides section={section} />}
      </section>
    </main>
  </div>
}
