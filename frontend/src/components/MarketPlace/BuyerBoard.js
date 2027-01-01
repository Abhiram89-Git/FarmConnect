import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api, useFarm } from '../../Farm'
import useFormSteps from '../../useFormSteps'
import { placeName } from '../../placeNames'
import { Call, Failure, Results, rupees, useAction, useResults } from './shared'

function Board({ user }) {
  const { t, lang } = useFarm()
  const [revision, refresh] = useState(0)
  const result = useResults('/requirements', revision, 0, true)
  const { busy, run, error } = useAction()
  const steps = useFormSteps(2, true, busy)
  const price = t('Price (₹/kg)','விலை (₹/கிலோ)','ధర (₹/కిలో)','भाव (₹/किलो)')
  const amount = { type: 'number', required: true, min: '0.01', max: '1000000', step: '0.01' }
  const money = value => rupees(value, lang)
  function send(id, body, form) {
    run(async () => {
      await api(id ? `/requirements/${id}` : '/requirements', { method: 'POST', body })
      form?.reset()
      if (form) steps.reset()
      refresh(n => n + 1)
    })
  }
  function propose(row, offer) {
    return <form className="trade-row" onSubmit={event => {
      event.preventDefault()
      send(row.id, { action: offer ? 'counter' : 'offer', price: Number(event.currentTarget.elements.price.value),
        offer: offer?.id, revision: offer?.revision })
    }}>
      <label>{price}<input {...amount} name="price" /></label>
      <button className="trade-button" disabled={busy}>{offer
        ? t('Counteroffer','மாற்று விலை','ప్రతిపాదిత ధర','जवाबी भाव')
        : t('Make offer','விலை கூறு','ఆఫర్ ఇవ్వండి','भाव दें')}</button>
    </form>
  }
  const closed = t('Closed','முடிந்தது','ముగిసింది','बंद')
  return <div className="trade-stack">
    <small>{t('Full quantity only. Acceptance closes the request and shares both phone numbers with the matched pair. No order or payment.',
      'முழு அளவு மட்டும். ஏற்றால் கோரிக்கை முடிந்து இருவரும் தொலைபேசி எண்களைப் பெறுவர். ஆர்டர் அல்லது பணப் பரிமாற்றம் இல்லை.',
      'మొత్తం పరిమాణానికి మాత్రమే. అంగీకరిస్తే అభ్యర్థన ముగిసి ఇద్దరికీ ఫోన్ నంబర్లు తెలుస్తాయి. ఆర్డర్ లేదా చెల్లింపు లేదు.',
      'पूरी मात्रा के लिए। स्वीकार करने पर माँग बंद होगी और दोनों को एक दूसरे के फ़ोन नंबर मिलेंगे। कोई ऑर्डर या भुगतान नहीं।')}</small>
    <form className="trade-stack" noValidate={!steps.last} onSubmit={event => {
      if (steps.advance(event)) return
      event.preventDefault()
      const form = event.currentTarget
      const data = new FormData(form)
      send(null, { crop: data.get('crop'), kg: Number(data.get('kg')), price: Number(data.get('price')) }, form)
    }}>
      {steps.header}
      <div {...steps.panel(1)}>
        <label>{t('Crop needed','தேவையான பயிர்','కావలసిన పంట','चाहिए फ़सल')}<input name="crop" maxLength={80} required pattern=".*\S.*" /></label>
        <label>{t('Quantity (kg)','அளவு (கிலோ)','పరిమాణం (కిలోలు)','मात्रा (किलो)')}<input {...amount} name="kg" /></label>
      </div>
      <div {...steps.panel(2)}>
        <label>{price}<input {...amount} name="price" /></label>
      </div>
      {steps.controls}
      {steps.last && <button className="trade-button trade-primary" disabled={busy}>
        {t('Post request','கோரிக்கை பதிவிடு','అభ్యర్థన పంపండి','माँग डालें')} · {placeName(user.district, t)}
      </button>}
    </form>
    <button className="trade-button" disabled={busy} onClick={() => refresh(n => n + 1)}>
      {t('Refresh board','புதுப்பி','నవీకరించండి','फिर लोड करें')}
    </button>
    <Failure error={error} />
    <Results result={result}>{rows => rows.length ? rows.map(row => {
      const buyer = user.id === row.buyer
      return <article className="trade-panel trade-stack" key={row.id}>
        <strong>{row.crop} · {row.kg} kg · {money(row.price)}/kg {row.closed ? `· ${closed}` : ''}</strong>
        <span>{row.name} · {placeName(row.district, t)}, {placeName(row.state, t)}</span>
        {!row.closed && !buyer && !row.offers.length && propose(row)}
        {row.offers.map(offer => {
          const turn = offer.status === (buyer ? 'buyer' : 'seller')
          const reply = action => send(row.id, { action, offer: offer.id, revision: offer.revision })
          return <div className="trade-stack" key={`${offer.id}:${offer.revision}`}>
            <strong>{offer.grower} · {money(offer.price)}/kg · {money(offer.price * row.kg)}</strong>
            {offer.status === 'accepted' ? <>
              <span>{t('Accepted','ஏற்கப்பட்டது','అంగీకరించారు','स्वीकृत')}</span>
              <Call name={buyer ? offer.grower : row.name} phone={offer.phone} />
            </> : row.closed || offer.status === 'declined' ? closed : <>
              {turn ? propose(row, offer) : <span>{t('Waiting for reply','பதிலுக்காக காத்திருக்கிறது','స్పందన కోసం వేచి ఉంది','जवाब की प्रतीक्षा')}</span>}
              <div className="trade-row">
                {turn && <button className="trade-button trade-primary" disabled={busy} onClick={() => reply('accept')}>
                  {t('Accept & share numbers','ஏற்று எண்களைப் பகிர்','అంగీకరించి నంబర్లు పంచుకోండి','स्वीकार कर नंबर साझा करें')}
                </button>}
                <button className="trade-button" disabled={busy} onClick={() => reply('decline')}>{turn
                  ? t('Decline','மறுக்கவும்','తిరస్కరించండి','अस्वीकार करें')
                  : t('Withdraw offer','விலையைத் திரும்பப் பெறு','ఆఫర్ వెనక్కి తీసుకోండి','प्रस्ताव वापस लें')}</button>
              </div>
            </>}
          </div>
        })}
        {buyer && !row.closed && <button className="trade-button" disabled={busy} onClick={() => send(row.id, { action: 'close' })}>
          {t('Close request','கோரிக்கையை முடி','అభ్యర్థన మూసివేయండి','माँग बंद करें')}
        </button>}
      </article>
    }) : <p>{t('No requests yet.','கோரிக்கைகள் இல்லை.','అభ్యర్థనలు లేవు.','अभी कोई माँग नहीं।')}</p>}</Results>
  </div>
}

export default function BuyerBoard() {
  const { t, user } = useFarm()
  return <section className="trade-panel trade-stack">
    <h1>{t('Buyer requirements & negotiation','வாங்குபவர் தேவைகள் மற்றும் பேரம்','కొనుగోలుదారుల అవసరాలు, బేరం','खरीदार की माँग और मोलभाव')}</h1>
    {user?.phone && user.name ? <Board key={user.id} user={user} /> : <Link to="/account">
      {t('Sign in by mobile and complete your profile','மொபைல் மூலம் உள்நுழைந்து சுயவிவரத்தை நிரப்பவும்','ఫోన్‌తో లాగిన్ అయి ప్రొఫైల్ పూర్తి చేయండి','मोबाइल से लॉग इन कर प्रोफ़ाइल पूरी करें')}
    </Link>}
  </section>
}
