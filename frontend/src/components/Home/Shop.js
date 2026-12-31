import { lazy, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Heart, Leaf, Package, ShieldCheck, ShoppingCart, Trash2 } from 'lucide-react'
import { api, Loading, useFarm, VoiceSearch } from '../../Farm'
import { placeName } from '../../placeNames'
import { BrowseFilters, Failure, OrderAddress, Results, rupees, useAction, useResults } from '../MarketPlace/shared'
import './shop.css'
import ShareOffer from '../ShareOffer'
import { CropPicture, cropNames } from '../MarketPlace/CropPicker'

const DealerProducts = lazy(() => import('./Dealer').then(m => ({ default: m.DealerProducts })))
const BuyerOrders = lazy(() => import('./DealerOrders').then(m => ({ default: m.BuyerOrders })))

function readCart() {
  const saved = sessionStorage.getItem('farmCart')
  try {
    const items = JSON.parse(saved || '{}')
    if (!items || typeof items !== 'object' || Array.isArray(items) ||
        !Object.entries(items).every(([id, quantity]) => /^[1-9]\d*$/.test(id) &&
          Number.isSafeInteger(Number(id)) && Number.isInteger(quantity) && quantity >= 1 && quantity <= 99)) {
      throw new Error('Invalid saved cart.')
    }
    return { items, recovered: false }
  } catch (error) {
    console.warn('Cannot read saved cart', error)
    return { items: {}, recovered: true }
  }
}

export function useCart() {
  const { user, mode } = useFarm()
  const [cart, setCart] = useState(readCart)
  const { items, recovered } = cart
  useEffect(() => {
    if (mode === 'loading' || mode === 'unavailable') return
    const owner = sessionStorage.getItem('farmCartUser')
    if (owner && owner !== String(user?.id)) {
      sessionStorage.removeItem('farmCartUser')
      sessionStorage.removeItem('farmCart')
      setCart(current => ({ ...current, items: {} }))
      return
    }
    if (user) sessionStorage.setItem('farmCartUser', String(user.id))
    sessionStorage.setItem('farmCart', JSON.stringify(items))
  }, [items, user, mode])
  function change(id, quantity) {
    setCart(current => {
      const next = { ...current.items }
      if (quantity) next[id] = quantity
      else delete next[id]
      return { ...current, items: next }
    })
  }
  return { items, recovered, count: Object.values(items).reduce((sum, n) => sum + n, 0), change,
    clear: () => setCart(current => ({ ...current, items: {} })) }
}

function categories(t) {
  return {
    all: t('All', 'அனைத்தும்', 'అన్నీ', 'सभी'),
    fertilizer: t('Fertilizers', 'உரங்கள்', 'ఎరువులు', 'उर्वरक'),
    pesticide: t('Pesticides', 'பூச்சிக்கொல்லிகள்', 'పురుగుమందులు', 'कीटनाशक')
  }
}

export function productMatches(products, query, t, area) {
  const labels = categories(t)
  const words = query.toLowerCase().trim().split(/\s+/)
  return products.filter(p => {
    if (area.district && !area.stock.includes(p.id)) return false
    const terms = [...p.name, p.shop, `${p.kind}s`, labels[p.kind], p.pack, p.pack.replace(/\s/g, '')].join(' ').toLowerCase()
    return words.every(word => terms.includes(word))
  })
}

function UnitPrice({ product }) {
  const { lang } = useFarm()
  const match = /^(\d+(?:\.\d+)?)\s*(kg|ml|L)$/.exec(product.pack)
  if (!match || !Number(match[1])) return null
  const amount = Number(match[1]) / (match[2] === 'ml' ? 1000 : 1)
  return <small className="unit-price">{rupees(product.price / amount, lang)} / {match[2] === 'kg' ? 'kg' : 'L'}</small>
}

function suggestions(products, available, selected, cart, recent, saved, purchased) {
  const kinds = new Map(products.map(p => [p.id, p.kind]))
  const signals = [...recent, ...saved, ...purchased]
  const scores = new Map()
  for (const id of signals) {
    const kind = kinds.get(id)
    if (kind) scores.set(kind, (scores.get(kind) || 0) + 1)
  }
  const seen = new Set(signals)
  return available.filter(p => scores.has(p.kind) && p !== selected && !seen.has(p.id) && !cart.items[p.id])
    .sort((a, b) => scores.get(b.kind) - scores.get(a.kind))
}

function Demo() {
  const { t } = useFarm()
  return <p className="demo-note">{t('Demo shops and products only. Use a fictional address. No payment or delivery.',
    'மாதிரி கடைகள் மற்றும் பொருட்கள். கற்பனை முகவரியைப் பயன்படுத்தவும். பணம் அல்லது விநியோகம் இல்லை.',
    'నమూనా దుకాణాలు, ఉత్పత్తులు. కల్పిత చిరునామా వాడండి. చెల్లింపు, డెలివరీ లేవు.',
    'केवल डेमो दुकानें और उत्पाद। काल्पनिक पता दें। भुगतान या डिलीवरी नहीं होगी।')} {t(
      'Photos are illustrative, not actual packs.', 'படங்கள் விளக்கத்திற்கு மட்டும்.', 'చిత్రాలు ఉదాహరణకు మాత్రమే.', 'तस्वीरें केवल उदाहरण हैं।')}</p>
}

