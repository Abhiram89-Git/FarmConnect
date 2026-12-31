import { Component, lazy, Suspense, useEffect, useState } from 'react'
import { createBrowserRouter, Navigate, NavLink, RouterProvider, Routes, Route, useLocation } from 'react-router-dom'
import { CircleUserRound, House, Leaf, MapPin, ShoppingCart, Store, Tractor } from 'lucide-react'
import Offline, { AppAccess } from './Offline'
import { NotificationBell, Notifications, useNotifications } from './Notifications'
import { adminTitle, farmTitle, FarmProvider, languages, Loading, useFarm } from './Farm'
import { placeName } from './placeNames'
import './components/MarketPlace/index.css'
import Home from './components/Home'
import { Cart, Catalog, Orders, useCart } from './components/Home/Shop'
import Crops from './components/Crops'
import site from './pages.json'
import './App.css'

const Account = lazy(() => import('./Account'))
const Planner = lazy(() => import('./components/Home/Planner'))
const MyFarm = lazy(() => import('./components/Home/MyFarm'))
const MarketPlace = lazy(() => import('./components/MarketPlace'))
const Tools = lazy(() => import('./components/Tools'))
const Plants = lazy(() => import('./components/Plants'))
const Irrigation = lazy(() => import('./components/Irrigation'))
const Dealer = lazy(() => import('./components/Home/Dealer'))
const AdminDashboard = lazy(() => import('./components/Home/Dealer').then(m => ({ default: m.AdminDashboard })))
const DealerProfile = lazy(() => import('./components/Home/Dealer').then(m => ({ default: m.DealerProfile })))

const pagePath = pathname => pathname.replace(/\/+$/, '') || '/'
const notFoundTitle = t => t('Page not found', 'பக்கம் கிடைக்கவில்லை', 'పేజీ దొరకలేదు', 'पेज नहीं मिला')

function NotFound() {
  const { t } = useFarm()
  return <section className="trade trade-panel trade-stack">
    <h1>{notFoundTitle(t)}</h1>
    <p>{t('This link may be incorrect or out of date. Choose a page below to continue.',
      'இந்த இணைப்பு தவறாகவோ பழையதாகவோ இருக்கலாம். தொடர கீழே ஒரு பக்கத்தைத் தேர்ந்தெடுக்கவும்.',
      'ఈ లింక్ తప్పుగా లేదా పాతదిగా ఉండవచ్చు. కొనసాగడానికి కింద ఒక పేజీని ఎంచుకోండి.',
      'यह लिंक गलत या पुराना हो सकता है। आगे बढ़ने के लिए नीचे कोई पेज चुनें।')}</p>
    <div className="trade-row">
      <NavLink className="trade-button trade-primary" to="/">{t('Home','முகப்பு','హోమ్','होम')}</NavLink>
      <NavLink className="trade-button" to="/marketplace">{t('Market','சந்தை','మార్కెట్','मंडी')}</NavLink>
    </div>
  </section>
}

class PageBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error) {
    console.error('FarmConnect page failed', error)
  }

  render() {
    if (!this.state.failed) return this.props.children
    const { t } = this.props
    return <section className="trade trade-panel trade-stack" role="alert">
      <h1>{t('This page could not load.', 'இந்தப் பக்கத்தை ஏற்ற முடியவில்லை.', 'ఈ పేజీ లోడ్ కాలేదు.', 'यह पेज लोड नहीं हुआ।')}</h1>
      <p>{t('Check your connection and reload. Unsaved changes may be lost.',
        'இணைப்பைச் சரிபார்த்து மீண்டும் ஏற்றவும். சேமிக்காத மாற்றங்கள் இழக்கப்படலாம்.',
        'కనెక్షన్ తనిఖీ చేసి మళ్లీ లోడ్ చేయండి. సేవ్ చేయని మార్పులు పోవచ్చు.',
        'कनेक्शन जाँचकर फिर लोड करें। बिना सहेजे बदलाव खो सकते हैं।')}</p>
      <button className="trade-button trade-primary" onClick={() => window.location.reload()}>
        {t('Reload page','மீண்டும் ஏற்று','మళ్లీ లోడ్ చేయండి','फिर लोड करें')}
      </button>
    </section>
  }
}

