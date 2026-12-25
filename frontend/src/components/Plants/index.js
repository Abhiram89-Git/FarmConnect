import './index.css'
import { Component } from 'react'
import { FarmContext, matchingNames, VoiceSearch } from '../../Farm'
import { FaFilter, FaRedo } from 'react-icons/fa'

// Enhanced Agriculture Data with Local Relevance
const supplies = t => [
  {
    id: 1,
    category: 'Input Materials',
    icon: '🧪',
    categoryEmoji: '🧪',
    items: [
      {
        id: 1,
        name: 'Nitrogen Fertilizer (Urea)',
        emoji: '🧪',
        type: 'Input Materials',
        priceRange: { min: 500, max: 800 },
        season: 'Year-round',
        recommended: true,
        description: t('High-nitrogen fertilizer for leafy vegetables and cereals','கீரைகள் மற்றும் தானியங்களுக்கு தழைச்சத்து நிறைந்த உரம்','ఆకుకూరలు, ధాన్యాలకు అధిక నత్రజని ఎరువు','पत्तेदार सब्जियों और अनाज के लिए अधिक नाइट्रोजन वाला उर्वरक'),
        dosage: `100-150 ${t('kg/acre','கிலோ/ஏக்கர்','కిలోలు/ఎకరం','किलो/एकड़')}`,
        application: t('Before sowing & top dressing','விதைக்கும் முன் மற்றும் மேலுரமாக','విత్తే ముందు, పై ఎరువుగా','बुवाई से पहले और ऊपर से खाद देना'),
        benefits: [t('Leaf growth','இலை வளர்ச்சி','ఆకుల పెరుగుదల','पत्तियों की वृद्धि'), t('Improved yield','அதிக மகசூல்','మంచి దిగుబడి','बेहतर उपज'), t('Cost-effective','சிக்கனம்','తక్కువ ఖర్చు','किफायती')],
        soilType: ['Loamy', 'Sandy', 'Clay'],
        crops: ['Rice', 'Wheat', 'Vegetables'],
        localSuppliers: '5 suppliers nearby',
        contact: '☎️ 9876543210',
        rating: 4.5,
        reviews: 148
      },
      {
        id: 2,
        name: 'Organic Compost',
        emoji: '♻️',
        type: 'Input Materials',
        priceRange: { min: 300, max: 600 },
        season: 'Year-round',
        recommended: true,
        description: t('Eco-friendly organic compost enriched with nutrients','ஊட்டச்சத்து நிறைந்த இயற்கை மட்குரம்','పోషకాలు సమృద్ధిగా ఉన్న సేంద్రియ కంపోస్ట్','पोषक तत्वों से भरपूर जैविक कम्पोस्ट'),
        dosage: `5-10 ${t('tons/acre','டன்/ஏக்கர்','టన్నులు/ఎకరం','टन/एकड़')}`,
        application: t('Mix with soil before planting','நடுவதற்கு முன் மண்ணில் கலக்கவும்','నాటే ముందు మట్టిలో కలపండి','रोपाई से पहले मिट्टी में मिलाएँ'),
        benefits: [t('Soil health','மண் வளம்','నేల ఆరోగ్యం','मिट्टी का स्वास्थ्य'), t('Organic matter','கரிமப் பொருள்','సేంద్రియ పదార్థం','जैविक पदार्थ')],
        soilType: ['All types'],
        crops: ['All crops'],
        localSuppliers: '8 suppliers nearby',
        contact: '☎️ 9876543211',
        rating: 4.8,
        reviews: 256
      },
      {
        id: 3,
        name: 'Neem Oil Pesticide',
        emoji: '🌿',
        type: 'Input Materials',
        priceRange: { min: 400, max: 1000 },
        season: 'Summer',
        recommended: true,
        description: t('Neem-based pest control. Follow the product label.','வேம்பு சார்ந்த பூச்சிக் கட்டுப்பாடு. லேபிளைப் பின்பற்றவும்.','వేప ఆధారిత పురుగు నియంత్రణ. లేబుల్ సూచనలు పాటించండి.','नीम आधारित कीट नियंत्रण। उत्पाद के लेबल का पालन करें।'),
        dosage: t('See label','லேபிளைப் பார்க்கவும்','లేబుల్ చూడండి','लेबल देखें'),
        application: t('Only on listed crops','குறிப்பிட்ட பயிர்களுக்கு மட்டும்','పేర్కొన్న పంటలకు మాత్రమే','केवल सूचीबद्ध फसलों पर'),
        benefits: [t('Plant-based','தாவர அடிப்படை','వృక్ష ఆధారితం','वनस्पति आधारित')],
        soilType: ['All types'],
        crops: ['Vegetables', 'Fruits', 'Pulses'],
        localSuppliers: '4 suppliers nearby',
        contact: '☎️ 9876543212',
        rating: 4.6,
        reviews: 189
      },
      {
        id: 4,
        name: 'NPK Fertilizer (20:20:20)',
        emoji: '⚗️',
        type: 'Input Materials',
        priceRange: { min: 800, max: 1200 },
        season: 'Year-round',
        recommended: false,
        description: t('Balanced NPK for general crop nutrition','பயிர் ஊட்டத்திற்கு சமச்சீர் NPK','పంట పోషణకు సమతుల్య NPK','फसल पोषण के लिए संतुलित NPK'),
        dosage: `80-120 ${t('kg/acre','கிலோ/ஏக்கர்','కిలోలు/ఎకరం','किलो/एकड़')}`,
        application: t('During growth stage','வளரும் பருவத்தில்','పెరుగుదల దశలో','वृद्धि के दौरान'),
        benefits: [t('Balanced nutrients','சமச்சீர் சத்து','సమతుల్య పోషకాలు','संतुलित पोषण'), t('Better yield','அதிக மகசூல்','మంచి దిగుబడి','बेहतर उपज')],
        soilType: ['Loamy', 'Sandy'],
        crops: ['Cotton', 'Sugarcane', 'Vegetables'],
        localSuppliers: '6 suppliers nearby',
        contact: '☎️ 9876543213',
        rating: 4.3,
        reviews: 127
      }
    ]
  },
  {
    id: 2,
    category: 'Seeds & Saplings',
    icon: '🌱',
    categoryEmoji: '🌱',
    items: [
      {
        id: 5,
        name: 'Certified Paddy Seeds (IR-64)',
        emoji: '🌾',
        type: 'Seeds & Saplings',
        priceRange: { min: 1200, max: 2000 },
        season: 'Monsoon',
        recommended: true,
        description: t('High-yielding paddy variety suitable for Tamil Nadu','தமிழ்நாட்டுக்கு ஏற்ற அதிக மகசூல் தரும் நெல் வகை','తమిళనాడుకు అనువైన అధిక దిగుబడి వరి రకం','तमिलनाडु के लिए उपयुक्त अधिक उपज वाली धान की किस्म'),
        dosage: `20-25 ${t('kg/acre','கிலோ/ஏக்கர்','కిలోలు/ఎకరం','किलो/एकड़')}`,
        application: t('Direct sowing','நேரடி விதைப்பு','నేరుగా విత్తడం','सीधी बुवाई'),
        benefits: [t('High germination','அதிக முளைப்பு','అధిక మొలక శాతం','अधिक अंकुरण'), t('Disease resistance','நோய் எதிர்ப்பு','వ్యాధి నిరోధకత','रोग प्रतिरोध')],
        soilType: ['All types'],
        crops: ['Rice'],
        localSuppliers: '10 suppliers nearby',
        contact: '☎️ 9876543214',
        rating: 4.9,
        reviews: 412
      },
      {
        id: 6,
        name: 'Tomato F1 Hybrid Seeds',
        emoji: '🍅',
        type: 'Seeds & Saplings',
        priceRange: { min: 800, max: 1500 },
        season: 'Year-round',
        recommended: true,
        description: t('High-yielding hybrid tomato - disease resistant','நோய் எதிர்ப்புள்ள அதிக மகசூல் கலப்பினத் தக்காளி','వ్యాధి నిరోధక అధిక దిగుబడి సంకర టమాటా','अधिक उपज वाला रोग प्रतिरोधी संकर टमाटर'),
        dosage: t('500g/acre','500 கிராம்/ஏக்கர்','500 గ్రాములు/ఎకరం','500 ग्राम/एकड़'),
        application: t('Nursery sowing','நாற்றங்கால் விதைப்பு','నారుమడిలో విత్తడం','नर्सरी में बुवाई'),
        benefits: [t('High yield','அதிக மகசூல்','అధిక దిగుబడి','अधिक उपज'), t('Long shelf life','நீண்ட சேமிப்புக் காலம்','ఎక్కువ నిల్వ కాలం','लंबे समय तक भंडारण')],
        soilType: ['Loamy', 'Sandy loam'],
        crops: ['Tomato'],
        localSuppliers: '7 suppliers nearby',
        contact: '☎️ 9876543215',
        rating: 4.7,
        reviews: 334
      },
      {
        id: 7,
        name: 'Mango Saplings (Alphonso)',
        emoji: '🥭',
        type: 'Seeds & Saplings',
        priceRange: { min: 300, max: 500 },
        season: 'Summer',
        recommended: false,
        description: t('Premium grafted mango saplings - 1 year old','ஒரு வயதான ஒட்டு மாங்கன்றுகள்','ఏడాది వయసున్న అంటు మామిడి మొక్కలు','एक वर्ष पुराने कलमी आम के पौधे'),
        dosage: `100-150 ${t('saplings/acre','கன்றுகள்/ஏக்கர்','మొక్కలు/ఎకరం','पौधे/एकड़')}`,
        application: t('Transplanting','நடவு','నాటడం','रोपाई'),
        benefits: [t('Early fruiting','விரைவில் காய்ப்பு','త్వరగా కాపు','जल्दी फलना'), t('High value','அதிக மதிப்பு','అధిక విలువ','अधिक मूल्य')],
        soilType: ['Sandy loam', 'Loamy'],
        crops: ['Mango'],
        localSuppliers: '3 suppliers nearby',
        contact: '☎️ 9876543216',
        rating: 4.8,
        reviews: 198
      },
      {
        id: 8,
        name: 'Onion Seedlings',
        emoji: '🧅',
        type: 'Seeds & Saplings',
        priceRange: { min: 40, max: 80 },
        season: 'Oct-Dec',
        recommended: true,
        description: t('Ready-to-transplant onion seedlings','நடவுக்குத் தயாரான வெங்காய நாற்றுகள்','నాటడానికి సిద్ధమైన ఉల్లి నారు','रोपाई के लिए तैयार प्याज़ की पौध'),
        dosage: `60,000-80,000 ${t('seedlings/acre','நாற்றுகள்/ஏக்கர்','నారు మొక్కలు/ఎకరం','पौध/एकड़')}`,
        application: t('Direct transplanting','நேரடி நடவு','నేరుగా నాటడం','सीधी रोपाई'),
        benefits: [t('Early harvest','முன்கூட்டிய அறுவடை','త్వరగా కోత','जल्दी कटाई'), t('Time-saving','நேரச் சேமிப்பு','సమయం ఆదా','समय की बचत')],
        soilType: ['Well-drained'],
        crops: ['Onion'],
        localSuppliers: '9 suppliers nearby',
        contact: '☎️ 9876543217',
        rating: 4.6,
        reviews: 267
      }
    ]
  },
  {
    id: 3,
    category: 'Farm Equipment',
    icon: '🔧',
    categoryEmoji: '🔧',
    items: [
      {
        id: 9,
        name: 'Drip Irrigation System',
        emoji: '💧',
        type: 'Farm Equipment',
        priceRange: { min: 8000, max: 15000 },
        season: 'Year-round',
        recommended: true,
        description: t('Water-saving drip system for 1 acre','ஒரு ஏக்கருக்கான சொட்டு நீர்ப்பாசன அமைப்பு','ఒక ఎకరానికి నీటిని ఆదా చేసే బిందు సేద్య వ్యవస్థ','एक एकड़ के लिए पानी बचाने वाली ड्रिप प्रणाली'),
        dosage: t('1 complete setup/acre','ஏக்கருக்கு 1 முழு அமைப்பு','ఎకరానికి 1 పూర్తి వ్యవస్థ','प्रति एकड़ 1 पूरा सेट'),
        application: t('Installation','நிறுவுதல்','అమరిక','स्थापना'),
        benefits: [t('Water saving','நீர் சேமிப்பு','నీటి ఆదా','पानी की बचत'), t('Fertilizer saving','உரச் சேமிப்பு','ఎరువు ఆదా','उर्वरक की बचत'), t('Labor saving','உழைப்புச் சேமிப்பு','శ్రమ ఆదా','श्रम की बचत')],
        soilType: ['All types'],
        crops: ['All crops'],
        localSuppliers: '5 suppliers nearby',
        contact: '☎️ 9876543218',
        rating: 4.8,
        reviews: 456
      },
      {
        id: 10,
        name: 'Power Sprayer',
        emoji: '🚜',
        type: 'Farm Equipment',
        priceRange: { min: 3000, max: 6000 },
        season: 'Year-round',
        recommended: true,
        description: t('Portable battery-operated sprayer for pesticides','பேட்டரியில் இயங்கும் கையடக்க பூச்சிமருந்துத் தெளிப்பான்','బ్యాటరీతో నడిచే పోర్టబుల్ పురుగుమందు స్ప్రేయర్','बैटरी से चलने वाला पोर्टेबल कीटनाशक स्प्रेयर'),
        dosage: t('1 unit/farm','பண்ணைக்கு 1 கருவி','పొలానికి 1 పరికరం','प्रति खेत 1 उपकरण'),
        application: t('Pest/disease management','பூச்சி மற்றும் நோய் மேலாண்மை','చీడపీడల నిర్వహణ','कीट और रोग प्रबंधन'),
        benefits: [t('Easy operation','எளிய இயக்கம்','సులభ వినియోగం','आसान संचालन'), t('Uniform spray','சீரான தெளிப்பு','సమాన పిచికారీ','समान छिड़काव')],
        soilType: ['All types'],
        crops: ['All crops'],
        localSuppliers: '6 suppliers nearby',
        contact: '☎️ 9876543219',
        rating: 4.5,
        reviews: 289
      },
      {
        id: 11,
        name: 'Soil Testing Kit',
        emoji: '🧬',
        type: 'Farm Equipment',
        priceRange: { min: 2000, max: 4000 },
        season: 'Year-round',
        recommended: true,
        description: t('DIY soil testing for pH, NPK, organic matter','மண்ணின் pH, NPK, கரிமப் பொருள் சுய பரிசோதனை','నేలలో pH, NPK, సేంద్రియ పదార్థం స్వయంగా పరీక్షించండి','मिट्टी के pH, NPK और जैविक पदार्थ की स्वयं जाँच'),
        dosage: t('1 kit/farm','பண்ணைக்கு 1 தொகுப்பு','పొలానికి 1 కిట్','प्रति खेत 1 किट'),
        application: t('Soil analysis','மண் ஆய்வு','నేల విశ్లేషణ','मिट्टी का विश्लेषण'),
        benefits: [t('Precise fertilizer use','துல்லியமான உரப் பயன்பாடு','సరైన ఎరువు వినియోగం','सटीक उर्वरक उपयोग'), t('Cost savings','செலவு சேமிப்பு','ఖర్చు ఆదా','लागत में बचत')],
        soilType: ['All types'],
        crops: ['All crops'],
        localSuppliers: '4 suppliers nearby',
        contact: '☎️ 9876543220',
        rating: 4.7,
        reviews: 178
      },
      {
        id: 12,
        name: 'Weather Monitoring Station',
        emoji: '🌡️',
        type: 'Farm Equipment',
        priceRange: { min: 5000, max: 10000 },
        season: 'Year-round',
        recommended: false,
        description: t('IoT device for real-time weather & crop alerts','உடனடி வானிலை மற்றும் பயிர் எச்சரிக்கைகளுக்கான IoT சாதனம்','తక్షణ వాతావరణ, పంట హెచ్చరికలకు IoT పరికరం','तुरंत मौसम और फसल अलर्ट के लिए IoT उपकरण'),
        dosage: t('1 unit/farm','பண்ணைக்கு 1 கருவி','పొలానికి 1 పరికరం','प्रति खेत 1 उपकरण'),
        application: t('Monitoring','கண்காணிப்பு','పర్యవేక్షణ','निगरानी'),
        benefits: [t('Pest prediction','பூச்சி முன்னறிவிப்பு','పురుగుల అంచనా','कीट पूर्वानुमान'), t('Crop planning','பயிர்த் திட்டமிடல்','పంట ప్రణాళిక','फसल योजना'), t('Mobile alerts','கைபேசி எச்சரிக்கை','మొబైల్ హెచ్చరికలు','मोबाइल अलर्ट')],
        soilType: ['All types'],
        crops: ['All crops'],
        localSuppliers: '2 suppliers nearby',
        contact: '☎️ 9876543221',
        rating: 4.9,
        reviews: 312
      }
    ]
  }
]

