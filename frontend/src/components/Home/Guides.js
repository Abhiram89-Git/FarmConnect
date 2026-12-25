import { useState } from 'react'
import { useFarm } from '../../Farm'

function calendar(t, lang) {
  const [wheat, potato, tomato, mustard, peas, chilli, rice, maize, cotton, groundnut, cane, turmeric,
    vegetables, pulses, okra, brinjal, lentils, gram, onion, barley, garlic, cabbage] = [
    t('Wheat', 'கோதுமை', 'గోధుమ', 'गेहूँ'), t('Potato', 'உருளைக்கிழங்கு', 'బంగాళాదుంప', 'आलू'),
    t('Tomato', 'தக்காளி', 'టమాటా', 'टमाटर'), t('Mustard', 'கடுகு', 'ఆవాలు', 'सरसों'),
    t('Peas', 'பட்டாணி', 'బఠానీ', 'मटर'), t('Chilli', 'மிளகாய்', 'మిరప', 'मिर्च'),
    t('Rice', 'நெல்', 'వరి', 'धान'), t('Maize', 'மக்காச்சோளம்', 'మొక్కజొన్న', 'मक्का'),
    t('Cotton', 'பருத்தி', 'పత్తి', 'कपास'), t('Groundnut', 'நிலக்கடலை', 'వేరుశనగ', 'मूँगफली'),
    t('Sugarcane', 'கரும்பு', 'చెరకు', 'गन्ना'), t('Turmeric', 'மஞ்சள்', 'పసుపు', 'हल्दी'),
    t('Vegetables', 'காய்கறிகள்', 'కూరగాయలు', 'सब्ज़ियाँ'), t('Pulses', 'பயறு', 'పప్పులు', 'दालें'),
    t('Okra', 'வெண்டை', 'బెండ', 'भिंडी'), t('Brinjal', 'கத்திரிக்காய்', 'వంకాయ', 'बैंगन'),
    t('Lentils', 'மசூர் பருப்பு', 'మసూర్ పప్పు', 'मसूर'), t('Gram', 'கொண்டைக்கடலை', 'శనగ', 'चना'),
    t('Onion', 'வெங்காயம்', 'ఉల్లి', 'प्याज़'), t('Barley', 'பார்லி', 'బార్లీ', 'जौ'),
    t('Garlic', 'பூண்டு', 'వెల్లుల్లి', 'लहसुन'), t('Cabbage', 'முட்டைக்கோஸ்', 'క్యాబేజీ', 'पत्तागोभी')
  ]
  const tasks = [
    t('Plant', 'நடவு', 'నాటడం', 'बुवाई'),
    t('Maintain', 'பராமரிப்பு', 'సంరక్షణ', 'देखभाल'),
    t('Harvest', 'அறுவடை', 'కోత', 'कटाई')
  ]
  const month = new Intl.DateTimeFormat(lang, { month: 'long' })
  return [
    [[tomato], [], [wheat, potato]],
    [[chilli], [], [mustard, peas]],
    [[rice, maize, cotton]],
    [[groundnut, cane, turmeric]],
    [[vegetables], [rice, cotton]],
    [[pulses], [rice, maize]],
    [[], [rice, cane], [okra]],
    [[], [cotton, vegetables], [brinjal]],
    [[lentils], [], [rice, groundnut]],
    [[wheat, gram, onion]],
    [[mustard, barley, garlic]],
    [[potato], [wheat], [cabbage]]
  ].map((groups, i) => ({
    title: month.format(new Date(2024, i)),
    detail: groups.map((list, j) => list.length ? `${tasks[j]}: ${list.join(', ')}` : '').filter(Boolean).join('\n')
  }))
}

