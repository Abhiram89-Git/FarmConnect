import './index.css'
import { Component } from 'react'
import { FarmContext, VoiceSearch } from '../../Farm'
import { locationLabel } from '../../placeNames'
import { FaFilter, FaRedo, FaMapMarkerAlt } from 'react-icons/fa'

// Enhanced Crops Data
export const cropGuide = t => [
  {
    id: 1,
    name: 'Rice',
    names: ['நெல்', 'వరి', 'धान'],
    emoji: '🍚',
    type: 'Cereal',
    category: 'Kharif (Monsoon)',
    description: t('Staple food crop with high yield potential','அதிக மகசூல் தரக்கூடிய முக்கிய உணவுப் பயிர்','అధిక దిగుబడి సాధ్యమైన ప్రధాన ఆహార పంట','अधिक उपज की संभावना वाली मुख्य खाद्य फसल'),
    varieties: ['Basmati', 'IR-64', 'Sona Masuri'],
    season: t('Jun-Oct','ஜூன்–அக்டோபர்','జూన్–అక్టోబర్','जून–अक्टूबर'),
    waterRequired: '1000-2000mm',
    soilType: ['Clay', 'Loamy'],
    cycleDays: '120-150',
    avgYield: '50-60',
    marketPrice: '₹2000-3000',
    suitableDist: 'Tamil Nadu, Andhra Pradesh, Telangana',
    suppliers: '18 suppliers',
    contact: '9876543230',
    rating: 4.6,
    reviews: 234,
    recommended: true,
    tips: t('Ensure puddled fields and proper water management','வயலை சேறாக்கி நீரை முறையாக நிர்வகிக்கவும்','పొలం దమ్ము చేసి నీటిని సరిగ్గా నిర్వహించండి','खेत में पडलिंग करें और पानी का सही प्रबंधन करें'),
    healthBenefits: t('Rich in carbohydrates for energy','ஆற்றல் தரும் மாவுச்சத்து நிறைந்தது','శక్తినిచ్చే పిండి పదార్థాలు అధికం','ऊर्जा देने वाले कार्बोहाइड्रेट से भरपूर'),
    exportPotential: 'High'
  },
  {
    id: 2,
    name: 'Cotton',
    names: ['பருத்தி', 'పత్తి', 'कपास'],
    emoji: '🌾',
    type: 'Cash Crop',
    category: 'Kharif',
    description: t('Premium cash crop with market demand','சந்தையில் தேவை உள்ள பணப்பயிர்','మార్కెట్‌లో డిమాండ్ ఉన్న వాణిజ్య పంట','बाज़ार में माँग वाली नकदी फसल'),
    varieties: ['Bt Cotton', 'MCU 5', 'H-777'],
    season: t('May-Dec','மே–டிசம்பர்','మే–డిసెంబర్','मई–दिसंबर'),
    waterRequired: '600-900mm',
    soilType: ['Black Soil', 'Sandy Loam'],
    cycleDays: '160-180',
    avgYield: '15-20',
    marketPrice: '₹5000-7000',
    suitableDist: 'Andhra Pradesh, Karnataka, Telangana',
    suppliers: '12 suppliers',
    contact: '9876543231',
    rating: 4.4,
    reviews: 189,
    recommended: true,
    tips: t('Monitor pest attacks, especially bollworm','குறிப்பாக காய்ப்புழு தாக்கத்தைக் கண்காணிக்கவும்','ముఖ్యంగా కాయతొలుచు పురుగులను గమనించండి','खासकर सुंडी के हमले पर नज़र रखें'),
    healthBenefits: t('Textile & industrial use','நெசவு மற்றும் தொழில்துறை பயன்பாடு','వస్త్ర, పారిశ్రామిక వినియోగం','वस्त्र और औद्योगिक उपयोग'),
    exportPotential: 'Very High'
  },
  {
    id: 3,
    name: 'Chilli',
    names: ['மிளகாய்', 'మిరప', 'मिर्च'],
    emoji: '🌶️',
    type: 'Cash Crop',
    category: 'Rabi (Winter)',
    description: t('High-value spice crop with global demand','உலகளவில் தேவை உள்ள உயர்மதிப்பு மசாலாப் பயிர்','ప్రపంచవ్యాప్తంగా గిరాకీ ఉన్న విలువైన సుగంధ పంట','दुनिया भर में माँग वाली महँगी मसाला फसल'),
    varieties: ['Guntur 561', 'Byadagi', 'LCA 334'],
    season: t('Aug-Mar','ஆகஸ்ட்–மார்ச்','ఆగస్టు–మార్చి','अगस्त–मार्च'),
    waterRequired: '400-600mm',
    soilType: ['Well-drained', 'Fertile Loam'],
    cycleDays: '150-180',
    avgYield: '8-12',
    marketPrice: '₹10000-15000',
    suitableDist: 'Andhra Pradesh, Karnataka',
    suppliers: '15 suppliers',
    contact: '9876543232',
    rating: 4.7,
    reviews: 267,
    recommended: true,
    tips: t('Drip irrigation recommended for better yield','அதிக மகசூலுக்கு சொட்டு நீர்ப்பாசனம் பரிந்துரைக்கப்படுகிறது','మంచి దిగుబడికి బిందు సేద్యం సూచించబడింది','बेहतर उपज के लिए ड्रिप सिंचाई की सलाह है'),
    healthBenefits: t('Vitamin C and antioxidants','வைட்டமின் C மற்றும் ஆக்சிஜனேற்ற எதிர்ப்பிகள்','విటమిన్ C, యాంటీఆక్సిడెంట్లు','विटामिन C और एंटीऑक्सीडेंट'),
    exportPotential: 'Very High'
  },
  {
    id: 4,
    name: 'Barley',
    names: ['பார்லி', 'బార్లీ', 'जौ'],
    emoji: '🌾',
    type: 'Cereal',
    category: 'Rabi',
    description: t('Winter cereal with protein richness','புரதம் நிறைந்த குளிர்காலத் தானியம்','ప్రోటీన్ అధికంగా ఉండే శీతాకాల ధాన్యం','प्रोटीन से भरपूर सर्दियों का अनाज'),
    varieties: ['RD-2552', 'K-125', 'Jyoti'],
    season: t('Oct-Mar','அக்டோபர்–மார்ச்','అక్టోబర్–మార్చి','अक्टूबर–मार्च'),
    waterRequired: '400-500mm',
    soilType: ['All types', 'Loamy Soil'],
    cycleDays: '125-135',
    avgYield: '35-45',
    marketPrice: '₹1800-2200',
    suitableDist: 'Madhya Pradesh, Rajasthan',
    suppliers: '10 suppliers',
    contact: '9876543233',
    rating: 4.3,
    reviews: 156,
    recommended: false,
    tips: t('Protect from frost during flowering','பூக்கும் போது உறைபனியிலிருந்து பாதுகாக்கவும்','పూత దశలో మంచు నుంచి కాపాడండి','फूल आने पर पाले से बचाएँ'),
    healthBenefits: t('Protein and minerals','புரதம் மற்றும் தாதுக்கள்','మాంసకృత్తులు, ఖనిజాలు','प्रोटीन और खनिज'),
    exportPotential: 'Medium'
  },
  {
    id: 5,
    name: 'Millets',
    names: ['சிறுதானியங்கள்', 'చిరుధాన్యాలు', 'मोटे अनाज'],
    emoji: '🌰',
    type: 'Millets',
    category: 'Kharif',
    description: t('Nutritious crop, climate-resilient','பருவநிலை மாற்றத்தைத் தாங்கும் சத்தான பயிர்','వాతావరణ మార్పులను తట్టుకునే పోషక పంట','मौसम के बदलाव सहने वाली पौष्टिक फसल'),
    varieties: [t('Pearl Millet','கம்பு','సజ్జ','बाजरा'), t('Finger Millet','கேழ்வரகு','రాగి','रागी'), t('Sorghum','சோளம்','జొన్న','ज्वार')],
    season: t('Jun-Sep','ஜூன்–செப்டம்பர்','జూన్–సెప్టెంబర్','जून–सितंबर'),
    waterRequired: '300-400mm',
    soilType: ['Sandy', 'All types'],
    cycleDays: '70-100',
    avgYield: '10-15',
    marketPrice: '₹2500-3500',
    suitableDist: t('All regions (drought-prone areas)','அனைத்துப் பகுதிகள் (வறட்சிப் பகுதிகள்)','అన్ని ప్రాంతాలు (కరవు ప్రాంతాలు)','सभी क्षेत्र (सूखा प्रभावित इलाके)'),
    suppliers: '8 suppliers',
    contact: '9876543234',
    rating: 4.5,
    reviews: 198,
    recommended: true,
    tips: t('Drought-tolerant, minimal water requirement','வறட்சியைத் தாங்கும், குறைந்த நீர் போதும்','కరువును తట్టుకుంటుంది, తక్కువ నీరు చాలు','सूखा सहन करती है, कम पानी चाहिए'),
    healthBenefits: t('Gluten-free, high fiber, energy rich','குளூட்டன் இல்லாதது, நார்ச்சத்து மற்றும் ஆற்றல் அதிகம்','గ్లూటెన్ రహితం, పీచు, శక్తి అధికం','ग्लूटेन रहित, रेशे और ऊर्जा से भरपूर'),
    exportPotential: 'High'
  },
  {
    id: 6,
    name: 'Soybean',
    names: ['சோயாபீன்', 'సోయాబీన్', 'सोयाबीन'],
    emoji: '🫘',
    type: 'Oilseed',
    category: 'Kharif',
    description: t('Protein-rich oilseed crop','புரதம் நிறைந்த எண்ணெய் வித்துப் பயிர்','ప్రోటీన్ అధికంగా ఉండే నూనెగింజల పంట','प्रोटीन से भरपूर तिलहन फसल'),
    varieties: ['JS-20-29', 'MACS 1407', 'Indira Soybean'],
    season: t('Jun-Oct','ஜூன்–அக்டோபர்','జూన్–అక్టోబర్','जून–अक्टूबर'),
    waterRequired: '600-700mm',
    soilType: ['Fertile Loam', 'Clay Loam'],
    cycleDays: '95-120',
    avgYield: '15-20',
    marketPrice: '₹5000-6500',
    suitableDist: 'Maharashtra, Madhya Pradesh',
    suppliers: '14 suppliers',
    contact: '9876543235',
    rating: 4.6,
    reviews: 223,
    recommended: true,
    tips: t('Rotate crops and monitor pests','பயிர் சுழற்சி செய்து பூச்சிகளைக் கண்காணிக்கவும்','పంట మార్పిడి చేసి పురుగులను గమనించండి','फसल चक्र अपनाएँ और कीटों पर नज़र रखें'),
    healthBenefits: t('High protein, omega fatty acids','அதிக புரதம், ஒமேகா கொழுப்பு அமிலங்கள்','ప్రోటీన్, ఒమేగా కొవ్వు ఆమ్లాలు','प्रोटीन और ओमेगा फैटी एसिड'),
    exportPotential: 'Very High'
  },
  {
    id: 7,
    name: 'Maize',
    names: ['மக்காச்சோளம்', 'మొక్కజొన్న', 'मक्का'],
    emoji: '🌽',
    type: 'Cereal',
    category: 'Kharif/Rabi',
    description: t('Versatile crop for food & feed','உணவு மற்றும் தீவனத்திற்கான பயிர்','ఆహారం, పశుగ్రాసానికి ఉపయోగపడే పంట','भोजन और चारे के लिए उपयोगी फसल'),
    varieties: ['Rajendra Composite-2', 'PM-6', 'NK-40'],
    season: t('Apr-Aug / Oct-Jan','ஏப்ரல்–ஆகஸ்ட் / அக்டோபர்–ஜனவரி','ఏప్రిల్–ఆగస్టు / అక్టోబర్–జనవరి','अप्रैल–अगस्त / अक्टूबर–जनवरी'),
    waterRequired: '500-750mm',
    soilType: ['Well-drained', 'Loamy'],
    cycleDays: '80-120',
    avgYield: '40-60',
    marketPrice: '₹1800-2400',
    suitableDist: t('Pan India','இந்தியா முழுவதும்','భారతదేశమంతటా','पूरे भारत में'),
    suppliers: '16 suppliers',
    contact: '9876543236',
    rating: 4.7,
    reviews: 289,
    recommended: true,
    tips: t('Hybrid varieties recommended for higher yields','அதிக மகசூலுக்கு கலப்பின ரகங்கள் பரிந்துரைக்கப்படுகின்றன','అధిక దిగుబడికి సంకర రకాలను పరిశీలించండి','अधिक उपज के लिए संकर किस्मों की सलाह है'),
    healthBenefits: t('Carbs, B vitamins, antioxidants','மாவுச்சத்து, B வைட்டமின்கள், ஆக்சிஜனேற்ற எதிர்ப்பிகள்','పిండి పదార్థాలు, B విటమిన్లు, యాంటీఆక్సిడెంట్లు','कार्बोहाइड्रेट, B विटामिन, एंटीऑक्सीडेंट'),
    exportPotential: 'High'
  },
  {
    id: 8,
    name: 'Sugarcane',
    names: ['கரும்பு', 'చెరకు', 'गन्ना'],
    emoji: '🎋',
    type: 'Cash Crop',
    category: 'Year-round',
    description: t('Long-duration sugar crop','நீண்டகால சர்க்கரைப் பயிர்','దీర్ఘకాలిక చక్కెర పంట','लंबी अवधि की चीनी वाली फसल'),
    varieties: ['Co-86032', 'Co-94008', 'CoJ-64'],
    season: t('Dec-Nov (12 months)','டிசம்பர்–நவம்பர் (12 மாதங்கள்)','డిసెంబర్–నవంబర్ (12 నెలలు)','दिसंबर–नवंबर (12 महीने)'),
    waterRequired: '1200-1500mm',
    soilType: ['Fertile Black', 'Well-drained'],
    cycleDays: '365-375',
    avgYield: '50-70',
    yieldUnit: t('tonnes/acre','டன்/ஏக்கர்','టన్నులు/ఎకరం','टन/एकड़'),
    marketPrice: '₹2500-3500',
    suitableDist: 'Uttar Pradesh, Maharashtra',
    suppliers: '11 suppliers',
    contact: '9876543237',
    rating: 4.5,
    reviews: 245,
    recommended: false,
    tips: t('Heavy feeder, requires frequent irrigation','அதிக சத்தும் அடிக்கடி நீர்ப்பாசனமும் தேவை','ఎక్కువ పోషకాలు, తరచూ నీటి పారుదల అవసరం','अधिक पोषण और नियमित सिंचाई ज़रूरी है'),
    healthBenefits: t('Sugar production, jaggery making','சர்க்கரை மற்றும் வெல்லம் தயாரித்தல்','చక్కెర, బెల్లం తయారీ','चीनी और गुड़ का उत्पादन'),
    exportPotential: 'Medium'
  }
]

