import { useState } from 'react'
import { useFarm } from '../../Farm'
import { Results, rupees, useResults } from '../MarketPlace/shared'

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
        <h3>{t('Daily dealer orders', 'தினசரி விற்பனையாளர் ஆர்டர்கள்', 'రోజువారీ డీలర్ ఆర్డర్లు', 'दैनिक विक्रेता ऑर्डर')}</h3>
        <div className="analytics-chart">
          {daily.map(row => <div key={row.date}>
            <time dateTime={row.date}>{date.format(new Date(row.date))}</time>
            <span aria-hidden="true"><i style={{ width: `${100 * row.orders / peak}%` }} /></span>
            <strong>{row.orders}</strong>
          </div>)}
        </div>
      </>
    }}</Results>
  </section>
}
