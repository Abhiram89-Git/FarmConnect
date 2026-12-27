import { useState } from 'react'
import { CalendarDays, MapPin, RefreshCw } from 'lucide-react'
import { api, useFarm } from '../../Farm'
import { Listings } from '../MarketPlace'
import { Call, Failure, Results, rupees, useAction, useResults } from '../MarketPlace/shared'
import './index.css'

function DailyEstimate({ price, startDate, endDate }) {
  const { t, lang } = useFarm()
  const days = (Date.parse(endDate) - Date.parse(startDate)) / 86400000 + 1
  if (!(days > 0)) return null
  return <strong>
    {t('Days', 'நாட்கள்', 'రోజులు', 'दिन')}: {days} · {t('Estimate', 'மதிப்பீடு', 'అంచనా', 'अनुमान')}: {rupees(price * days, lang)}
  </strong>
}

function BookingForm({ item, refresh }) {
  const { t, lang } = useFarm()
  const [open, setOpen] = useState(false)
  const [sent, setSent] = useState(false)
  const [startDate, setStart] = useState('')
  const hourly = item.unit === 'hour'
  const [amount, setAmount] = useState('')
  const [location, setLocation] = useState('')
  const hundredths = Math.round(Number(amount) * 100)
  const charge = Math.round(item.price * 100) * hundredths
  const valid = Number.isSafeInteger(charge) && charge >= 50 && hundredths / 100 === Number(amount)
  const { busy, error, run } = useAction()
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Kolkata' })
  const tomorrow = new Date(Date.parse(today) + 86400000).toISOString().slice(0, 10)
  function submit(event) {
    event.preventDefault()
    run(async () => {
      await api('/bookings', { method: 'POST', body: { listingId: item.id, startDate, [hourly ? 'hours' : 'acres']: Number(amount), location: location.trim() } })
      setSent(true)
      setOpen(false)
      setStart('')
      setAmount('')
      setLocation('')
      refresh()
    })
  }
  return <>
    {sent && <span role="status">{t('Request sent. Waiting for operator approval.', 'கோரிக்கை அனுப்பப்பட்டது. இயக்குநர் ஒப்புதலுக்குக் காத்திருக்கவும்.', 'అభ్యర్థన పంపబడింది. ఆపరేటర్ ఆమోదం కోసం వేచి ఉండండి.', 'अनुरोध भेजा गया। चालक की मंज़ूरी की प्रतीक्षा करें।')}</span>}
    <button className="trade-button trade-primary" aria-expanded={open} disabled={busy}
      onClick={() => { setSent(false); setOpen(!open) }}>
      <CalendarDays size={18} aria-hidden="true" />
      {open ? t('Close', 'மூடு', 'మూసివేయండి', 'बंद करें')
        : t('Request service', 'சேவை கோருக', 'సేవ కోరండి', 'सेवा का अनुरोध करें')}
    </button>
    {open && <form onSubmit={submit} className="trade-stack booking-form">
      <label>{hourly ? t('Hours needed','தேவையான மணிநேரம்','అవసరమైన గంటలు','आवश्यक घंटे') : t('Area in acres', 'பரப்பு (ஏக்கர்)', 'విస్తీర్ణం (ఎకరాలు)', 'क्षेत्रफल (एकड़)')}
        <input type="number" inputMode="decimal" min="0.01" step="0.01" required value={amount} onChange={e => setAmount(e.target.value)} />
      </label>
      {valid ? <output><small>{rupees(item.price, lang)} × {amount} {hourly
        ? t('hours','மணி','గంటలు','घंटे') : t('acres','ஏக்கர்','ఎకరాలు','एकड़')}</small><br />
        <strong>{t('Total','மொத்தம்','మొత్తం','कुल')}: {rupees(Math.round(charge / 100) / 100, lang)}</strong></output>
        : amount && <small role="alert">{t('Check the quantity (up to two decimals).','அளவைச் சரிபார்க்கவும் (இரு தசமங்கள் வரை).','పరిమాణం సరిచూడండి (రెండు దశాంశాల వరకు).','मात्रा जाँचें (दो दशमलव तक)।')}</small>}
      <label>{t('Farm location or village', 'வயல் இடம் அல்லது கிராமம்', 'పొలం ప్రదేశం లేదా గ్రామం', 'खेत का स्थान या गाँव')}
        <input required maxLength={240} value={location} onChange={e => setLocation(e.target.value)} />
      </label>
      <label>{t('Preferred date', 'விரும்பும் தேதி', 'కావలసిన తేదీ', 'पसंदीदा तारीख')}
        <input type="date" required min={today} value={startDate} onChange={e => setStart(e.target.value)} />
      </label>
      <div className="trade-row">
        {[[today, t('Today','இன்று','నేడు','आज')], [tomorrow, t('Tomorrow','நாளை','రేపు','कल')]].map(([date, label]) =>
          <button key={date} type="button" aria-pressed={startDate === date} className={`trade-button ${startDate === date ? 'trade-primary' : ''}`}
            onClick={() => setStart(date)}>{label}</button>)}
      </div>
      <small>{t('The operator sees your farm location. After approval, call to agree on a time.', 'இயக்குநர் வயல் இடத்தைப் பார்ப்பார். ஒப்புதலுக்குப் பின் அழைத்து நேரம் முடிவு செய்யவும்.', 'ఆపరేటర్‌కు పొలం ప్రదేశం కనిపిస్తుంది. ఆమోదం తర్వాత కాల్ చేసి సమయం నిర్ణయించండి.', 'चालक को खेत का स्थान दिखेगा। मंज़ूरी के बाद फ़ोन पर समय तय करें।')}</small>
      <Failure error={error} />
      <button disabled={busy || !valid || !location.trim() || startDate < today} className="trade-button trade-primary">
        {t('Send request', 'கோரிக்கையை அனுப்பு', 'అభ్యర్థన పంపండి', 'अनुरोध भेजें')}
      </button>
    </form>}
  </>
}

