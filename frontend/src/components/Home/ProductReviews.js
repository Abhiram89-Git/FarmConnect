import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api, useFarm } from '../../Farm'
import { Failure, Results, useAction, useResults } from '../MarketPlace/shared'

function ReviewForm({ path, mine, refresh }) {
  const { t } = useFarm()
  const { busy, error, run } = useAction()
  function submit(event) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    run(async () => {
      await api(path, { method: 'PUT', body: { rating: Number(fields.get('rating')), comment: fields.get('comment') } })
      refresh()
    })
  }
  return <form className="trade-stack" onSubmit={submit}>
    {mine && <strong role="status">{{
      pending: t('Awaiting approval','அனுமதிக்காக காத்திருக்கிறது','ఆమోదం కోసం వేచి ఉంది','स्वीकृति लंबित'),
      approved: t('Published','வெளியிடப்பட்டது','ప్రచురించబడింది','प्रकाशित'),
      rejected: t('Not published','வெளியிடப்படவில்லை','ప్రచురించలేదు','प्रकाशित नहीं')
    }[mine.status]}</strong>}
    <label>{t('Rating','மதிப்பீடு','రేటింగ్','रेटिंग')}
      <select className="trade-button" name="rating" required defaultValue={mine?.rating || ''}>
        <option value="">—</option>
        {[5, 4, 3, 2, 1].map(n => <option value={n} key={n}>{n} / 5</option>)}
      </select>
    </label>
    <label>{t('Your review','உங்கள் கருத்து','మీ సమీక్ష','आपकी समीक्षा')}
      <textarea required name="comment" maxLength={500} defaultValue={mine?.comment} />
    </label>
    <small>{t('No personal details. New and edited reviews stay hidden until approved.',
      'தனிப்பட்ட விவரங்கள் வேண்டாம். அனுமதித்த பின் மதிப்புரைகள் தெரியும்.',
      'వ్యక్తిగత వివరాలు వద్దు. ఆమోదం తర్వాత సమీక్షలు కనిపిస్తాయి.',
      'निजी जानकारी न दें। समीक्षा स्वीकृति के बाद दिखेगी।')}</small>
    <Failure error={error} />
    <button className="trade-button trade-primary" disabled={busy}>{t('Submit for review','சரிபார்ப்பிற்கு அனுப்பு','పరిశీలనకు పంపండి','समीक्षा हेतु भेजें')}</button>
  </form>
}