export function cropSuggestions(value, t) {
  const query = value.trim().toLowerCase()
  if (!query) return []
  return cropGuide(t).filter(crop => [crop.name, ...crop.names].some(name => name.toLowerCase().includes(query)))
    .map(crop => ({ label: t(crop.name, ...crop.names) }))
}

export function soilName(soil, t) {
  return {
    Clay: t('Clay','களிமண்','బంకమట్టి','चिकनी मिट्टी'),
    Loamy: t('Loamy','வண்டல் கலந்த மண்','లోమీ నేల','दोमट'),
    'Black Soil': t('Black Soil','கரிசல் மண்','నల్ల నేల','काली मिट्टी'),
    'Sandy Loam': t('Sandy Loam','மணல் கலந்த இருமண்','ఇసుక దోమట నేల','बलुई दोमट'),
    'Well-drained': t('Well-drained','நல்ல வடிகால்','నీరు నిలవని నేల','अच्छी जल निकासी'),
    'Fertile Loam': t('Fertile Loam','வளமான இருமண்','సారవంతమైన దోమట నేల','उपजाऊ दोमट'),
    'All types': t('All types','அனைத்து மண் வகைகளும்','అన్ని నేలలు','सभी प्रकार'),
    'Loamy Soil': t('Loamy Soil','இருமண்','దోమట నేల','दोमट मिट्टी'),
    Sandy: t('Sandy','மணற்பாங்கான மண்','ఇసుక నేల','रेतीली मिट्टी'),
    'Clay Loam': t('Clay Loam','களிமண் கலந்த இருமண்','బంక దోమట నేల','चिकनी दोमट'),
    'Fertile Black': t('Fertile Black','வளமான கரிசல் மண்','సారవంతమైన నల్ల నేల','उपजाऊ काली मिट्टी')
  }[soil]
}