function Request({ booking, refresh, machines }) {
  const { user, lang, t } = useFarm()
  const { busy, error, run } = useAction()
  const { title, ownerId, ownerName, requesterName, startDate, endDate, status, phone } = booking
  const owner = ownerId === user.id
  const otherName = owner ? requesterName : ownerName
  const statuses = {
    pending: t('Pending', 'காத்திருப்பு', 'పెండింగ్', 'लंबित'),
    approved: t('Approved', 'ஏற்கப்பட்டது', 'ఆమోదించబడింది', 'मंज़ूर'),
    rejected: t('Rejected', 'மறுக்கப்பட்டது', 'తిరస్కరించబడింది', 'अस्वीकृत'),
    cancelled: t('Cancelled', 'ரத்து செய்யப்பட்டது', 'రద్దయింది', 'रद्द'),
  }
  const dates = new Intl.DateTimeFormat(`${lang}-IN`, { dateStyle: 'medium', timeZone: 'UTC' })
  function change(next) {
    run(async () => {
      await api(`/bookings/${booking.id}`, { method: 'PATCH', body: { status: next } })
      refresh()
    })
  }
  return <article className="trade-panel trade-card booking-card">
    <div className="trade-row">
      <h3>{title}</h3>
      <span className={`rental-status rental-${status}`}>{statuses[status]}</span>
    </div>
    <span>{owner ? t('Requested by', 'கோரியவர்', 'అభ్యర్థించినవారు', 'अनुरोधकर्ता')
      : t('Owner', 'உரிமையாளர்', 'యజమాని', 'मालिक')}: {otherName}</span>
    <div className="trade-row"><CalendarDays size={18} aria-hidden="true" />
      <time dateTime={startDate}>{dates.format(new Date(startDate))}</time>{booking.unit === 'day' && <> – <time dateTime={endDate}>{dates.format(new Date(endDate))}</time></>}
    </div>
    {booking.unit === 'day' ? <DailyEstimate {...booking} /> : <>
      {Object.hasOwn(machines, booking.machine) && <span>{machines[booking.machine]}</span>}
      <div className="trade-row"><MapPin size={18} aria-hidden="true" />{booking.location}</div>
      <strong>{booking.unit === 'hour' ? `${booking.hours} ${t('hours','மணி','గంటలు','घंटे')}` : `${booking.acres} ${t('acres','ஏக்கர்','ఎకరాలు','एकड़')}`} × {rupees(booking.price, lang)} = {rupees(booking.total, lang)}</strong>
      {status === 'approved' && <small>{t('Call to confirm the time.', 'அழைத்து நேரத்தை உறுதி செய்யவும்.', 'ఫోన్ చేసి సమయం నిర్ధారించండి.', 'फ़ोन पर समय तय करें।')}</small>}
    </>}
    {status === 'approved' && phone && <Call name={otherName} phone={phone} />}
    {owner && status === 'pending' && <>
      {booking.unit === 'day' ? <small>{t('Approval rejects overlapping requests for this equipment.', 'ஒப்புதல் அளித்தால் இதே கருவிக்கான தேதிகள் மோதும் மற்ற கோரிக்கைகள் நிராகரிக்கப்படும்.', 'ఆమోదిస్తే ఈ పరికరానికి అదే తేదీల్లో ఉన్న ఇతర అభ్యర్థనలు తిరస్కరించబడతాయి.', 'मंज़ूरी देने पर इसी उपकरण के लिए टकराती तारीखों वाले अन्य अनुरोध अस्वीकार हो जाएँगे।')}</small>
        : <small>{t('You can approve multiple jobs on this date. Arrange times by phone.', 'ஒரே நாளில் பல வேலைகளை ஏற்கலாம். தொலைபேசியில் நேரம் பேசவும்.', 'ఒకే రోజున అనేక పనులు ఆమోదించవచ్చు. ఫోన్‌లో సమయం నిర్ణయించండి.', 'एक ही दिन कई काम मंज़ूर कर सकते हैं। फ़ोन पर समय तय करें।')}</small>}
      <div className="trade-row">
        <button className="trade-button trade-primary" disabled={busy} onClick={() => change('approved')}>
          {t('Approve', 'ஏற்க', 'ఆమోదించండి', 'मंज़ूर करें')}
        </button>
        <button className="trade-button" disabled={busy} onClick={() => change('rejected')}>
          {t('Reject', 'மறுக்க', 'తిరస్కరించండి', 'अस्वीकार करें')}
        </button>
      </div>
    </>}
    {!owner && ['pending', 'approved'].includes(status) &&
      <button className="trade-button" disabled={busy} onClick={() => {
        if (window.confirm(t('Cancel booking?', 'முன்பதிவை ரத்து செய்யவா?', 'బుకింగ్ రద్దు చేయాలా?', 'बुकिंग रद्द करें?'))) change('cancelled')
      }}>
        {t('Cancel booking', 'முன்பதிவை ரத்து செய்', 'బుకింగ్ రద్దు చేయండి', 'बुकिंग रद्द करें')}
      </button>}
    <Failure error={error} />
  </article>
}