function LocationPicker() {
  const { t, user, area, areas, areasLoading, selectArea, mode } = useFarm()
  const label = t('Farm location', 'பண்ணை இடம்', 'పొలం ప్రాంతం', 'खेत का स्थान')
  const index = areas.indexOf(area)
  return <div className="farm-location">
    <MapPin size={18} aria-hidden="true" />
    <select aria-label={label} disabled={mode === 'loading' || mode === 'unavailable' || areasLoading} value={index < 0 ? '' : index}
      onChange={event => selectArea(areas[event.target.value])}>
      <option value="">{areasLoading ? t('Loading districts…','மாவட்டங்கள் ஏற்றப்படுகின்றன…','జిల్లాలు లోడ్ అవుతున్నాయి…','ज़िले लोड हो रहे हैं…')
        : user?.district ? `${placeName(user.district, t)}, ${placeName(user.state, t)} · ${t('Profile','சுயவிவரம்','ప్రొఫైల్','प्रोफ़ाइल')}` : t('Choose district','மாவட்டம் தேர்வு','జిల్లా ఎంచుకోండి','ज़िला चुनें')}</option>
      {areas.map(({ state, district }, i) => <option key={`${state}-${district}`} value={i}>{placeName(district, t)}, {placeName(state, t)}</option>)}
    </select>
  </div>
}