function cropType(type, t) {
  return {
    All: t('All','அனைத்தும்','అన్నీ','सभी'),
    Cereal: t('Cereal','தானியம்','ధాన్యం','अनाज'),
    'Cash Crop': t('Cash Crop','பணப் பயிர்','వాణిజ్య పంట','नकदी फ़सल'),
    Millets: t('Millets','சிறுதானியங்கள்','చిరుధాన్యాలు','मोटे अनाज'),
    Oilseed: t('Oilseed','எண்ணெய் வித்து','నూనె గింజలు','तिलहन')
  }[type]
}

class EnhancedCrops extends Component {
  static contextType = FarmContext
  state = {
    searchInput: this.props.initialQuery || '',
    selectedCategory: 'All',
    sortBy: 'recommended'
  }

  onFilterChange = (category) => {
    this.setState({ selectedCategory: category, searchInput: '' })
  }

  onClearFilters = () => {
    this.setState({ selectedCategory: 'All', searchInput: '', sortBy: 'recommended' })
  }

  getFilteredCrops = (enhancedCropsList) => {
    const query = this.state.searchInput.trim().toLowerCase()
    let crops = enhancedCropsList.filter(crop => {
      const matchesSearch = [crop.name, crop.type, cropType(crop.type, this.context.t), ...crop.names].some(name => name.toLowerCase().includes(query))
      const matchesCategory = this.state.selectedCategory === 'All' || crop.type === this.state.selectedCategory
      return matchesSearch && matchesCategory
    })

    return crops.sort((a, b) => {
      if (this.state.sortBy === 'recommended') {
        return b.recommended - a.recommended
      } else if (this.state.sortBy === 'rating') {
        return b.rating - a.rating
      } else if (this.state.sortBy === 'yield') {
        return parseInt(b.avgYield) - parseInt(a.avgYield)
      }
      return 0
    })
  }

