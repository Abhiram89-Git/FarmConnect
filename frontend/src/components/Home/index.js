import './index.css'
import { useRef, useState } from 'react'
import { ArrowRight, Bug, Calculator, CalendarDays, Camera, ChevronDown, Landmark, Leaf, MessagesSquare, Moon, ShoppingBag, Sprout, Store, Sun, Tractor, TrendingUp, Users, Wheat, X } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { farmTitle, Loading, useFarm, VoiceSearch } from '../../Farm'
import { cropSuggestions } from '../Crops'
import { useResults } from '../MarketPlace/shared'
import { HomeProducts, productMatches } from './Shop'
import { cropNames } from '../MarketPlace/CropPicker'
import { PhotoForm } from './CropCheck'
import { FarmOverview, MarketHighlights } from './HomeOverview'
import LocalServices, { DistrictFinder } from './LocalServices'
import { Assistant, Weather } from './Services'
import { Guides, Loan } from './Guides'

export function guideTools(t) {
  return [
    ['calendar', CalendarDays, t('Crop calendar', 'பயிர் நாட்காட்டி', 'పంట క్యాలెండర్', 'फसल कैलेंडर')],
    ['schemes', Landmark, t('Government schemes', 'அரசுத் திட்டங்கள்', 'ప్రభుత్వ పథకాలు', 'सरकारी योजनाएँ')],
    ['pests', Bug, t('Pest guide', 'பூச்சி வழிகாட்டி', 'తెగుళ్ల గైడ్', 'कीट गाइड')],
    ['loan', Calculator, t('Loan calculator', 'கடன் கணிப்பான்', 'రుణ గణన', 'ऋण कैलकुलेटर')]
  ]
}