function AppLayout() {
  const { user, lang, setLang, t } = useFarm()
  const cart = useCart()
  const feed = useNotifications(user?.id)
  const notifications = t('Notifications','அறிவிப்புகள்','నోటిఫికేషన్లు','सूचनाएँ')
  const [largeText, setLargeText] = useState(() => localStorage.getItem('farmLargeText') === 'true')
  const textSymbol = largeText ? 'A−' : 'A+'
  const textLabel = t('Large text','பெரிய எழுத்து','పెద్ద అక్షరాలు','बड़े अक्षर')
  const pages = [
    { path: '/', label: t('Home','முகப்பு','హోమ్','होम'), icon: House },
    { path: '/marketplace', label: t('Market','சந்தை','మార్కెట్','मंडी'), icon: Store },
    { path: '/my-farm', label: farmTitle(t), icon: Leaf },
    { path: '/tools', label: t('Tools','கருவிகள்','పరికరాలు','औज़ार'), icon: Tractor }
  ]
  const guides = {
    '/planner': t('Smart farm planner','வேளாண் திட்டமிடல்','వ్యవసాయ ప్రణాళిక','स्मार्ट खेती योजना'),
    '/plants': t('Seeds and supplies','விதைகள் மற்றும் உரங்கள்','విత్తనాలు, ఎరువులు','बीज और खाद'),
    '/irrigation': t('Community','சமூகம்','సమాజం','समुदाय'),
    '/crops': t('Crop guide','பயிர் வழிகாட்டி','పంటల గైడ్','फ़सल गाइड')
  }
  const { pathname: routePath, search, hash } = useLocation()
  const pathname = pagePath(routePath)
  const accountLabel = user ? t('Profile','சுயவிவரம்','ప్రొఫైల్','प्रोफ़ाइल') : t('Sign in','உள்நுழை','లాగిన్','लॉग इन')
  const cartLabel = t('Cart','கூடை','కార్ట్','कार्ट')
  const secondary = { '/notifications': notifications, '/cart': cartLabel, '/orders': t('Orders','ஆர்டர்கள்','ఆర్డర్లు','ऑर्डर'), '/dealer': t('Dealer dashboard','விற்பனையாளர் பகுதி','డీలర్ విభాగం','विक्रेता पैनल') }
  const title = pathname === '/fertilizers' ? t('Shop','கடை','షాప్','दुकान') : pathname === '/admin' ? adminTitle(t)
    : pathname.startsWith('/dealers/') ? t('Dealer profile','கடை விவரங்கள்','డీలర్ వివరాలు','विक्रेता परिचय')
    : pages.find(page => page.path === pathname)?.label || guides[pathname] || secondary[pathname]
      || (pathname === '/account' ? accountLabel : notFoundTitle(t))

  useEffect(() => {
    document.body.classList.toggle('dark-mode', localStorage.getItem('darkMode') === 'true')
  }, [])

  useEffect(() => {
    const { origin, pages } = site
    const page = pages[pathname]
    document.title = page && lang === 'en' ? page[0] : `${title} | FarmConnect`
    function tag(selector, attributes) {
      const existing = document.head.querySelector(selector)
      if (!attributes) return existing?.remove()
      const node = existing || document.createElement(selector.split('[')[0])
      for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value)
      if (!existing) document.head.append(node)
    }
    tag('meta[name="robots"]', !page && { name: 'robots', content: 'noindex' })
    tag('link[rel="canonical"]', page && { rel: 'canonical', href: origin + pathname })
    tag('meta[name="description"]', page && { name: 'description', content: page[1] })
    for (const [key, content] of Object.entries({ title: document.title, description: page?.[1], url: origin + pathname, image: `${origin}/farmconnect-share.png` })) {
      tag(`meta[property="og:${key}"]`, page && { property: `og:${key}`, content })
    }
  }, [title, pathname, lang])
  useEffect(() => {
    if (pathname !== '/marketplace' || hash !== '#mandi-title') window.scrollTo(0, 0)
  }, [pathname, search, hash])

  return (
    <div className={`farm-app${largeText ? ' large-text' : ''}`}>
      <a className="skip-link" href="#main-content">{t('Skip to content','உள்ளடக்கம்','విషయానికి వెళ్లండి','सामग्री पर जाएँ')}</a>
      <header className="site-header">
        <div className="site-header-inner">
          <NavLink to="/" className="site-brand" aria-label={`FarmConnect ${pages[0].label}`}>
            <img className="brand-mark" src="/farmconnect.svg" alt="" width="44" height="44" />
            <span>Farm<span className="brand-accent">Connect</span></span>
          </NavLink>
          <nav className="site-navigation" aria-label={t('Main navigation','முதன்மை வழிசெலுத்தல்','ప్రధాన మెనూ','मुख्य मेन्यू')}>
            {!user?.suspendedAt && pages.map(({ path, icon: Icon, label }) => (
              <NavLink key={path} to={path} end={path === '/'} className={({ isActive }) => `site-nav-link${isActive ? ' is-active' : ''}`}>
                <Icon size={19} aria-hidden="true" />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
          <div className="account-links">
            <button className="text-size" aria-label={`${textSymbol} ${textLabel}`} title={textLabel} aria-pressed={largeText} onClick={() => {
              localStorage.setItem('farmLargeText', String(!largeText))
              setLargeText(!largeText)
            }}>{textSymbol}</button>
            <select aria-label={t('Language','மொழி','భాష','भाषा')} value={lang} onChange={event => setLang(event.target.value)}>
              {Object.entries(languages).map(([code, name]) => <option key={code} value={code} lang={code}>{name}</option>)}
            </select>
            {user && <NotificationBell feed={feed} title={notifications} />}
            {!user?.suspendedAt && <NavLink to="/cart" aria-label={`${cartLabel} (${cart.count})`} title={cartLabel}><ShoppingCart size={20} />{cart.count > 0 && <b>{cart.count}</b>}</NavLink>}
            <NavLink to="/account" className="account-entry" aria-label={accountLabel} title={accountLabel}><CircleUserRound size={22} aria-hidden="true" /><span>{accountLabel}</span></NavLink>
          </div>
        </div>
      </header>
      <main id="main-content" className="site-main" tabIndex={-1}>
        <AppAccess home={pathname === '/'} />
        {cart.recovered && <p className="farm-warning" role="alert">{t(
          'Saved cart was damaged and has been reset. Your orders are unchanged.',
          'சேமித்த கூடை தரவு சேதமடைந்ததால் மீட்டமைக்கப்பட்டது. உங்கள் ஆர்டர்கள் மாறவில்லை.',
          'సేవ్ చేసిన కార్ట్ డేటా పాడైనందున రీసెట్ చేయబడింది. మీ ఆర్డర్లు మారలేదు.',
          'सहेजे गए कार्ट का डेटा खराब था और उसे रीसेट कर दिया गया है। आपके ऑर्डर नहीं बदले हैं।'
        )}</p>}
        {user?.suspendedAt && <section className="trade trade-stack">
          <p className="farm-warning" role="alert">{t('Account suspended. You can still manage existing orders and bookings.',
            'கணக்கு இடைநிறுத்தப்பட்டுள்ளது. பழைய ஆர்டர்களையும் முன்பதிவுகளையும் நிர்வகிக்கலாம்.',
            'ఖాతా నిలిపివేయబడింది. ఇప్పటికే ఉన్న ఆర్డర్లు, బుకింగ్‌లను నిర్వహించవచ్చు.',
            'खाता निलंबित है। पुराने ऑर्डर और बुकिंग का प्रबंधन कर सकते हैं।')}</p>
          <div className="trade-row">
            <NavLink to="/orders">{secondary['/orders']}</NavLink>
            {user.phone && <>
              <NavLink to="/dealer">{t('Incoming orders','பெற்ற ஆர்டர்கள்','వచ్చిన ఆర్డర్లు','प्राप्त ऑर्डर')}</NavLink>
              <NavLink to="/tools">{t('My bookings','என் முன்பதிவுகள்','నా బుకింగ్‌లు','मेरी बुकिंग')}</NavLink>
            </>}
          </div>
        </section>}
        {!user?.suspendedAt && ['/fertilizers', '/marketplace', '/tools', '/cart', '/planner'].includes(pathname) && <LocationPicker />}
        {guides[pathname] && (
          <div className="page-intro">
            <h1>{title}</h1>
            {pathname === '/irrigation' && <p>{t('Sample community feed. New posts last until you leave this page.', 'மாதிரி பதிவுகள். இந்தப் பக்கத்தை விட்டு வெளியேறும்போது புதிய பதிவுகள் மறையும்.', 'నమూనా ఫీడ్. ఈ పేజీ వదిలితే కొత్త పోస్ట్‌లు పోతాయి.', 'नमूना फ़ीड। पेज छोड़ने पर नई पोस्ट हट जाएँगी।')}</p>}
          </div>
        )}
        <PageBoundary key={pathname} t={t}>
        <Suspense fallback={<Loading />}>
        {user?.suspendedAt && !['/orders', '/dealer', '/tools', '/account', '/notifications'].includes(pathname)
          ? <Navigate to="/account" replace /> : <Routes>
          <Route path="/" element={<Home guides={guides} cart={cart} location={<LocationPicker />} />} />
          <Route path="/my-farm" element={user ? <MyFarm key={user.id} refreshBell={feed.refresh} /> : <Account />} />
          <Route path="/fertilizers" element={<Catalog cart={cart} />} />
          <Route path="/cart" element={<Cart cart={cart} />} />
          <Route path="/orders" element={<Orders />} />
          <Route path="/notifications" element={user ? <Notifications key={user.id} feed={feed} title={notifications} /> : <Account />} />
          <Route path="/more" element={<Navigate to={`/${search}`} replace />} />
          <Route path="/account" element={<Account />} />
          <Route path="/admin" element={<AdminDashboard key={user?.id} />} />
          <Route path="/dealer" element={user?.admin && user.phone === null ? <Navigate to="/admin" replace /> : <Dealer key={user?.id} />} />
          <Route path="/dealers/:id" element={<DealerProfile />} />
          <Route path="/plants" element={<Plants />} />
          <Route path="/planner" element={<Planner />} />
          <Route path="/marketplace" element={<MarketPlace />} />
          <Route path="/tools" element={<Tools />} />
          <Route path="/irrigation" element={<Irrigation />} />
          <Route path="/crops" element={<Crops initialQuery={new URLSearchParams(search).get('q')} />} />
          <Route path="*" element={<NotFound />} />
        </Routes>}
        </Suspense>
        </PageBoundary>
      </main>
    </div>
  )
}

function FarmApp() {
  const { pathname } = useLocation()
  const offline = pagePath(pathname) === '/offline'
  return <FarmProvider offline={offline}>{offline ? <Offline /> : <AppLayout />}</FarmProvider>
}

export function createAppRouter() {
  return createBrowserRouter([{ path: '*', element: <FarmApp /> }])
}

function App({ router }) {
  return <RouterProvider router={router} />
}

export default App