  renderCropCard = (crop) => {
    const { t } = this.context

    return (
      <div key={crop.id} className='crop-card-enhanced'>
        {crop.recommended && <div className='crop-recommended-badge'>{t('Featured','சிறப்பு','ప్రత్యేకం','विशेष')}</div>}

        <div className='crop-card-header'>
          <span className='crop-emoji-large'>{crop.emoji}</span>
          <div className='crop-header-info'>
            <h3 className='crop-name'>{t(crop.name, ...crop.names)}</h3>
            <p className='crop-type-badge'>{cropType(crop.type, t)}</p>
            <div className='crop-rating'>
              {'⭐'.repeat(Math.floor(crop.rating))}
              <span className='rating-count'>({crop.reviews})</span>
            </div>
          </div>
        </div>

        <p className='crop-description'>{crop.description}</p>

        <div className='crop-specs-grid'>
          <div className='crop-spec-item'>
            <span className='spec-emoji'>🌾</span>
            <span className='spec-label'>{t('Season','பருவம்','కాలం','मौसम')}</span>
            <span className='spec-value'>{crop.season}</span>
          </div>
          <div className='crop-spec-item'>
            <span className='spec-emoji'>💧</span>
            <span className='spec-label'>{t('Water need','நீர்த் தேவை','నీటి అవసరం','पानी की ज़रूरत')}</span>
            <span className='spec-value'>{crop.waterRequired}</span>
          </div>
          <div className='crop-spec-item'>
            <span className='spec-emoji'>📏</span>
            <span className='spec-label'>{t('Cycle','காலம்','వ్యవధి','अवधि')}</span>
            <span className='spec-value'>{crop.cycleDays}</span>
          </div>
          <div className='crop-spec-item'>
            <span className='spec-emoji'>📈</span>
            <span className='spec-label'>{t('Average yield','சராசரி மகசூல்','సగటు దిగుబడి','औसत उपज')}</span>
            <span className='spec-value'>{crop.avgYield} {crop.yieldUnit || t('quintals/acre','குவிண்டால்/ஏக்கர்','క్వింటాళ్లు/ఎకరం','क्विंटल/एकड़')}</span>
          </div>
        </div>

        <div className='crop-varieties'>
          <span className='varieties-label'>{t('Varieties','ரகங்கள்','రకాలు','किस्में')}</span>
          <div className='varieties-list'>
            {crop.varieties.map((v, idx) => (
              <span key={idx} className='variety-tag'>{v}</span>
            ))}
          </div>
        </div>

        <div className='crop-soil-info'>
          <span className='soil-label'>{t('Suitable soil','ஏற்ற மண்','అనువైన నేల','उपयुक्त मिट्टी')}</span>
          <div className='soil-list'>
            {crop.soilType.map((soil, idx) => (
              <span key={idx} className='soil-badge'>{soilName(soil, t)}</span>
            ))}
          </div>
        </div>

        <div className='crop-benefits'>
          <span className='benefits-label'>{t('Benefits','நன்மைகள்','ప్రయోజనాలు','लाभ')}</span>
          <p className='benefits-text'>{crop.healthBenefits}</p>
        </div>

        <div className='crop-price-info'>
          <div className='price-item'>
            <span className='price-label'>{t('Example price', 'மாதிரி விலை', 'నమూనా ధర', 'उदाहरण मूल्य')}</span>
            <span className='price-display'>{crop.marketPrice}/{t('quintal','குவிண்டால்','క్వింటాల్','क्विंटल')}</span>
          </div>
          <div className='export-badge' style={{ borderLeft: `4px solid ${crop.exportPotential === 'Very High' ? '#10b981' : '#f59e0b'}` }}>
            <span className='export-label'>{t('Export','ஏற்றுமதி','ఎగుమతి','निर्यात')}</span>
            <span className='export-value'>{{
              High: t('High','அதிகம்','అధికం','अधिक'),
              'Very High': t('Very High','மிக அதிகம்','చాలా అధికం','बहुत अधिक'),
              Medium: t('Medium','மிதமானது','మధ్యస్థం','मध्यम')
            }[crop.exportPotential]}</span>
          </div>
        </div>

        <div className='crop-tips'>
          <span className='tips-label'>{t('Tips','குறிப்புகள்','చిట్కాలు','सुझाव')}</span>
          <p className='tips-text'>{crop.tips}</p>
        </div>

        <div className='crop-contact'>
          <div className='contact-item'>
            <FaMapMarkerAlt /> {locationLabel(crop.suitableDist, t)}
          </div>
        </div>
      </div>
    )
  }