function productName(item, t) {
  const translations = {
    1: ['நைட்ரஜன் உரம் (யூரியா)','నత్రజని ఎరువు (యూరియా)','नाइट्रोजन खाद (यूरिया)'],
    2: ['இயற்கை உரம்','సేంద్రియ కంపోస్ట్','जैविक कम्पोस्ट'],
    3: ['வேப்ப எண்ணெய் பூச்சிக்கொல்லி','వేప నూనె పురుగుమందు','नीम तेल कीटनाशक'],
    4: ['NPK உரம் (20:20:20)','NPK ఎరువు (20:20:20)','NPK उर्वरक (20:20:20)'],
    5: ['சான்றளிக்கப்பட்ட நெல் விதைகள் (IR-64)','ధృవీకరించిన వరి విత్తనాలు (IR-64)','प्रमाणित धान बीज (IR-64)'],
    6: ['தக்காளி F1 கலப்பின விதைகள்','టమాటా F1 హైబ్రిడ్ విత్తనాలు','टमाटर F1 संकर बीज'],
    7: ['மாங்கன்றுகள் (அல்போன்சா)','మామిడి మొక్కలు (అల్ఫోన్సో)','आम के पौधे (अल्फांसो)'],
    8: ['வெங்காய நாற்றுகள்','ఉల్లి నారు','प्याज़ की पौध'],
    9: ['சொட்டு நீர்ப்பாசனம்','బిందు సేద్య వ్యవస్థ','टपक सिंचाई प्रणाली'],
    10: ['விசைத் தெளிப்பான்','పవర్ స్ప్రేయర్','पावर स्प्रेयर'],
    11: ['மண் பரிசோதனைத் தொகுப்பு','నేల పరీక్ష కిట్','मिट्टी जाँच किट'],
    12: ['வானிலை கண்காணிப்பு நிலையம்','వాతావరణ పరిశీలన కేంద్రం','मौसम निगरानी केंद्र']
  }
  return t(item.name, ...(translations[item.id] || []))
}