function Quantity({ product, cart, disabled }) {
  const { t } = useFarm()
  const n = cart.items[product.id] || 0
  const name = t(...product.name)
  const add = t('Add', 'சேர்', 'జోడించు', 'जोड़ें')
  return n ? <div className="quantity">
    <button disabled={disabled} aria-label={`− ${name}`} onClick={() => cart.change(product.id, n - 1)}>−</button>
    <strong aria-live="polite">{n}</strong>
    <button disabled={disabled || n >= 99} aria-label={`+ ${name}`} onClick={() => cart.change(product.id, n + 1)}>+</button>
  </div> : <button className="trade-button trade-primary" aria-label={`${add} ${name}`} onClick={() => cart.change(product.id, 1)}>+ {add}</button>
}

function Pack({ product, featured = false }) {
  const bag = product.pack.endsWith('kg')
  const color = ['#28644b', '#966022', '#805331', '#246476', '#285197', '#734782'][product.id - 1] || '#28644b'
  return <div className={`pack ${product.kind}`} aria-hidden="true">
    <picture>
      <source type="image/avif" srcSet={`/products/${product.id}.avif`} />
      <img loading={featured ? 'eager' : 'lazy'} src={`/products/${product.id}.jpg`} alt="" width="720" height="540" />
    </picture>
    <PackageArt bag={bag} color={color} nutrient={product.kind === 'fertilizer'} label={product.pack} />
  </div>
}

function PackageArt({ bag, color, nutrient, label }) {
  return <svg viewBox="0 0 140 148" style={{ color }}>
      <ellipse cx="70" cy="136" rx="48" ry="6" fill="#182718" opacity=".13" />
      {bag ? <>
        <path fill="#fff9e6" d="M28 14H112L109 32Q123 84 114 134H26Q17 84 31 32Z" />
        <path fill="currentColor" d="M28 14H112V23H28ZM26 117H114V134H26Z" />
      </> : <>
        <rect x="53" y="8" width="34" height="22" rx="4" fill="currentColor" />
        <path fill="#fff" d="M54 28H86V36Q105 40 105 57V123Q105 135 93 135H47Q35 135 35 123V57Q35 40 54 36Z" />
      </>}
      <rect x="35" y="51" width="70" height="61" rx="5" fill="currentColor" />
      {nutrient ? <Leaf x="55" y="59" size="30" color="white" /> : <ShieldCheck x="55" y="59" size="30" color="white" />}
      <text x="70" y="103" textAnchor="middle" fontSize="11" fontWeight="700" fill="white">{label}</text>
    </svg>
}

const references = [
  ['TNAU Cotton Plus', 'booster', ['cotton']],
  ['Spinosad 45% SC', 'pesticide', ['chilli', 'cotton', 'green-gram']],
  ['TNAU Maize Maxim', 'booster', ['maize']],
  ['Pymetrozine 50% WG', 'pesticide', ['paddy']],
  ['Superphosphate', 'fertilizer', ['tomato', 'chilli']],
  ['Emamectin benzoate 5% SG', 'pesticide', ['cotton', 'chilli', 'maize', 'green-gram']],
  ['Azospirillum', 'bio', ['chilli', 'tomato']],
  ['Azadirachtin 1% EC', 'pesticide', ['tomato']],
  ['Phosphobacteria', 'bio', ['tomato', 'chilli']],
  ['Imidacloprid 17.8% SL', 'pesticide', ['paddy', 'chilli']],
  ['TNAU Groundnut Rich', 'booster', ['groundnut']],
  ['Spinetoram 11.7% SC', 'pesticide', ['maize', 'chilli']],
  ['TNAU Sugarcane Booster', 'booster', ['sugarcane']],
  ['Azadirachtin 0.03% EC', 'pesticide', ['cotton']]
]

function InputReferences({ crop }) {
  const { t } = useFarm()
  const names = cropNames(t)
  const types = {
    fertilizer: t('Fertilizer','உரம்','ఎరువు','उर्वरक'),
    bio: t('Biofertilizer','உயிர் உரம்','జీవ ఎరువు','जैव उर्वरक'),
    booster: t('Crop booster','பயிர் ஊக்கி','పంట బూస్టర్','फ़सल बूस्टर'),
    pesticide: t('Insecticide','பூச்சிக்கொல்லி','కీటకనాశిని','कीटनाशक')
  }
  const matches = references.filter(([, , crops]) => !crop || crops.includes(crop))
  if (!matches.length) return null
  return <details key={crop} open={Boolean(crop)} className="input-guide">
    <summary id="input-references">{t('Crop input guide','பயிர் இடுபொருள் கையேடு','పంట ఉత్పాదకాల గైడ్','कृषि सामग्री गाइड')} · TNAU</summary>
    <div className="trade-stack">
    <small>{t('Illustrated references, not dealer offers or recommendations. Check the current approved label and ask a local agronomist before use.',
      'விளக்கப் படங்கள் மட்டுமே. விற்பனை அல்லது பரிந்துரை அல்ல. பயன்படுத்துமுன் அங்கீகரிக்கப்பட்ட லேபிளையும் வேளாண் நிபுணரையும் சரிபார்க்கவும்.',
      'ఇవి సూచన చిత్రాలు మాత్రమే, అమ్మకాలు లేదా సిఫార్సులు కావు. ప్రస్తుత లేబుల్ చూసి స్థానిక వ్యవసాయ నిపుణుడిని సంప్రదించండి.',
      'चित्र केवल जानकारी के लिए हैं, बिक्री या सलाह नहीं। उपयोग से पहले स्वीकृत लेबल जाँचें और स्थानीय कृषि विशेषज्ञ से पूछें।')}</small>
    <div className={crop ? 'trade-grid' : 'input-shelf'} role="group" aria-labelledby="input-references"
      tabIndex={crop ? undefined : 0}>
      {matches.map(([name, type, crops]) => <article key={name} className="trade-panel trade-stack">
        <div className={`input-art ${type}`} role="img" aria-label={name}>
          <CropPicture crop={crop || crops[0]} name={names[crop || crops[0]]} />
          <PackageArt nutrient={type !== 'pesticide'} bag={!/ (SC|EC|SL)$/.test(name)}
            color={type === 'pesticide' ? '#694291' : '#11644d'} label={type === 'pesticide' ? name.split(' ').at(-1) : type === 'booster' ? 'TNAU' : type === 'bio' ? 'BIO' : 'P'} />
        </div>
        <small>{types[type]}</small>
        <strong>{name}</strong>
        <span>{crops.map(id => names[id]).join(' · ')}</span>
      </article>)}
    </div>
    </div>
  </details>
}

