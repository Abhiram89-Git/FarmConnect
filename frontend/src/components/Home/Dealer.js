import { useState } from 'react'
import { ShieldCheck } from 'lucide-react'
import ShareOffer from '../ShareOffer'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Moderation, ProductReviews } from './ProductReviews'
import { AdminOrders, BuyNow, DealerOrders } from './DealerOrders'
import { adminTitle, api, useFarm, PhoneRequired } from '../../Farm'
import compressPhoto from '../../compressPhoto'
import UserDirectory from './UserDirectory'
import OrderAnalytics from './OrderAnalytics'
import Announcements from './Announcements'
import LaunchReport from './LaunchReport'
import { cropNames, CropPicker } from '../MarketPlace/CropPicker'
import { Call, Failure, Results, rupees, useAction, useResults } from '../MarketPlace/shared'

function category(kind, t) {
  return kind === 'fertilizer' ? t('Fertilizers','உரங்கள்','ఎరువులు','उर्वरक')
    : t('Pesticides','பூச்சிக்கொல்லிகள்','పురుగుమందులు','कीटनाशक')
}

function LicenceNotice({ dealer }) {
  const { t } = useFarm()
  if (dealer.expired) return <p className="farm-warning" role="status">{t('Licence expired','உரிமம் காலாவதியானது','లైసెన్స్ గడువు ముగిసింది','लाइसेंस समाप्त')}</p>
  if (dealer.daysLeft <= 30) return <p className="farm-warning" role="status">{t('Licence expires soon. Days left','உரிமம் விரைவில் காலாவதியாகும். மீதமுள்ள நாட்கள்','లైసెన్స్ గడువు త్వరలో ముగుస్తుంది. మిగిలిన రోజులు','लाइसेंस जल्द समाप्त होगा। शेष दिन')}: {dealer.daysLeft}</p>
  return null
}

function DealerCard({ item, pin, profile = false }) {
  const { t, lang, user } = useFarm()
  const [phone, setPhone] = useState('')
  const { run, error, busy } = useAction()
  return <article className="trade-panel trade-stack">
    {!profile && <Link to={`/dealers/${item.dealerId}?pin=${pin}`}>{item.shop} · {t('View shop','கடை விவரம்','షాప్ చూడండి','दुकान देखें')}</Link>}
    {!profile && <small className="dealer-reviewed"><ShieldCheck size={18} aria-hidden="true" />
      {t('Licence manually reviewed','உரிமம் நேரடியாகச் சரிபார்க்கப்பட்டது','లైసెన్స్ మానవీయంగా పరిశీలించబడింది','लाइसेंस की मैन्युअल जाँच हुई है')}
    </small>}
    <small>{category(item.kind, t)}</small>
    {!!item.hasPhoto && <img className="dealer-photo" loading="lazy" alt={item.name} src={`/api/dealer-products/${item.id}/photo?pin=${pin}`} />}
    <h3>{item.name} · {item.pack}</h3>
    <ShareOffer path={`/fertilizers?stock=${item.id}`} title={`${item.name} · ${item.pack}`} />
    <small>{item.crops?.length
      ? `${t('Label crops reported by dealer','விற்பனையாளர் தெரிவித்த லேபிள் பயிர்கள்','డీలర్ తెలిపిన లేబుల్ పంటలు','विक्रेता द्वारा बताई गई लेबल की फसलें')}: ${item.crops.map(id => cropNames(t)[id]).join(', ')}`
      : t('Crops not specified','பயிர்கள் குறிப்பிடப்படவில்லை','పంటలు పేర్కొనలేదు','फसलें निर्दिष्ट नहीं हैं')}</small>
    <strong>{rupees(item.price, lang)} · {t('In stock','இருப்பு','స్టాక్','उपलब्ध')}: {item.quantity}</strong>
    <small>{t('Updated','புதுப்பித்தது','నవీకరణ','अपडेट')}: {new Date(item.updatedAt).toLocaleDateString(`${lang}-IN`)}</small>
    {user && item.checkoutEnabled && (user.phone === null ? <PhoneRequired /> : <BuyNow key={`${pin}:${item.id}`} item={item} pin={pin} />)}
    {!user ? <Link to={`/account?next=fertilizers&stock=${item.id}`}>{t('Sign in to contact dealer','தொடர்பு கொள்ள உள்நுழைக','సంప్రదించడానికి లాగిన్ అవ్వండి','संपर्क के लिए लॉग इन करें')}</Link>
      : phone ? <Call phone={phone} name={item.shop} />
      : <button className="trade-button trade-primary" disabled={busy} onClick={() => run(async () => {
        const contact = await api(`/dealer-products/${item.id}/contact?pin=${pin}`)
        setPhone(contact.phone)
      })}>{t('Contact dealer','தொடர்பு கொள்ள','డీలర్‌ను సంప్రదించండి','विक्रेता से संपर्क करें')}</button>}
    <Failure error={error} />
    <ProductReviews item={item} pin={pin} />
  </article>
}