function guideLabels(t) {
  return {
    All: t('All','அனைத்தும்','అన్నీ','सभी'),
    'All crops': t('All crops','அனைத்து பயிர்கள்','అన్ని పంటలు','सभी फ़सलें'),
    Rice: t('Rice','நெல்','వరి','धान'), Wheat: t('Wheat','கோதுமை','గోధుమ','गेहूँ'),
    Vegetables: t('Vegetables','காய்கறிகள்','కూరగాయలు','सब्ज़ियाँ'), Fruits: t('Fruits','பழங்கள்','పండ్లు','फल'),
    Pulses: t('Pulses','பயறு','పప్పులు','दालें'), Cotton: t('Cotton','பருத்தி','పత్తి','कपास'),
    Sugarcane: t('Sugarcane','கரும்பு','చెరకు','गन्ना'), Tomato: t('Tomato','தக்காளி','టమాటా','टमाटर'),
    Mango: t('Mango','மாம்பழம்','మామిడి','आम'), Onion: t('Onion','வெங்காயம்','ఉల్లి','प्याज़'),
    'Year-round': t('Year-round','ஆண்டு முழுவதும்','ఏడాది పొడవునా','साल भर'),
    Monsoon: t('Monsoon','மழைக்காலம்','వర్షాకాలం','मानसून'), Summer: t('Summer','கோடை','వేసవి','गर्मी'),
    'Oct-Dec': t('Oct–Dec','அக்–டிச','అక్టో–డిసెం','अक्टू–दिसं'), Winter: t('Winter','குளிர்காலம்','శీతాకాలం','सर्दी'),
    'Input Materials': t('Input Materials','வேளாண் இடுபொருட்கள்','వ్యవసాయ సామగ్రి','कृषि सामग्री'),
    'Seeds & Saplings': t('Seeds & Saplings','விதைகள் மற்றும் நாற்றுகள்','విత్తనాలు, మొక్కలు','बीज और पौधे'),
    'Farm Equipment': t('Farm Equipment','வேளாண் கருவிகள்','వ్యవసాయ పరికరాలు','कृषि उपकरण')
  }
}