export function farmGuides(t, lang) {
  const schemes = [
    { title: t('PM-Kisan Samman Nidhi','பிஎம் கிசான் சம்மான் நிதி','పీఎం కిసాన్ సమ్మాన్ నిధి','पीएम किसान सम्मान निधि'), url: 'https://pmkisan.gov.in/RegistrationFormupdated.aspx',
      alias: /pm[\s-]*kisan|பி\.?\s*எம்\.?\s*கிசான்|పీ\.?\s*ఎం\.?\s*కిసాన్|पी\.?\s*एम\.?\s*किसान/i,
      action: t('New farmer registration', 'புதிய விவசாயி பதிவு', 'కొత్త రైతు నమోదు', 'नया किसान पंजीकरण'),
      detail: t('Income support for eligible landholding farmer families. Ask your local agriculture office about registration and e-KYC.', 'வருமான உதவி மற்றும் பதிவுக்கு வேளாண் அலுவலகத்தை அணுகவும்.', 'ఆదాయ మద్దతు నమోదు కోసం వ్యవసాయ కార్యాలయాన్ని సంప్రదించండి.', 'आय सहायता और पंजीकरण के लिए कृषि कार्यालय से संपर्क करें।') },
    { title: t('Pradhan Mantri Fasal Bima Yojana','பிரதமர் பயிர் காப்பீட்டுத் திட்டம்','ప్రధాన మంత్రి పంట బీమా పథకం','प्रधानमंत्री फसल बीमा योजना'), url: 'https://pmfby.gov.in/',
      alias: /pmfby|crop insurance|fasal bima|பயிர் காப்பீடு|பயிர் காப்பீட்ட|పంట బీమా|फसल बीमा/i,
      action: t('Apply via Farmer Corner', 'Farmer Corner மூலம் விண்ணப்பிக்க', 'Farmer Corner ద్వారా దరఖాస్తు', 'Farmer Corner से आवेदन करें'),
      detail: t('Crop insurance. Check eligible crops and the seasonal enrolment deadline with your bank or agriculture office.', 'பயிர் காப்பீட்டு காலக்கெடுவை வங்கியில் கேட்கவும்.', 'పంట బీమా గడువు గురించి బ్యాంకులో అడగండి.', 'फसल बीमा की अंतिम तिथि बैंक से पूछें।') },
    { title: t('Soil Health Card','மண் வள அட்டை','భూసార ఆరోగ్య కార్డు','मृदा स्वास्थ्य कार्ड'), url: 'https://www.myscheme.gov.in/search?keyword=Soil%20Health%20Card',
      alias: /soil health card|மண் வள அட்டை|భూసార కార్డు|मृदा स्वास्थ्य कार्ड/i,
      action: t('Find on myScheme', 'myScheme இல் தேடுக', 'myScheme లో వెతకండి', 'myScheme पर खोजें'),
      detail: t('Ask a local soil testing lab about sample collection and nutrient recommendations.', 'மண் மாதிரி சேகரிப்பு பற்றி மண் பரிசோதனை மையத்தில் கேட்கவும்.', 'మట్టి నమూనాల గురించి భూసార పరీక్ష కేంద్రంలో అడగండి.', 'मिट्टी के नमूने की जानकारी स्थानीय जाँच केंद्र से लें।') },
    { title: t('Kisan Credit Card (KCC)','விவசாயக் கடன் அட்டை (KCC)','కిసాన్ క్రెడిట్ కార్డు (KCC)','किसान क्रेडिट कार्ड (KCC)'), url: 'https://pmkisan.gov.in/Documents/Kcc.pdf',
      alias: /\bkcc\b|kisan credit card|farm loan|விவசாயக் கடன்|కిసాన్ క్రెడిట్|పంట రుణం|किसान क्रेडिट|कृषि ऋण/i,
      action: t('KCC application form (PDF)', 'KCC விண்ணப்பம் (PDF)', 'KCC దరఖాస్తు (PDF)', 'KCC आवेदन पत्र (PDF)'),
      detail: t('Farm credit. Ask your bank about eligibility, interest rates and repayment terms.', 'வேளாண் கடன் தகுதி மற்றும் வட்டி பற்றி வங்கியில் கேட்கவும்.', 'వ్యవసాయ రుణ అర్హత, వడ్డీ గురించి బ్యాంకులో అడగండి.', 'कृषि ऋण की पात्रता और ब्याज दर बैंक से पूछें।') }
  ]
  const pests = [
    {
      title: t('Aphids', 'அசுவினி', 'పేనుబంక', 'माहू'),
      detail: t('Tomato, chilli, cotton, brinjal: curled yellow leaves and stunted growth. Clear weeds and check leaf undersides.',
        'தக்காளி, மிளகாய், பருத்தி, கத்திரி: மஞ்சள் இலைச்சுருள், குறைந்த வளர்ச்சி. களைகளை அகற்றி இலையின் அடிப்பகுதியைப் பாருங்கள்.',
        'టమాటా, మిరప, పత్తి, వంకాయ: పసుపు రంగు ముడత ఆకులు. కలుపు తొలగించి ఆకుల అడుగు చూడండి.',
        'टमाटर, मिर्च, कपास, बैंगन: पीली मुड़ी पत्तियाँ और धीमी बढ़त। खरपतवार हटाएँ और पत्तियों के नीचे देखें।')
    },
    {
      title: t('Whitefly', 'வெள்ளை ஈ', 'తెల్లదోమ', 'सफेद मक्खी'),
      detail: t('Cotton, tomato, brinjal, okra: yellow leaves and poor growth. Space plants well and use yellow sticky traps.',
        'பருத்தி, தக்காளி, கத்திரி, வெண்டை: மஞ்சள் இலைகள், குறைந்த வளர்ச்சி. இடைவெளி விட்டு மஞ்சள் ஒட்டும் பொறி வைக்கவும்.',
        'పత్తి, టమాటా, వంకాయ, బెండ: పసుపు ఆకులు. మొక్కల మధ్య దూరం ఉంచి పసుపు జిగురు అట్టలు వాడండి.',
        'कपास, टमाटर, बैंगन, भिंडी: पीली पत्तियाँ और धीमी बढ़त। पौधों में दूरी रखें और पीले चिपचिपे जाल लगाएँ।')
    },
    {
      title: t('Bollworm', 'காய்ப்புழு', 'కాయతొలుచు పురుగు', 'फल छेदक'),
      detail: t('Cotton, tomato, chilli: holes in fruit or bolls. Rotate crops and remove damaged fruit.',
        'பருத்தி, தக்காளி, மிளகாய்: காய்களில் துளைகள். பயிர் சுழற்சி செய்து பாதித்த காய்களை அகற்றவும்.',
        'పత్తి, టమాటా, మిరప: కాయల్లో రంధ్రాలు. పంట మార్పిడి చేసి దెబ్బతిన్న కాయలు తొలగించండి.',
        'कपास, टमाटर, मिर्च: फलों में छेद। फसल चक्र अपनाएँ और खराब फल हटाएँ।')
    }
  ]
  return { schemes, pests, calendar: calendar(t, lang) }
}