function description(product, t) {
  return {
    'Vermicompost': t('Worm compost adds organic matter to soil.', 'மண்புழு உரம் மண்ணில் கரிமப் பொருளைச் சேர்க்கிறது.', 'వర్మీ కంపోస్ట్ నేలలో సేంద్రియ పదార్థాన్ని పెంచుతుంది.', 'केंचुआ खाद मिट्टी में जैविक पदार्थ बढ़ाती है।'),
    'Neem oil spray': t('A neem-based spray for pests listed on the label.', 'குறிப்பிட்ட பூச்சிகளுக்கான வேப்ப எண்ணெய் தெளிப்பு.', 'లేబుల్‌లో పేర్కొన్న పురుగులకు వేప నూనె స్ప్రే.', 'लेबल पर दिए कीटों के लिए नीम का स्प्रे।'),
    'Organic manure': t('Organic material for improving soil structure.', 'மண் அமைப்பை மேம்படுத்த இயற்கை உரம்.', 'నేల నిర్మాణం మెరుగుపరచే సేంద్రియ ఎరువు.', 'मिट्टी की संरचना सुधारने के लिए जैविक खाद।'),
    'Insecticidal soap': t('A contact product for certain soft-bodied insects.', 'சில மென்மையான உடல் கொண்ட பூச்சிகளுக்கான சோப்பு.', 'కొన్ని మృదువైన శరీరం గల పురుగులకు సబ్బు.', 'कुछ नरम शरीर वाले कीटों के लिए संपर्क साबुन।'),
    'Seaweed fertilizer': t('A seaweed-based supplement, not a replacement for balanced nutrition.', 'கடற்பாசி துணை உரம். சமச்சீர் ஊட்டத்திற்கு மாற்றல்ல.', 'సముద్రపు నాచు అనుబంధం. సమతుల పోషణకు ప్రత్యామ్నాయం కాదు.', 'समुद्री शैवाल का पूरक संतुलित पोषण का विकल्प नहीं है।'),
    'Botanical pest spray': t('A plant-based spray. Check the active ingredients before choosing.', 'தாவரத் தெளிப்பு. செயலில் உள்ள பொருட்களைச் சரிபார்க்கவும்.', 'మొక్కల ఆధారిత స్ప్రే. క్రియాశీల పదార్థాలు చూడండి.', 'वनस्पति स्प्रे। चुनने से पहले सक्रिय घटक देखें।')
  }[product.name[0]]
}

export function Catalog({ cart }) {
  const { user, mode, t } = useFarm()
  const owner = user?.id ?? 'guest'
  if (mode === 'unavailable') return <section className="trade trade-stack shop">
    <h1>{t('Shop','கடை','షాప్','दुकान')}</h1>
    <p>{t('Retry the account connection to load your shopping preferences.',
      'உங்கள் கடை விருப்பங்களை ஏற்ற கணக்கை மீண்டும் இணைக்கவும்.',
      'మీ షాపింగ్ ప్రాధాన్యతలను లోడ్ చేయడానికి ఖాతాను మళ్లీ కనెక్ట్ చేయండి.',
      'अपनी खरीदारी की पसंद लोड करने के लिए खाता फिर जोड़ें।')}</p>
  </section>
  return mode === 'loading' ? <LoadingProducts /> : <Shop key={owner} owner={owner} cart={cart} />
}

function LoadingProducts() {
  const { t } = useFarm()
  const [params] = useSearchParams()
  const detail = params.has('product')
  return <Loading label={t('Loading products','பொருட்கள் ஏற்றப்படுகின்றன','ఉత్పత్తులు లోడ్ అవుతున్నాయి','उत्पाद लोड हो रहे हैं')}>
    <div className={`shop product-loading ${detail ? 'trade-panel product-detail' : 'trade-grid'}`} aria-hidden="true">
    {detail ? <><span className="pack" /><span className="loading-lines" /></> :
      [1, 2, 3].map(id => <div className="trade-panel trade-stack" key={id}>
        <span className="pack" /><span className="loading-lines" />
      </div>)}
    </div>
  </Loading>
}

function readPreferences(storageKey) {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey))
    if (Array.isArray(stored?.saved) && Array.isArray(stored?.recent)) return stored
  } catch (error) {
    console.warn('Cannot read shopping preferences', error)
  }
  return { saved: [], recent: [] }
}

