import './index.css'
import { useRef, useState } from 'react'
import { ArrowRight, Bug, Calculator, CalendarDays, ChevronDown, Landmark, Leaf, MessagesSquare, Moon, Sun, Users, Wheat, X } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { farmTitle, useFarm, VoiceSearch } from '../../Farm'
import { cropSuggestions } from '../Crops'
import { useResults } from '../MarketPlace/shared'
import { productMatches } from './Shop'
import { Assistant, Weather } from './Services'
import { Guides, Loan } from './Guides'

function Field() {
  return <svg className="field-illustration" viewBox="0 0 400 220" aria-hidden="true">
    <rect width="400" height="220" rx="24" fill="#e7eddb" />
    <circle cx="310" cy="58" r="30" fill="#e9bb60" />
    <path d="M0 130Q100 55 240 130T400 110V220H0Z" fill="#a5be8b" />
    <path d="M0 160Q180 125 400 150V220H0Z" fill="#668e61" />
    <path d="M0 190Q180 125 400 185V220H0Z" fill="#305c45" />
    <path d="M45 220Q100 160 185 144M122 220Q170 168 243 145M220 220Q255 182 310 153M320 220L367 166" fill="none" stroke="#cfddac" strokeWidth="3" />
    <path d="M99 142V86M99 115Q69 115 69 92Q99 92 99 115ZM99 101Q126 101 126 78Q99 78 99 101Z" stroke="#305c45" fill="#305c45" strokeWidth="5" strokeLinecap="round" />
  </svg>
}

