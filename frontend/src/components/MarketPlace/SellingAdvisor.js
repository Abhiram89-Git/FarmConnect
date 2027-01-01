import { useState } from 'react'
import { useFarm } from '../../Farm'
import { placeName } from '../../placeNames'
import { rupees } from './shared'

const empty = () => ({ name: '', price: '', transport: '', fees: '' })
const valid = (value, min = 0) => value !== '' && Number(value) >= min && Number(value) <= 1000000 &&
  Math.round(value * 100) / 100 === Number(value)

export default function SellingAdvisor({ reports, weight }) {
  const { t, lang } = useFarm()
  const [quantity, setQuantity] = useState('')
  const [rows, setRows] = useState([empty(), empty()])
  const kg = weight ?? quantity
  const money = value => rupees(value, lang)
  const number = { type: 'number', min: 0, step: '0.01', max: 1000000, required: true }
  const name = row => reports ? `${placeName(row.district, t)} · ${placeName(row.market, t)}` : row.name.trim()
  const results = rows.map(row => {
    const market = reports ? reports[row.name] : row
    if (!market || !name(market) || (!reports && !valid(row.price, 0.01)) || !valid(kg, 0.01) ||
      !valid(row.transport) || !valid(row.fees)) return null
    const gross = Math.round((reports ? market.modal : Math.round(row.price * 100)) * Number(kg))
    return { name: name(market), gross: gross / 100, net: (gross - Math.round(row.transport * 100) - Math.round(row.fees * 100)) / 100 }
  })
  const complete = results.every(Boolean)
  const unique = complete && new Set(results.map(row => row.name.toLowerCase())).size === rows.length
  const ranked = unique ? results.sort((a, b) => b.net - a.net) : []
  return <details className="trade-panel">
    <summary>{t('Smart selling advisor','விற்பனை ஆலோசகர்','అమ్మకాల సలహాదారు','बिक्री सलाहकार')}</summary>
    <div className="trade-stack">
      <small>{t('Compare the same crop and grade. Enter total trip costs and fees (0 if none). Estimates only.',
        'ஒரே பயிர் மற்றும் தரத்தை ஒப்பிடவும். மொத்த பயணச் செலவு, கட்டணத்தை இடவும் (இல்லையெனில் 0). மதிப்பீடு மட்டும்.',
        'ఒకే పంట, గ్రేడ్ పోల్చండి. మొత్తం రవాణా, రుసుములు నమోదు చేయండి (లేకపోతే 0). అంచనా మాత్రమే.',
        'एक ही फ़सल और ग्रेड की तुलना करें। कुल भाड़ा और शुल्क भरें (न हो तो 0)। केवल अनुमान।')}</small>
      {!reports && <label>{t('Lot weight (kg)','எடை (கிலோ)','బరువు (కిలోలు)','कुल वज़न (किलो)')}
        <input {...number} min="0.01" value={quantity} onChange={e => setQuantity(e.target.value)} />
      </label>}
      {rows.map((row, index) => {
        const field = key => ({ value: row[key], onChange: e => setRows(rows.map((item, i) =>
          i === index ? { ...item, [key]: e.target.value } : item)) })
        return <div className="trade-fields" key={index}>
          <label>{t('Market name','சந்தை பெயர்','మార్కెట్ పేరు','मंडी का नाम')} {index + 1}
            {reports ? <select {...field('name')} required>
              <option value="">—</option>
              {reports.map((market, i) => <option key={i} value={i}>{name(market)} · {money(market.modal)}/100 kg</option>)}
            </select> : <input {...field('name')} required maxLength={80} />}
          </label>
          {!reports && <label>{t('Price (₹/kg)','விலை (₹/கிலோ)','ధర (₹/కిలో)','भाव (₹/किलो)')}
            <input {...number} min="0.01" {...field('price')} /></label>}
          <label>{t('Transport (₹)','போக்குவரத்து (₹)','రవాణా (₹)','भाड़ा (₹)')}<input {...number} {...field('transport')} /></label>
          <label>{t('Fees (₹)','கட்டணம் (₹)','రుసుములు (₹)','शुल्क (₹)')}<input {...number} {...field('fees')} /></label>
        </div>
      })}
      <div className="trade-row">
        {(!reports || rows.length < reports.length) && <button className="trade-button" onClick={() => setRows([...rows, empty()])}>{t('Add market','சந்தை சேர்','మార్కెట్ జోడించు','मंडी जोड़ें')}</button>}
        {rows.length > 2 && <button className="trade-button" onClick={() => setRows(rows.slice(0, -1))}>
          {t('Remove last','கடைசியை நீக்கு','చివరిది తీసివేయండి','अंतिम हटाएँ')}</button>}
      </div>
      <output className="trade-stack">
        {!complete ? t('Fill in weight, prices and costs to compare.','எடை, விலை, செலவுகளை உள்ளிடவும்.','బరువు, ధరలు, ఖర్చులు నమోదు చేయండి.','वज़न, भाव और खर्च भरें।')
          : !unique ? t('Choose different markets.','வெவ்வேறு சந்தைகளைத் தேர்ந்தெடுக்கவும்.','వేర్వేరు మార్కెట్లు ఎంచుకోండి.','अलग मंडियाँ चुनें।')
          : ranked.map(row => <span key={row.name}>
            {row.net === ranked[0].net && <strong>{t('Highest net','அதிக நிகரம்','అత్యధిక నికరం','सबसे अधिक शुद्ध राशि')} · </strong>}
            {row.name} · {t('Gross','மொத்தம்','మొత్తం','कुल')} {money(row.gross)} · {t('Net','நிகரம்','నికరం','शुद्ध')} {money(row.net)}
          </span>)}
      </output>
    </div>
  </details>
}