function ScanCrop() {
  const { t } = useFarm()
  const [crop, choose] = useState('')
  return <section className="trade trade-panel trade-stack home-scan" id="home-scan">
    <label>{t('Choose a crop to check','சரிபார்க்க பயிரைத் தேர்ந்தெடுக்கவும்','తనిఖీ కోసం పంట ఎంచుకోండి','जाँच के लिए फ़सल चुनें')}
      <select value={crop} onChange={event => choose(event.target.value)}>
        <option value="">{t('Select crop','பயிரைத் தேர்வு செய்க','పంట ఎంచుకోండి','फ़सल चुनें')}</option>
        {Object.entries(cropNames(t)).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
      </select>
    </label>
    {crop && <PhotoForm key={crop} crop={crop} />}
  </section>
}

export default function Home({ guides, cart, location }) {
  const { t, lang, area, user, aiProvider, aiConfigured } = useFarm()
  const [scan, setScan] = useState(false)
  const now = new Date()
  const hour = new Date(now.getTime() + 330 * 60000).getUTCHours()
  const greeting = hour < 12 ? t('Good morning','காலை வணக்கம்','శుభోదయం','सुप्रभात')
    : hour < 17 ? t('Good afternoon','மதிய வணக்கம்','శుభ మధ్యాహ్నం','नमस्कार')
    : t('Good evening','மாலை வணக்கம்','శుభ సాయంత్రం','शुभ संध्या')
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [dark, setDark] = useState(() => localStorage.getItem('darkMode') === 'true')
  const [guideQuery, setGuideQuery] = useState(params.get('q') || '')
  const [section, setSection] = useState('')
  const chat = useRef(null)
  const assistant = t('AI assistant', 'AI உதவியாளர்', 'AI సహాయకుడు', 'AI सहायक')
  const [search, setSearch] = useState('')
  const query = search.trim()
  const products = useResults('/products', 0)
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
  const tools = guideTools(t)
  function toggleTheme() {
    document.body.classList.toggle('dark-mode', !dark)
    localStorage.setItem('darkMode', String(!dark))
    setDark(!dark)
  }
  const dashboard = <div className="home-overview">
    <FarmOverview key={user?.id || 'guest'} />
    <div className="farm-updates"><Weather key={`${area.state}:${area.district}`} /></div>
  </div>
  return <div className="farm-home home-dashboard">
    <section className="farm-finder">
      <img className="home-landscape" src="/tools/tractor.webp" alt="" fetchPriority="high" />
      <div className="home-welcome">
        <div className="farm-heading">
          <div>
            <time>{now.toLocaleDateString(`${lang}-IN`, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' })}</time>
            <h1>{user?.name ? `${greeting}, ${user.name}` : t('Your farm, in one place','உங்கள் பண்ணை ஒரே இடத்தில்','మీ పొలం ఒకే చోట','आपका खेत, एक ही जगह')}</h1>
          </div>
          <button className="farm-soft" aria-label={t('Dark mode', 'இருள் பயன்முறை', 'చీకటి మోడ్', 'डार्क मोड')} aria-pressed={dark} onClick={toggleTheme}>
            {dark ? <Sun size={20} /> : <Moon size={20} />}
          </button>
        </div>
        {location}
        <DistrictFinder key={`${area.state}:${area.district}`} />
        <VoiceSearch label={t('Search farm supplies, crops and tools', 'உரம், பயிர், கருவி தேடுக', 'ఎరువులు, పంటలు, పరికరాలు వెతకండి', 'खाद, फ़सल या उपकरण खोजें')}
          value={search} onChange={value => { setSearch(value); setGuideQuery('') }} suggestions={suggestions}
          onSelect={({ path, label }) => {
            if (path) return navigate(`${path}?q=${encodeURIComponent(label)}`)
            setSection('')
            setGuideQuery(label)
          }} />
        {query && (listings.error || products.error) && <p role="status">{t('Some suggestions are unavailable.', 'சில பரிந்துரைகள் இல்லை.', 'కొన్ని సూచనలు అందుబాటులో లేవు.', 'कुछ सुझाव उपलब्ध नहीं हैं।')}</p>}
      </div>
    </section>
    {guideQuery && <section className="farm-panel"><Guides query={guideQuery} /></section>}
    {user && dashboard}
    <div className="home-actions">
      <Link to="/fertilizers"><ShoppingBag />{t('Shop','கடை','షాప్','दुकान')}</Link>
      <Link to="/marketplace"><Store />{t('Buy & sell','வாங்க / விற்க','కొనండి / అమ్మండి','खरीदें / बेचें')}</Link>
      <Link to="/tools"><Tractor />{t('Hire tools','கருவி வாடகை','పరికరాల అద్దె','किराए पर लें')}</Link>
      <Link to="/marketplace#mandi-title"><TrendingUp />{t('Prices','விலைகள்','ధరలు','भाव')}</Link>
      {user && aiProvider === 'Gemini'
        ? <button aria-expanded={scan} aria-controls={scan ? 'home-scan' : undefined} onClick={() => setScan(!scan)}>
          <Camera />{scan ? t('Close scan','மூடு','మూసివేయి','बंद करें') : t('Scan crop','பயிர் சோதனை','పంట తనిఖీ','फ़सल जाँच')}
        </button>
        : <Link to="/my-farm"><Sprout />{farmTitle(t)}</Link>}
      <button aria-haspopup="dialog" onClick={() => {
        chat.current.showModal()
        chat.current.querySelector('form input')?.focus()
      }} aria-label={t('Open farm chat', 'வேளாண் அரட்டையைத் திற', 'వ్యవసాయ చాట్ తెరవండి', 'खेती की चैट खोलें')}>
        <MessagesSquare />{aiConfigured ? assistant : t('Farm chat','வேளாண் அரட்டை','వ్యవసాయ చాట్','खेती की चैट')}
      </button>
    </div>
    {scan && user && aiProvider === 'Gemini' && <ScanCrop key={user.id} />}
    {!user && dashboard}
    <MarketHighlights />
    <LocalServices />
    <h2 className="guide-heading">{t('Farm guides & services','வேளாண் வழிகாட்டிகள் மற்றும் சேவைகள்','వ్యవసాయ మార్గదర్శకాలు, సేవలు','खेती की जानकारी और सेवाएँ')}</h2>
    <div className="feature-buttons">
      <Link className="feature-btn" to="/planner"><Sprout aria-hidden="true" />{guides['/planner']}<ArrowRight className="feature-action" aria-hidden="true" /></Link>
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
    {!products.rows && !products.error && <Loading label={t('Loading farm supplies…',
      'வேளாண் பொருட்கள் ஏற்றப்படுகின்றன…', 'వ్యవసాయ సామగ్రి లోడ్ అవుతోంది…', 'खेती का सामान लोड हो रहा है…')} />}
    {products.rows && <HomeProducts products={products.rows} cart={cart} />}
    {products.error && <button className="farm-soft" onClick={products.retry}>
      {t('Retry loading supplies','பொருட்களை மீண்டும் ஏற்று','సామగ్రిని మళ్లీ లోడ్ చేయండి','सामान फिर लोड करें')}
    </button>}
    <FarmChat chat={chat} title={assistant} />
  </div>
}

export function FarmChat({ chat, title, cycle }) {
  const { t, user } = useFarm()
  return <dialog ref={chat} className="farm-chat" aria-labelledby="chat-title">
      <div className="chat-header">
        <MessagesSquare aria-hidden="true" />
        <h2 id="chat-title">{title}</h2>
        <button onClick={() => chat.current.close()} aria-label={t('Close chat','மூடு','మూసివేయండి','चैट बंद करें')}><X /></button>
      </div>
      <Assistant key={`${user?.id}:${cycle?.id}:${cycle?.crop}`} cycle={cycle} />
    </dialog>
}