export default function Home({ guides }) {
  const { t, area } = useFarm()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [dark, setDark] = useState(() => localStorage.getItem('darkMode') === 'true')
  const [guideQuery, setGuideQuery] = useState(params.get('q') || '')
  const [section, setSection] = useState('')
  const chat = useRef(null)
  const assistant = t('AI assistant', 'AI உதவியாளர்', 'AI సహాయకుడు', 'AI सहायक')
  const [search, setSearch] = useState('')
  const query = search.trim()
  const products = useResults(query ? '/products' : null, 0)
  const filters = new URLSearchParams({ q: query })
  if (area.state) filters.set('state', area.state)
  if (area.district) filters.set('district', area.district)
  const listings = useResults(query ? `/suggestions?${filters}` : null, 0, 250)
  const buy = t('Buy crops', 'பயிர் வாங்க', 'పంటలు కొనండి', 'फ़सल खरीदें')
  const rent = t('Farm services per acre or hour', 'ஏக்கர் அல்லது மணிநேர பண்ணைச் சேவைகள்', 'ఎకరం లేదా గంటకు వ్యవసాయ సేవలు', 'प्रति एकड़ या घंटे की कृषि सेवाएँ')
  const guide = t('Crop guide', 'பயிர் வழிகாட்டி', 'పంటల గైడ్', 'फ़सल गाइड')
  const matches = (listings.rows || []).map(({ title, kind }) => ({
    label: title, detail: kind === 'crop' ? buy : rent, path: kind === 'crop' ? '/marketplace' : '/tools'
  }))
  const suggestions = [
    ...productMatches(products.rows || [], query, t, area).slice(0, 3).map(product => ({
      label: t(...product.name), detail: product.shop, path: '/fertilizers'
    })),
    ...matches,
    ...cropSuggestions(query, t).slice(0, 3).map(item => ({ ...item, detail: guide, path: '/crops' })),
    ...[{ label: query, detail: buy, path: '/marketplace' }, { label: query, detail: rent, path: '/tools' }]
      .filter(item => !matches.some(match => match.path === item.path && match.label === query)),
    { label: query, detail: t('Farm guides', 'வழிகாட்டிகள்', 'మార్గదర్శకాలు', 'मार्गदर्शिका') }
  ]
  const tools = [
    ['calendar', CalendarDays, t('Crop calendar', 'பயிர் நாட்காட்டி', 'పంట క్యాలెండర్', 'फसल कैलेंडर')],
    ['schemes', Landmark, t('Government schemes', 'அரசுத் திட்டங்கள்', 'ప్రభుత్వ పథకాలు', 'सरकारी योजनाएँ')],
    ['pests', Bug, t('Pest guide', 'பூச்சி வழிகாட்டி', 'తెగుళ్ల గైడ్', 'कीट गाइड')],
    ['loan', Calculator, t('Loan calculator', 'கடன் கணிப்பான்', 'రుణ గణన', 'ऋण कैलकुलेटर')]
  ]
  function toggleTheme() {
    document.body.classList.toggle('dark-mode', !dark)
    localStorage.setItem('darkMode', String(!dark))
    setDark(!dark)
  }
  return <div className="farm-home">
    <section className="farm-finder">
      <div>
        <div className="farm-heading">
          <h1>{t('What do you need today?', 'இன்று என்ன தேவை?', 'ఈ రోజు మీకు ఏమి కావాలి?', 'आज आपको क्या चाहिए?')}</h1>
          <button className="farm-soft" aria-label={t('Dark mode', 'இருள் பயன்முறை', 'చీకటి మోడ్', 'डार्क मोड')} aria-pressed={dark} onClick={toggleTheme}>
            {dark ? <Sun size={20} /> : <Moon size={20} />}
          </button>
        </div>
        <VoiceSearch label={t('Search farm supplies, crops and tools', 'உரம், பயிர், கருவி தேடுக', 'ఎరువులు, పంటలు, పరికరాలు వెతకండి', 'खाद, फ़सल या उपकरण खोजें')}
          value={search} onChange={value => { setSearch(value); setGuideQuery('') }} suggestions={suggestions}
          onSelect={({ path, label }) => {
            if (path) return navigate(`${path}?q=${encodeURIComponent(label)}`)
            setSection('')
            setGuideQuery(label)
          }} />
        {(listings.error || products.error) && <p role="status">{t('Some suggestions are unavailable.', 'சில பரிந்துரைகள் இல்லை.', 'కొన్ని సూచనలు అందుబాటులో లేవు.', 'कुछ सुझाव उपलब्ध नहीं हैं।')}</p>}
      </div>
      <Field />
    </section>
    {guideQuery && <section className="farm-panel"><Guides query={guideQuery} /></section>}
    <h2 className="guide-heading">{t('Farm guides & services','வேளாண் வழிகாட்டிகள் மற்றும் சேவைகள்','వ్యవసాయ మార్గదర్శకాలు, సేవలు','खेती की जानकारी और सेवाएँ')}</h2>
    <div className="feature-buttons">
      <Link className="feature-btn" to="/my-farm"><Leaf aria-hidden="true" />{farmTitle(t)}<ArrowRight className="feature-action" aria-hidden="true" /></Link>
      <Link className="feature-btn" to="/crops"><Wheat aria-hidden="true" />{guides['/crops']}<ArrowRight className="feature-action" aria-hidden="true" /></Link>
      <Link className="feature-btn" to="/plants"><Leaf aria-hidden="true" />{guides['/plants']}<ArrowRight className="feature-action" aria-hidden="true" /></Link>
      {tools.map(([id, Icon, label]) => <button key={id} className="feature-btn"
        aria-expanded={section === id}
        aria-controls="farm-guide-panel"
        onClick={() => {
          setSearch(''); setGuideQuery(''); setSection(section === id ? '' : id)
        }}>
        <Icon size={23} aria-hidden="true" />{label}<ChevronDown className="feature-action" aria-hidden="true" />
      </button>)}
      <Link className="feature-btn" to="/irrigation"><Users aria-hidden="true" />{guides['/irrigation']}<ArrowRight className="feature-action" aria-hidden="true" /></Link>
    </div>
    <section id="farm-guide-panel" className="farm-panel" aria-labelledby="farm-guide-title" hidden={!section}>
      <h2 id="farm-guide-title">{tools.find(([id]) => id === section)?.[2]}</h2>
      {['calendar', 'pests', 'schemes'].includes(section) && <Guides section={section} />}
      <div hidden={section !== 'loan'}><Loan /></div>
    </section>
    <div className="farm-updates"><Weather key={`${area.state}:${area.district}`} /></div>
    <button className="chat-launch" aria-haspopup="dialog" onClick={() => {
      chat.current.showModal()
      chat.current.querySelector('form input')?.focus()
    }}
      aria-label={t('Open farm chat', 'வேளாண் அரட்டையைத் திற', 'వ్యవసాయ చాట్ తెరవండి', 'खेती की चैट खोलें')} title={assistant}>
      <MessagesSquare size={25} aria-hidden="true" />
    </button>
    <FarmChat chat={chat} title={assistant} />
  </div>
}

export function FarmChat({ chat, title, crop }) {
  const { t, user } = useFarm()
  return <dialog ref={chat} className="farm-chat" aria-labelledby="chat-title">
      <div className="chat-header">
        <MessagesSquare aria-hidden="true" />
        <h2 id="chat-title">{title}</h2>
        <button onClick={() => chat.current.close()} aria-label={t('Close chat','மூடு','మూసివేయండి','चैट बंद करें')}><X /></button>
      </div>
      <Assistant key={`${user?.id}:${crop}`} initialCrop={crop} />
    </dialog>
}