export function HomeProducts({ products, cart }) {
  const { user, t, lang, area } = useFarm()
  const available = productMatches(products, '', t, area)
  const { recent, saved } = readPreferences(`farmShop:${user?.id ?? 'guest'}`)
  const related = suggestions(products, available, null, cart, recent, saved, [])
  const items = related.length ? related : available.filter(p => !cart.items[p.id])
  if (!items.length) return null
  return <section className="shop shop-shelf home-products">
    <h2>{related.length ? t('Suggested for you','உங்களுக்கான பரிந்துரைகள்','మీ కోసం సూచనలు','आपके लिए सुझाव')
      : t('Farm supplies','பண்ணைப் பொருட்கள்','వ్యవసాయ సామగ్రి','खेती का सामान')}</h2>
    <small>{t('Demo products · Illustrative photos only','மாதிரி பொருட்கள் · விளக்கப் படங்கள்','నమూనా ఉత్పత్తులు · ఉదాహరణ చిత్రాలు','डेमो उत्पाद · उदाहरण तस्वीरें')}</small>
    <div>{items.slice(0, 4).map(p => <Link key={p.id} to={`/fertilizers?product=${p.id}`}>
      <Pack product={p} /><span>{t(...p.name)}<br /><small>{p.pack} · {rupees(p.price, lang)}</small></span>
    </Link>)}</div>
  </section>
}