export function Guides({ section, query }) {
  const { t, lang } = useFarm()
  const guides = farmGuides(t, lang)
  const items = query ? Object.values(guides).flat().filter(({ title, detail, alias }) =>
    alias?.test(query) || `${title} ${detail}`.toLowerCase().includes(query.toLowerCase())) : guides[section]
  return <>
    {(section === 'calendar' || query) && <p>{t('Sample calendar only. Confirm timing for your region and variety.', 'மாதிரி அட்டவணை. உங்கள் பகுதி, ரகத்திற்கான நேரத்தைச் சரிபார்க்கவும்.', 'నమూనా క్యాలెండర్. ప్రాంతం, రకానికి సరైన సమయం నిర్ధారించండి.', 'उदाहरण कैलेंडर। अपने क्षेत्र और किस्म के लिए समय की पुष्टि करें।')}</p>}
    {!items.length && <p role="status">{t('No matches', 'முடிவுகள் இல்லை', 'ఫలితాలు లేవు', 'कोई परिणाम नहीं')}</p>}
    <div className="farm-grid">{items.map(({ title, detail, url, action }) => <article key={title}>
      <strong>{title}</strong>
      <div>{detail}</div>
      {url && <a className="scheme-action" href={url} target="_blank" rel="noopener noreferrer">{action} ↗</a>}
    </article>)}</div>
  </>
}

export function Loan() {
  const { t, lang } = useFarm()
  const [result, setResult] = useState(null)
  function calculate(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const principal = Number(form.get('principal'))
    const rate = Number(form.get('rate')) / 1200
    const months = Number(form.get('months'))
    const emi = rate ? principal * rate / -Math.expm1(-months * Math.log1p(rate)) : principal / months
    const format = amount => Math.round(amount).toLocaleString(`${lang}-IN`)
    setResult({ emi: format(emi), total: format(emi * months), interest: format(emi * months - principal) })
  }
  return <form className="farm-row" onSubmit={calculate} onChange={() => setResult(null)}>
    <label>{t('Loan (₹)', 'கடன் (₹)', 'రుణం (₹)', 'ऋण (₹)')}<input required type="number" min="1" max="1000000000" name="principal" /></label>
    <label>{t('Annual interest (%)', 'ஆண்டு வட்டி (%)', 'వార్షిక వడ్డీ (%)', 'वार्षिक ब्याज (%)')}<input required type="number" min="0" max="100" step="0.01" name="rate" /></label>
    <label>{t('Months', 'மாதங்கள்', 'నెలలు', 'महीने')}<input required type="number" min="1" max="600" name="months" /></label>
    <button>{t('Calculate', 'கணக்கிடு', 'లెక్కించండి', 'गणना करें')}</button>
    {result && <output>EMI ₹{result.emi} · {t('Interest', 'வட்டி', 'వడ్డీ', 'ब्याज')} ₹{result.interest} · {t('Total', 'மொத்தம்', 'మొత్తం', 'कुल')} ₹{result.total}</output>}
  </form>
}