class Plants extends Component {
  static contextType = FarmContext
  state = {
    searchInput: '',
    crop: 'All crops',
    sortBy: 'recommended',
    sortOrder: 'asc',
    selectedSeason: 'All',
    expandedSections: {
      0: true,
      1: false,
      2: false
    }
  }

  onClearFilters = () => this.setState({ searchInput: '', selectedSeason: 'All', crop: 'All crops', sortBy: 'recommended' })
  toggleSection = (index) => {
    this.setState(prevState => ({
      expandedSections: {
        ...prevState.expandedSections,
        [index]: !prevState.expandedSections[index]
      }
    }))
  }

  getFilteredItems = (enhancedData) => {
    const labels = guideLabels(this.context.t)
    let items = []
    enhancedData.forEach(category => {
      items = [...items, ...category.items]
    })

    items = items.filter(item => {
      const matchesSearch = item.name.toLowerCase().includes(this.state.searchInput.toLowerCase()) ||
                           productName(item, this.context.t).toLowerCase().includes(this.state.searchInput.toLowerCase()) ||
                           item.description.toLowerCase().includes(this.state.searchInput.toLowerCase()) ||
                           item.crops.some(c => [c, labels[c]].some(name => name.toLowerCase().includes(this.state.searchInput.toLowerCase())))
      const matchesSeason = this.state.selectedSeason === 'All' || item.season === this.state.selectedSeason
      const matchesCrop = this.state.crop === 'All crops' || item.crops.includes(this.state.crop) || item.crops.includes('All crops')
      return matchesSearch && matchesSeason && matchesCrop
    })

    return items.sort((a, b) => {
      if (this.state.sortBy === 'recommended') {
        return b.recommended - a.recommended
      } else if (this.state.sortBy === 'rating') {
        return b.rating - a.rating
      } else if (this.state.sortBy === 'price') {
        return this.state.sortOrder === 'asc' ? a.priceRange.min - b.priceRange.min : b.priceRange.max - a.priceRange.max
      }
      return 0
    })
  }