function Shop({ cart, owner }) {
  const { t, lang, area } = useFarm()
  const [params] = useSearchParams()
  const [search, setSearch] = useState(params.get('q') || '')
  const [category, setCategory] = useState('all')
  const [crop, setCrop] = useState('')
  const [shop, setShop] = useState('')
  const [priceOrder, setPriceOrder] = useState('')
  const [budget, setBudget] = useState('')
  const [savedOnly, setSavedOnly] = useState(false)
  function clearFilters() {
    setSearch('')
    setCategory('all')
    setShop('')
    setPriceOrder('')
    setBudget('')
    setSavedOnly(false)
  }
  const storageKey = `farmShop:${owner}`
  const [preferences, setPreferences] = useState(() => readPreferences(storageKey))
  const { recent } = preferences
  const legacySaved = useRef(preferences.saved)
  const [accountSaved, setAccountSaved] = useState(null)
  const [syncError, setSyncError] = useState(null)
  const [revision, setRevision] = useState(0)
  const saving = useAction()
  const guest = owner === 'guest'
  const purchases = useResults(guest ? null : '/recent-purchases', owner)
  const saved = guest ? preferences.saved : accountSaved || preferences.saved
  useEffect(() => {
    if (guest) return
    setAccountSaved(null)
    const controller = new AbortController()
    const { signal } = controller
    async function loadSaved() {
      setSyncError(null)
      try {
        // Import this account's pre-sync favourites once, without replacing other devices' choices.
        for (const id of legacySaved.current) {
          if (Number.isSafeInteger(id)) await api(`/favourites/${id}`, { method: 'PUT', body: { saved: true }, signal })
        }
        const ids = await api('/favourites', { signal })
        if (signal.aborted) return
        setAccountSaved(ids)
        if (legacySaved.current.length) {
          legacySaved.current = []
          setPreferences(prev => ({ ...prev, saved: [] }))
        }
      } catch (error) {
        if (!signal.aborted) setSyncError(error)
      }
    }
    loadSaved()
    return () => controller.abort()
  }, [guest, revision])
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(preferences))
    } catch (error) {
      console.warn('Cannot save shopping preferences', error)
    }
  }, [preferences, storageKey])
  const products = useResults('/products')
  const available = productMatches(products.rows || [], '', t, area)
  const selected = available.find(p => String(p.id) === params.get('product'))
  const quantity = selected ? cart.items[selected.id] || 0 : 0
  useEffect(() => {
    if (selected) setPreferences(prev => ({
      ...prev, recent: [selected.id, ...prev.recent.filter(id => id !== selected.id)].slice(0, 6)
    }))
  }, [selected])
  const viewed = recent.map(id => available.find(p => p.id === id)).filter(Boolean)
  const suggested = suggestions(products.rows || [], available, selected, cart, recent, saved, purchases.rows || [])
  const shops = [...new Set(available.map(p => p.shop))]
  const currentShop = shops.includes(shop) ? shop : ''
  const matches = productMatches(available, search, t, area)
    .filter(p => !budget || p.price <= Number(budget))
    .filter(p => !savedOnly || saved.includes(p.id))
    .filter(p => (!currentShop || p.shop === currentShop) && (category === 'all' || p.kind === category))
  if (priceOrder) matches.sort((a, b) => priceOrder === 'asc' ? a.price - b.price : b.price - a.price)
  const demoShop = t('Demo shop','மாதிரி கடை','నమూనా దుకాణం','डेमो दुकान')
  const favourites = t('Favourites','விருப்பங்கள்','ఇష్టమైనవి','पसंदीदा')
  const syncStatus = <>
    {!guest && !accountSaved && !syncError && <span className="farm-loading" role="status">{favourites}…</span>}
    {syncError && <Failure error={syncError} retry={() => setRevision(n => n + 1)} />}
    <Failure error={purchases.error} retry={purchases.retry} />
    <Failure error={saving.error} />
  </>
  function heart(p) {
    const active = saved.includes(p.id)
    return <button className="trade-button save-product" aria-label={`${favourites}: ${t(...p.name)}`} aria-pressed={active}
      disabled={saving.busy || (!guest && !accountSaved)}
      onClick={() => {
        if (guest) setPreferences({ recent, saved: active ? saved.filter(id => id !== p.id) : [...saved, p.id] })
        else saving.run(async () => {
          const ids = await api(`/favourites/${p.id}`, { method: 'PUT', body: { saved: !active } })
          setAccountSaved(ids)
        })
      }}>
      <Heart size={20} fill={active ? 'currentColor' : 'none'} />
    </button>
  }
  function productUrl(id) {
    const next = new URLSearchParams(params)
    if (id) next.set('product', id)
    else next.delete('product')
    return { search: next.toString() }
  }
  function shelf(title, items) {
    return items.length > 0 && <section className="shop-shelf" aria-label={title}>
      <h2>{title}</h2>
      <div>{items.slice(0, 4).map(p => <Link key={p.id} to={productUrl(p.id)}>
        <Pack product={p} /><span>{t(...p.name)}<br /><small>{p.pack} · {rupees(p.price, lang)}</small></span>
      </Link>)}</div>
    </section>
  }
  const recommendations = shelf(t('Suggested for you','உங்களுக்கான பரிந்துரைகள்','మీ కోసం సూచనలు','आपके लिए सुझाव'), suggested)
  const cartLink = <Link className="trade-button trade-primary" to="/cart"><ShoppingCart size={18} />{t('View cart','கூடை','కార్ట్','कार्ट')} ({cart.count})</Link>
  if (params.has('product') && !products.rows && !products.error) return <LoadingProducts />
  if (params.has('product')) return <div className="trade trade-stack shop">
    <div className="trade-row shop-heading">
      <Link className="trade-button" to={productUrl(null)}><ArrowLeft size={18} />{t('All products','அனைத்து பொருட்கள்','అన్ని ఉత్పత్తులు','सभी उत्पाद')}</Link>
      {cartLink}
    </div>
    <Demo />
    {syncStatus}
    <Results result={products}>{() => selected ? <>
      <article className="trade-panel product-detail">
        <Pack product={selected} featured />
        <div className="trade-stack">
          <div className="trade-row product-meta">
            <div>
              <h1>{t(...selected.name)}</h1>
              <small>{selected.shop} · {categories(t)[selected.kind]}</small>
            </div>
            {heart(selected)}
          </div>
          <div className="product-purchase">
            <strong className="purchase-stock">{area.district
              ? `${t('In stock','இருப்பில் உள்ளது','నిల్వ ఉంది','उपलब्ध')} · ${placeName(area.district, t)}`
              : t('Choose district','மாவட்டம் தேர்வு','జిల్లా ఎంచుకోండి','ज़िला चुनें')}</strong>
            <div className="trade-row">
              <div><strong>{rupees(selected.price, lang)}</strong> / {selected.pack}<UnitPrice product={selected} /></div>
              <Quantity cart={cart} product={selected} />
            </div>
            {quantity > 0 && <strong aria-live="polite">{t('Subtotal','துணை மொத்தம்','ఉప మొత్తం','उप-योग')}: {rupees(selected.price * quantity, lang)}</strong>}
            {quantity > 0 && <Link className="trade-button trade-primary" to="/cart">
              {t('Review cart','கூடையைப் பார்க்க','కార్ట్ సమీక్ష','कार्ट देखें')} →
            </Link>}
          </div>
          <p>{description(selected, t)}</p>
          <small>{t('Check the crop, safety instructions and directions on the label before use.', 'பயன்படுத்தும் முன் பயிர், பாதுகாப்பு மற்றும் லேபிள் வழிமுறைகளைப் பார்க்கவும்.', 'వాడే ముందు లేబుల్‌లో పంట, భద్రత, సూచనలు చూడండి.', 'उपयोग से पहले लेबल पर फ़सल, सुरक्षा और निर्देश देखें।')}</small>
          <ShareOffer path={`/fertilizers?product=${selected.id}`} title={`${t('Demo','மாதிரி','నమూనా','डेमो')} · ${t(...selected.name)} · ${selected.pack}`} />
        </div>
      </article>
      {recommendations}
    </> : <p role="status">{t('Product unavailable here.', 'இங்கு பொருள் கிடைக்கவில்லை.', 'ఇక్కడ ఉత్పత్తి అందుబాటులో లేదు.', 'यहाँ उत्पाद उपलब्ध नहीं है।')}</p>}</Results>
  </div>
  if (params.has('stock')) return <div className="trade trade-stack shop">
    <Link to="/fertilizers">← {t('All products','அனைத்து பொருட்கள்','అన్ని ఉత్పత్తులు','सभी उत्पाद')}</Link>
    <DealerProducts stock={params.get('stock')} />
  </div>
  return <div className="trade trade-stack shop">
    <div className="trade-row shop-heading">
      <h1>{t('Fertilizers & pesticides','உரங்கள் மற்றும் பூச்சிக்கொல்லிகள்','ఎరువులు, పురుగుమందులు','खाद और कीटनाशक')}</h1>
      {!crop && <a className="trade-button" href="#demo-shop">{demoShop} ↓</a>}
      {cartLink}
    </div>
    <DealerProducts crop={crop} setCrop={setCrop} />
    <InputReferences crop={crop} />
    {!crop && <>
    <h2 id="demo-shop" tabIndex={-1}>{demoShop}</h2>
    <Demo />
    {syncStatus}
    {products.rows && <strong role="status">{area.district
      ? `${placeName(area.district, t)} · ${t('Demo products available','மாதிரி பொருட்கள்','నమూనా ఉత్పత్తులు','डेमो उत्पाद')}: ${available.length}`
      : t('Choose a district to see local stock.', 'உள்ளூர் இருப்புக்கு மாவட்டம் தேர்வு செய்யவும்.', 'స్థానిక నిల్వ కోసం జిల్లా ఎంచుకోండి.', 'स्थानीय स्टॉक के लिए ज़िला चुनें।')}</strong>}
    <div className="trade-panel trade-stack shop-controls">
    <VoiceSearch value={search} onChange={setSearch} label={t('Search products or shops','பொருள் அல்லது கடை தேடுக','ఉత్పత్తులు లేదా దుకాణాలు వెతకండి','उत्पाद या दुकान खोजें')}
      suggestions={matches.map(p => ({ label: t(...p.name), detail: p.shop }))} />
    <div className="trade-row">
      {Object.entries(categories(t)).map(([id, label]) => <button key={id} aria-pressed={id === category}
        className={`trade-button ${category === id ? 'trade-primary' : ''}`} onClick={() => setCategory(id)}>{label}</button>)}
      <button className={`trade-button ${savedOnly ? 'trade-primary' : ''}`} aria-pressed={savedOnly} disabled={saving.busy || (!guest && !accountSaved && !savedOnly)} onClick={() => {
        if (!guest && !savedOnly) setRevision(n => n + 1)
        setSavedOnly(!savedOnly)
      }}>
        <Heart size={17} />{favourites} ({available.filter(p => saved.includes(p.id)).length})
      </button>
    </div>
    <BrowseFilters active={[currentShop, priceOrder, budget]}>
    <div className="trade-row product-filters">
      <select className="trade-button" aria-label={t('Shop','கடை','షాప్','दुकान')} value={currentShop} onChange={e => setShop(e.target.value)}>
        <option value="">{t('All shops','எல்லா கடைகளும்','అన్ని దుకాణాలు','सभी दुकानें')}</option>
        {shops.map(name => <option key={name}>{name}</option>)}
      </select>
      <select className="trade-button" aria-label={t('Sort by','வரிசை','క్రమం','क्रम')} value={priceOrder} onChange={e => setPriceOrder(e.target.value)}>
        <option value="">{t('Default order','இயல்பான வரிசை','సాధారణ క్రమం','मूल क्रम')}</option>
        <option value="asc">{t('Lowest price first','குறைந்த விலை முதலில்','తక్కువ ధర ముందు','पहले कम कीमत')}</option>
        <option value="desc">{t('Highest price first','அதிக விலை முதலில்','ఎక్కువ ధర ముందు','पहले अधिक कीमत')}</option>
      </select>
      <label>{t('Max pack price (₹)','அதிகபட்ச பொட்டல விலை (₹)','గరిష్ఠ ప్యాక్ ధర (₹)','अधिकतम पैक मूल्य (₹)')}
        <input type="number" min="0" inputMode="numeric" value={budget} onChange={e => setBudget(e.target.value)} />
      </label>
    </div>
    </BrowseFilters>
    <div className="trade-row">
      {products.rows && <strong aria-live="polite">{t('Matching products','பொருத்தமான பொருட்கள்','సరిపోలే ఉత్పత్తులు','मिलते उत्पाद')}: {matches.length}</strong>}
      {(search || savedOnly || currentShop || category !== 'all' || budget || priceOrder) &&
        <button className="trade-button" onClick={clearFilters}>{t('Reset filters','வடிகட்டிகளை நீக்கு','ఫిల్టర్లు తొలగించండి','फ़िल्टर हटाएँ')}</button>}
    </div>
    </div>
    {!products.rows && !products.error ? <LoadingProducts /> : <Results result={products}>{() => savedOnly && !guest && !accountSaved ? null : matches.length ? <div className="trade-grid">
      {matches.map(p => <article className="trade-panel product" key={p.id}>
        <Link className="product-link" to={productUrl(p.id)}>
          <Pack product={p} />
          <div className="product-copy">
            <small>{p.shop} · {categories(t)[p.kind]}</small>
            <h2>{t(...p.name)}</h2>
            <div className="product-spec"><span>{p.pack}</span>{t('Details','விவரம்','వివరాలు','विवरण')} →</div>
          </div>
        </Link>
        {heart(p)}
        <div className="trade-row"><div><strong>{rupees(p.price, lang)}</strong><UnitPrice product={p} /></div><Quantity cart={cart} product={p} /></div>
      </article>)}
    </div> : <div className="trade-panel empty-cart">
      <p role="status">{savedOnly && !saved.length
        ? t('Tap the heart on a product to save it here.', 'சேமிக்கப் பொருளின் இதயத்தைத் தொடவும்.', 'ఇక్కడ దాచడానికి గుండె గుర్తును నొక్కండి.', 'उत्पाद सहेजने के लिए दिल दबाएँ।')
        : t('No matching products. Try another search or filter.', 'பொருட்கள் இல்லை. வேறு தேடலை முயலவும்.', 'ఉత్పత్తులు లేవు. మరోసారి వెతకండి.', 'कोई उत्पाद नहीं मिला। फ़िल्टर बदलें।')}</p>
      <button className="trade-button" onClick={clearFilters}>
        {t('All products','அனைத்து பொருட்கள்','అన్ని ఉత్పత్తులు','सभी उत्पाद')}
      </button>
    </div>}</Results>}
    {!search && !savedOnly && !currentShop && !budget && category === 'all' && <>
      {shelf(t('Recently viewed','சமீபத்தில் பார்த்தவை','ఇటీవల చూసినవి','हाल ही में देखे गए'), viewed)}
      {recommendations}
    </>}
    </>}
  </div>
}

