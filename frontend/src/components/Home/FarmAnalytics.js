import { useState } from 'react'
import { Printer } from 'lucide-react'
import { useFarm } from '../../Farm'
import { rupees } from '../MarketPlace/shared'

export function ledgerCategories(t) {
  return {
    sales: t('Sales','விற்பனை','అమ్మకాలు','बिक्री'),
    seeds: t('Seeds','விதைகள்','విత్తనాలు','बीज'),
    fertilizer: t('Fertilizer','உரம்','ఎరువులు','खाद'),
    protection: t('Crop protection','பயிர் பாதுகாப்பு','పంట రక్షణ','फ़सल सुरक्षा'),
    labour: t('Labour','கூலி','కూలీలు','मज़दूरी'),
    equipment: t('Equipment','கருவிகள்','పరికరాలు','उपकरण'),
    irrigation: t('Irrigation','பாசனம்','నీటిపారుదల','सिंचाई'),
    transport: t('Transport','போக்குவரத்து','రవాణా','परिवहन'),
    other: t('Other','மற்றவை','ఇతరాలు','अन्य')
  }
}

export function ledgerTotals(rows) {
  const totals = { income: 0, expense: 0 }
  for (const row of rows) totals[row.type] += row.paise
  return totals
}

function groupTotals(rows, key) {
  const groups = new Map()
  for (const row of rows) {
    if (!groups.has(row[key])) groups.set(row[key], { income: 0, expense: 0 })
    groups.get(row[key])[row.type] += row.paise
  }
  return [...groups]
}