function Requests({ revision, refresh, title, machines, expanded }) {
  const { t } = useFarm()
  const result = useResults('/bookings', revision)
  return <details className="trade-panel rental-guide" id="rental-requests" open={expanded}>
    <summary><CalendarDays size={18} aria-hidden="true" /> {title}{result.rows && ` (${result.rows.length})`}</summary>
    <div className="trade-row">
      <button className="trade-button" onClick={refresh}><RefreshCw size={16} aria-hidden="true" />
        {t('Refresh bookings', 'முன்பதிவுகளைப் புதுப்பி', 'బుకింగ్‌లు నవీకరించండి', 'बुकिंग रीफ़्रेश करें')}
      </button>
    </div>
    <Results result={result}>{rows => rows.length
      ? <div className="trade-grid">{rows.map(booking => <Request key={booking.id} booking={booking} refresh={refresh} machines={machines} />)}</div>
      : <p className="trade-empty">{t('No incoming or outgoing requests yet.', 'இதுவரை கோரிக்கைகள் வரவோ அனுப்பப்படவோ இல்லை.', 'ఇంకా అభ్యర్థనలు రాలేదు లేదా పంపలేదు.', 'अभी कोई अनुरोध नहीं आया या भेजा गया।')}</p>}
    </Results>
  </details>
}