  render() {
    const { t } = this.context
    const { searchInput, selectedCategory, sortBy } = this.state
    const enhancedCropsList = cropGuide(t)
    const filteredCrops = this.getFilteredCrops(enhancedCropsList)
    const categories = ['All', ...new Set(enhancedCropsList.map(crop => crop.type))]

    return (
      <div className='enhanced-crops-container'>
        {/* HEADER */}
        <header className='header'>
          <VoiceSearch label={t('Search crops','பயிர் தேடல்','పంటలు వెతకండి','फ़सल खोजें')} value={searchInput} suggestions={cropSuggestions(searchInput, t)} onChange={value => this.setState({searchInput: value})} />
        </header>

        {/* FILTER BAR */}
        <div className='crops-filter-bar'>
          <div className='filter-section'>
            <span className='filter-label-text'><FaFilter /> {t('Crop type','பயிர் வகை','పంట రకం','फ़सल का प्रकार')}</span>
            <div className='filter-buttons-container'>
              {categories.map(category => (
                <button
                  key={category}
                  className={`crop-filter-btn ${selectedCategory === category ? 'active' : ''}`}
                  onClick={() => this.onFilterChange(category)}
                >
                  {cropType(category, t)}
                </button>
              ))}
            </div>
          </div>

          <div className='sort-section'>
            <select
              className='crop-sort-select'
              aria-label={t('Sort crops','பயிர்களை வரிசைப்படுத்து','పంటల క్రమం','फ़सल क्रम')}
              value={sortBy}
              onChange={(e) => this.setState({ sortBy: e.target.value })}
            >
              <option value='recommended'>{t('Featured','சிறப்பு','ప్రత్యేకం','विशेष')}</option>
              <option value='rating'>{t('Highest rated','அதிக மதிப்பீடு','అధిక రేటింగ్','उच्च रेटिंग')}</option>
              <option value='yield'>{t('Best yield','அதிக மகசூல்','అధిక దిగుబడి','अधिक उपज')}</option>
            </select>
            <button className='crop-clear-btn' onClick={this.onClearFilters}>
              <FaRedo /> {t('Reset','மீட்டமை','రీసెట్','रीसेट')}
            </button>
          </div>
        </div>

        {/* RESULTS INFO */}
        <div className='crops-results-info'>
          <p role="status">{t('Crops','பயிர்கள்','పంటలు','फ़सलें')}: <strong>{filteredCrops.length}</strong></p>
        </div>

        {/* CROPS GRID */}
        <div className='crops-main-container'>
          {filteredCrops.length > 0 ? (
            <div className='crops-grid'>
              {filteredCrops.map(crop => this.renderCropCard(crop))}
            </div>
          ) : (
            <div className='crops-no-results'>
              <p>{t('No crops found. Change your filters.', 'பயிர்கள் இல்லை. வடிகட்டியை மாற்றவும்.', 'పంటలు లేవు. ఫిల్టర్లు మార్చండి.', 'फ़सल नहीं मिली। फ़िल्टर बदलें।')}</p>
            </div>
          )}
        </div>

      </div>
    )
  }
}

export default EnhancedCrops