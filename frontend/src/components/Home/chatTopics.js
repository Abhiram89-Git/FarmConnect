import { farmGuides } from './Guides'

export function chatTopics(t, lang) {
  const { schemes, pests, calendar } = farmGuides(t, lang)
  const topics = [
    {
      question: t('Why are my leaves turning yellow?', 'இலைகள் ஏன் மஞ்சளாகின்றன?', 'ఆకులు ఎందుకు పసుపుగా మారుతున్నాయి?', 'पत्तियाँ पीली क्यों हो रही हैं?'),
      keywords: /yellow|curl|wilt|spots?|மஞ்சள்|వాడి|పసుపు|पीली|मुरझा/i,
      detail: t('Check whether older or newer leaves changed first. Check root-zone moisture and look under leaves for insects. Yellowing alone does not prove a nutrient shortage; avoid adding fertilizer until you identify the cause.',
        'முதலில் பழைய இலைகளா புதிய இலைகளா எனப் பாருங்கள். வேர் அருகே ஈரத்தையும் இலை அடியில் பூச்சிகளையும் பாருங்கள். காரணம் தெரியாமல் உரமிட வேண்டாம்.',
        'ముందు పాత ఆకులా కొత్త ఆకులా రంగు మారాయో చూడండి. వేర్ల వద్ద తేమ, ఆకుల కింద పురుగులు చూడండి. కారణం తెలియకుండా ఎరువు వేయకండి.',
        'पहले पुरानी या नई पत्तियाँ पीली हुईं, यह देखें। जड़ों के पास नमी और पत्तियों के नीचे कीड़े जाँचें। कारण जाने बिना खाद न डालें।')
    },
    {
      question: t('Which fertilizer should I use?', 'எந்த உரம் பயன்படுத்தலாம்?', 'ఏ ఎరువు వాడాలి?', 'कौन सी खाद डालूँ?'),
      keywords: /fertili[sz]|soil|urea|\b(dap|npk)\b|compost|nutrient|உரம்|மண்|ఎరువు|నేల|खाद|मिट्टी|उर्वरक/i,
      detail: t('Start with a soil test. Match the nutrient recommendations to your crop and growth stage. Compare the N-P-K numbers on the bag with the recommendation, and confirm the rate for your field with a local agriculture officer.',
        'மண் பரிசோதனை செய்து பயிருக்கும் வளர்ச்சி நிலைக்கும் ஏற்ற சத்துகளைத் தேர்ந்தெடுக்கவும். பையின் N-P-K அளவை ஒப்பிட்டு வேளாண் அலுவலரிடம் அளவை உறுதிசெய்யவும்.',
        'నేల పరీక్ష చేయించి పంట, దశకు తగిన పోషకాలు ఎంచుకోండి. సంచిపై N-P-K వివరాలు పోల్చి వ్యవసాయ అధికారితో మోతాదు నిర్ధారించుకోండి.',
        'मिट्टी की जाँच कराएँ। फ़सल और अवस्था के अनुसार पोषक तत्व चुनें। बोरी पर N-P-K देखकर कृषि अधिकारी से मात्रा तय करें।')
    },
    {
      question: t('When should I water my crop?', 'எப்போது நீர் பாய்ச்சுவது?', 'నీరు ఎప్పుడు పెట్టాలి?', 'सिंचाई कब करूँ?'),
      keywords: /water|irrigat|drip|moisture|பாசனம்|நீர்|నీరు|సాగునీరు|पानी|सिंचाई/i,
      detail: t('Check moisture at root depth in several places, not just the surface. For most vegetables, water when the root zone starts drying. Check the rain forecast first and avoid standing water. Paddy needs a separate water plan.',
        'பல இடங்களில் வேர் ஆழத்தில் ஈரம் பாருங்கள். பெரும்பாலான காய்கறிகளுக்கு மண் உலரத் தொடங்கும்போது நீர் விடுங்கள். மழை முன்னறிவிப்பைப் பார்த்து நீர் தேங்காமல் காக்கவும். நெல்லுக்கு தனி முறை தேவை.',
        'పలుచోట్ల వేర్ల లోతులో తేమ చూడండి. చాలా కూరగాయలకు ఆరడం మొదలైనప్పుడు నీరు పెట్టండి. వర్ష సూచన చూసి నీరు నిలవకుండా చూడండి. వరికి వేరే పద్ధతి అవసరం.',
        'कई जगह जड़ों की गहराई पर नमी देखें। ज़्यादातर सब्ज़ियों में मिट्टी सूखने लगे तो पानी दें। बारिश का अनुमान देखें और जलभराव रोकें। धान की सिंचाई अलग है।')
    },
    {
      question: t('How do I manage pests?', 'பூச்சிகளை எவ்வாறு கட்டுப்படுத்துவது?', 'పురుగులను ఎలా నియంత్రించాలి?', 'कीट कैसे रोकूँ?'),
      keywords: /pest|insect|spray|disease|fung|பூச்சி|పురుగు|కీటక|कीट|दवा/i,
      detail: t('Inspect several affected and healthy plants. Photograph the damage and leaf undersides for identification by a local adviser. Avoid spraying unidentified pests. Use only products labelled for the crop and pest and follow all safety and harvest intervals.',
        'பாதித்த மற்றும் நல்ல செடிகளை ஒப்பிட்டு இலை அடிப்பகுதியைப் படம் எடுத்து நிபுணரிடம் காட்டவும். பூச்சியை அறியாமல் தெளிக்க வேண்டாம். லேபிளின் பாதுகாப்பு, அறுவடை இடைவெளியைப் பின்பற்றவும்.',
        'ఆరోగ్యమైన, దెబ్బతిన్న మొక్కలను పోల్చి ఆకుల కింది భాగం ఫోటో నిపుణుడికి చూపండి. పురుగు గుర్తించకుండా మందు చల్లకండి. లేబుల్ భద్రత, కోత విరామం పాటించండి.',
        'स्वस्थ और प्रभावित पौधों की तुलना करें। पत्तियों के नीचे की तस्वीर विशेषज्ञ को दिखाएँ। पहचान के बिना छिड़काव न करें। लेबल पर सुरक्षा और कटाई का अंतराल मानें।')
    },
    {
      question: t('What can I plant this month?', 'இந்த மாதம் என்ன நடலாம்?', 'ఈ నెల ఏం నాటాలి?', 'इस महीने क्या बोऊँ?'),
      keywords: /plant|sow|grow|seeds?|calendar|season|நடவு|விதை|నాట|విత్త|बोऊँ|बुवाई|बीज/i,
      detail: t('Example calendar only. Confirm timing locally:', 'மாதிரி மட்டும். உள்ளூரில் உறுதிசெய்யவும்:', 'నమూనా మాత్రమే. స్థానికంగా నిర్ధారించుకోండి:', 'उदाहरण मात्र। स्थानीय समय की पुष्टि करें:') +
        '\n' + calendar[new Date().getMonth()].detail
    },
    {
      question: t('How do I sell my crop?', 'பயிரை எப்படி விற்பது?', 'పంట ఎలా అమ్మాలి?', 'फ़सल कैसे बेचूँ?'),
      keywords: /sell|market|mandi|price|விற்க|விலை|అమ్మ|ధర|बेच|मंडी|भाव/i,
      detail: t('Open Buy/Sell Crops and compare dated mandi reports for your district. Check the variety and unit before comparing prices. Sign in to list your harvest with quantity and asking price.',
        'பயிர் சந்தையில் மாவட்ட விலைகளின் தேதி, ரகம், அலகை ஒப்பிடவும். உள்நுழைந்து அளவு மற்றும் விலையுடன் பதிவிடவும்.',
        'పంటల మార్కెట్‌లో జిల్లా ధరల తేదీ, రకం, యూనిట్ పోల్చండి. లాగిన్ అయి పరిమాణం, ధరతో నమోదు చేయండి.',
        'फ़सल बाज़ार में अपने ज़िले के भाव की तारीख, किस्म और इकाई देखें। साइन इन करके मात्रा और कीमत के साथ फ़सल सूचीबद्ध करें।')
    },
    {
      question: t('How do I rent a tractor?', 'டிராக்டர் வாடகைக்கு எடுப்பது எப்படி?', 'ట్రాక్టర్ ఎలా అద్దెకు తీసుకోవాలి?', 'ट्रैक्टर किराए पर कैसे लूँ?'),
      keywords: /tractor|equipment|tools?|rent|டிராக்டர்|வாடகை|ట్రాక్టర్|అద్దె|ट्रैक्टर|किराए/i,
      detail: t('Open Tools. Compare per-acre rates or hourly rates including the operator. Enter acres or hours, location and date, check the total and send a request. Call after approval to arrange a time.',
        'கருவிகளில் இயக்குநருடன் ஏக்கர் அல்லது மணிநேரக் கட்டணங்களை ஒப்பிடவும். பரப்பு அல்லது நேரம், இடம், தேதி கொடுத்து மொத்தத்தைப் பார்த்து கோரவும். ஒப்புதலுக்குப் பின் அழைத்து நேரம் முடிவு செய்யவும்.',
        'పరికరాల్లో ఆపరేటర్‌తో సహా ఎకరం లేదా గంట ధరలు పోల్చండి. ఎకరాలు లేదా గంటలు, ప్రదేశం, తేదీ ఇచ్చి మొత్తం చూసి కోరండి. ఆమోదం తర్వాత ఫోన్‌లో సమయం నిర్ణయించండి.',
        'औज़ार में चालक सहित प्रति एकड़ या घंटे की दरें देखें। क्षेत्रफल या घंटे, स्थान और तारीख भरें, कुल देखकर अनुरोध भेजें। मंज़ूरी के बाद फ़ोन पर समय तय करें।')
    },
    {
      question: t('Will it rain on my farm?', 'என் ஊரில் மழை பெய்யுமா?', 'మా ఊరిలో వర్షం పడుతుందా?', 'मेरे गाँव में बारिश होगी?'),
      keywords: /rain|weather|forecast|மழை|వర్ష|बारिश|मौसम/i,
      detail: t('On Home, enter your town in Local weather and select the matching district. Check the daily rain probability before scheduling irrigation. The guide cannot see live forecasts.',
        'முகப்பில் உள்ளூர் வானிலையில் ஊர், மாவட்டத்தைத் தேர்ந்து பாசனத்திற்கு முன் மழை வாய்ப்பைப் பாருங்கள்.',
        'హోమ్‌లో స్థానిక వాతావరణంలో ఊరు, జిల్లా ఎంచుకుని నీరు పెట్టే ముందు వర్ష సూచన చూడండి.',
        'होम पर स्थानीय मौसम में अपना शहर और ज़िला चुनें। सिंचाई से पहले बारिश की संभावना देखें।')
    }
  ]
  const guides = [...schemes, ...pests].map(({ title, detail, alias }) => ({
    question: title, detail: `${title}: ${detail}`, alias
  }))
  return [...guides, ...topics]
}

export function matchingTopics(topics, message) {
  const normalize = value => value.toLowerCase().replace(/[\s-]+/g, '')
  const query = normalize(message)
  if (!query) return []
  return topics.filter(({ question, keywords, alias }) => {
    const name = normalize(question)
    return keywords ? name === query || keywords.test(message)
      : query.includes(name) || alias?.test(message) || (query.length >= 3 && name.includes(query))
  })
}
