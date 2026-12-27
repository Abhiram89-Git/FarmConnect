import { useState } from 'react'
import { Camera } from 'lucide-react'
import { api, useFarm } from '../../Farm'
import compressPhoto from '../../compressPhoto'
import { Failure, useAction } from '../MarketPlace/shared'

export default function CropCheck({ crop }) {
  const { t } = useFarm()
  const [open, setOpen] = useState(false)
  return <>
    <button className="trade-button" aria-expanded={open} onClick={() => setOpen(!open)}>
      <Camera size={18} aria-hidden="true" /> {open
        ? t('Close and clear','மூடி அழிக்கவும்','మూసి తొలగించండి','बंद करें और हटाएँ')
        : t('Check crop photo','பயிர் படத்தைச் சரிபார்','పంట ఫోటో తనిఖీ','फ़सल की फ़ोटो जाँचें')}
    </button>
    {open && <PhotoForm crop={crop} />}
  </>
}

export function PhotoForm({ crop }) {
  const { t, lang } = useFarm()
  const { busy, error, run } = useAction()
  const [photo, setPhoto] = useState('')
  const [consent, setConsent] = useState(false)
  const [result, setResult] = useState(null)

  function choose(event) {
    const file = event.target.files[0]
    setConsent(false)
    setResult(null)
    setPhoto('')
    if (file) run(async () => setPhoto(await compressPhoto(file, t)))
  }

  function submit(event) {
    event.preventDefault()
    if (!photo || !consent || busy || result) return
    run(async () => {
      setConsent(false)
      setResult(await api('/crop-check', { method: 'POST', body: { crop, lang, photo, consent } }))
    })
  }

  return <form className="trade-stack crop-check" onSubmit={submit}>
    <label>{t('Choose a clear close-up. Avoid faces and personal details.',
      'தெளிவான அருகாமைப் படத்தைத் தேர்வு செய்யவும். முகங்கள், தனிப்பட்ட விவரங்களைத் தவிர்க்கவும்.',
      'దగ్గరగా తీసిన స్పష్టమైన ఫోటో ఎంచుకోండి. ముఖాలు, వ్యక్తిగత వివరాలు వద్దు.',
      'पास से ली गई साफ़ फ़ोटो चुनें। चेहरे और निजी जानकारी न दिखाएँ।')}
      <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={choose} />
    </label>
    {photo && <>
      <img src={`data:image/jpeg;base64,${photo}`} alt={t('Crop preview','பயிர் முன்னோட்டம்','పంట ఫోటో','फ़सल की झलक')} />
      <small>{t('FarmConnect saves no history. Google may retain and review submissions.',
        'FarmConnect வரலாற்றைச் சேமிக்காது. Google அனுப்பிய தகவலைச் சேமித்து மதிப்பாய்வு செய்யலாம்.',
        'FarmConnect చరిత్రను నిల్వ చేయదు. Google పంపిన సమాచారాన్ని నిల్వ చేసి పరిశీలించవచ్చు.',
        'FarmConnect इतिहास नहीं रखता। Google भेजी गई जानकारी सहेज और जाँच सकता है।')}</small>
      {!result && <>
        <label className="trade-check"><input type="checkbox" checked={consent} disabled={busy}
          onChange={event => setConsent(event.target.checked)} />
          {t('I agree to send this photo, crop name and language to Google Gemini.',
            'இந்தப் படம், பயிரின் பெயர், மொழியை Google Geminiக்கு அனுப்ப ஒப்புக்கொள்கிறேன்.',
            'ఈ ఫోటో, పంట పేరు, భాషను Google Geminiకి పంపడానికి అంగీకరిస్తున్నాను.',
            'मैं यह फ़ोटो, फ़सल का नाम और भाषा Google Gemini को भेजने के लिए सहमत हूँ।')}
        </label>
        <button className="trade-button" disabled={!consent || busy}>{t('Analyse photo','படத்தை ஆய்வு செய்','ఫోటో విశ్లేషించండి','फ़ोटो का विश्लेषण करें')}</button>
      </>}
    </>}
    {busy && <span role="status">{t('Processing…','செயலாக்கம்…','ప్రాసెస్ అవుతోంది…','प्रक्रिया जारी है…')}</span>}
    <Failure error={error} />
    {result && <div role="status">
      {result.declined ? t('Cannot assess this photo. Try a clearer view of this crop.',
        'படத்தை மதிப்பிட முடியவில்லை. பயிரின் தெளிவான படத்தை முயற்சிக்கவும்.',
        'ఫోటోను అంచనా వేయలేము. పంట స్పష్టంగా ఉన్న ఫోటో ప్రయత్నించండి.',
        'इस फ़ोटो का आकलन नहीं हो सका। फ़सल की साफ़ फ़ोटो आज़माएँ।') : <>
        <strong>{t('AI suggestion, not a diagnosis. Consult a local agricultural officer before treatment.',
          'AI பரிந்துரை மட்டுமே. சிகிச்சைக்கு முன் வேளாண் அலுவலரை அணுகவும்.',
          'AI సూచన మాత్రమే. చికిత్సకు ముందు వ్యవసాయ అధికారిని సంప్రదించండి.',
          'यह AI का सुझाव है, निदान नहीं। उपचार से पहले कृषि अधिकारी से सलाह लें।')}</strong>
        <p>{result.reply}</p>
      </>}
    </div>}
  </form>
}