export default function FarmAnalytics({ ledger, name, today, labels, categories, names }) {
  const { t, lang } = useFarm()
  const [year, setYear] = useState((ledger[0]?.date || today).slice(0, 4))
  const [month, setMonth] = useState('')
  const years = [...new Set([year, today.slice(0, 4), ...ledger.map(row => row.date.slice(0, 4))])].sort().reverse()
  const months = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'))
  const period = month ? `${year}-${month}` : year
  const previousYear = String(Number(year) - 1).padStart(4, '0')
  const previous = !month ? previousYear : month === '01' ? `${previousYear}-12` : `${year}-${months[Number(month) - 2]}`
  const title = key => key.length === 4 ? key : new Date(`${key}-01`).toLocaleDateString(`${lang}-IN`,
    { month: 'long', year: 'numeric', timeZone: 'UTC' })
  const money = paise => rupees(paise / 100, lang)
  const rows = ledger.filter(row => row.date.startsWith(period))
  const totals = ledgerTotals(rows)
  const profit = t('Profit / loss','லாபம் / நஷ்டம்','లాభం / నష్టం','लाभ / हानि')
  const monthly = months.map(m => {
    const key = `${year}-${m}`
    return { key, ...ledgerTotals(ledger.filter(row => row.date.startsWith(key))) }
  })
  const peak = Math.max(1, ...monthly.flatMap(row => [row.income, row.expense]))
  const expenses = groupTotals(rows.filter(row => row.type === 'expense'), 'category')
    .sort((a, b) => b[1].expense - a[1].expense)
  function summary({ income, expense }) {
    return <dl className="analytics-totals">
      <div><dt>{labels.income}</dt><dd>{money(income)}</dd></div>
      <div><dt>{labels.expense}</dt><dd>{money(expense)}</dd></div>
      <div><dt>{profit}</dt><dd className={income < expense ? 'farm-loss' : undefined}>{money(income - expense)}</dd></div>
    </dl>
  }
  return <section className="trade-panel trade-stack farm-report" aria-label={labels.analytics}>
    <div className="trade-row">
      <h2>{labels.analytics}</h2>
      <button className="trade-button" onClick={() => window.print()}><Printer size={18} aria-hidden="true" />
        {t('Print / Save as PDF','அச்சிடு / PDF ஆகச் சேமி','ముద్రించండి / PDF గా సేవ్ చేయండి','प्रिंट / PDF सहेजें')}
      </button>
    </div>
    <div className="trade-fields">
      <label>{t('Year','ஆண்டு','సంవత్సరం','वर्ष')}
        <select value={year} onChange={event => setYear(event.target.value)}>
          {years.map(key => <option key={key}>{key}</option>)}
        </select>
      </label>
      <label>{t('Month','மாதம்','నెల','महीना')}
        <select value={month} onChange={event => setMonth(event.target.value)}>
          <option value="">{t('Full year','முழு ஆண்டு','పూర్తి సంవత్సరం','पूरा वर्ष')}</option>
          {months.map(m => <option key={m} value={m}>{title(`${year}-${m}`)}</option>)}
        </select>
      </label>
    </div>
    <h3>{name} · {title(period)}</h3>
    <small>{t('Based only on recorded transactions. Shared costs are not split between crops.',
      'பதிவு செய்த பரிவர்த்தனைகள் மட்டும். பொதுச் செலவுகள் பயிர்களுக்குப் பிரிக்கப்படாது.',
      'నమోదైన లావాదేవీల ఆధారంగా మాత్రమే. ఉమ్మడి ఖర్చులు పంటల మధ్య విభజించబడవు.',
      'केवल दर्ज लेनदेन के आधार पर। साझा खर्च फ़सलों में नहीं बाँटे जाते।')}</small>
    {!rows.length && <p>{t('No transactions in this period.','இந்தக் காலத்தில் பரிவர்த்தனைகள் இல்லை.','ఈ కాలంలో లావాదేవీలు లేవు.','इस अवधि में कोई लेनदेन नहीं है।')}</p>}
    {summary(totals)}
    {previous[0] !== '-' && <>
      <h3>{t('Previous period','முந்தைய காலம்','మునుపటి కాలం','पिछली अवधि')} · {title(previous)}</h3>
      {summary(ledgerTotals(ledger.filter(row => row.date.startsWith(previous))))}
    </>}
    <h3>{t('Monthly income and expenses','மாத வரவு செலவு','నెలవారీ ఆదాయం, ఖర్చులు','मासिक आय और खर्च')}</h3>
    <small>{t('Select a month to filter the report. Select it again for the full year.',
      'மாதத்தைத் தேர்ந்தெடுக்கவும். ஆண்டைக் காண மீண்டும் தேர்வு செய்யவும்.',
      'నెలను ఎంచుకోండి. సంవత్సరం కోసం మళ్లీ ఎంచుకోండి.',
      'महीना चुनें। पूरा साल देखने के लिए फिर चुनें।')}</small>
      <div className="farm-bars">
        {monthly.map(row => <div key={row.key}>
          <strong><button type="button" className="trade-button" aria-pressed={row.key === period}
            onClick={() => setMonth(row.key === period ? '' : row.key.slice(5))}>{title(row.key)}</button>
            <span className="print-month">{title(row.key)}</span></strong>
          {['income','expense'].map(type => <div key={type}>
            <small>{labels[type]} · {money(row[type])}</small>
            <span aria-hidden="true"><i className={type} style={{ width: `${100 * row[type] / peak}%` }} /></span>
          </div>)}
        </div>)}
      </div>
    {month && <div aria-live="polite">{title(period)} · {profit}: {money(totals.income - totals.expense)}</div>}
    {!!rows.length && <>
      <h3>{t('Profit by crop','பயிர் வாரியாக லாபம்','పంట వారీగా లాభం','फ़सल के अनुसार लाभ')}</h3>
      {groupTotals(rows, 'crop').map(([key, values]) => <div className="farm-group" key={key || 'unassigned'}>
        <strong>{names[key] || labels.unassigned}</strong>
        {summary(values)}
      </div>)}
    </>}
    {!!expenses.length && <>
      <h3>{t('Expenses by category','வகை வாரியாக செலவு','వర్గాల వారీగా ఖర్చులు','श्रेणी के अनुसार खर्च')}</h3>
      {expenses.map(([key, values]) => <div className="trade-row farm-record" key={key || 'unassigned'}>
        <span>{categories[key] || labels.unassigned}</span>
        <strong>{money(values.expense)} · {(100 * values.expense / totals.expense).toFixed(1)}%</strong>
      </div>)}
    </>}
  </section>
}