function HireReferences() {
  const { t, lang } = useFarm()
  const rates = [
    [t('Tractor','டிராக்டர்','ట్రాక్టర్','ट्रैक्टर'), 500],
    [t('Mini tractor','சிறு டிராக்டர்','మినీ ట్రాక్టర్','मिनी ट्रैक्टर'), 460],
    [t('Paddy combine (wheel)','நெல் அறுவடை (சக்கரம்)','వరి కంబైన్ (చక్రాలు)','धान कंबाइन (पहिए)'), 1160],
    [t('Paddy combine (track)','நெல் அறுவடை (டிராக்)','వరి కంబైన్ (ట్రాక్)','धान कंबाइन (ट्रैक)'), 1880],
    [t('Sugarcane harvester with infielders','கரும்பு அறுவடை (இன்ஃபீல்டருடன்)','చెరకు హార్వెస్టర్ (ఇన్‌ఫీల్డర్లతో)','गन्ना हार्वेस्टर (इनफील्डर सहित)'), 5120]
  ]
  return <section className="trade-panel trade-stack">
    <h2>{t('Tamil Nadu · Government hire rates','தமிழ்நாடு · அரசு வாடகைக் கட்டணங்கள்','తమిళనాడు · ప్రభుత్వ అద్దె ధరలు','तमिलनाडु · सरकारी किराया दरें')}</h2>
    <small>{t('Agricultural Engineering Department · e-Vaadagai. Reference only, not operator offers. Confirm current charges and inclusions.',
      'வேளாண் பொறியியல் துறை · இ-வாடகை. தகவலுக்கு மட்டுமே. தற்போதைய கட்டணம் மற்றும் சேவைகளை உறுதிப்படுத்தவும்.',
      'వ్యవసాయ ఇంజినీరింగ్ శాఖ · ఇ-వాడగై. సూచన మాత్రమే, ఆపరేటర్ ఆఫర్లు కావు. ప్రస్తుత ధరలు, సేవలు నిర్ధారించుకోండి.',
      'कृषि अभियांत्रिकी विभाग · ई-वाडगै। केवल संदर्भ, चालक के प्रस्ताव नहीं। मौजूदा दर और शामिल सेवाएँ जाँचें।')}</small>
    {rates.map(([name, price]) => <div key={name} className="trade-row">
      <span>{name}</span><strong>{rupees(price, lang)} / {t('hour','மணி','గంట','घंटा')}</strong>
    </div>)}
  </section>
}

function ToolGuide() {
  const { t } = useFarm()
  return <details className="trade-panel rental-guide">
    <summary>{t('Quick tool guide', 'கருவிகள் வழிகாட்டி', 'పనిముట్ల మార్గదర్శి', 'औज़ारों की जानकारी')}</summary>
    <ul>
      <li>{t('Shovel — dig or move soil.', 'மண்வாரி — மண்ணைத் தோண்டவும் நகர்த்தவும்.', 'పార — మట్టి తవ్వడానికి, తరలించడానికి.', 'बेलचा — मिट्टी खोदने और उठाने के लिए।')}</li>
      <li>{t('Hoe — remove weeds and loosen soil.', 'மண்வெட்டி — களை அகற்றி மண்ணைத் தளர்த்த.', 'గొడ్డలి పార — కలుపు తీసి మట్టిని వదులు చేయడానికి.', 'कुदाल — खरपतवार हटाने और मिट्टी ढीली करने के लिए।')}</li>
      <li>{t('Rake — level seedbeds and gather leaves.', 'பல் வாரி — நாற்றங்காலைச் சமப்படுத்தவும் இலைகளைச் சேகரிக்கவும்.', 'దంతెలు — నారుమడిని సమం చేయడానికి, ఆకులు పోగు చేయడానికి.', 'रेक — क्यारी समतल करने और पत्ते इकट्ठा करने के लिए।')}</li>
    </ul>
  </details>
}

