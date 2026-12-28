import { useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { api, useFarm } from '../../Farm'
import { Call, Failure, OrderAddress, Pagination, Results, rupees, useAction, useResults } from '../MarketPlace/shared'

export function BuyNow({ item, pin }) {
  const { t, lang } = useFarm()
  const navigate = useNavigate()
  const [quantity, setQuantity] = useState('1')
  const requestId = useRef(null)
  const { busy, error, run } = useAction()
  function submit(event) {
    event.preventDefault()
    if (!event.currentTarget.reportValidity()) return
    const data = new FormData(event.currentTarget)
    run(async () => {
      if (!requestId.current) requestId.current = crypto.randomUUID()
      const { id } = await api('/dealer-orders', { method: 'POST', body: {
        productId: item.id, dealerId: item.dealerId, name: item.name, pack: item.pack, price: item.price,
        requestId: requestId.current, pin, quantity: Number(quantity), address: data.get('address'), consent: data.has('consent')
      } })
      navigate('/orders', { state: { dealerOrder: id } })
    })
  }
  return <details className="dealer-add">
    <summary>{t('Buy now · Cash on delivery','இப்போது வாங்கு · பெறும்போது பணம்','ఇప్పుడే కొనండి · డెలివరీపై నగదు','अभी खरीदें · डिलीवरी पर नकद')}</summary>
    <form className="trade-stack" onSubmit={submit}>
      <strong>{item.shop} · {item.name} · {item.pack} · PIN {pin}</strong>
      <label>{t('Packs','பொதிகள்','ప్యాక్‌లు','पैक')}
        <input type="number" min="1" max={Math.min(99, item.quantity)} required value={quantity} onChange={e => setQuantity(e.target.value)} />
      </label>
      <label>{t('Delivery address','விநியோக முகவரி','డెలివరీ చిరునామా','डिलीवरी पता')}
        <textarea name="address" required maxLength={240} autoComplete="street-address" />
      </label>
      <label className="trade-check"><input type="checkbox" required name="consent" />
        {t('Share my phone and address with this dealer for delivery.', 'விநியோகத்திற்கு என் தொலைபேசி எண்ணையும் முகவரியையும் இந்த விற்பனையாளரிடம் பகிரவும்.', 'డెలివరీ కోసం నా ఫోన్, చిరునామా ఈ డీలర్‌కు ఇవ్వండి.', 'डिलीवरी के लिए इस विक्रेता को मेरा फ़ोन और पता दें।')}
      </label>
      <small>{t('Real order. No extra fees. Cancel before dispatch.', 'உண்மையான ஆர்டர். கூடுதல் கட்டணம் இல்லை. அனுப்பும் முன் ரத்து செய்யலாம்.', 'నిజమైన ఆర్డర్. అదనపు రుసుము లేదు. పంపే ముందు రద్దు చేయవచ్చు.', 'वास्तविक ऑर्डर। कोई अतिरिक्त शुल्क नहीं। भेजने से पहले रद्द कर सकते हैं।')}</small>
      <Failure error={error} />
      <button className="trade-button trade-primary" disabled={busy}>
        {t('Place COD order','ஆர்டர் செய்','ఆర్డర్ చేయండి','ऑर्डर करें')} · {rupees(item.price * Number(quantity), lang)}
      </button>
    </form>
  </details>
}

function orderStages(t) {
  return {
    placed: t('Order placed','ஆர்டர் செய்யப்பட்டது','ఆర్డర్ చేశారు','ऑर्डर दिया गया'),
    confirmed: t('Confirmed','உறுதி செய்யப்பட்டது','నిర్ధారించారు','पुष्टि हुई'),
    dispatched: t('Dispatched','அனுப்பப்பட்டது','పంపారు','भेजा गया'),
    delivered: t('Delivered','வழங்கப்பட்டது','అందించారు','पहुँचाया गया'),
    cancelled: t('Cancelled','ரத்தானது','రద్దైంది','रद्द किया गया')
  }
}

function Timeline({ order, placed }) {
  const { t, lang } = useFarm()
  return <ol className="delivery-timeline">
    {Object.entries(orderStages(t)).map(([key, label]) => {
      const time = order[`${key}At`]
      return time && <li key={key} aria-current={order.status === key ? 'step' : undefined}>
        <span role={placed && order.status === key ? 'status' : undefined}>{label}</span>
        <small>{new Date(time).toLocaleString(`${lang}-IN`)}</small>
      </li>
    })}
  </ol>
}

export function AdminOrders({ revision }) {
  const { t, lang } = useFarm()
  const [type, setType] = useState('dealer')
  const [status, setStatus] = useState('all')
  const [id, setId] = useState('')
  const [page, setPage] = useState(1)
  const params = new URLSearchParams({ type, status, page })
  if (id) params.set('id', id)
  const invalid = id && (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id)))
  const result = useResults(invalid ? null : `/admin/orders?${params}`, revision, id ? 300 : 0)
  const stages = orderStages(t)
  const demo = type === 'demo'
  const options = demo ? ['placed', 'cancelled'] : Object.keys(stages)
  const title = t('Order management','ஆர்டர் நிர்வாகம்','ఆర్డర్ నిర్వహణ','ऑर्डर प्रबंधन')
  return <section className="trade-panel trade-stack" aria-label={title}>
    <h2>{title}</h2>
    <div className="trade-fields">
      <label>{t('Order type','ஆர்டர் வகை','ఆర్డర్ రకం','ऑर्डर का प्रकार')}
        <select value={type} onChange={event => {
          setType(event.target.value)
          setStatus('all')
          setId('')
          setPage(1)
        }}>
          <option value="dealer">{t('Dealer orders','விற்பனையாளர் ஆர்டர்கள்','డీలర్ ఆర్డర్లు','विक्रेता ऑर्डर')}</option>
          <option value="demo">{t('Demo orders','மாதிரி ஆர்டர்கள்','డెమో ఆర్డర్లు','डेमो ऑर्डर')}</option>
        </select>
      </label>
      <label>{t('Order status','ஆர்டர் நிலை','ఆర్డర్ స్థితి','ऑर्डर की स्थिति')}
        <select value={status} onChange={event => { setStatus(event.target.value); setPage(1) }}>
          <option value="all">{t('All','அனைத்தும்','అన్నీ','सभी')}</option>
          {options.map(key => <option key={key} value={key}>{stages[key]}</option>)}
        </select>
      </label>
      <label>{t('Order ID','ஆர்டர் எண்','ఆర్డర్ ఐడీ','ऑर्डर आईडी')}
        <input type="search" inputMode="numeric" value={id} onChange={event => {
          setId(event.target.value.trim().replace(/^#/, ''))
          setPage(1)
        }} />
      </label>
    </div>
    {invalid ? <p role="alert">{t('Enter a valid order ID.','சரியான ஆர்டர் எண்ணை உள்ளிடவும்.','సరైన ఆర్డర్ ఐడీ ఇవ్వండి.','सही ऑर्डर आईडी दर्ज करें।')}</p>
      : <Results result={result}>{({ orders, hasMore }) => <>
        {!orders.length && <p role="status">{t('No matching orders','பொருந்தும் ஆர்டர்கள் இல்லை','సరిపోలే ఆర్డర్లు లేవు','कोई ऑर्डर नहीं मिला')}</p>}
        {orders.map(order => <details key={`${type}:${order.id}`} className="trade-panel delivery-card">
          <summary>#{order.id} · {stages[order.status]} · {rupees(order.total, lang)}</summary>
          {(demo ? order.items : [order]).map(item => <p key={item.id}>
            {item.shop} · {demo ? t(...item.name) : item.name} · {item.pack} · {rupees(item.price, lang)} × {item.quantity}
          </p>)}
          <Timeline order={order} />
        </details>)}
        <Pagination page={page} setPage={setPage} hasMore={hasMore} />
      </>}</Results>}
  </section>
}

function Delivery({ order, seller, active, refresh, placed }) {
  const { t, lang } = useFarm()
  const { busy, error, run } = useAction()
  const [decision, setDecision] = useState('')
  const actions = {
    confirmed: t('Confirm order','ஆர்டரை உறுதிசெய்','ఆర్డర్ నిర్ధారించండి','ऑर्डर स्वीकारें'),
    dispatched: t('Mark dispatched','அனுப்பியதாகக் குறி','పంపినట్లు గుర్తించండి','भेजा गया दर्ज करें'),
    delivered: t('Mark delivered','வழங்கியதாகக் குறி','అందించినట్లు గుర్తించండి','डिलीवरी दर्ज करें'),
    cancelled: t('Cancel order','ஆர்டரை ரத்து செய்','ఆర్డర్ రద్దు చేయండి','ऑर्डर रद्द करें')
  }
  const next = { placed: 'confirmed', confirmed: 'dispatched', dispatched: 'delivered' }[order.status]
  function update() {
    run(async () => {
      await api(`/dealer-orders/${order.id}`, { method: 'PATCH', body: { status: decision } })
      refresh()
    })
  }
  return <article className="trade-panel trade-stack delivery-card">
    <h3>#{order.id} · {order.shop}</h3>
    <strong>{order.name} · {order.pack} × {order.quantity}</strong>
    <span>{t('Cash on delivery','பெறும்போது பணம்','డెలివరీపై నగదు','डिलीवरी पर नकद')} · {rupees(order.total, lang)}</span>
    {order.address && seller && <p>{order.address} · {order.pin}</p>}
    {order.phone && <Call name={t('Call buyer','வாங்குபவரை அழை','కొనుగోలుదారుకు కాల్','खरीदार को कॉल करें')} phone={order.phone} />}
    <Timeline order={order} placed={placed} />
    {order.address && !seller && <OrderAddress order={order} />}
    {decision ? <div className="trade-row">
      <strong>{actions[decision]} #{order.id}?</strong>
      <button className="trade-button" disabled={busy} onClick={() => setDecision('')}>{t('Go back','திரும்பு','వెనక్కి','वापस')}</button>
      <button className="trade-button trade-primary" disabled={busy} onClick={update}>{t('Confirm','உறுதிசெய்','నిర్ధారించండి','पुष्टि करें')}</button>
    </div> : <div className="trade-row">
      {seller && next && (active || next === 'delivered') && <button className="trade-button trade-primary" onClick={() => setDecision(next)}>{actions[next]}</button>}
      {['placed', 'confirmed'].includes(order.status) && <button className="trade-button" onClick={() => setDecision('cancelled')}>{actions.cancelled}</button>}
    </div>}
    <Failure error={error} />
  </article>
}

export function DealerOrders({ rows, refresh, seller = false, active }) {
  const { t } = useFarm()
  const { state } = useLocation()
  if (!rows.length) return null
  return <section className="trade-stack">
    <div className="trade-row">
      <h2>{seller ? t('Incoming orders','பெற்ற ஆர்டர்கள்','వచ్చిన ఆర్డర్లు','प्राप्त ऑर्डर') :
        t('Delivery tracking','விநியோக நிலை','డెలివరీ ట్రాకింగ్','डिलीवरी ट्रैकिंग')}</h2>
      {!seller && <button className="trade-button" onClick={refresh}>{t('Refresh','புதுப்பி','తాజాగా చూపండి','रीफ़्रेश करें')}</button>}
    </div>
    <div className="trade-grid">{rows.map(order => <Delivery key={order.id} order={order} seller={seller}
      active={active} refresh={refresh} placed={state?.dealerOrder === order.id} />)}</div>
  </section>
}

export function BuyerOrders() {
  const { user } = useFarm()
  const [revision, setRevision] = useState(0)
  const result = useResults('/dealer-orders', `${user.id}:${revision}`)
  return <Results result={result}>{rows => <DealerOrders rows={rows} refresh={() => setRevision(n => n + 1)} />}</Results>
}