export function DealerProfile() {
  const { t, user } = useFarm()
  const { id } = useParams()
  const [params] = useSearchParams()
  const pin = params.get('pin')
  const result = useResults(`/dealers/${encodeURIComponent(id)}?pin=${encodeURIComponent(pin || '')}`, user?.id)
  return <div className="trade trade-stack">
    <Link to="/fertilizers">← {t('Local dealers','உள்ளூர் விற்பனையாளர்கள்','స్థానిక డీలర్లు','स्थानीय विक्रेता')}</Link>
    <Results result={result}>{({ shop, kind, products }) => <>
      <header className="trade-panel trade-stack shop-identity">
        <div className="trade-row">
          <h1>{shop}</h1>
          <small className="dealer-reviewed"><ShieldCheck size={18} aria-hidden="true" />
            {t('Licence manually reviewed','உரிமம் நேரடியாகச் சரிபார்க்கப்பட்டது','లైసెన్స్ మానవీయంగా పరిశీలించబడింది','लाइसेंस की मैन्युअल जाँच हुई है')}
          </small>
        </div>
        <strong>{category(kind, t)} · {t('Products','பொருட்கள்','ఉత్పత్తులు','उत्पाद')}: {products.length} · PIN {pin}</strong>
        <small>{t('Confirm delivery with the dealer. Licence review is not a product guarantee.',
          'விநியோகத்தை விற்பனையாளரிடம் உறுதிசெய்க. உரிமச் சோதனை பொருளுக்கு உத்தரவாதமல்ல.',
          'డెలివరీని డీలర్‌తో నిర్ధారించండి. లైసెన్స్ పరిశీలన ఉత్పత్తికి హామీ కాదు.',
          'डिलीवरी विक्रेता से तय करें। लाइसेंस की जाँच उत्पाद की गारंटी नहीं है।')}</small>
      </header>
      <div className="trade-grid">{products.map(item => <DealerCard profile key={`${user?.id}:${item.id}`} item={item} pin={pin} />)}</div>
    </>}</Results>
  </div>
}