function Login({ next }) {
  const { t, mode } = useFarm()
  if (mode === 'loading') return null
  return <Link className="trade-button trade-primary" to={`/account?next=${next}`}>{t('Sign in to continue','தொடர உள்நுழைக','కొనసాగడానికి లాగిన్ చేయండి','आगे बढ़ने के लिए लॉग इन करें')}</Link>
}

function Payment() {
  const { t } = useFarm()
  return <strong>{t('Cash on delivery · Test only','பொருள் பெறும்போது பணம் · மாதிரி','క్యాష్ ఆన్ డెలివరీ · నమూనా','डिलीवरी पर नकद · केवल परीक्षण')}</strong>
}

function DeliveryFields({ busy, error, place }) {
  const { t } = useFarm()
  const [pin, setPin] = useState('')
  const [address, setAddress] = useState('')
  const validPin = /^[1-9]\d{5}$/.test(pin)
  return <form className="trade-stack" onSubmit={place}>
    <label>{t('Delivery address','விநியோக முகவரி','డెలివరీ చిరునామా','डिलीवरी पता')}
      <textarea autoComplete="off" name="address" maxLength={240} value={address} onChange={e => setAddress(e.target.value)} required /></label>
    <label>{t('PIN code','அஞ்சல் குறியீடு','పిన్ కోడ్','पिन कोड')}
      <input name="pin" autoComplete="off" inputMode="numeric" maxLength={6} pattern="[1-9][0-9]{5}" aria-describedby="pin-hint"
        value={pin} onChange={e => setPin(e.target.value)} aria-invalid={!!pin && !validPin} required /></label>
    <small id="pin-hint">{t('Use a six-digit test PIN starting with 1–9.', '1–9 இல் தொடங்கும் ஆறு இலக்க மாதிரி அஞ்சல் குறியீட்டை உள்ளிடவும்.', '1–9తో మొదలయ్యే ఆరు అంకెల నమూనా పిన్ నమోదు చేయండి.', '1–9 से शुरू होने वाला छह अंकों का टेस्ट पिन डालें।')}</small>
    <Payment />
    <Failure error={error} />
    <button className="trade-button trade-primary" disabled={busy || !validPin || !address.trim()}>{t('Place test order','மாதிரி ஆர்டர் செய்','నమూనా ఆర్డర్ చేయండి','टेस्ट ऑर्डर करें')}</button>
  </form>
}

