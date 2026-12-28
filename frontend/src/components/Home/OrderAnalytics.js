import { useState } from 'react'
import { useFarm } from '../../Farm'
import { Results, rupees, useResults } from '../MarketPlace/shared'

function Growth({ revision }) {
  const { t } = useFarm()
  const [open, setOpen] = useState(false)
  const report = useResults(open ? '/admin/growth' : null, revision)
  return <details className="growth-report" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>{t('Growth & marketplace activity','வளர்ச்சி மற்றும் சந்தை செயல்பாடு','వృద్ధి, మార్కెట్ కార్యకలాపాలు','वृद्धि और बाज़ार गतिविधि')}</summary>
    {open && <Results result={report}>{({ activity, orders }) => {
      const difference = orders.recent - orders.previous
      const metrics = [
        [t('Active crop sellers','பயிர் விற்பனையாளர்கள்','పంట విక్రేతలు','सक्रिय फ़सल विक्रेता'), activity.growers],
        [t('Crop listings','பயிர்ப் பதிவுகள்','పంట ప్రకటనలు','फ़सल विज्ञापन'), activity.crops],
        [t('Services with requests','கோரிக்கை உள்ள சேவைகள்','అభ్యర్థనలు ఉన్న సేవలు','अनुरोध वाली सेवाएँ'), `${activity.requested} / ${activity.services}`],
        [t('Approved reviews','அங்கீகரித்த மதிப்புரைகள்','ఆమోదిత సమీక్షలు','स्वीकृत समीक्षाएँ'), activity.reviews]
      ]
      return <div className="trade-stack">
        <strong>{t('Dealer orders · Last 7 complete days (IST)','விற்பனையாளர் ஆர்டர்கள் · கடந்த 7 முழு நாட்கள் (IST)',
          'డీలర్ ఆర్డర్లు · గత 7 పూర్తి రోజులు (IST)','विक्रेता ऑर्डर · पिछले 7 पूरे दिन (IST)')}</strong>
        <div className="trade-row">
          <b>{orders.recent}</b>
          <span>{t('Previous 7 days','முந்தைய 7 நாட்கள்','అంతకు ముందు 7 రోజులు','पिछले हफ़्ते')}: {orders.previous} ({difference > 0 ? '+' : ''}{difference})</span>
          <span>{t('Buyers','வாங்கியவர்கள்','కొనుగోలుదారులు','खरीदार')}: {orders.buyers} · {t('Products','பொருட்கள்','ఉత్పత్తులు','उत्पाद')}: {orders.products}</span>
        </div>
        <small>{t('Excludes demo and cancelled orders. Snapshot below: visible listings, services with pending or approved requests, and all approved reviews.',
          'மாதிரி, ரத்து ஆர்டர்கள் நீங்கலாக. கீழே: தற்போதைய பதிவுகள், நிலுவை அல்லது ஏற்ற கோரிக்கைகள் உள்ள சேவைகள் மற்றும் அனைத்து அங்கீகரித்த மதிப்புரைகள்.',
          'డెమో, రద్దు ఆర్డర్లు మినహా. కింద ప్రస్తుత ప్రకటనలు, పెండింగ్ లేదా ఆమోదిత అభ్యర్థనలు ఉన్న సేవలు, అన్ని ఆమోదిత సమీక్షలు.',
          'डेमो और रद्द ऑर्डर शामिल नहीं हैं। नीचे मौजूदा विज्ञापन, लंबित या स्वीकृत अनुरोध वाली सेवाएँ और सभी स्वीकृत समीक्षाएँ हैं।')}</small>
        <dl className="analytics-totals">{metrics.map(([name, value]) =>
          <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
        {!activity.crops && !activity.services && <small>{t('Invite a grower or operator to publish the first offer.',
          'முதல் பதிவுக்கு விவசாயி அல்லது இயக்குநரை அழைக்கவும்.', 'మొదటి ప్రకటన కోసం రైతు లేదా ఆపరేటర్‌ను ఆహ్వానించండి.',
          'पहले विज्ञापन के लिए किसान या चालक को आमंत्रित करें।')}</small>}
      </div>
    }}</Results>}
  </details>
}

export default function OrderAnalytics({ revision }) {
  const { t, lang } = useFarm()
  const [days, setDays] = useState('7')
  const result = useResults(`/admin/analytics?days=${days}`, revision)
  const title = t('Order analytics', 'ஆர்டர் பகுப்பாய்வு', 'ఆర్డర్ విశ్లేషణ', 'ऑर्डर विश्लेषण')
  const date = new Intl.DateTimeFormat(`${lang}-IN`, { day: 'numeric', month: 'short', timeZone: 'UTC' })
  return <section className="trade-panel trade-stack" aria-label={title}>
    <div className="trade-row">
      <h2>{title}</h2>
      <select aria-label={t('Analytics period', 'பகுப்பாய்வு காலம்', 'విశ్లేషణ కాలం', 'विश्लेषण अवधि')}
        value={days} onChange={event => setDays(event.target.value)}>
        <option value="7">{t('Last 7 days', 'கடந்த 7 நாட்கள்', 'గత 7 రోజులు', 'पिछले 7 दिन')}</option>
        <option value="30">{t('Last 30 days', 'கடந்த 30 நாட்கள்', 'గత 30 రోజులు', 'पिछले 30 दिन')}</option>
      </select>
    </div>
    <p>{t('Grouped by order date (IST). Status is current. Delivered value is not verified payment.',
      'ஆர்டர் தேதிப்படி (IST) தற்போதைய நிலை. வழங்கப்பட்ட மதிப்பு உறுதிசெய்யப்பட்ட கட்டணம் அல்ல.',
      'ఆర్డర్ తేదీ (IST) ఆధారంగా ప్రస్తుత స్థితి. డెలివరీ విలువ చెల్లింపు నిర్ధారణ కాదు.',
      'ऑर्डर की तारीख (IST) के अनुसार वर्तमान स्थिति। डिलीवरी मूल्य भुगतान की पुष्टि नहीं है।')}</p>
    <Results result={result}>{({ daily }) => {
      const sum = key => daily.reduce((total, row) => total + row[key], 0)
      const peak = Math.max(1, ...daily.map(row => row.orders))
      const metrics = [
        [t('Dealer orders', 'விற்பனையாளர் ஆர்டர்கள்', 'డీలర్ ఆర్డర్లు', 'विक्रेता ऑर्डर'), sum('orders')],
        [t('Delivered', 'வழங்கப்பட்டது', 'అందించారు', 'पहुँचाया गया'), sum('delivered')],
        [t('Cancelled', 'ரத்தானது', 'రద్దైంది', 'रद्द किया गया'), sum('cancelled')],
        [t('Delivered value', 'வழங்கப்பட்ட மதிப்பு', 'డెలివరీ విలువ', 'डिलीवरी मूल्य'), rupees(sum('deliveredValue'), lang)],
        [t('Demo orders', 'மாதிரி ஆர்டர்கள்', 'డెమో ఆర్డర్లు', 'डेमो ऑर्डर'), sum('demos')]
      ]
      return <>
        <dl className="analytics-totals">
          {metrics.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>
        <details className="growth-report">
        <summary>{t('Daily dealer orders', 'தினசரி விற்பனையாளர் ஆர்டர்கள்', 'రోజువారీ డీలర్ ఆర్డర్లు', 'दैनिक विक्रेता ऑर्डर')}</summary>
        <div className="analytics-chart">
          {daily.map(row => <div key={row.date}>
            <time dateTime={row.date}>{date.format(new Date(row.date))}</time>
            <span aria-hidden="true"><i style={{ width: `${100 * row.orders / peak}%` }} /></span>
            <strong>{row.orders}</strong>
          </div>)}
        </div>
        </details>
      </>
    }}</Results>
    <Growth revision={revision} />
  </section>
}