export function DealerProducts({ crop, setCrop, stock }) {
  const { t, user } = useFarm()
  const [pin, setPin] = useState(() => sessionStorage.getItem('dealerPin') || '')
  const [input, setInput] = useState(pin)
  const [revision, setRevision] = useState(0)
  const result = useResults(pin && pin === input ? `/dealer-products?pin=${pin}` : null, `${user?.id}:${revision}`)
  const checking = Boolean(pin && pin === input && !result.rows && !result.error)
  const matches = (result.rows || []).filter(item => !crop || item.crops?.includes(crop))
  return <section className="trade-stack">
    <div className="trade-row">
      <h2>{t('Local dealers','உள்ளூர் விற்பனையாளர்கள்','స్థానిక డీలర్లు','स्थानीय विक्रेता')}</h2>
      <Link to="/dealer">{t('Dealer portal','விற்பனையாளர் பகுதி','డీలర్ విభాగం','विक्रेता पैनल')}</Link>
    </div>
    {stock !== undefined && <p>{t('Check your delivery PIN for this shared product.',
      'பகிர்ந்த பொருளுக்கு உங்கள் அஞ்சல் குறியீட்டைச் சரிபார்க்கவும்.',
      'ఈ ఉత్పత్తికి మీ డెలివరీ పిన్ తనిఖీ చేయండి.',
      'इस उत्पाद के लिए अपना डिलीवरी पिन जाँचें।')}</p>}
    {crop && <small>{t('Enter your PIN to see dealer-reported label matches. Check the actual label before use.',
      'விற்பனையாளர் குறிப்பிட்ட பயிர்களைக் காண அஞ்சல் குறியீட்டை உள்ளிடவும். பயன்படுத்தும் முன் லேபிளைப் பார்க்கவும்.',
      'డీలర్ తెలిపిన పంటలకు పిన్ ఇవ్వండి. వాడే ముందు లేబుల్ చూడండి.',
      'विक्रेता द्वारा बताई फसल के लिए पिन डालें। उपयोग से पहले लेबल जाँचें।')}</small>}
    <form className="trade-row dealer-pin" onSubmit={event => {
      event.preventDefault()
      if (checking) return
      sessionStorage.setItem('dealerPin', input)
      setPin(input)
      setRevision(n => n + 1)
    }}>
      <label>{t('Delivery PIN code','அஞ்சல் குறியீடு','డెలివరీ పిన్ కోడ్','डिलीवरी पिन कोड')}
        <input value={input} onChange={e => setInput(e.target.value)} inputMode="numeric" pattern="[1-9][0-9]{5}" maxLength={6} required />
      </label>
      <button className="trade-button trade-primary" disabled={checking}>{checking
        ? t('Checking stock…','இருப்பு சரிபார்க்கப்படுகிறது…','స్టాక్ తనిఖీ చేస్తోంది…','स्टॉक जाँचा जा रहा है…')
        : t('Check stock','இருப்பைப் பார்க்க','స్టాక్ చూడండి','स्टॉक देखें')}</button>
    </form>
    {stock === undefined && <CropPicker value={crop} onChange={setCrop} />}
    {pin && input === pin && <Results result={result} loadingLabel={t('Loading dealer stock…','விற்பனையாளர் இருப்பு ஏற்றப்படுகிறது…','డీలర్ స్టాక్ లోడ్ అవుతోంది…','विक्रेता का स्टॉक लोड हो रहा है…')}>{rows => {
      if (stock !== undefined) {
        const item = rows.find(row => String(row.id) === stock)
        return item ? <DealerCard key={`${user?.id}:${item.id}:${pin}`} item={item} pin={pin} /> :
          <p role="status">{t('Shared product unavailable for this PIN. Try another PIN or browse all products.',
            'இந்த அஞ்சல் குறியீட்டில் பொருள் இல்லை. வேறு குறியீடு அல்லது அனைத்து பொருட்களையும் பார்க்கவும்.',
            'ఈ పిన్‌కు ఉత్పత్తి లేదు. మరో పిన్ లేదా అన్ని ఉత్పత్తులు చూడండి.',
            'इस पिन पर उत्पाद उपलब्ध नहीं है। दूसरा पिन आज़माएँ या सभी उत्पाद देखें।')}</p>
      }
      return rows.length ? <>
      {matches.length > 0 && <strong role="status">{t('Matching products','பொருத்தமான பொருட்கள்','సరిపోలే ఉత్పత్తులు','मिलते उत्पाद')}: {matches.length} · PIN {pin}</strong>}
      {matches.length > 0 && !matches.some(item => item.checkoutEnabled) && <p>{t('Contact the dealer directly to confirm availability and delivery. No online orders.',
        'இருப்பு மற்றும் விநியோகத்தை விற்பனையாளரிடம் உறுதி செய்யவும். இணைய ஆர்டர் இல்லை.',
        'స్టాక్, డెలివరీ వివరాలు డీలర్‌తో నిర్ధారించండి. ఆన్‌లైన్ ఆర్డర్లు లేవు.',
        'स्टॉक और डिलीवरी विक्रेता से तय करें। ऑनलाइन ऑर्डर नहीं हैं।')}</p>}
      {!matches.length && <div className="trade-empty trade-stack">
        <p role="status">{t('No dealer has listed this crop on a product label for this PIN.', 'இந்த அஞ்சல் குறியீட்டில் இப்பயிருக்கான பொருள் இல்லை.', 'ఈ పిన్‌లో ఈ పంటకు లేబుల్ సరిపోలలేదు.', 'इस पिन में इस फसल का लेबल नहीं मिला।')}</p>
        <button className="trade-button" onClick={() => setCrop('')}>{t('Show all stock for this PIN','இந்த அஞ்சல் குறியீட்டின் அனைத்து பொருட்கள்','ఈ పిన్‌లో అన్ని ఉత్పత్తులు చూడండి','इस पिन का पूरा स्टॉक देखें')}</button>
      </div>}
      <div className="trade-grid">{matches.map(item => <DealerCard key={`${user?.id}:${item.id}`} item={item} pin={pin} />)}</div>
    </> : <div className="trade-empty trade-stack">
      <p role="status">{t('No approved dealer stock for this PIN code.', 'இந்த அஞ்சல் குறியீட்டில் இருப்பு இல்லை.', 'ఈ పిన్ కోడ్‌లో ఆమోదించిన డీలర్ స్టాక్ లేదు.', 'इस पिन कोड में अनुमोदित विक्रेता का स्टॉक नहीं है।')}</p>
      <Link to="/plants">{t('Explore seeds and supplies','விதைகள் மற்றும் பொருட்களைப் பார்க்க','విత్తనాలు, సామగ్రి చూడండి','बीज और सामान देखें')} →</Link>
    </div>}}</Results>}
  </section>
}