export function Cart({ cart }) {
  const { user, t, lang, area } = useFarm()
  const navigate = useNavigate()
  const products = useResults(cart.count ? '/products' : null)
  const { run, busy, error } = useAction()
  const items = (products.rows || []).filter(p => cart.items[p.id]).map(p => ({ ...p, quantity: cart.items[p.id] }))
  const total = items.reduce((sum, p) => sum + p.quantity * p.price, 0)
  const unavailable = area.district ? items.filter(p => !area.stock.includes(p.id)) : []
  const canDeliver = area.district && items.length > 0 && !unavailable.length
  const summary = t('Order summary','ஆர்டர் சுருக்கம்','ఆర్డర్ సారాంశం','ऑर्डर का सारांश')
  function place(event) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    run(async () => {
      const order = await api('/orders', { method: 'POST', body: {
        address: fields.get('address'), pin: fields.get('pin'), state: area.state, district: area.district,
        items: items.map(({ id, quantity }) => ({ id, quantity }))
      } })
      cart.clear()
      navigate('/orders', { replace: true, state: { placed: order.id } })
    })
  }
  return <div className="trade trade-stack shop">
    <div className="trade-row cart-heading"><h1>{t('Cart','கூடை','కార్ట్','कार्ट')}</h1>
      <Link className="trade-button" to="/fertilizers"><ArrowLeft size={16} aria-hidden="true" />{t('Shop','கடை','షాప్','दुकान')}</Link>
      <Link className="trade-button" to="/orders"><Package size={16} aria-hidden="true" />{t('My orders','என் ஆர்டர்கள்','నా ఆర్డర్లు','मेरे ऑर्डर')}</Link>
    </div>
    <Demo />
    {!cart.count ? <section className="trade-panel empty-cart">
      <ShoppingCart size={40} aria-hidden="true" />
      <h2>{t('Your cart is empty.', 'கூடை காலியாக உள்ளது.', 'కార్ట్ ఖాళీగా ఉంది.', 'कार्ट खाली है।')}</h2>
      <Link className="trade-button trade-primary" to="/fertilizers">{t('Browse products','பொருட்களைப் பார்க்க','ఉత్పత్తులు చూడండి','उत्पाद देखें')}</Link>
    </section> :
      <Results result={products}>{() => <div className="cart-layout">
        <div className="trade-stack">
        {items.length > 1 && <a className="trade-button cart-jump" href="#cart-summary">{summary} · {rupees(total, lang)} ↓</a>}
        {items.map(p => <article key={p.id} className="trade-panel cart-line">
          <Pack product={p} />
          <div className="cart-product">{unavailable.includes(p) ? <strong>{t(...p.name)}</strong>
            : <Link to={`/fertilizers?product=${p.id}`}><strong>{t(...p.name)}</strong></Link>}
            <small>{p.shop} · {p.pack}</small></div>
          <button className="trade-button remove-item" disabled={busy} onClick={() => cart.change(p.id, 0)}
            aria-label={`${t('Remove','நீக்கு','తొలగించు','हटाएँ')} ${t(...p.name)}`}><Trash2 size={18} /></button>
          <div className="trade-row">
          <Quantity cart={cart} product={p} disabled={busy} />
          <div className="line-price">
            <small>{rupees(p.price, lang)} × {p.quantity}</small>
            <strong>{rupees(p.price * p.quantity, lang)}</strong>
          </div>
          </div>
          {unavailable.includes(p) && <strong role="status">{t('Unavailable here','இங்கு இல்லை','ఇక్కడ లేదు','यहाँ उपलब्ध नहीं')}</strong>}
        </article>)}
        </div>
        <section className="trade-panel trade-stack cart-summary" id="cart-summary" tabIndex={-1}>
        <div className="trade-row summary-heading">
          <h2>{summary}</h2>
          <strong>{t('Items','பொருட்கள்','వస్తువులు','वस्तुएँ')}: {cart.count}</strong>
        </div>
        {area.district && <small>{placeName(area.district, t)}, {placeName(area.state, t)}</small>}
        <ul className="cart-breakdown">{items.map(p => <li key={p.id}>
          <span>{t(...p.name)} × {p.quantity}</span><b>{rupees(p.price * p.quantity, lang)}</b>
        </li>)}</ul>
        <strong className="cart-total" aria-live="polite">{t('Total','மொத்தம்','మొత్తం','कुल')}: {rupees(total, lang)}</strong>
        {!area.district ? <p role="status">{t('Choose a district to see local stock.', 'உள்ளூர் இருப்புக்கு மாவட்டம் தேர்வு செய்யவும்.', 'స్థానిక నిల్వ కోసం జిల్లా ఎంచుకోండి.', 'स्थानीय स्टॉक के लिए ज़िला चुनें।')}</p>
          : unavailable.length > 0 && <p role="status">{t('Change district or remove:', 'மாவட்டத்தை மாற்றவும் அல்லது இவற்றை நீக்கவும்:', 'జిల్లా మార్చండి లేదా తొలగించండి:', 'ज़िला बदलें या हटाएँ:')} {unavailable.map(p => t(...p.name)).join(', ')}</p>}
        {!user ? <Login next="cart" /> : canDeliver && <DeliveryFields key={`${user.id}:${area.state}:${area.district}`}
          busy={busy} error={error} place={place} />}
        </section>
      </div>}</Results>}
  </div>
}

