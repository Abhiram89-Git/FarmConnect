import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useFarm } from '../../Farm'
import { locationLabel } from '../../placeNames'
import { weatherAdvice } from '../../weatherAlerts'
import { cropNames } from '../MarketPlace/CropPicker'

export function taskName(row, t) {
  if (!row.activity) return row.label
  const labels = {
    sowing: t('Check sowing','விதைப்பைச் சரிபார்','విత్తడం తనిఖీ చేయండి','बुवाई जाँचें'),
    moisture: t('Check soil moisture before irrigation','பாசனத்திற்கு முன் மண் ஈரத்தைப் பார்க்கவும்','నీరు పెట్టే ముందు నేల తేమ చూడండి','सिंचाई से पहले मिट्टी की नमी जाँचें'),
    nutrition: t('Review fertilizer needs against soil test','மண் பரிசோதனைப்படி உரத் தேவையை மதிப்பிடவும்','భూసార పరీక్ష ప్రకారం ఎరువుల అవసరం చూడండి','मिट्टी की जाँच के अनुसार खाद की ज़रूरत देखें'),
    water: t('Review irrigation and drainage','பாசனத்தையும் வடிகாலையும் சரிபார்','నీటిపారుదల, మురుగు కాలువలు చూడండి','सिंचाई और जल निकासी जाँचें'),
    harvest: t('Check harvest readiness','அறுவடைக்குத் தயாரா எனப் பார்க்கவும்','కోతకు సిద్ధమైందో చూడండి','कटाई की तैयारी जाँचें')
  }
  return `${cropNames(t)[row.crop]} · ${labels[row.activity]}`
}

export function taskStatus(stage, t) {
  return {
    today: t('Today','இன்று','ఈ రోజు','आज'),
    upcoming: t('Upcoming','வரவிருப்பவை','రాబోయేవి','आगामी'),
    overdue: t('Overdue','தாமதம்','గడువు దాటింది','बकाया'),
    done: t('Completed','முடிந்தவை','పూర్తయినవి','पूरे हुए')
  }[stage]
}

export function taskStage(row, today) {
  return row.done ? 'done' : row.date < today ? 'overdue' : row.date === today ? 'today' : 'upcoming'
}

export default function FarmCalendar({ tasks, today, selected, select, add, disabled }) {
  const { t, lang, weatherNotice } = useFarm()
  const [month, setMonth] = useState(() => (selected || today).slice(0, 7))
  useEffect(() => {
    if (selected) setMonth(selected.slice(0, 7))
  }, [selected])
  const start = new Date(`${month}-01T00:00:00Z`)
  const end = new Date(start)
  end.setUTCMonth(end.getUTCMonth() + 1, 0)
  const format = (date, options) => date.toLocaleDateString(`${lang}-IN`, { ...options, timeZone: 'UTC' })
  const byDate = new Map()
  for (const row of tasks) {
    if (!byDate.has(row.date)) byDate.set(row.date, new Set())
    byDate.get(row.date).add(taskStage(row, today))
  }
  function move(n) {
    const next = new Date(start)
    next.setUTCMonth(next.getUTCMonth() + n)
    setMonth(next.toISOString().slice(0, 7))
    select(null)
  }
  const advice = weatherAdvice(t)
  return <section className="trade-panel trade-stack farm-calendar">
    <h2>{t('My crop calendar','என் பயிர் நாட்காட்டி','నా పంట క్యాలెండర్','मेरा फ़सल कैलेंडर')}</h2>
    <small>{t('Automatic checks follow your planned dates. Confirm timing locally before watering, fertilizing or harvesting.',
      'திட்டமிட்ட தேதிகளின்படி தானியங்கி நினைவூட்டல்கள். பாசனம், உரம், அறுவடைக்கு முன் உள்ளூர் நிலையைச் சரிபார்க்கவும்.',
      'మీ తేదీల ప్రకారం తనిఖీలు చేరతాయి. నీరు, ఎరువులు, కోత సమయాన్ని స్థానిక పరిస్థితులను బట్టి నిర్ణయించండి.',
      'आपकी तारीखों के अनुसार जाँचें जोड़ी जाती हैं। सिंचाई, खाद और कटाई से पहले स्थानीय स्थिति जाँचें।')}</small>
    <div className="trade-row">
      <button className="trade-button" disabled={month === '0000-01'} aria-label={t('Previous month','முந்தைய மாதம்','మునుపటి నెల','पिछला महीना')} onClick={() => move(-1)}><ChevronLeft /></button>
      <h3 aria-live="polite">{format(start, { month: 'long', year: 'numeric' })}</h3>
      <button className="trade-button" disabled={month === '9999-12'} aria-label={t('Next month','அடுத்த மாதம்','తదుపరి నెల','अगला महीना')} onClick={() => move(1)}><ChevronRight /></button>
    </div>
    <div className="farm-month">
      {Array.from({ length: 7 }, (_, i) => <small key={i}>{format(new Date(Date.UTC(2024, 0, 7 + i)), { weekday: 'short' })}</small>)}
      {Array.from({ length: end.getUTCDate() }, (_, i) => {
        const day = `${month}-${String(i + 1).padStart(2, '0')}`
        const stages = [...(byDate.get(day) || [])]
        return <button key={day} style={i === 0 ? { gridColumnStart: start.getUTCDay() + 1 } : undefined}
          aria-current={today === day ? 'date' : undefined} aria-pressed={day === selected}
          aria-label={[format(new Date(day), { dateStyle: 'long' }), ...stages.map(stage => taskStatus(stage, t))].join(', ')}
          onClick={() => select(day === selected ? null : day)}>
          {i + 1}<span>{stages.map(stage => <i key={stage} className={`farm-dot ${stage}`} />)}</span>
        </button>
      })}
    </div>
    <div className="trade-row">{['overdue','today','upcoming','done'].map(stage =>
      <small key={stage}><i className={`farm-dot ${stage}`} /> {taskStatus(stage, t)}</small>)}</div>
    <div className="trade-row">
      <button className="trade-button" onClick={() => { setMonth(today.slice(0, 7)); select(today) }}>{taskStatus('today', t)}</button>
      {selected && <button className="trade-button" onClick={() => select(null)}>{t('All activities','அனைத்து பணிகள்','అన్ని పనులు','सभी काम')}</button>}
      {selected && <button className="trade-button trade-primary" disabled={disabled} onClick={add}>
        {t('Add for','சேர்','జోడించండి','इस दिन जोड़ें')} {format(new Date(selected), { dateStyle: 'medium' })}
      </button>}
    </div>
    {weatherNotice?.time.slice(0, 10) === today && (!selected || selected === today) && <aside className="farm-warning">
      <strong>{locationLabel(weatherNotice.location, t)} · {taskStatus('today', t)}</strong>
      {weatherNotice.alerts.map(key => <p key={key}>{advice[key]}</p>)}
    </aside>}
  </section>
}