  renderProductCard = (item) => {
    const { t } = this.context
    const labels = guideLabels(t)

    return (
      <div key={item.id} className='enhanced-product-card'>
        {item.recommended && <div className='recommended-badge'>{t('Featured','சிறப்பு','ప్రత్యేకం','विशेष')}</div>}
        
        <div className='product-header-enhanced'>
          <span className='product-emoji-large'>{item.emoji}</span>
          <div className='product-info-header'>
            <h3 className='product-name'>{productName(item, t)}</h3>
            <div className='product-rating'>
              {'⭐'.repeat(Math.floor(item.rating))} <span className='rating-text'>({item.reviews} {t('reviews','மதிப்புரைகள்','సమీక్షలు','समीक्षाएँ')})</span>
            </div>
          </div>
        </div>

        <p className='product-description'>{item.description}</p>

        <div className='product-details-grid'>
          <div className='detail-item'>
            <span className='detail-label'>{t('Dosage','அளவு','మోతాదు','मात्रा')}</span>
            <span className='detail-value'>{item.dosage}</span>
          </div>
          <div className='detail-item'>
            <span className='detail-label'>{t('Application','பயன்பாடு','వినియోగం','उपयोग')}</span>
            <span className='detail-value'>{item.application}</span>
          </div>
          <div className='detail-item'>
            <span className='detail-label'>{t('Season','பருவம்','కాలం','मौसम')}</span>
            <span className='detail-value'>{labels[item.season]}</span>
          </div>
          <div className='detail-item'>
            <span className='detail-label'>{t('Crops','பயிர்கள்','పంటలు','फ़सलें')}</span>
            <span className='detail-value'>{item.crops.map(c => labels[c]).join(', ')}</span>
          </div>
        </div>

        <div className='product-benefits'>
          <p className='benefits-title'>{t('Key benefits','நன்மைகள்','ప్రయోజనాలు','मुख्य लाभ')}</p>
          <div className='benefits-tags'>
            {item.benefits.map((benefit, idx) => (
              <span key={idx} className='benefit-tag-enhanced'>{benefit}</span>
            ))}
          </div>
        </div>

        <div className='product-price-section'>
          <div className='price-info'>
            <span className='price-label'>{t('Example price range','மாதிரி விலை','నమూనా ధర','उदाहरण मूल्य सीमा')}</span>
            <span className='price-range'>₹{item.priceRange.min} - ₹{item.priceRange.max}</span>
          </div>
        </div>

      </div>
    )
  }