export function ProductReviews({ item, pin }) {
  const { user, lang, t } = useFarm()
  const [open, setOpen] = useState(false)
  const [sort, setSort] = useState('recent')
  const [revision, setRevision] = useState(0)
  const path = `/dealer-products/${item.id}/reviews?pin=${pin}`
  const result = useResults(revision ? path : null, revision)
  const rows = result.rows?.reviews
  const count = rows ? rows.length : item.reviewCount
  const rating = rows?.length ? (rows.reduce((sum, row) => sum + row.rating, 0) / count).toFixed(1) : item.rating
  return <>
    <button className="trade-button" aria-expanded={open} onClick={() => {
      if (!open) setRevision(n => n + 1)
      setOpen(!open)
    }}>
      {count > 0 && `★ ${rating}/5 · `}{t('Reviews','மதிப்புரைகள்','సమీక్షలు','समीक्षाएँ')} ({count ?? 0})
    </button>
    {open && <Results result={result}>{({ reviews, mine, canReview, reviewEnabled }) => <>
      {!reviews.length && <small>{t('No published reviews yet. Check the label and confirm details with the dealer.',
        'இன்னும் மதிப்புரைகள் இல்லை. லேபிளையும் விற்பனையாளரின் தகவலையும் சரிபார்க்கவும்.',
        'ఇంకా సమీక్షలు లేవు. లేబుల్ చూసి డీలర్‌తో వివరాలు నిర్ధారించండి.',
        'अभी कोई प्रकाशित समीक्षा नहीं है। लेबल देखें और विक्रेता से जानकारी लें।')}</small>}
      {reviews.length > 1 && <label>{t('Sort reviews','மதிப்புரைகளை வரிசைப்படுத்து','సమీక్షల క్రమం','समीक्षा क्रम')}
        <select value={sort} onChange={event => setSort(event.target.value)}>
          <option value="recent">{t('Newest first','புதியவை முதலில்','కొత్తవి ముందు','नवीनतम पहले')}</option>
          <option value="high">{t('Highest rating','அதிக மதிப்பீடு','ఎక్కువ రేటింగ్','सबसे अधिक रेटिंग')}</option>
          <option value="low">{t('Lowest rating','குறைந்த மதிப்பீடு','తక్కువ రేటింగ్','सबसे कम रेटिंग')}</option>
        </select>
      </label>}
      {reviews.some(row => row.deliveryMatched) && <small>{t('Delivery marked by dealer, not independently verified.',
        'விநியோகத்தை விற்பனையாளர் பதிவு செய்தார். தனியாகச் சரிபார்க்கப்படவில்லை.',
        'డెలివరీని డీలర్ నమోదు చేశారు. స్వతంత్ర నిర్ధారణ లేదు.',
        'डिलीवरी विक्रेता ने दर्ज की है। स्वतंत्र पुष्टि नहीं हुई है।')}</small>}
      {(sort === 'recent' ? reviews : [...reviews].sort((a, b) => sort === 'low' ? a.rating - b.rating : b.rating - a.rating))
        .map(row => <div key={`${row.updatedAt}-${row.comment}`} className="dealer-review">
        <small>★ {row.rating}/5 · {new Date(row.updatedAt).toLocaleDateString(`${lang}-IN`)}</small>
        <small className={row.deliveryMatched ? 'dealer-reviewed' : 'trade-muted'}>{row.deliveryMatched
          ? t('Delivered order matched','விநியோகப் பதிவு உள்ளது','డెలివరీ రికార్డు ఉంది','डिलीवरी का रिकॉर्ड मिला')
          : t('Purchase unverified','கொள்முதல் சரிபார்க்கப்படவில்லை','కొనుగోలు నిర్ధారించలేదు','खरीद सत्यापित नहीं है')}</small>
        <p>{row.comment}</p>
      </div>)}
      {!user && <Link to={`/account?next=fertilizers&stock=${item.id}`}>{t('Sign in to review','மதிப்பிட உள்நுழைக','సమీక్షకు లాగిన్ అవ్వండి','समीक्षा के लिए लॉग इन करें')}</Link>}
      {canReview && !reviewEnabled && <small>{t('Approvals are paused. Reviews will stay pending.', 'அனுமதி நிறுத்தப்பட்டுள்ளது.', 'ఆమోదాలు నిలిపివేశారు.', 'स्वीकृति बंद है। समीक्षाएँ लंबित रहेंगी।')}</small>}
      {canReview && <ReviewForm path={path} mine={mine} refresh={() => setRevision(n => n + 1)} />}
    </>}</Results>}
  </>
}

export function Moderation() {
  const { t } = useFarm()
  const [revision, setRevision] = useState(0)
  const result = useResults('/dealer/moderation', revision)
  const { run, busy, error } = useAction()
  function decide(row, status) {
    run(async () => {
      await api(`/dealer/moderation/${row.id}`, { method: 'PATCH', body: { status, revision: row.revision } })
      setRevision(n => n + 1)
    })
  }
  return <>
    <h2>{t('Pending product reviews','நிலுவை மதிப்புரைகள்','పెండింగ్ సమీక్షలు','लंबित उत्पाद समीक्षाएँ')}</h2>
    <Failure error={error} />
    <Results result={result}>{rows => rows.length ? rows.map(row => <article className="trade-panel trade-stack dealer-review" key={row.id}>
      <strong>{row.shop} · {row.name} · {row.pack} · ★ {row.rating}/5</strong>
      <p>{row.comment}</p>
      <div className="trade-row">
        <button className="trade-button trade-primary" disabled={busy} onClick={() => decide(row, 'approved')}>{t('Publish','வெளியிடு','ప్రచురించు','प्रकाशित करें')}</button>
        <button className="trade-button" disabled={busy} onClick={() => decide(row, 'rejected')}>{t('Reject','நிராகரி','తిరస్కరించు','अस्वीकार करें')}</button>
      </div>
    </article>) : <p>{t('No pending reviews','நிலுவையில் இல்லை','పెండింగ్ సమీక్షలు లేవు','कोई लंबित समीक्षा नहीं')}</p>}</Results>
  </>
}