function Application({ previous, hasStock, refresh }) {
  const { t, user } = useFarm()
  const { run, busy, error } = useAction()
  function submit(event) {
    event.preventDefault()
    const body = Object.fromEntries(new FormData(event.currentTarget))
    body.pins = body.pins.trim().split(/[\s,]+/)
    body.contactConsent = body.contactConsent === 'on'
    if (hasStock) body.confirmClearStock = body.confirmClearStock === 'on'
    run(async () => {
      await api('/dealer', { method: 'POST', body })
      refresh()
    })
  }
  return <form className="trade-panel trade-stack" onSubmit={submit}>
    <h2>{t('Register your shop','கடைப் பதிவு','దుకాణం నమోదు','दुकान पंजीकरण')}</h2>
    {hasStock && <label className="trade-check farm-warning"><input name="confirmClearStock" type="checkbox" required />
      {t('I understand reapplying permanently deletes my stock and its reviews.', 'மீண்டும் விண்ணப்பித்தால் இருப்பும் மதிப்புரைகளும் நிரந்தரமாக நீங்கும் என்பதைப் புரிந்துகொண்டேன்.', 'మళ్లీ దరఖాస్తు చేస్తే నా స్టాక్, సమీక్షలు శాశ్వతంగా తొలగిపోతాయని అర్థం చేసుకున్నాను.', 'मैं समझता हूँ कि फिर आवेदन करने से मेरा स्टॉक और उसकी समीक्षाएँ हमेशा के लिए मिट जाएँगी।')}
    </label>}
    <div className="trade-fields">
      <label>{t('Shop name','கடை பெயர்','దుకాణం పేరు','दुकान का नाम')}<input name="shop" required maxLength={80} defaultValue={previous?.shop} /></label>
      <label>{t('Registered shop address','பதிவு முகவரி','నమోదిత చిరునామా','पंजीकृत पता')}<input name="address" required maxLength={240} defaultValue={previous?.address} /></label>
      <label>{t('Licence category','உரிம வகை','లైసెన్స్ రకం','लाइसेंस श्रेणी')}
        <select className="trade-button" name="kind" defaultValue={previous?.kind}>
          {['fertilizer','pesticide'].map(kind => <option key={kind} value={kind}>{category(kind, t)}</option>)}
        </select>
      </label>
      <label>{t('Licence number','உரிம எண்','లైసెన్స్ సంఖ్య','लाइसेंस नंबर')}<input name="licence" required maxLength={80} /></label>
      <label>{t('Issuing authority','வழங்கிய அலுவலகம்','జారీ చేసిన సంస్థ','जारीकर्ता')}<input name="authority" required maxLength={80} /></label>
      <label>{t('Licence expiry','காலாவதி தேதி','గడువు తేదీ','समाप्ति तिथि')}<input name="expiry" type="date" min={new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Kolkata' })} required /></label>
    </div>
    <label>{t('Delivery PIN codes, separated by commas','விநியோக அஞ்சல் குறியீடுகள், காற்புள்ளியால் பிரிக்கவும்','డెలివరీ పిన్ కోడ్‌లు, కామాతో వేరు చేయండి','डिलीवरी पिन कोड, अल्पविराम से अलग करें')}
      <input name="pins" required maxLength={400} defaultValue={previous?.pins.join(', ')} />
    </label>
    <label className="trade-check"><input type="checkbox" name="contactConsent" required />
      {t('Signed-in farmers may call me at','உள்நுழைந்த விவசாயிகள் என்னை அழைக்கலாம்','లాగిన్ అయిన రైతులు నన్ను సంప్రదించవచ్చు','लॉग इन किसान मुझे कॉल कर सकते हैं')}: {user.phone}
    </label>
    <Failure error={error} />
    <button className="trade-button trade-primary" disabled={busy}>{t('Submit for review','சரிபார்ப்பிற்கு அனுப்பு','పరిశీలనకు పంపండి','समीक्षा हेतु भेजें')}</button>
  </form>
}

function StockForm({ item, refresh }) {
  const { t } = useFarm()
  const { run, busy, error } = useAction()
  const [remove, setRemove] = useState(false)
  function submit(event) {
    event.preventDefault()
    const file = event.currentTarget.querySelector('input[type=file]').files[0]
    const data = new FormData(event.currentTarget)
    const body = Object.fromEntries(data)
    body.crops = data.getAll('crops')
    body.price = Number(body.price)
    body.quantity = Number(body.quantity)
    if (item) body.previousQuantity = item.quantity
    run(async () => {
      if (remove) body.photo = null
      else if (file) body.photo = await compressPhoto(file, t)
      await api(item ? `/dealer/stock/${item.id}` : '/dealer/stock', { method: item ? 'PATCH' : 'POST', body })
      refresh()
    })
  }
  return <form className="trade-panel trade-stack" onSubmit={submit}>
    {item && <strong>{item.name} · {item.pack}</strong>}
    {item?.reviewCount > 0 && <small>{t('Published reviews','வெளியிட்ட மதிப்புரைகள்','ప్రచురిత సమీక్షలు','प्रकाशित समीक्षाएँ')}: {item.reviewCount} · {item.rating} / 5</small>}
    {!!item?.hasPhoto && <>
      <img className="dealer-photo" loading="lazy" alt={item.name} src={`/api/dealer/stock/${item.id}/photo`} />
      <label className="trade-check"><input type="checkbox" checked={remove} onChange={event => setRemove(event.target.checked)} />
        {t('Remove photo on save','சேமிக்கும்போது படத்தை நீக்கு','సేవ్ చేసినప్పుడు చిత్రాన్ని తొలగించు','सहेजते समय तस्वीर हटाएँ')}
      </label>
    </>}
    <label>{t('Product photo (optional)','பொருள் படம் (விருப்பம்)','ఉత్పత్తి చిత్రం (ఐచ్ఛికం)','उत्पाद की तस्वीर (वैकल्पिक)')} · JPEG, PNG, WebP ≤ 15 MB
      <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy || remove} />
    </label>
    {item && !item.archived && item.quantity <= 5 && <small className="farm-warning">{item.quantity
      ? t('Low stock','குறைந்த இருப்பு','తక్కువ స్టాక్','कम स्टॉक')
      : t('Out of stock','இருப்பு இல்லை','స్టాక్ లేదు','स्टॉक खत्म')}</small>}
    <label>{t('Product name','பொருள் பெயர்','ఉత్పత్తి పేరు','उत्पाद नाम')}<input name="name" defaultValue={item?.name} maxLength={80} required /></label>
    <label>{t('Pack size','பொதி அளவு','ప్యాక్ పరిమాణం','पैक का आकार')}<input name="pack" defaultValue={item?.pack} maxLength={40} required /></label>
    <details className="rental-guide">
      <summary>{t('Crops on product label','லேபிளில் உள்ள பயிர்கள்','లేబుల్‌పై పంటలు','लेबल पर फसलें')}</summary>
      <small>{t('Select only crops printed on this pack. Leave blank if unknown.', 'பொதியில் உள்ள பயிர்களை மட்டும் தேர்ந்தெடுக்கவும். தெரியாவிட்டால் காலியாக விடவும்.', 'ప్యాక్‌పై ఉన్న పంటలే ఎంచుకోండి. తెలియకపోతే ఖాళీగా ఉంచండి.', 'केवल पैक पर लिखी फसलें चुनें। पता न हो तो खाली छोड़ें।')}</small>
      {Object.entries(cropNames(t)).map(([id, name]) => <label key={id} className="trade-check">
        <input type="checkbox" name="crops" value={id} defaultChecked={item?.crops?.includes(id)} />{name}
      </label>)}
    </details>
    <label>{t('Price per pack (₹)','பொதி விலை (₹)','ప్యాక్ ధర (₹)','प्रति पैक मूल्य (₹)')}<input name="price" type="number" required min="1" max="1000000" defaultValue={item?.price} /></label>
    <label>{t('Packs in stock (0 hides item)','இருப்பு (0 மறைக்கும்)','స్టాక్ (0 దాచుతుంది)','स्टॉक (0 से छिपेगा)')}<input name="quantity" type="number" required min="0" max="1000000" defaultValue={item?.quantity} /></label>
    <Failure error={error} />
    <button className="trade-button trade-primary" disabled={busy}>{item ? t('Update stock','புதுப்பி','మార్చు','अपडेट करें') : t('Add product','பொருள் சேர்','ఉత్పత్తి జోడించండి','उत्पाद जोड़ें')}</button>
    {item && <button type="button" className="trade-button" disabled={busy} onClick={() => run(async () => {
      await api(`/dealer/stock/${item.id}`, { method: 'PATCH', body: { archived: !item.archived } })
      refresh()
    })}>{item.archived ? t('Restore','மீட்டமை','పునరుద్ధరించు','वापस लाएँ') : t('Archive','காப்பகத்தில் வை','ఆర్కైవ్','संग्रह में रखें')}</button>}
  </form>
}

