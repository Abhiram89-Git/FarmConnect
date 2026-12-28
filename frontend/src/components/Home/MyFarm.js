import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Sprout, Trash2 } from 'lucide-react'
import { api, farmTitle, useFarm } from '../../Farm'
import { cropNames, CropPicture } from '../MarketPlace/CropPicker'
import { Failure, Results, rupees, useAction, useResults } from '../MarketPlace/shared'
import { FarmChat } from './index'
import { Weather } from './Services'
import CropCheck from './CropCheck'
import FarmCalendar, { taskName, taskStage, taskStatus } from './FarmCalendar'
import FarmAnalytics, { ledgerCategories, ledgerTotals } from './FarmAnalytics'

export default function MyFarm({ refreshBell }) {
  const { t } = useFarm()
  const result = useResults('/my-farm', 0)
  return <div className="farm-home">
    <h1>{farmTitle(t)}</h1>
    <Results result={result}>{farm => <Dashboard initial={farm} refreshBell={refreshBell} />}</Results>
  </div>
}

const indiaToday = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Kolkata' })

function Dashboard({ initial, refreshBell }) {
  const { t, lang, area, aiConfigured, aiProvider } = useFarm()
  const [farm, setFarm] = useState(initial)
  const [analytics, setAnalytics] = useState(false)
  const { state } = useLocation()
  const [selected, select] = useState(state?.farmDate || null)
  const [editor, setEditor] = useState(initial.name ? null : { kind: 'farm' })
  const [cycle, setCycle] = useState(null)
  const chat = useRef(null)
  const { busy, error, run } = useAction()
  const [today, setToday] = useState(indiaToday)
  useEffect(() => {
    const refresh = () => setToday(indiaToday())
    const timer = setInterval(refresh, 60000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])
  const names = cropNames(t)
  const date = value => new Date(value).toLocaleDateString(`${lang}-IN`, { dateStyle: 'medium', timeZone: 'UTC' })
  const money = paise => rupees(paise / 100, lang)
  const totals = ledgerTotals(farm.ledger)
  const categories = ledgerCategories(t)
  const tagging = editor?.kind === 'ledger' && !!editor.id
  const labels = {
    farm: t('Farm details','பண்ணை விவரங்கள்','పొలం వివరాలు','खेत का विवरण'),
    crops: t('Add crop','பயிர் சேர்','పంట జోడించండి','फ़सल जोड़ें'),
    tasks: t('Add activity','பணி சேர்','పని జోడించండి','काम जोड़ें'),
    ledger: t('Add transaction','பரிவர்த்தனை சேர்','లావాదేవీ జోడించండి','लेनदेन जोड़ें'),
    tags: t('Edit tags','குறிச்சொற்களை மாற்று','ట్యాగ్‌లు మార్చండి','टैग बदलें'),
    unassigned: t('Unassigned','ஒதுக்கப்படவில்லை','కేటాయించలేదు','निर्दिष्ट नहीं'),
    analytics: t('Farm analytics','பண்ணை பகுப்பாய்வு','పొలం విశ్లేషణ','खेत का विश्लेषण'),
    income: t('Income','வரவு','ఆదాయం','आय'),
    expense: t('Expenses','செலவு','ఖర్చులు','खर्च'),
    balance: t('Net balance','நிகர இருப்பு','నికర నిల్వ','शुद्ध शेष'),
    sowing: t('Sowing date','விதைத்த தேதி','విత్తే తేదీ','बुवाई की तारीख'),
    harvest: t('Expected harvest','எதிர்பார்க்கும் அறுவடை','అంచనా కోత','अनुमानित कटाई'),
    acres: t('Land area (acres)','நிலப்பரப்பு (ஏக்கர்)','విస్తీర్ణం (ఎకరాలు)','क्षेत्रफल (एकड़)'),
    edit: t('Edit crop','பயிரைத் திருத்து','పంట సవరించండి','फ़सल बदलें'),
    assistant: t('Ask assistant','உதவியாளரிடம் கேளுங்கள்','సహాయకుడిని అడగండి','सहायक से पूछें')
  }
  function update(body) {
    run(async () => {
      setFarm(await api('/my-farm', { method: 'PATCH', body: { ...body, revision: farm.revision } }))
      if (body.kind === 'tasks' || body.kind === 'crops') refreshBell()
      if (body.kind === 'tasks' && body.action === 'add') select(body.date)
      setEditor(null)
    })
  }
  function submit(event) {
    event.preventDefault()
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    const { kind, id } = editor
    if (kind === 'farm') fields.acres = Number(fields.acres)
    if (kind === 'ledger' && !tagging) fields.amount = Number(fields.amount)
    update({ ...fields, kind, id, action: tagging ? 'tag' : kind === 'farm' ? 'save' : id ? 'edit' : 'add' })
  }
  function remove(kind, row) {
    const label = kind === 'tasks' ? taskName(row, t) : row.label || names[row.crop]
    return <button className="trade-button" disabled={busy || !!editor}
      aria-label={`${t('Remove','நீக்கு','తీసివేయండి','हटाएँ')} ${label}`} onClick={() => {
        if (window.confirm(`${t('Remove this record?', 'பதிவை நீக்கவா?', 'ఈ నమోదు తీసివేయాలా?', 'यह रिकॉर्ड हटाएँ?')} ${label} · ${date(row.date || row.sowing)}`)) {
          update({ kind, id: row.id, action: 'remove' })
        }
      }}><Trash2 size={17} aria-hidden="true" /></button>
  }
  const tasks = farm.tasks.filter(row => !selected || row.date === selected).sort((a, b) =>
    Number(a.done) - Number(b.done) || (a.done ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)))
  const ledger = [...farm.ledger].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)
  const kind = editor?.kind
  return <>
    <div className="trade trade-stack my-farm">
      {farm.name && <section className="trade-panel trade-stack farm-overview">
        <div className="trade-row farm-identity">
          <Sprout aria-hidden="true" />
          <div><h2>{farm.name}</h2><small>{labels.acres}: {farm.acres}</small></div>
          {!editor && <button className="trade-button" disabled={busy} onClick={() => setEditor({ kind: 'farm' })}>{labels.farm}</button>}
        </div>
        <div className="farm-totals">
          {Object.entries({ ...totals, balance: totals.income - totals.expense }).map(([key, value]) =>
            <div key={key}><small>{labels[key]}</small><strong className={value < 0 ? 'farm-loss' : undefined}>{money(value)}</strong></div>)}
        </div>
        {!editor && <div className="farm-actions">
          {['crops', 'tasks', 'ledger'].map(key => <button key={key} disabled={busy}
            className={`trade-button${key === 'crops' ? ' trade-primary' : ''}`} onClick={() => setEditor({ kind: key })}>{labels[key]}</button>)}
          <button className="trade-button" aria-expanded={analytics} onClick={() => setAnalytics(!analytics)}>{labels.analytics}</button>
        </div>}
      </section>}
      {editor && <form className="trade-panel trade-stack" onSubmit={submit}>
        <h2>{tagging ? `${labels.tags} · ${editor.label}` : editor.id ? labels.edit : labels[kind]}</h2>
        <div className="trade-fields">
          {kind === 'farm' ? <>
            <label>{t('Farm name','பண்ணை பெயர்','పొలం పేరు','खेत का नाम')}
              <input name="name" required maxLength={80} defaultValue={farm.name} /></label>
            <label>{labels.acres}<input name="acres" type="number" required min="0.01" max="1000000000" step="0.01" defaultValue={farm.acres} /></label>
          </> : kind === 'crops' ? <>
            <label>{t('Crop','பயிர்','పంట','फ़सल')}
              <select name="crop" required defaultValue={editor.crop || ''}>
                <option value="" disabled>{t('Select crop','பயிரைத் தேர்வு செய்க','పంట ఎంచుకోండి','फ़सल चुनें')}</option>
                {Object.entries(names).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
              </select></label>
            <label>{labels.sowing}<input type="date" name="sowing" required defaultValue={editor.sowing || today} /></label>
            <label>{labels.harvest}<input type="date" name="harvest" required defaultValue={editor.harvest} /></label>
          </> : tagging ? <strong>{date(editor.date)} · {labels[editor.type]}: {money(editor.paise)}</strong> : <>
            <label>{t('Description','விவரம்','వివరణ','विवरण')}<input name="label" required maxLength={120} /></label>
            <label>{t('Date','தேதி','తేదీ','तारीख')}<input type="date" name="date" required defaultValue={kind === 'tasks' && selected ? selected : today} /></label>
            {kind === 'ledger' && <>
              <label>{t('Type','வகை','రకం','प्रकार')}<select name="type">
                <option value="expense">{labels.expense}</option><option value="income">{labels.income}</option>
              </select></label>
              <label>{t('Amount','தொகை','మొత్తం','राशि')} (₹)<input type="number" name="amount" required min="0.01" step="0.01" max="1000000000" /></label>
            </>}
          </>}
          {kind === 'ledger' && <>
            <label>{t('Crop (optional)','பயிர் (விருப்பம்)','పంట (ఐచ్ఛికం)','फ़सल (वैकल्पिक)')}
              <select name="crop" defaultValue={editor.crop || ''}>
                <option value="">{labels.unassigned}</option>
                {Object.entries(names).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
              </select>
            </label>
            <label>{t('Category (optional)','வகை (விருப்பம்)','వర్గం (ఐచ్ఛికం)','श्रेणी (वैकल्पिक)')}
              <select name="category" defaultValue={editor.category || ''}>
                <option value="">{labels.unassigned}</option>
                {Object.entries(categories).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
              </select>
            </label>
          </>}
        </div>
        <div className="trade-row">
          <button disabled={busy} className="trade-button trade-primary">{t('Save','சேமி','సేవ్','सहेजें')}</button>
          {farm.name && <button type="button" disabled={busy} className="trade-button" onClick={() => setEditor(null)}>{t('Cancel','ரத்து','రద్దు','रद्द करें')}</button>}
        </div>
      </form>}
      <Failure error={error} />
      {farm.name && <>
        {analytics && <FarmAnalytics ledger={ledger} name={farm.name} today={today} labels={labels} categories={categories} names={names} />}
        <FarmCalendar tasks={farm.tasks} today={today} selected={selected} select={select} disabled={busy || !!editor}
          add={() => { setEditor({ kind: 'tasks' }); window.scrollTo(0, 0) }} />
        <section className="trade-panel trade-stack">
          <h2>{t('Farm activities','பண்ணை பணிகள்','పొలం పనులు','खेत के काम')} ({tasks.filter(row => !row.done).length}){selected && ` · ${date(selected)}`}</h2>
          {!tasks.length && <p>{t('No activities scheduled.','பணிகள் இல்லை.','పనులు లేవు.','कोई काम तय नहीं है।')}</p>}
          {tasks.map(row => {
            const label = taskName(row, t)
            const stage = taskStage(row, today)
            return <div className="trade-row farm-record" key={row.id}>
              <label className="trade-check"><input type="checkbox" checked={row.done} disabled={busy || !!editor}
                onChange={() => update({ kind: 'tasks', id: row.id, action: 'toggle' })} />{row.done ? <s>{label}</s> : label}</label>
              <time dateTime={row.date}>{date(row.date)}</time>
              <small><i className={`farm-dot ${stage}`} /> {taskStatus(stage, t)}</small>
              {remove('tasks', row)}
            </div>
          })}
        </section>
        <h2>{t('Crop timeline','பயிர் காலவரிசை','పంట కాలక్రమం','फ़सल समयरेखा')} ({farm.crops.length})</h2>
        {!!farm.crops.length && <div className="trade-grid">{farm.crops.map(row => {
          const start = Date.parse(row.sowing)
          const elapsed = Math.round(100 * (Date.parse(today) - start) / (Date.parse(row.harvest) - start))
          const percent = Math.max(0, Math.min(100, elapsed))
          const days = (Date.parse(row.harvest) - Date.parse(today)) / 86400000
          return <article className="trade-panel trade-stack farm-cycle" key={row.id}>
            <div className="trade-row"><CropPicture crop={row.crop} name={names[row.crop]} /><h3>{names[row.crop]}</h3>{remove('crops', row)}</div>
            <div className="cycle-dates">
              <div><small>{labels.sowing}</small><time dateTime={row.sowing}>{date(row.sowing)}</time></div>
              <div><small>{labels.harvest}</small><time dateTime={row.harvest}>{date(row.harvest)}</time>
                <strong>{new Intl.RelativeTimeFormat(`${lang}-IN`, { numeric: 'auto' }).format(days, 'day')}</strong>
              </div>
            </div>
            <label>{t('Planned time elapsed','திட்டமிட்ட காலம் கடந்தது','గడిచిన ప్రణాళిక కాలం','नियोजित समय बीता')}: {percent}%
              <progress value={percent} max="100" /></label>
            <div className="trade-row">
              <button className="trade-button" disabled={busy || !!editor} onClick={() => {
                setEditor({ ...row, kind: 'crops' })
                window.scrollTo(0, 0)
              }}>{labels.edit}</button>
              {aiConfigured && <button className="trade-button" aria-haspopup="dialog" onClick={() => {
                setCycle({ id: row.id, crop: row.crop, percent, today })
                chat.current.showModal()
              }}>{labels.assistant}</button>}
              <Link to={`/crops?q=${encodeURIComponent(names[row.crop])}`}>{t('Crop guide','பயிர் வழிகாட்டி','పంటల గైడ్','फ़सल गाइड')}</Link>
            </div>
            {aiProvider === 'Gemini' && <CropCheck key={row.crop} crop={row.crop} />}
          </article>
        })}</div>}
        {ledger.length > 0 && <details className="trade-panel farm-ledger">
          <summary>{t('Farm transactions','பண்ணை பரிவர்த்தனைகள்','పొలం లావాదేవీలు','खेत के लेनदेन')} ({ledger.length})</summary>
          {ledger.map(row => <div className="trade-row farm-record" key={row.id}>
            <span>{row.label}<br /><small>{names[row.crop] || labels.unassigned} · {categories[row.category] || labels.unassigned}</small></span>
            <time dateTime={row.date}>{date(row.date)}</time>
            <strong>{labels[row.type]}: {money(row.paise)}</strong>
            <button className="trade-button" disabled={busy || !!editor} aria-label={`${labels.tags} · ${row.label}`} onClick={() => {
              setEditor({ ...row, kind: 'ledger' })
              window.scrollTo(0, 0)
            }}>{labels.tags}</button>{remove('ledger', row)}
          </div>)}
        </details>}
      </>}
    </div>
    <div className="farm-updates"><Weather key={`${area.state}:${area.district}`} /></div>
    {aiConfigured && <FarmChat chat={chat} cycle={cycle} title={names[cycle?.crop] || labels.assistant} />}
  </>
}
