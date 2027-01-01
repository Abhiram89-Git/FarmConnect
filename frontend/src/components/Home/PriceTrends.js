import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { api, useFarm } from '../../Farm'
import { placeName } from '../../placeNames'
import SellingAdvisor from '../MarketPlace/SellingAdvisor'
import { Failure, Results, rupees, useAction, useResults } from '../MarketPlace/shared'

const isoDay = date => date?.replace(/^(\d{2})\/(\d{2})\/(\d{4})$/, '$3-$2-$1')
const series = row => new URLSearchParams({
  state: row.state, district: row.district, market: row.market, commodity: row.commodity,
  variety: row.variety || '', grade: row.grade || ''
}).toString()

function Chart({ today, points }) {
  const { t, lang } = useFarm()
  const [days, setDays] = useState(7)
  const first = new Date(Date.parse(today) - days * 86400000).toISOString().slice(0, 10)
  const values = points.filter(row => row.date >= first)
  const peak = Math.max(1, ...values.map(row => row.modal))
  const start = values.find(row => row.date === first)
  const end = values.find(row => row.date === today)
  const change = start && end ? 100 * (end.modal - start.modal) / start.modal : null
  return <>
    <div className="trade-row">
      {[7, 30].map(n => <button key={n} className={`trade-button${days === n ? ' trade-primary' : ''}`}
        aria-pressed={days === n} onClick={() => setDays(n)}>{n} {t('days','நாட்கள்','రోజులు','दिन')}</button>)}
      {change !== null && <strong>{change > 0 ? '↑ +' : change < 0 ? '↓ ' : ''}{change.toFixed(1)}%</strong>}
    </div>
    <small>{first} – {today} · ₹ / 100 kg</small>
    {change === null && <small>{t('Both endpoint dates need reports to calculate a change.',
      'மாற்றத்தைக் கணக்கிட இரு தேதிகளின் பதிவுகளும் தேவை.',
      'మార్పు లెక్కించడానికి రెండు తేదీల నివేదికలు అవసరం.',
      'बदलाव के लिए शुरुआती और आखिरी तारीख के भाव ज़रूरी हैं।')}</small>}
    <div className="analytics-chart price-chart">
      {values.map(row => <div key={row.date}>
        <time dateTime={row.date}>{row.date}</time>
        <span aria-hidden="true"><i style={{ width: `${100 * row.modal / peak}%` }} /></span>
        <strong>{rupees(row.modal, lang)}</strong>
      </div>)}
    </div>
    <small>{t('Only saved report dates are shown. Missing days are not estimates.',
      'சேமித்த தேதிகள் மட்டும். விடுபட்ட நாட்களுக்கு மதிப்பீடு இல்லை.',
      'నిల్వ చేసిన తేదీలు మాత్రమే. మిగిలిన రోజులకు అంచనాలు లేవు.',
      'केवल सहेजी गई तारीखें दिखाई गई हैं। छूटे दिनों का अनुमान नहीं लगाया गया है।')}</small>
  </>
}

function Compare({ quote, rows }) {
  const { t, lang } = useFarm()
  const [kg, setKg] = useState('')
  const date = isoDay(quote.date)
  const matches = rows.filter(row => row.district && row.commodity === quote.commodity &&
    (row.variety || '') === (quote.variety || '') && (row.grade || '') === (quote.grade || '') &&
    isoDay(row.date) === date).sort((a, b) => b.modal - a.modal)
  const money = value => rupees(value, lang)
  return <>
    <h3>{t('Compare markets','சந்தை ஒப்பீடு','మార్కెట్ల పోలిక','मंडी तुलना')} · {date}</h3>
    <small>{t('Matching state reports by district, highest to lowest.','மாவட்ட வாரியாக அதிகம் முதல் குறைவு வரை.',
      'జిల్లాల వారీగా ఎక్కువ నుండి తక్కువ వరకు.','ज़िलेवार उपलब्ध भाव, सबसे अधिक से सबसे कम तक।')}</small>
    <div className="price-markets">
      {matches.map((row, i) => <div className="trade-row" key={i}>
        <span>{placeName(row.district, t)} · {placeName(row.market, t)}</span>
        <strong>{money(row.modal)} / 100 kg</strong>
      </div>)}
    </div>
    <label>{t('Harvest weight (kg)','அறுவடை எடை (கிலோ)','పంట బరువు (కిలోలు)','उपज का वज़न (किलो)')}
      <input type="number" min="0.01" step="0.01" value={kg} onChange={event => setKg(event.target.value)} />
    </label>
    <small>{placeName(quote.market, t)} · {money(quote.modal)} / 100 kg · {date}</small>
    {kg && <output>{Number(kg) > 0 && Number.isFinite(kg * quote.modal)
      ? `${t('Estimated value before costs','செலவுக்கு முன் மதிப்பு','ఖర్చులకు ముందు అంచనా','खर्च से पहले अनुमानित मूल्य')}: ${money(kg * quote.modal / 100)}`
      : t('Enter a positive weight.','சரியான எடை உள்ளிடவும்.','సరైన బరువు నమోదు చేయండి.','सही वज़न दर्ज करें।')}</output>}
    {matches.length > 1 && <SellingAdvisor key={JSON.stringify(matches)} reports={matches} weight={kg} />}
  </>
}

