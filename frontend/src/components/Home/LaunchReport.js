import { useState } from 'react'
import { useFarm } from '../../Farm'
import { placeName } from '../../placeNames'
import { Results, useResults } from '../MarketPlace/shared'

export default function LaunchReport({ revision }) {
  const { t } = useFarm()
  const [open, setOpen] = useState(false)
  const report = useResults(open ? '/admin/launch' : null, revision)
  return <section className="trade-panel trade-stack">
    <button className="trade-button" aria-expanded={open} onClick={() => setOpen(!open)}>
      {t('Launch readiness','தொடக்கத் தயார்நிலை','ప్రారంభ సన్నద్ధత','लॉन्च की तैयारी')} {open ? '−' : '+'}
    </button>
    {open && <Results result={report}>{({ checkoutEnabled, stock, mandi, districtCount, missingCrops, missingOperators }) => <>
      <strong>{checkoutEnabled
        ? t('Dealer COD enabled','விநியோகப் பணம் செயல்பாட்டில்','డీలర్ COD ప్రారంభించబడింది','डीलर COD चालू है')
        : t('Dealer COD disabled','விநியோகப் பணம் முடக்கப்பட்டுள்ளது','డీలర్ COD నిలిపివేయబడింది','डीलर COD बंद है')}</strong>
      <h2>{t('Available dealer stock · All regions','விற்பனையாளர் இருப்பு · அனைத்து பகுதிகள்','డీలర్ నిల్వ · అన్ని ప్రాంతాలు','डीलर स्टॉक · सभी क्षेत्र')}</h2>
      <dl className="analytics-totals">
        <div><dt>{t('Stocked dealers','இருப்புள்ள விற்பனையாளர்கள்','నిల్వ ఉన్న డీలర్లు','स्टॉक वाले डीलर')}</dt><dd>{stock.dealers}</dd></div>
        <div><dt>{t('Products','பொருட்கள்','ఉత్పత్తులు','उत्पाद')}</dt><dd>{stock.products}</dd></div>
        <div><dt>{t('Delivery PINs','அஞ்சல் குறியீடுகள்','డెలివరీ పిన్‌లు','डिलीवरी पिन')}</dt><dd>{stock.pins}</dd></div>
      </dl>
      <h2>{t('Telangana · District coverage','தெலங்கானா · மாவட்டங்கள்','తెలంగాణ · జిల్లాల పరిధి','तेलंगाना · ज़िला कवरेज')}</h2>
      {[
        [t('Crop listings','பயிர் பதிவுகள்','పంట ప్రకటనలు','फ़सल विज्ञापन'), missingCrops],
        [t('Equipment services','கருவி சேவைகள்','యంత్ర సేవలు','यंत्र सेवाएँ'), missingOperators]
      ].map(([label, gaps]) => <div key={label}>
        <strong>{label}: {districtCount - gaps.length}/{districtCount}</strong>
        {!!gaps.length && <details className="rental-guide">
          <summary>{t('Missing districts','விடுபட்ட மாவட்டங்கள்','లేని జిల్లాలు','छूटे ज़िले')} ({gaps.length})</summary>
          <p>{gaps.map(name => placeName(name, t)).join(', ')}</p>
        </details>}
      </div>)}
      <strong>{t('Saved mandi reports','சேமித்த சந்தை அறிக்கைகள்','నిల్వ చేసిన మార్కెట్ నివేదికలు','सहेजी गई मंडी रिपोर्ट')}: {mandi.districts}/{districtCount}</strong>
      <p>{t('Latest date','சமீபத்திய தேதி','తాజా తేదీ','नवीनतम तारीख')}: {mandi.latest || '—'} · {t('Reports dated today (IST)','இன்றைய அறிக்கைகள் (IST)','ఈరోజు నివేదికలు (IST)','आज की रिपोर्ट (IST)')}: {mandi.today}</p>
      <p className="farm-warning">{t(
        'Counts are not launch approval. Test phone sign-in and confirm stock, service areas and delivery PINs with providers.',
        'எண்ணிக்கை மட்டும் அனுமதி அல்ல. தொலைபேசி உள்நுழைவு, இருப்பு, சேவைப் பகுதிகள் மற்றும் அஞ்சல் குறியீடுகளை உறுதி செய்யவும்.',
        'సంఖ్యలు ప్రారంభానికి అనుమతి కాదు. ఫోన్ లాగిన్ పరీక్షించి, నిల్వ, సేవా ప్రాంతాలు, డెలివరీ పిన్‌లు నిర్ధారించండి.',
        'आँकड़े लॉन्च की मंज़ूरी नहीं हैं। फ़ोन लॉगिन जाँचें और स्टॉक, सेवा क्षेत्र व डिलीवरी पिन की पुष्टि करें।'
      )}</p>
    </>}</Results>}
  </section>
}