export default function Tools() {
  const { user, t, area } = useFarm()
  const machines = {
    tractor: t('Tractor cultivation','டிராக்டர் உழவு','ట్రాక్టర్ దుక్కి','ट्रैक्टर जुताई'),
    groundnut: t('Tractor-mounted groundnut harvester','டிராக்டர் நிலக்கடலை அறுவடை இயந்திரம்','ట్రాక్టర్ వేరుశనగ కోత యంత్రం','ट्रैक्टर चालित मूंगफली हार्वेस्टर'),
    planter: t('Bullock-drawn seed planter','மாட்டால் இழுக்கும் விதைப்பான்','ఎద్దులతో నడిచే విత్తన యంత్రం','बैल चालित बीज प्लांटर'),
    rotary: t('Power rotary weeder','சுழல் களைக்கருவி','పవర్ రోటరీ వీడర్','पावर रोटरी वीडर'),
    combine: t('Paddy mini combine','நெல் சிறு அறுவடை இயந்திரம்','వరి మినీ కంబైన్','धान मिनी कंबाइन'),
    chisel: t('Low-draft chisel plough','குறைந்த இழுவை உளிக் கலப்பை','తక్కువ లాగుడు ఉలి నాగలి','कम खिंचाव वाला छेनी हल'),
    turmeric: t('Tractor-drawn turmeric harvester','டிராக்டர் மஞ்சள் அறுவடை இயந்திரம்','ట్రాక్టర్ పసుపు తవ్వే యంత్రం','ट्रैक्टर चालित हल्दी हार्वेस्टर'),
    broadcaster: t('Manual seed broadcaster','கை விதைத் தூவுவான்','చేతితో విత్తనాలు చల్లే యంత్రం','हाथ से चलने वाला बीज प्रसारक'),
    thresher: t('Groundnut thresher','நிலக்கடலை பிரிப்பான்','వేరుశనగ థ్రెషర్','मूंगफली थ्रेशर'),
    cono: t('Cono weeder','கோனோ களைக்கருவி','కోనో వీడర్','कोनो वीडर'),
    trencher: t('Tractor-drawn trencher','டிராக்டர் அகழி வெட்டி','ట్రాక్టర్ కందకం తవ్వే యంత్రం','ट्रैक्टर चालित खाई खोदने की मशीन'),
    dryland: t('Improved dryland weeder','மேம்படுத்தப்பட்ட மானாவாரி களைக்கருவி','మెరుగైన మెట్ట కలుపు యంత్రం','उन्नत शुष्क भूमि वीडर'),
    iron: t('Improved iron plough','மேம்படுத்தப்பட்ட இரும்புக் கலப்பை','మెరుగైన ఇనుప నాగలి','उन्नत लोहे का हल')
  }
  const [revision, setRevision] = useState(0)
  const refresh = () => setRevision(value => value + 1)
  const title = t('My bookings & requests', 'என் முன்பதிவுகளும் கோரிக்கைகளும்', 'నా బుకింగ్‌లు, అభ్యర్థనలు', 'मेरी बुकिंग और अनुरोध')
  return <div key={user?.id} className="trade trade-stack">
    {user && <Requests title={title} revision={revision} refresh={refresh} machines={machines} expanded={!!user.suspendedAt} />}
    {!user?.suspendedAt && <>
      <Listings key={`${area.state}:${area.district}`} kind="equipment" machines={machines} onRemoved={refresh} renderBooking={item => <BookingForm item={item} refresh={refresh} />} />
      <HireReferences />
      <ToolGuide />
    </>}
  </div>
}