export default function PriceTrends({ quote, setQuote, rows, state, commodityLabel }) {
  const { t, lang, user } = useFarm()
  const { hash } = useLocation()
  const panel = useRef(null)
  const [revision, refresh] = useState(0)
  const saved = useResults(user ? '/price-watches' : null, revision)
  const watches = saved.rows?.watches || []
  const current = quote && series(quote)
  const history = useResults(quote ? `/prices/history?${current}` : null, quote)
  const watch = watches.find(row => series(row) === current)
  const { run, busy, error } = useAction()
  const title = t('Favourite markets','விருப்பச் சந்தைகள்','ఇష్టమైన మార్కెట్లు','पसंदीदा मंडियाँ')
  const describe = row => [commodityLabel(row.commodity), row.variety, row.grade,
    ...[row.market, row.district, row.state].map(value => placeName(value, t))].filter(Boolean).join(' · ')
  useEffect(() => {
    if (quote || hash === '#price-watches') panel.current?.scrollIntoView({ block: 'start' })
  }, [quote, hash, saved.rows])
  function update(body) {
    run(async () => {
      await api('/my-farm', { method: 'PATCH', body: { kind: 'watches', revision: saved.rows.revision, ...body } })
      refresh(n => n + 1)
    })
  }
  function save(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    update({ ...Object.fromEntries(new URLSearchParams(current)), action: 'save', direction: form.get('direction'),
      target: form.get('target') ? Number(form.get('target')) : null })
  }
  if (!quote && !watches.length && !saved.error && !error) return null
  return <div ref={panel} id="price-watches" className="trade trade-stack price-trends">
    {!!watches.length && <div className="trade-row">
      <h3>{title}</h3>
      {watches.map(row => <button className="trade-button" key={row.id} onClick={() => {
        const report = row.state === state && rows.find(item => series({ ...item, state }) === series(row))
        setQuote(report ? { ...report, state } : row)
      }}>
        ★ {describe(row)} {row.target && `${row.direction === 'above' ? '≥' : '≤'} ${rupees(row.target, lang)}`}
      </button>)}
    </div>}
    <Failure error={saved.error} retry={saved.retry} />
    <Failure error={error} />
    {quote && <section className="trade-panel trade-stack" key={current}>
      <div className="trade-row">
        <h3>{describe(quote)}</h3>
        <button className="trade-button" onClick={() => setQuote(null)}>{t('Close','மூடு','మూసివేయి','बंद करें')}</button>
      </div>
      <Results result={history}>{data => <Chart {...data} />}</Results>
      {quote.date && <Compare quote={quote} rows={rows} />}
      {!user && <small>{t('Sign in to save favourites and alerts.','விருப்பங்கள் மற்றும் அறிவிப்புகளுக்கு உள்நுழையவும்.',
        'ఇష్టాలు, అలర్ట్‌ల కోసం సైన్ ఇన్ చేయండి.','पसंदीदा मंडी और अलर्ट के लिए साइन इन करें।')}</small>}
      {saved.rows && <form className="trade-stack" onSubmit={save}>
        <div className="trade-fields">
          <label>{t('Alert when','அறிவிப்பு','అలర్ట్ ఇవ్వండి','अलर्ट की शर्त')}
            <select name="direction" defaultValue={watch?.direction || 'above'}>
              <option value="above">{t('At or above','சமம் அல்லது அதிகம்','సమానం లేదా ఎక్కువ','बराबर या अधिक')}</option>
              <option value="below">{t('At or below','சமம் அல்லது குறைவு','సమానం లేదా తక్కువ','बराबर या कम')}</option>
            </select>
          </label>
          <label>{t('Optional target','விருப்ப இலக்கு','ఐచ్ఛిక లక్ష్యం','वैकल्पिक लक्ष्य')} (₹ / 100 kg)
            <input name="target" type="number" min="0.01" step="0.01" max="1000000000" defaultValue={watch?.target || ''} />
          </label>
        </div>
        <small>{t('Leave blank for a favourite only. Alerts use today’s reports loaded in FarmConnect.',
          'விருப்பத்திற்கு மட்டும் காலியாக விடவும். இன்று ஏற்றப்பட்ட அறிக்கைகளுக்கு மட்டும் அறிவிப்புகள்.',
          'ఇష్టమైన మార్కెట్ కోసం ఖాళీగా ఉంచండి. ఈరోజు లోడ్ అయిన నివేదికలకే అలర్ట్‌లు.',
          'केवल पसंदीदा के लिए खाली छोड़ें। अलर्ट आज लोड हुई रिपोर्टों पर आधारित हैं।')}</small>
        <div className="trade-row">
          <button disabled={busy} className="trade-button trade-primary">{t('Save favourite','விருப்பத்தைச் சேமி','ఇష్టమైనదిగా సేవ్ చేయండి','पसंदीदा सहेजें')}</button>
          {watch && <button type="button" disabled={busy} className="trade-button" onClick={() => update({ action: 'remove', id: watch.id })}>
            {t('Remove favourite','விருப்பத்தை நீக்கு','ఇష్టాల నుండి తొలగించండి','पसंदीदा हटाएँ')}
          </button>}
        </div>
      </form>}
    </section>}
  </div>
}