function Inventory({ dealer, stock, refresh }) {
  const { t } = useFarm()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const { run, busy, error } = useAction()
  const labels = {
    all: t('Active','செயலில்','సక్రియం','सक्रिय'),
    low: t('Low stock (1–5)','குறைந்த இருப்பு (1–5)','తక్కువ స్టాక్ (1–5)','कम स्टॉक (1–5)'),
    empty: t('Out of stock','இருப்பு இல்லை','స్టాక్ లేదు','स्टॉक खत्म'),
    archived: t('Archived','காப்பகம்','ఆర్కైవ్','संग्रह')
  }
  function state(item) {
    if (item.archived) return 'archived'
    if (!item.quantity) return 'empty'
    return item.quantity <= 5 ? 'low' : 'all'
  }
  const matches = stock.filter(item => (filter === 'all' ? !item.archived : state(item) === filter) &&
    `${item.name} ${item.pack}`.toLowerCase().includes(query.trim().toLowerCase()))
  function updatePins(event) {
    event.preventDefault()
    const pins = new FormData(event.currentTarget).get('pins').trim().split(/[\s,]+/)
    run(async () => {
      await api('/dealer/pins', { method: 'PUT', body: { pins } })
      refresh()
    })
  }
  return <>
    <form className="trade-row dealer-pin" onSubmit={updatePins}>
      <label>{t('Delivery PIN codes','அஞ்சல் குறியீடுகள்','డెలివరీ పిన్ కోడ్‌లు','डिलीवरी पिन कोड')}
        <input required maxLength={400} name="pins" defaultValue={dealer.pins.join(', ')} />
      </label>
      <button className="trade-button" disabled={busy}>{t('Save PIN codes','சேமி','సేవ్ చేయండి','सहेजें')}</button>
      <Failure error={error} />
    </form>
    <details className="dealer-add">
      <summary>{t('Add product','பொருள் சேர்','ఉత్పత్తి జోడించండి','उत्पाद जोड़ें')}</summary>
      <StockForm refresh={refresh} />
    </details>
    <div className="trade-fields">
      <label>{t('Search inventory','இருப்பைத் தேடு','స్టాక్ వెతకండి','स्टॉक खोजें')}
        <input type="search" value={query} onChange={event => setQuery(event.target.value)} />
      </label>
      <label>{t('Stock status','இருப்பு நிலை','స్టాక్ స్థితి','स्टॉक स्थिति')}
        <select className="trade-button" value={filter} onChange={event => setFilter(event.target.value)}>
          {Object.entries(labels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label>
    </div>
    <div className="trade-row" role="status">{['low','empty','archived'].map(key =>
      <button key={key} className="trade-button" aria-pressed={key === filter} onClick={() => setFilter(key === filter ? 'all' : key)}>
        {labels[key]}: {stock.filter(item => state(item) === key).length}
      </button>)}</div>
    {matches.length ? <div className="trade-grid">{matches.map(item => <StockForm key={item.id} item={item} refresh={refresh} />)}</div>
      : <p className="trade-empty">{t('No products in this view.', 'பொருட்கள் இல்லை.', 'ఉత్పత్తులు లేవు.', 'कोई उत्पाद नहीं है।')}</p>}
  </>
}

export function AdminDashboard() {
  const { user, mode, t } = useFarm()
  const [revision, setRevision] = useState(0)
  const refresh = () => setRevision(n => n + 1)
  const overview = useResults(user?.admin ? '/admin/overview' : null, revision)
  const metrics = [
    ['accounts', t('Registered accounts','பதிவு செய்த கணக்குகள்','నమోదైన ఖాతాలు','पंजीकृत खाते')],
    ['activeDealers', t('Active dealers','செயலில் உள்ள விற்பனையாளர்கள்','క్రియాశీల డీలర్లు','सक्रिय विक्रेता')],
    ['pendingDealers', t('Pending applications','நிலுவையிலுள்ள விண்ணப்பங்கள்','పెండింగ్ దరఖాస్తులు','लंबित आवेदन')],
    ['dealerOrders', t('Dealer orders','விற்பனையாளர் ஆர்டர்கள்','డీలర్ ఆర్డర్లు','विक्रेता ऑर्डर')],
    ['demoOrders', t('Demo orders','மாதிரி ஆர்டர்கள்','డెమో ఆర్డర్లు','डेमो ऑर्डर')]
  ]
  return <div className="trade trade-stack">
    <div className="trade-row">
      <h1>{adminTitle(t)}</h1>
      {user?.admin && <button className="trade-button" onClick={refresh}>{t('Refresh','புதுப்பி','తాజాగా చూపండి','रीफ़्रेश करें')}</button>}
    </div>
    {mode === 'loading' ? <span role="status">{t('Loading…','ஏற்றுகிறது…','లోడ్ అవుతోంది…','लोड हो रहा है…')}</span>
      : !user ? <Link to="/account">{t('Sign in','உள்நுழைக','లాగిన్ అవ్వండి','लॉग इन करें')}</Link>
      : !user.admin ? <p role="alert">{t('Admin access required.','நிர்வாகி அணுகல் தேவை.','నిర్వాహక అనుమతి అవసరం.','प्रशासक की अनुमति आवश्यक है।')}</p>
      : <>
        <Results result={overview}>{counts => <div className="trade-grid">
          {metrics.map(([key, label]) => <div className="trade-panel trade-stack" key={key}>
            <span>{label}</span><strong className="admin-count">{counts[key]}</strong>
          </div>)}
        </div>}</Results>
        <LaunchReport revision={revision} />
        <OrderAnalytics revision={revision} />
        <Announcements />
        <UserDirectory revision={revision} refresh={refresh} />
        <AdminOrders revision={revision} />
        <Reviews revision={revision} refresh={refresh} />
        <Moderation key={revision} />
      </>}
  </div>
}

function Reviews({ revision, refresh }) {
  const { t } = useFarm()
  const [filter, setFilter] = useState('')
  const [search, setSearch] = useState('')
  const statuses = {
    pending: t('Pending','நிலுவையில்','పెండింగ్','लंबित'),
    approved: t('Approved','அங்கீகரிக்கப்பட்டது','ఆమోదించబడింది','स्वीकृत'),
    rejected: t('Rejected or revoked','நிராகரிக்கப்பட்டது அல்லது ரத்து செய்யப்பட்டது','తిరస్కరించబడింది లేదా రద్దు చేయబడింది','अस्वीकृत या रद्द')
  }
  const reviews = useResults(filter ? `/dealer/reviews?status=${filter}` : '/dealer/reviews', revision)
  const query = search.trim().toLowerCase()
  const matches = reviews.rows?.filter(row => !query || [row.shop, row.name, row.licence, ...row.pins]
    .some(value => value?.toLowerCase().includes(query)))
  const { run, error, busy } = useAction()
  function decide(row, status, checks) {
    run(async () => {
      await api(`/dealer/reviews/${row.id}`, { method: 'PATCH', body: { status, revision: row.revision, checks } })
      refresh()
    })
  }
  return <>
    <h2>{t('Dealer management','விற்பனையாளர் நிர்வாகம்','డీలర్ నిర్వహణ','विक्रेता प्रबंधन')}</h2>
    <div className="trade-fields">
      <label>{t('Search shop, owner, licence or PIN','கடை, உரிமையாளர், உரிமம் அல்லது அஞ்சல் குறியீடு','దుకాణం, యజమాని, లైసెన్స్ లేదా పిన్‌తో వెతకండి','दुकान, मालिक, लाइसेंस या पिन खोजें')}
        <input type="search" value={search} onChange={event => setSearch(event.target.value)} />
      </label>
      <label>{t('Dealer status','விற்பனையாளர் நிலை','డీలర్ స్థితి','विक्रेता की स्थिति')}
        <select value={filter} onChange={event => setFilter(event.target.value)}>
          <option value="">{t('Pending and approved','நிலுவை மற்றும் அங்கீகரிக்கப்பட்டவை','పెండింగ్ మరియు ఆమోదించినవి','लंबित और स्वीकृत')}</option>
          {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
    </div>
    <Failure error={error} />
    <Results result={reviews}>{() => matches.length ? matches.map(row => <article className="trade-panel trade-stack" key={`${row.id}:${row.revision}`}>
      <strong>{row.shop} · {category(row.kind, t)} · {statuses[row.status]}</strong>
      <div>{row.name} · {row.phone} · {row.address}</div>
      <div>{row.licence} · {row.authority} · {row.expiry}</div>
      <LicenceNotice dealer={row} />
      <div>{row.pins.join(', ')}</div>
      {row.status !== 'rejected' && <div className="trade-row">
        {row.status === 'pending' && !row.expired && <form className="trade-stack" onSubmit={event => {
          event.preventDefault()
          if (!event.currentTarget.reportValidity()) return
          const data = new FormData(event.currentTarget)
          decide(row, 'approved', { identity: data.has('identity'), licence: data.has('licence'), scope: data.has('scope') })
        }}>
          <label className="trade-check"><input name="identity" type="checkbox" required />
            {t('Owner, shop and address match records','உரிமையாளர், கடை, முகவரி சரிபார்க்கப்பட்டன','యజమాని, దుకాణం, చిరునామా సరిపోలాయి','मालिक, दुकान और पता रिकॉर्ड से मिले')}
          </label>
          <label className="trade-check"><input name="licence" type="checkbox" required />
            {t('Issuer confirmed licence number and validity','வழங்கிய அலுவலகம் உரிம எண் மற்றும் காலத்தை உறுதி செய்தது','జారీ సంస్థ లైసెన్స్ సంఖ్య, చెల్లుబాటు నిర్ధారించింది','जारीकर्ता ने लाइसेंस नंबर और वैधता की पुष्टि की')}
          </label>
          <label className="trade-check"><input name="scope" type="checkbox" required />
            {t('Licence covers this product category','இந்த வகைக்கு உரிமம் உள்ளது','ఈ ఉత్పత్తి వర్గానికి లైసెన్స్ ఉంది','इस उत्पाद श्रेणी के लिए लाइसेंस मान्य है')}
          </label>
          <button disabled={busy} className="trade-button trade-primary">
          {t('I verified the licence — approve','உரிமம் சரிபார்த்தேன் — அனுமதி','లైసెన్స్ పరిశీలించాను — ఆమోదించు','लाइसेंस जाँचा — स्वीकृत करें')}
          </button>
        </form>}
        <button className="trade-button" disabled={busy} onClick={() => decide(row, 'rejected')}>{t('Reject or revoke','நிராகரி அல்லது ரத்து செய்','తిరస్కరించు లేదా రద్దు చేయి','अस्वीकार या रद्द करें')}</button>
      </div>}
    </article>) : <p>{t('No applications','விண்ணப்பங்கள் இல்லை','దరఖాస్తులు లేవు','कोई आवेदन नहीं')}</p>}</Results>
  </>
}

export default function Dealer() {
  const { user, mode, t } = useFarm()
  const [revision, setRevision] = useState(0)
  const refresh = () => setRevision(n => n + 1)
  const result = useResults(user && user.phone !== null ? '/dealer' : null, `${user?.id}:${revision}`)
  if (user?.suspendedAt && user.phone !== null) return <div className="trade trade-stack">
    <button className="trade-button" onClick={refresh}>{t('Refresh','புதுப்பி','తాజాగా చూపండి','रीफ़्रेश करें')}</button>
    <Results result={result}>{({ orders, dealer }) => orders.length
      ? <DealerOrders rows={orders} seller active={dealer?.active} refresh={refresh} />
      : <p>{t('No incoming orders','ஆர்டர்கள் இல்லை','ఆర్డర్లు లేవు','कोई ऑर्डर नहीं')}</p>}</Results>
  </div>
  return <div className="trade trade-stack">
    <div className="trade-row">
      <h1>{t('Dealer dashboard','விற்பனையாளர் பகுதி','డీలర్ విభాగం','विक्रेता पैनल')}</h1>
      <Link to="/fertilizers">{t('Shop','கடை','షాప్','दुकान')}</Link>
      {user && user.phone !== null && <button className="trade-button" onClick={refresh}>{t('Refresh','புதுப்பி','తాజాగా చూపండి','रीफ़्रेश करें')}</button>}
    </div>
    {mode === 'local' && <p className="farm-warning">{t('Test mode. Use fictional details only.', 'சோதனை மட்டும். கற்பனை விவரங்களைப் பயன்படுத்தவும்.', 'పరీక్ష మాత్రమే. కల్పిత వివరాలు వాడండి.', 'परीक्षण मोड। काल्पनिक जानकारी दें।')}</p>}
    <details className="trade-panel">
      <summary>{t('Dealer registration checklist','விற்பனையாளர் பதிவு பட்டியல்','డీలర్ నమోదు జాబితా','विक्रेता पंजीकरण सूची')}</summary>
      <ol>
        <li>{t('Prepare the registered shop name, address, licence category, number, issuer and expiry.', 'கடை பெயர், முகவரி, உரிம வகை, எண், வழங்கிய அமைப்பு, காலாவதி தேவை.', 'దుకాణం పేరు, చిరునామా, లైసెన్స్ రకం, సంఖ్య, జారీ సంస్థ, గడువు సిద్ధం చేయండి.', 'दुकान का नाम, पता, लाइसेंस श्रेणी, संख्या, जारीकर्ता और समाप्ति तिथि तैयार रखें।')}</li>
        <li>{t('List only delivery PINs you serve. Wait for manual licence approval.', 'விநியோக அஞ்சல் குறியீடுகளை மட்டும் அளித்து உரிம ஒப்புதலுக்குக் காத்திருக்கவும்.', 'సేవ అందించే పిన్ కోడ్‌లు మాత్రమే ఇవ్వండి. లైసెన్స్ ఆమోదం కోసం వేచి ఉండండి.', 'केवल सेवा वाले पिन कोड दें। लाइसेंस की मंज़ूरी की प्रतीक्षा करें।')}</li>
        <li>{t('After approval, add actual packs, prices, stock, photos and crops printed on the label.', 'ஒப்புதலுக்குப் பின் பொட்டலம், விலை, இருப்பு, படம், லேபிளில் உள்ள பயிர்களைச் சேர்க்கவும்.', 'ఆమోదం తర్వాత ప్యాక్, ధర, స్టాక్, ఫోటో, లేబుల్‌లోని పంటలు నమోదు చేయండి.', 'मंज़ूरी के बाद वास्तविक पैक, भाव, स्टॉक, फ़ोटो और लेबल पर दर्ज फ़सलें जोड़ें।')}</li>
      </ol>
    </details>
    {!user ? <Link to="/account?next=dealer">{t('Sign in to continue','தொடர உள்நுழைக','కొనసాగడానికి లాగిన్ చేయండి','आगे बढ़ने के लिए लॉग इन करें')}</Link>
      : user.phone === null ? <PhoneRequired /> : <Results result={result}>{({ dealer, stock, admin, reviewEnabled, orders = [] }) => <>
        <DealerOrders rows={orders} seller active={dealer?.active} refresh={refresh} />
        {admin ? <><Reviews revision={revision} refresh={refresh} /><Moderation /></> : <>
        {!reviewEnabled && <p role="status">{t('Approvals are paused. Applications will stay pending.', 'அனுமதி நிறுத்தப்பட்டுள்ளது. விண்ணப்பம் காத்திருக்கும்.', 'ఆమోదాలు నిలిపివేశారు. దరఖాస్తు పెండింగ్‌లో ఉంటుంది.', 'स्वीकृति बंद है। आवेदन लंबित रहेंगे।')}</p>}
        {dealer && <h2>{dealer.shop} · {category(dealer.kind, t)} · {dealer.expiry}</h2>}
        {dealer && !dealer.expired && dealer.status !== 'rejected' && <LicenceNotice dealer={dealer} />}
        {dealer?.expired ? <p role="status">{t('Licence expired. Submit a renewal.', 'உரிமம் காலாவதியானது. புதுப்பிக்கவும்.', 'లైసెన్స్ గడువు ముగిసింది. మళ్లీ దరఖాస్తు చేయండి.', 'लाइसेंस समाप्त। नवीनीकरण करें।')}</p>
          : dealer?.status === 'rejected' && <p role="status">{t('Not approved. Check your details and reapply.', 'அனுமதிக்கப்படவில்லை. சரிபார்த்து மீண்டும் விண்ணப்பிக்கவும்.', 'ఆమోదం లేదు. వివరాలు చూసి మళ్లీ దరఖాస్తు చేయండి.', 'स्वीकृत नहीं हुआ। विवरण जाँचकर फिर आवेदन करें।')}</p>}
        {dealer?.active ? <>
          <p>{t('Approved','அனுமதி பெற்றது','ఆమోదించారు','स्वीकृत')} · {dealer.pins.join(', ')}</p>
          <Inventory dealer={dealer} stock={stock} refresh={refresh} />
        </> : dealer?.status === 'pending' && !dealer.expired
          ? <div className="trade-panel trade-stack">
            <p role="status">{t('Awaiting licence review','உரிமச் சரிபார்ப்புக்காகக் காத்திருக்கிறது','లైసెన్స్ పరిశీలన పెండింగ్','लाइसेंस समीक्षा लंबित')}</p>
            <span>{dealer.address}</span>
            <span>{dealer.authority} · {dealer.licence}</span>
            <span>{t('Delivery PIN codes','அஞ்சல் குறியீடுகள்','డెలివరీ పిన్ కోడ్‌లు','डिलीवरी पिन कोड')}: {dealer.pins.join(', ')}</span>
          </div>
          : <Application previous={dealer} hasStock={stock.length > 0} refresh={refresh} />}
      </>}</>}</Results>}
  </div>
}