function CancelOrder({ id, refresh }) {
  const { t } = useFarm()
  const [confirming, setConfirming] = useState(false)
  const { run, busy, error } = useAction()
  if (!confirming) return <button className="trade-button" onClick={() => setConfirming(true)}>
    {t('Cancel test order','மாதிரி ஆர்டரை ரத்து செய்','నమూనా ఆర్డర్ రద్దు చేయండి','टेस्ट ऑर्डर रद्द करें')}
  </button>
  return <div className="trade-stack">
    <strong>{t('Cancel test order','மாதிரி ஆர்டரை ரத்து செய்','నమూనా ఆర్డర్ రద్దు చేయండి','टेस्ट ऑर्डर रद्द करें')} #{id}?</strong>
    <div className="trade-row">
      <button className="trade-button" disabled={busy} onClick={() => setConfirming(false)}>
        {t('Keep order','ஆர்டரை வைத்திரு','ఆర్డర్ కొనసాగించండి','ऑर्डर रखें')}
      </button>
      <button className="trade-button" disabled={busy} onClick={() => run(async () => {
        await api(`/orders/${id}/cancel`, { method: 'POST' })
        refresh()
      })}>{t('Confirm cancellation','ரத்துசெய்வதை உறுதிசெய்','రద్దు నిర్ధారించండి','रद्द करने की पुष्टि करें')}</button>
    </div>
    <Failure error={error} />
  </div>
}

export function Orders() {
  const { t, user, lang, mode } = useFarm()
  const [revision, setRevision] = useState(0)
  const orders = useResults(user ? '/orders' : null, `${user?.id}:${revision}`)
  const { state } = useLocation()
  return <div className="trade trade-stack shop">
    <div className="trade-row">
      <h1>{t('My orders','என் ஆர்டர்கள்','నా ఆర్డర్లు','मेरे ऑर्डर')}</h1>
      <Link className="trade-button" to="/cart"><ShoppingCart size={18} aria-hidden="true" />{t('View cart','கூடை','కార్ట్','कार्ट')}</Link>
    </div>
    {user && mode === 'firebase' && <BuyerOrders />}
    <h2>{t('Test orders','மாதிரி ஆர்டர்கள்','నమూనా ఆర్డర్లు','टेस्ट ऑर्डर')}</h2>
    <Demo />
    {!user ? <Login next="orders" /> : <Results result={orders}>{rows => rows.length ? rows.map(order =>
      <article className="trade-panel trade-stack test-order" key={order.id}>
        {!order.cancelledAt && state?.placed === order.id && <strong role="status">{t('Test order saved','மாதிரி ஆர்டர் சேமிக்கப்பட்டது','నమూనా ఆర్డర్ సేవ్ అయింది','टेस्ट ऑर्डर सहेजा गया')}</strong>}
        <div className="trade-row order-heading">
          <h3>#{order.id} · {new Date(order.createdAt).toLocaleDateString(`${lang}-IN`)}</h3>
          <strong>{rupees(order.total, lang)}</strong>
        </div>
        <ul className="cart-breakdown">{order.items.map(item => <li key={item.id}>
          <span>{item.shop} · {t(...item.name)} · {item.pack} × {item.quantity}</span>
        </li>)}</ul>
        <OrderAddress order={order} />
        {order.cancelledAt ? <strong role="status">
          {t('Test order cancelled','மாதிரி ஆர்டர் ரத்து செய்யப்பட்டது','నమూనా ఆర్డర్ రద్దైంది','टेस्ट ऑर्डर रद्द किया गया')} · {new Date(order.cancelledAt).toLocaleString(`${lang}-IN`)}
        </strong> : <>
          <Payment />
          <CancelOrder id={order.id} refresh={() => setRevision(n => n + 1)} />
        </>}
      </article>) : <div className="trade-panel empty-cart">
        <p>{t('No test orders yet.', 'மாதிரி ஆர்டர்கள் இல்லை.', 'నమూనా ఆర్డర్లు లేవు.', 'अभी कोई टेस्ट ऑर्डर नहीं है।')}</p>
        <Link className="trade-button trade-primary" to="/fertilizers">{t('Browse products','பொருட்களைப் பார்க்க','ఉత్పత్తులు చూడండి','उत्पाद देखें')}</Link>
      </div>}</Results>}
  </div>
}