  render() {
    const { t } = this.context
    const enhancedData = supplies(t)
    const filteredItems = this.getFilteredItems(enhancedData)
    const labels = guideLabels(t)
    const crops = new Set(enhancedData.flatMap(group => group.items.flatMap(item => item.crops)))
    const countLabel = t('Products','பொருட்கள்','ఉత్పత్తులు','उत्पाद')
    const seasons = ['All', 'Year-round', 'Monsoon', 'Summer', 'Oct-Dec', 'Winter']

    return (
      <div className='enhanced-plants-container'>
        {/* HEADER */}
        <header className='header'>
          <VoiceSearch label={t('Search products','பொருட்களைத் தேடு','ఉత్పత్తులు వెతకండి','उत्पाद खोजें')} value={this.state.searchInput}
            suggestions={matchingNames(filteredItems.map(item => productName(item, t)), this.state.searchInput)}
            onChange={value => this.setState({searchInput: value})} />
        </header>

        {/* FILTERS */}
        <div className='enhanced-filter-bar'>
          <label className="filter-group">
            {t('My crop','என் பயிர்','నా పంట','मेरी फ़सल')}
            <select className="sort-select" value={this.state.crop} onChange={event => this.setState({
              crop: event.target.value, expandedSections: { 0: true, 1: true, 2: true }
            })}>
              {['All crops', ...Array.from(crops).filter(c => c !== 'All crops')].map(c => <option key={c} value={c}>{labels[c]}</option>)}
            </select>
          </label>
          <div className='filter-group'>
            <span className='filter-label'><FaFilter /> {t('Season','பருவம்','కాలం','मौसम')}</span>
            <div className='filter-buttonss'>
              {seasons.map(season => (
                <button
                  key={season}
                  className={`filter-btn ${this.state.selectedSeason === season ? 'active' : ''}`}
                  onClick={() => this.setState({ selectedSeason: season })}
                >
                  {labels[season]}
                </button>
              ))}
            </div>
          </div>

          <div className='filter-group'>
            <span className='filter-label'>{t('Sort by','வரிசை','క్రమం','क्रम')}</span>
            <select 
              className='sort-select'
              aria-label={t('Sort products','பொருட்களை வரிசைப்படுத்து','ఉత్పత్తుల క్రమం','उत्पाद क्रम')}
              value={this.state.sortBy}
              onChange={(e) => this.setState({ sortBy: e.target.value })}
            >
              <option value='recommended'>{t('Featured','சிறப்பு','ప్రత్యేకం','विशेष')}</option>
              <option value='rating'>{t('Highest rated','அதிக மதிப்பீடு','అధిక రేటింగ్','उच्च रेटिंग')}</option>
              <option value='price'>{t('Lowest price first','குறைந்த விலை முதல்','తక్కువ ధర మొదట','कम कीमत पहले')}</option>
            </select>
          </div>

          <button className='clear-filters-btn' onClick={this.onClearFilters}>
            <FaRedo /> {t('Reset','மீட்டமை','రీసెట్','रीसेट')}
          </button>
        </div>

        {/* RESULTS INFO */}
        <div className='results-info'>
          <p role="status">{countLabel}: <strong>{filteredItems.length}</strong> · {t('Examples only. Check the product label.', 'மாதிரி மட்டும். லேபிளைப் பார்க்கவும்.', 'నమూనాలు మాత్రమే. లేబుల్ చూడండి.', 'केवल उदाहरण। उत्पाद का लेबल देखें।')}</p>
        </div>

        {/* PRODUCTS BY CATEGORY */}
        <div className='products-container'>
          {enhancedData.map((category, idx) => {
            const categoryItems = filteredItems.filter(item => category.items.includes(item))
            if (!categoryItems.length) return null
            return (
              <div key={idx} className='category-section'>
                <button 
                  className='category-toggle-btn'
                  aria-expanded={Boolean(this.state.expandedSections[idx])}
                  onClick={() => this.toggleSection(idx)}
                >
                  <span className='category-icon'>{category.icon}</span>
                  <div className='category-text'>
                    <h2>{labels[category.category]}</h2>
                    <p>{countLabel}: {categoryItems.length}</p>
                  </div>
                  <span className='toggle-icon'>{this.state.expandedSections[idx] ? '▼' : '▶'}</span>
                </button>

                {this.state.expandedSections[idx] && (
                  <div className='products-grid'>
                    {categoryItems.map(item => this.renderProductCard(item))}
                  </div>
                )}
              </div>
            )
          })}
        </div>

        {filteredItems.length === 0 && (
          <div className='no-results-message'>
            <p>{t('No products found. Try another filter.', 'வேறு வடிகட்டியை முயலவும்.', 'మరో ఫిల్టర్ ప్రయత్నించండి.', 'उत्पाद नहीं मिले। फ़िल्टर बदलें।')}</p>
          </div>
        )}

      </div>
    )
  }
}

export default Plants