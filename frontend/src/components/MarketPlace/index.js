import { useEffect, useId, useRef, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { MapPin, Plus, RefreshCw, Smartphone, Tractor, Wheat } from 'lucide-react'
import { useFarm, api, matchingNames, VoiceSearch, PhoneRequired } from '../../Farm'
import { placeName } from '../../placeNames'
import { BrowseFilters, Call, Failure, Results, rupees, useAction, useResults } from './shared'
import { Prices } from '../Home/Services'
import BuyerBoard from './BuyerBoard'
import SellingAdvisor from './SellingAdvisor'
import { MachineryLink } from '../Home/LocalServices'
import ShareOffer from '../ShareOffer'
import MachineImage from '../Tools/MachineImage'
import PhotoPicker from '../../PhotoPicker'
import { cropNames, CropPicture, CropPicker } from './CropPicker'
import useUnsavedChanges from '../../useUnsavedChanges'
import useListingDraft from '../../useListingDraft'
import useFormSteps from '../../useFormSteps'

export function LocationFields({ required = false, state, district, onState, onDistrict }) {
  const { t, areas } = useFarm()
  const id = useId()
  const districts = areas.filter(place => place.state.toLowerCase() === state.trim().toLowerCase())
  return <>
    <label>{t('State', 'மாநிலம்', 'రాష్ట్రం', 'राज्य')}
      <input required={required} name="state" list={`${id}-states`} value={state} onChange={e => onState(e.target.value)} maxLength={80}
        placeholder={required ? t('Type your state','மாநிலத்தை உள்ளிடவும்','రాష్ట్రం నమోదు చేయండి','राज्य लिखें') : t('All states','அனைத்து மாநிலங்கள்','అన్ని రాష్ట్రాలు','सभी राज्य')} />
    </label>
    <datalist id={`${id}-states`}>{[...new Set(areas.map(place => place.state))].map(name => <option key={name} value={name}>{placeName(name, t)}</option>)}</datalist>
    <label>{t('District', 'மாவட்டம்', 'జిల్లా', 'ज़िला')}
      <input required={required} name="district" list={`${id}-districts`} value={district} onChange={e => onDistrict(e.target.value)} maxLength={80}
        placeholder={required ? t('Type your district','மாவட்டத்தை உள்ளிடவும்','జిల్లా నమోదు చేయండి','ज़िला लिखें') : t('All districts','அனைத்து மாவட்டங்கள்','అన్ని జిల్లాలు','सभी ज़िले')} />
    </label>
    <datalist id={`${id}-districts`}>{districts.map(place => <option key={place.district} value={place.district}>{placeName(place.district, t)}</option>)}</datalist>
  </>
}

function ListingForm({ kind, machines, onAdded, onDirtyChange, onDiscard, selectedCrop, tool, unit }) {
  const { t, user, setUser } = useFarm()
  const form = useRef(null)
  useEffect(() => {
    form.current.focus({ preventScroll: true })
    form.current.scrollIntoView?.({ block: 'start', behavior: 'instant' })
  }, [])
  const registering = kind === 'equipment' && !user.operatorRegisteredAt
  const [consent, setConsent] = useState(false)
  const [defaults] = useState(() => ({
    crop: selectedCrop || '', title: '', description: '', state: user.state || '', district: user.district || '',
    price: '', quantity: '', unit: 'kg', machine: tool || '', rateUnit: unit || 'acre'
  }))
  const draft = useListingDraft(user.id, kind, defaults)
  const { values } = draft
  const { state, district, rateUnit } = values
  function change(field, value) {
    draft.setValues(current => ({ ...current, [field]: value }))
  }
  const [photoBusy, setPhotoBusy] = useState(false)
  const { busy, error, run } = useAction()
  const crop = kind === 'crop'
  const dirty = draft.changed || !!draft.photo || consent || busy || photoBusy
  const steps = useFormSteps(3, crop, busy || photoBusy)
  useEffect(() => {
    onDirtyChange(dirty)
    return () => onDirtyChange(false)
  }, [dirty, onDirtyChange])
  function discard() {
    steps.reset()
    draft.clear()
    setConsent(false)
    form.current.reset()
    onDiscard()
  }
  function publish(event) {
    if (steps.advance(event)) return
    event.preventDefault()
    if (photoBusy) return
    const data = new FormData(event.currentTarget)
    const body = {
      kind, title: data.get('title').trim(), description: data.get('description').trim(),
      state: state.trim(), district: district.trim(), price: Number(data.get('price')),
      quantity: crop ? data.get('quantity') : '1', unit: crop ? data.get('unit').trim() : rateUnit,
      machine: crop ? undefined : data.get('machine'),
      operatorConsent: registering ? consent : undefined,
      crop: crop ? data.get('crop') : undefined,
    }
    run(async () => {
      if (draft.photo) body.photo = draft.photo
      const created = await api('/listings', { method: 'POST', body })
      draft.clear()
      if (registering && created.operatorRegisteredAt) setUser({ ...user, operatorRegisteredAt: created.operatorRegisteredAt })
      onAdded()
    })
  }
  return <form ref={form} tabIndex={-1} noValidate={!steps.last} className="trade-panel trade-stack" onSubmit={publish}
    aria-label={t('New listing', 'புதிய விளம்பரம்', 'కొత్త ప్రకటన', 'नया विज्ञापन')}>
    {draft.restored && <p role="status">{t('Listing draft restored for this account.', 'இந்தக் கணக்கின் விளம்பர வரைவு மீட்டெடுக்கப்பட்டது.', 'ఈ ఖాతా ప్రకటన డ్రాఫ్ట్ తిరిగి పొందబడింది.', 'इस खाते की लिस्टिंग का ड्राफ़्ट वापस मिला।')}</p>}
    {draft.restoreError && <p className="farm-warning" role="alert">{t('Saved listing draft could not be restored. Check the form before publishing.',
      'சேமித்த வரைவை மீட்டெடுக்க முடியவில்லை. வெளியிடும் முன் படிவத்தைச் சரிபார்க்கவும்.',
      'సేవ్ చేసిన డ్రాఫ్ట్ తిరిగి పొందలేకపోయాం. ప్రచురించే ముందు ఫారం తనిఖీ చేయండి.',
      'सहेजा गया ड्राफ़्ट वापस नहीं मिला। प्रकाशित करने से पहले फ़ॉर्म जाँचें।')}</p>}
    {draft.storageError && <p className="farm-warning" role="alert">{t('Draft could not be saved in this browser. Keep this page open until you publish.',
      'இந்த உலாவியில் வரைவைச் சேமிக்க முடியவில்லை. வெளியிடும் வரை பக்கத்தைத் திறந்து வைத்திருக்கவும்.',
      'ఈ బ్రౌజర్‌లో డ్రాఫ్ట్ సేవ్ కాలేదు. ప్రచురించే వరకు ఈ పేజీ తెరిచి ఉంచండి.',
      'इस ब्राउज़र में ड्राफ़्ट सहेजा नहीं गया। प्रकाशित करने तक पेज खुला रखें।')}</p>}
    <small>{t('Listing text is kept in this tab for this account. Keeping a photo is optional. Operator consent is never saved.',
      'விளம்பர உரை இந்தக் கணக்கிற்கு இந்தத் தாவலில் இருக்கும். படத்தை வைத்திருப்பது விருப்பம். இயக்குநர் ஒப்புதல் சேமிக்கப்படாது.',
      'ప్రకటన వచనం ఈ ఖాతా కోసం ఈ ట్యాబ్‌లో ఉంటుంది. ఫోటో ఉంచడం ఐచ్ఛికం. ఆపరేటర్ సమ్మతి సేవ్ కాదు.',
      'लिस्टिंग का टेक्स्ट इस खाते के लिए इसी टैब में रहता है। फ़ोटो रखना वैकल्पिक है। चालक की सहमति सहेजी नहीं जाती।')}</small>
    {steps.header}
    <div {...steps.panel(1)}>
    <strong>{crop ? t('1. Crop and location','1. பயிரும் இடமும்','1. పంట, ప్రాంతం','1. फ़सल और स्थान')
      : t('1. Service and location','1. சேவையும் இடமும்','1. సేవ, ప్రాంతం','1. सेवा और स्थान')}</strong>
    <div className="trade-fields">
      {crop && <label>{t('Crop type','பயிர் வகை','పంట రకం','फसल का प्रकार')}
        <select name="crop" required value={values.crop} onChange={event => change('crop', event.target.value)}>
          <option value="" disabled>{t('Select crop','பயிரைத் தேர்வு செய்க','పంటను ఎంచుకోండి','फसल चुनें')}</option>
          {Object.entries(cropNames(t)).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          <option value="other">{t('Other crops','பிற பயிர்கள்','ఇతర పంటలు','अन्य फसलें')}</option>
        </select>
      </label>}
      <label>{crop ? t('Crop name', 'பயிரின் பெயர்', 'పంట పేరు', 'फ़सल का नाम')
        : t('Service name', 'சேவையின் பெயர்', 'సేవ పేరు', 'सेवा का नाम')}
        <input required name="title" maxLength={120} value={values.title} onChange={event => change('title', event.target.value)} placeholder={crop
          ? t('Example: Red onions','எ.கா. சிவப்பு வெங்காயம்','ఉదా: ఎర్ర ఉల్లిపాయలు','उदाहरण: लाल प्याज़')
          : t('Example: Tractor ploughing','எ.கா. டிராக்டர் உழவு','ఉదా: ట్రాక్టర్ దుక్కి','उदाहरण: ट्रैक्टर जुताई')} />
      </label>
      {!crop && <label>{t('Tool or attachment','கருவி','పనిముట్టు','कृषि यंत्र')}
        <select name="machine" required value={values.machine} onChange={event => change('machine', event.target.value)}>
          <option disabled value="">{t('Select tool','கருவியைத் தேர்வு செய்க','పరికరం ఎంచుకోండి','यंत्र चुनें')}</option>
          {Object.entries(machines).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          <option value="other">{t('Other (include tool in service name)','மற்றவை (சேவைப் பெயரில் குறிப்பிடவும்)','ఇతర (సేవ పేరులో చేర్చండి)','अन्य (सेवा नाम में लिखें)')}</option>
        </select>
      </label>}
      <LocationFields required state={state} district={district} onState={value => change('state', value)} onDistrict={value => change('district', value)} />
    </div>
    </div>
    <div {...steps.panel(2)}>
    <strong>{crop ? t('2. Quantity and pricing','2. அளவும் விலையும்','2. పరిమాణం, ధర','2. मात्रा और कीमत')
      : t('2. Service rate','2. சேவைக் கட்டணம்','2. సేవ ధర','2. सेवा दर')}</strong>
    <div className="trade-fields">
      {crop && <>
        <label>{t('Quantity', 'அளவு', 'పరిమాణం', 'मात्रा')}
          <input required name="quantity" inputMode="decimal" pattern="(?=.*[1-9])[0-9]+([.][0-9]+)?" value={values.quantity} onChange={event => change('quantity', event.target.value)} />
        </label>
        <label>{t('Unit', 'அலகு', 'ప్రమాణం', 'इकाई')}
          <input required name="unit" maxLength={30} value={values.unit} onChange={event => change('unit', event.target.value)} />
        </label>
      </>}
      {!crop && <label>{t('Charge by','கட்டண முறை','ధర విధానం','दर का आधार')}
        <select value={rateUnit} onChange={e => change('rateUnit', e.target.value)}>
          <option value="acre">{t('Per acre','ஏக்கருக்கு','ఎకరానికి','प्रति एकड़')}</option>
          <option value="hour">{t('Per hour','மணிக்கு','గంటకు','प्रति घंटा')}</option>
        </select>
      </label>}
      <label>{crop ? t('₹ per unit', 'ஒரு அலகுக்கு ₹', 'ఒక్కో యూనిట్‌కు ₹', '₹ प्रति इकाई')
        : rateUnit === 'hour' ? t('₹ per hour including operator','இயக்குநர் உட்பட மணிக்கு ₹','ఆపరేటర్‌తో సహా గంటకు ₹','चालक सहित ₹ प्रति घंटा')
        : t('₹ per acre including operator', 'இயக்குநர் உட்பட ஏக்கருக்கு ₹', 'ఆపరేటర్‌తో సహా ఎకరానికి ₹', 'चालक सहित ₹ प्रति एकड़')}
        <input required type="number" name="price" min="0.01" max="1000000000" step="0.01" value={values.price} onChange={event => change('price', event.target.value)} />
      </label>
    </div>
    </div>
    <div {...steps.panel(3)}>
    <strong>{t('3. Details and photo','3. விவரமும் படமும்','3. వివరాలు, ఫోటో','3. जानकारी और फ़ोटो')}</strong>
    <label>{t('Description', 'விவரம்', 'వివరణ', 'विवरण')}
      <textarea name="description" rows={crop ? 3 : 2} maxLength={1500} value={values.description} onChange={event => change('description', event.target.value)} placeholder={crop ?
        t('Variety, harvest date and pickup options','ரகம், அறுவடை தேதி, பெறும் முறை','రకం, కోత తేదీ, తీసుకునే విధానం','किस्म, कटाई की तारीख और माल लेने के विकल्प') :
        t('Fuel, travel costs and what is included','எரிபொருள், பயணச் செலவு மற்றும் சேர்க்கப்பட்டவை','ఇంధనం, ప్రయాణ ఖర్చులు, ధరలో ఉన్నవి','ईंधन, यात्रा खर्च और दर में क्या शामिल है')} />
    </label>
    <PhotoPicker label={crop ? t('Crop photo (optional, public)','பயிர் படம் (விருப்பம், பொதுவில் தெரியும்)','పంట ఫోటో (ఐచ్ఛికం, అందరికీ కనిపిస్తుంది)','फसल की फोटो (वैकल्पिक, सार्वजनिक)')
      : t('Equipment photo (optional, public)','கருவி படம் (விருப்பம், பொதுவில் தெரியும்)','పరికరం ఫోటో (ఐచ్ఛికం, అందరికీ కనిపిస్తుంది)','यंत्र की फ़ोटो (वैकल्पिक, सार्वजनिक)')}
      value={draft.photo} onChange={draft.setPhoto} disabled={busy} onBusyChange={setPhotoBusy} />
    {draft.photo && <>
      <label className="trade-check">
        <input type="checkbox" checked={draft.keepPhoto} disabled={busy || photoBusy} onChange={event => draft.setKeepPhoto(event.target.checked)} />
        {t('Keep this photo in my draft on this device','இந்தச் சாதனத்தில் என் வரைவில் இந்தப் படத்தை வைத்திரு','ఈ పరికరంలో నా డ్రాఫ్ట్‌లో ఈ ఫోటో ఉంచండి','इस डिवाइस पर मेरे ड्राफ़्ट में यह फ़ोटो रखें')}
      </label>
      <p className="farm-warning" role="status">{draft.keepPhoto && !draft.storageError
        ? t('Photo kept in this tab for this account, not uploaded yet. Publishing, discarding or signing out clears the draft.',
          'படம் இந்தக் கணக்கிற்கு இந்தத் தாவலில் உள்ளது; இன்னும் பதிவேற்றப்படவில்லை. வெளியிடுதல், நீக்குதல் அல்லது வெளியேறுதல் வரைவைக் காலி செய்யும்.',
          'ఫోటో ఈ ఖాతా కోసం ఈ ట్యాబ్‌లో ఉంది; ఇంకా అప్‌లోడ్ కాలేదు. ప్రచురించడం, రద్దు చేయడం లేదా లాగ్ అవుట్ డ్రాఫ్ట్‌ను తొలగిస్తుంది.',
          'फ़ोटो इस खाते के लिए इसी टैब में है; अभी अपलोड नहीं हुई। प्रकाशित करने, रद्द करने या लॉग आउट करने पर ड्राफ़्ट मिटता है।')
        : t('Photo not saved yet. Publish to upload it, or opt in to keep it in this tab. Otherwise choose it again after closing.',
          'படம் இன்னும் சேமிக்கப்படவில்லை. பதிவேற்ற வெளியிடவும் அல்லது இந்தத் தாவலில் வைத்திருக்கத் தேர்வு செய்யவும். இல்லையெனில் மூடிய பின் மீண்டும் தேர்வு செய்யவும்.',
          'ఫోటో ఇంకా సేవ్ కాలేదు. అప్‌లోడ్‌కు ప్రచురించండి లేదా ఈ ట్యాబ్‌లో ఉంచేందుకు ఎంచుకోండి. లేకపోతే మూసిన తర్వాత మళ్లీ ఎంచుకోవాలి.',
          'फ़ोटो अभी सहेजी नहीं गई है। अपलोड के लिए प्रकाशित करें या इसी टैब में रखने का विकल्प चुनें। वरना बंद करने के बाद फिर चुनें।')}</p>
    </>}
    {crop && <small>{t('Signed-in buyers can see your phone number.', 'உள்நுழைந்த வாங்குபவர்கள் உங்கள் தொலைபேசி எண்ணைப் பார்க்கலாம்.', 'లాగిన్ అయిన కొనుగోలుదారులు మీ ఫోన్ నంబర్ చూడగలరు.', 'लॉग इन किए खरीदार आपका फ़ोन नंबर देख सकते हैं।')}</small>}
    {registering && <label className="trade-check">
      <input type="checkbox" required checked={consent} onChange={e => setConsent(e.target.checked)} />
      {t('Register me as an operator. Publish my name, service area and rates. Share my phone with farmers only after I approve their booking.',
        'என்னை இயக்குநராகப் பதிவு செய்யவும். எனது பெயர், சேவைப் பகுதி மற்றும் கட்டணத்தை வெளியிடவும். முன்பதிவை நான் ஏற்ற பின் மட்டுமே விவசாயியிடம் என் எண்ணைப் பகிரவும்.',
        'నన్ను ఆపరేటర్‌గా నమోదు చేయండి. నా పేరు, సేవా ప్రాంతం, ధరలు చూపించండి. నేను బుకింగ్ ఆమోదించిన తర్వాతే రైతుకు నా ఫోన్ నంబర్ ఇవ్వండి.',
        'मुझे चालक के रूप में पंजीकृत करें। मेरा नाम, सेवा क्षेत्र और दरें दिखाएँ। मेरी मंज़ूरी के बाद ही बुकिंग करने वाले किसान को मेरा फ़ोन नंबर दें।')}
    </label>}
    </div>
    <Failure error={error} />
    {steps.controls}
    {steps.last && <button className="trade-button trade-primary" disabled={busy || photoBusy || (registering && !consent)}>
      {t('Publish listing', 'விளம்பரம் வெளியிடு', 'ప్రకటన ప్రచురించండి', 'विज्ञापन प्रकाशित करें')}
    </button>}
    {dirty && <button type="button" className="trade-button" disabled={busy || photoBusy} onClick={discard}>
      {t('Discard draft', 'வரைவை நீக்கு', 'డ్రాఫ్ట్ తొలగించండి', 'ड्राफ़्ट हटाएँ')}
    </button>}
  </form>
}

function Listing({ item, onRemoved, renderBooking, machines, offers }) {
  const { user, lang, t, mode } = useFarm()
  const { busy, error, run } = useAction()
  const [contact, setContact] = useState(null)
  const [showProfile, setShowProfile] = useState(false)
  const crop = item.kind === 'crop'
  const Icon = crop ? Wheat : Tractor
  const unit = crop ? item.unit : serviceUnit(item.unit, t)
  const machine = !crop && Object.hasOwn(machines, item.machine) && machines[item.machine]
  const phoneAccount = mode === 'firebase' && !!item.phoneAccount
  function remove() {
    if (!window.confirm(`${t('Deactivate listing?', 'விளம்பரத்தை நிறுத்தவா?', 'ప్రకటనను నిలిపివేయాలా?', 'विज्ञापन हटाएँ?')} ${item.title}`)) return
    run(async () => {
      await api(`/listings/${item.id}`, { method: 'DELETE' })
      onRemoved()
    })
  }
  return <article id={`offer-${item.id}`} tabIndex={-1} className={`trade-panel trade-card offer-card${crop ? '' : ' service-card'}`}>
    {crop && <figure className="crop-picture">
      {item.hasPhoto ? <img loading="lazy" alt={item.title} src={`/api/listings/${item.id}/photo`} />
        : <CropPicture crop={item.crop} name={item.title} />}
      <figcaption>{[cropNames(t)[item.crop], item.hasPhoto ? t('Seller photo','விற்பனையாளர் படம்','విక్రేత ఫోటో','विक्रेता की फोटो')
        : t('Illustration','விளக்கப்படம்','నమూనా చిత్రం','चित्रण')].filter(Boolean).join(' · ')}</figcaption>
    </figure>}
    {!crop && (machine || !!item.hasPhoto) && <figure className="service-picture">
      {item.hasPhoto ? <img loading="lazy" alt={item.title} src={`/api/listings/${item.id}/photo`} />
        : <MachineImage id={item.machine} name={machine} />}
      <figcaption>{[machine, item.hasPhoto ? t('Operator photo','இயக்குநர் படம்','ఆపరేటర్ ఫోటో','चालक की फ़ोटो')
        : t('Illustration','விளக்கப்படம்','నమూనా చిత్రం','चित्रण')].filter(Boolean).join(' · ')}</figcaption>
    </figure>}
    <div className="trade-row">
      <Icon className="trade-icon" aria-hidden="true" />
      <h3>{item.title}</h3>
    </div>
    <div className="listing-owner trade-muted">
      {item.hasOwnerPhoto ? <img className="profile-photo" loading="lazy" width="40" height="40" alt="" src={`/api/listings/${item.id}/owner-photo`} />
        : <span aria-hidden="true" className="owner-initial">{Array.from(item.ownerName || '')[0] || <Icon size={20} />}</span>}
      <div><strong>{item.ownerName || t('FarmConnect member','FarmConnect உறுப்பினர்','FarmConnect సభ్యుడు','FarmConnect सदस्य')}</strong>
        <small><MapPin size={14} aria-hidden="true" /> {[item.district, item.state].filter(Boolean).map(value => placeName(value, t)).join(', ') ||
          t('Confirm location with owner','இடத்தை உரிமையாளரிடம் உறுதிசெய்க','యజమానితో ప్రాంతం నిర్ధారించండి','मालिक से स्थान पूछें')}</small>
      </div>
    </div>
    <details className="offer-profile" onToggle={e => setShowProfile(e.currentTarget.open)}>
      <summary>{crop ? t('Seller profile','விற்பனையாளர் விவரம்','విక్రేత వివరాలు','विक्रेता प्रोफ़ाइल')
        : t('Operator profile','இயக்குநர் விவரம்','ఆపరేటర్ వివరాలు','चालक प्रोफ़ाइल')}
        {phoneAccount && <span className="account-signal"><Smartphone size={15} aria-hidden="true" />
          {t('Phone sign-in','கைபேசி உள்நுழைவு','ఫోన్ లాగిన్','फ़ोन लॉग इन')}</span>}
      </summary>
      {phoneAccount && <small>{t('Phone sign-in does not verify identity or ownership.',
        'கைபேசி உள்நுழைவு அடையாளம் அல்லது உரிமையை உறுதி செய்யாது.',
        'ఫోన్ లాగిన్ గుర్తింపు లేదా యాజమాన్యాన్ని నిర్ధారించదు.',
        'फ़ोन लॉग इन से पहचान या स्वामित्व की पुष्टि नहीं होती।')}</small>}
      <p>{t('Member listing · Confirm availability and terms directly.','உறுப்பினர் பதிவு · இருப்பையும் விதிகளையும் நேரடியாக உறுதிசெய்க.',
        'సభ్యుని ప్రకటన · లభ్యత, నిబంధనలు నేరుగా నిర్ధారించండి.','सदस्य का विज्ञापन · उपलब्धता और शर्तों की सीधे पुष्टि करें।')}</p>
      <Link className="trade-button" to={`/marketplace?business=${item.ownerId}`}>
        {t('Public business profile','பொது வணிக விவரம்','పబ్లిక్ వ్యాపార ప్రొఫైల్','सार्वजनिक व्यापार प्रोफ़ाइल')}
      </Link>
      <strong>{t('Offers in these results','இந்த முடிவுகளில் பதிவுகள்','ఈ ఫలితాల్లో ప్రకటనలు','इन नतीजों में ऑफ़र')}: {offers.length}</strong>
      {showProfile && offers.some(row => row.district && row.district !== item.district) &&
        <small>{[...new Set(offers.map(row => row.district).filter(Boolean))]
          .map(district => placeName(district, t)).join(' · ')}</small>}
      {showProfile && offers.filter(row => row.id !== item.id).map(row => <a key={row.id} href={`#offer-${row.id}`}>
        {row.title} · {rupees(row.price, lang)} / {crop ? row.unit : serviceUnit(row.unit, t)}
      </a>)}
    </details>
    {item.description && <p>{item.description}</p>}
    <div className="trade-row trade-price">
      <strong>{rupees(item.price, lang)} / {unit}</strong>
      {crop && <span>{item.quantity} {unit}</span>}
      {!crop && <span>{t('Operator included','இயக்குநர் உட்பட','ఆపరేటర్‌తో సహా','चालक सहित')}</span>}
    </div>
    <ShareOffer path={`${crop ? '/marketplace' : '/tools'}?offer=${item.id}`} title={item.title} />
    {!user ? <Link className="trade-button" to={`/account?next=${crop ? 'marketplace' : 'tools'}&offer=${item.id}`}>
      {crop ? t('Sign in to contact seller', 'விற்பனையாளரைத் தொடர்புகொள்ள உள்நுழைக', 'విక్రేతను సంప్రదించడానికి లాగిన్ అవ్వండి', 'विक्रेता से संपर्क करने के लिए लॉग इन करें')
        : t('Sign in to book', 'முன்பதிவு செய்ய உள்நுழைக', 'బుక్ చేయడానికి లాగిన్ అవ్వండి', 'बुक करने के लिए लॉग इन करें')}
    </Link> : item.ownerId === user.id ?
      <button className="trade-button" disabled={busy} onClick={remove}>{t('Deactivate listing', 'விளம்பரத்தை நிறுத்து', 'ప్రకటనను నిలిపివేయండి', 'विज्ञापन हटाएँ')}</button>
      : !crop ? user.phone !== null && renderBooking(item)
        : contact ? <Call {...contact} />
          : <button className="trade-button trade-primary" disabled={busy}
            onClick={() => run(async () => setContact(await api(`/listings/${item.id}/contact`)))}>
            {t('Contact seller', 'விற்பனையாளரைத் தொடர்புகொள்', 'విక్రేతను సంప్రదించండి', 'विक्रेता से संपर्क करें')}
          </button>}
    <Failure error={error} />
  </article>
}

function serviceUnit(unit, t) {
  return unit === 'hour' ? t('hour','மணி','గంట','घंटा') : t('acre', 'ஏக்கர்', 'ఎకరం', 'एकड़')
}

function ToolRates({ listings }) {
  const { t, lang } = useFarm()
  if (!listings.length) return <small>{t('No matching rate','கட்டணம் இல்லை','ధర నమోదు కాలేదు','कोई दर नहीं मिली')}</small>
  return ['acre', 'hour'].map(unit => {
    const prices = listings.filter(item => item.unit === unit).map(item => item.price)
    if (!prices.length) return null
    const low = Math.min(...prices)
    const high = Math.max(...prices)
    return <strong key={unit}>{rupees(low, lang)}{high > low && `–${rupees(high, lang)}`} / {serviceUnit(unit, t)}</strong>
  })
}

function ToolBrowser({ machines, listings, tool, setTool, unit, setUnit }) {
  const { t } = useFarm()
  const [expanded, setExpanded] = useState(false)
  const units = [
    ['', t('All rates','அனைத்து கட்டணங்கள்','అన్ని ధరలు','सभी दरें')],
    ['acre', t('Per acre','ஏக்கருக்கு','ఎకరానికి','प्रति एकड़')],
    ['hour', t('Per hour','மணிநேரத்திற்கு','గంటకు','प्रति घंटा')]
  ]
  return <>
    <div className="trade-row">
      <h2 id="tool-browser">{t('Browse by tool','கருவி வாரியாகப் பார்க்க','పరికరం ప్రకారం చూడండి','यंत्र के अनुसार देखें')}</h2>
      <button className="trade-button" aria-expanded={expanded} aria-controls="tool-options" onClick={() => setExpanded(!expanded)}>
        {expanded ? t('Compact view','சுருக்கமாக','సంక్షిప్త వీక్షణ','संक्षिप्त दृश्य')
          : `${t('View all','அனைத்தையும் காண்க','అన్నీ చూడండి','सभी देखें')} (${Object.keys(machines).length})`}
      </button>
    </div>
    <small>{t('Photos show example fieldwork and crops, not equipment for hire.',
      'படங்கள் மாதிரி வயல் பணிகளையும் பயிர்களையும் காட்டுகின்றன; வாடகைக் கருவிகள் அல்ல.',
      'ఫోటోలు పనులు, పంటల ఉదాహరణలు మాత్రమే. అద్దెకు ఇచ్చే పరికరాలు కావు.',
      'फ़ोटो खेत के काम और फ़सलों के उदाहरण हैं, किराए के यंत्रों की नहीं।')}</small>
    <div className="trade-row rate-options" role="group" aria-label={t('Rate type','கட்டண வகை','ధర రకం','दर का प्रकार')}>
      {units.map(([value, label]) => <button key={value} className={`trade-button${value === unit ? ' trade-primary' : ''}`}
        aria-pressed={value === unit} onClick={() => setUnit(value)}>{label}</button>)}
    </div>
    <div id="tool-options" role="group" aria-labelledby="tool-browser" className={`machine-grid${expanded ? ' machine-expanded' : ''}`}>
      {Object.entries(machines).map(([id, name]) => {
        const offers = listings?.filter(row => row.machine === id)
        return <button key={id} className="trade-panel machine-card" aria-pressed={tool === id} onClick={() => setTool(tool === id ? '' : id)}>
          <span className="tool-cover">
            <img src={`/tools/${id}.webp`} width="540" height="360" loading="lazy" alt="" />
            <MachineImage id={id} name={name} />
          </span>
          <span>{name}{offers && ` (${offers.length})`}</span>
          {offers && <ToolRates listings={offers} />}
        </button>
      })}
    </div>
  </>
}

export function Listings({ kind, renderBooking, onRemoved, machines }) {
  const { user, t, area, mode } = useFarm()
  const [search] = useSearchParams()
  const [query, setQuery] = useState(search.get('q') || '')
  const [stateFilter, setState] = useState(null)
  const [districtFilter, setDistrict] = useState(null)
  const state = stateFilter ?? area.state
  const district = districtFilter ?? area.district
  const selling = kind === 'crop' && (search.get('tab') === 'sell' || search.get('sell') === '1')
  const [creating, setCreating] = useState(Boolean(user?.name && user.phone !== null && (selling || search.get('sell') === '1')))
  const [formDirty, setFormDirty] = useState(false)
  const [mine, setMine] = useState(false)
  const [revision, setRevision] = useState(0)
  const [notice, setNotice] = useState('')
  const params = new URLSearchParams({ kind, q: query.trim(), state: state.trim(), district: district.trim() })
  const offer = search.get('offer')
  const { prompt, allowLeave, confirmLeave } = useUnsavedChanges(creating && offer === null && formDirty)
  const validOffer = /^[1-9]\d*$/.test(offer) && Number.isSafeInteger(Number(offer))
  const result = useResults(selling && offer === null ? null : offer === null ? `/listings?${params}` :
    validOffer ? `/listings?kind=${kind}&id=${offer}` : null, revision, offer === null ? 250 : 0, kind === 'crop')
  const [tool, setTool] = useState('')
  const [unit, setUnit] = useState('')
  const [selectedCrop, setSelectedCrop] = useState('')
  const [photoOnly, setPhotoOnly] = useState(false)
  const [sort, setSort] = useState('')
  const matching = (result.rows || []).filter(row => (!mine || row.ownerId === user?.id) &&
    (!photoOnly || row.hasPhoto) && (!selectedCrop || row.crop === selectedCrop) && (!unit || row.unit === unit))
  const items = matching.filter(row => !tool || row.machine === tool)
  if (sort) items.sort((a, b) => a.unit.localeCompare(b.unit) || (sort === 'asc' ? a.price - b.price : b.price - a.price))
  const offers = new Map()
  for (const item of items) {
    if (!offers.has(item.ownerId)) offers.set(item.ownerId, [])
    offers.get(item.ownerId).push(item)
  }
  const crop = kind === 'crop'
  const createLabel = crop ? t('Sell a crop', 'பயிர் விற்க', 'పంట అమ్మండి', 'फ़सल बेचें')
    : t('Offer a service', 'சேவை வழங்கு', 'సేవ అందించండి', 'सेवा दें')
  const registration = crop ? '/account?sell=1' : '/account?next=operator'
  const filtered = query || tool || unit || mine || selectedCrop || photoOnly
  const startLabel = crop ? t('List your harvest','அறுவடையைப் பதிவிடு','మీ పంట నమోదు చేయండి','अपनी उपज सूचीबद्ध करें')
    : t('List your equipment service','கருவி சேவையைப் பதிவிடு','మీ పరికర సేవను నమోదు చేయండి','अपनी यंत्र सेवा दर्ज करें')
  function reset() {
    setTool('')
    setUnit('')
    setSelectedCrop('')
    setQuery('')
    setState('')
    setDistrict('')
    setMine(false)
    setPhotoOnly(false)
    setSort('')
  }
  function reload(message) {
    setNotice(message)
    setRevision(value => value + 1)
  }
  if (offer !== null) {
    const unavailable = <p role="status">{t('This listing is no longer available. Browse current offers instead.',
      'இந்தப் பதிவு இப்போது இல்லை. தற்போதைய பதிவுகளைப் பார்க்கவும்.',
      'ఈ ప్రకటన అందుబాటులో లేదు. ప్రస్తుత ప్రకటనలు చూడండి.',
      'यह विज्ञापन उपलब्ध नहीं है। मौजूदा ऑफ़र देखें।')}</p>
    return <section className="trade-stack">
      <Link className="trade-button" to={crop ? '/marketplace' : '/tools'}>← {t('Browse all offers','எல்லா பதிவுகளும்','అన్ని ప్రకటనలు','सभी ऑफ़र देखें')}</Link>
      {!validOffer ? unavailable : <Results result={result}>{rows => {
        const item = rows.find(row => String(row.id) === offer && row.kind === kind)
        return item ? <div className="trade-grid"><Listing key={item.id} item={item} offers={[item]} machines={machines}
          renderBooking={renderBooking} onRemoved={() => { reload('removed'); onRemoved?.() }} /></div> : unavailable
      }}</Results>}
    </section>
  }
  return <section className="trade-stack offer-browser">
    {prompt}
    <div className="trade-row">
      <h1>{crop ? t('Crop marketplace', 'பயிர்ச் சந்தை', 'పంటల మార్కెట్', 'फ़सल बाज़ार')
        : t('Equipment hire', 'கருவி வாடகை', 'పరికరాల అద్దె', 'यंत्र किराया')}</h1>
      {crop && !selling ? null : user?.phone === null ? <PhoneRequired /> : user?.name ? <button className="trade-button trade-primary" aria-expanded={creating}
        onClick={() => {
          if (creating) confirmLeave(() => setCreating(false))
          else setCreating(true)
          setNotice('')
        }}>
        {creating ? t('Close form', 'படிவத்தை மூடு', 'ఫారం మూసివేయండి', 'फ़ॉर्म बंद करें') : <><Plus size={18} aria-hidden="true" />{createLabel}</>}
      </button> : <Link className="trade-button trade-primary" to={registration}>
        {user ? t('Complete profile','சுயவிவரத்தை நிறைவு செய்க','ప్రొఫైల్ పూర్తి చేయండి','प्रोफ़ाइल पूरी करें') : t('Sign in', 'உள்நுழைக', 'లాగిన్', 'लॉग इन करें')} · {createLabel}
      </Link>}
    </div>
    {!crop && <p>{t('Book an operator at their rate per acre or hour.', 'இயக்குநர் நிர்ணயித்த ஏக்கர் அல்லது மணிநேரக் கட்டணத்தில் முன்பதிவு செய்யுங்கள்.', 'ఆపరేటర్ నిర్ణయించిన ఎకరం లేదా గంట ధరకు బుక్ చేయండి.', 'चालक की प्रति एकड़ या घंटे की दर पर बुक करें।')}</p>}
    {!crop && creating && <details className="trade-panel rental-guide">
      <summary>{t('Operator checklist','இயக்குநர் சரிபார்ப்புப் பட்டியல்','ఆపరేటర్ తనిఖీ జాబితా','चालक की जाँच सूची')}</summary>
      <p>{t('List one tool per service and the district you cover. Include the operator in your rate. Describe fuel and transport terms. After approval, call the farmer to confirm timing before travelling.',
        'ஒரு சேவைக்கு ஒரு கருவியையும் மாவட்டத்தையும் குறிப்பிடவும். இயக்குநர் கட்டணத்தைச் சேர்க்கவும். எரிபொருள், போக்குவரத்து விவரங்களை எழுதவும். ஒப்புதலுக்குப் பின் அழைத்து நேரம் உறுதி செய்யவும்.',
        'ఒక్కో సేవకు ఒక పరికరం, జిల్లా నమోదు చేయండి. ధరలో ఆపరేటర్‌ను చేర్చండి. ఇంధనం, రవాణా వివరాలు రాయండి. ఆమోదం తర్వాత రైతుకు ఫోన్ చేసి సమయం ఖరారు చేయండి.',
        'हर सेवा में एक यंत्र और ज़िला दर्ज करें। दर में चालक शामिल करें। ईंधन और परिवहन की शर्तें लिखें। मंज़ूरी के बाद फ़ोन पर किसान से समय तय करें।')}</p>
    </details>}
    {creating && mode === 'local' && <p className="farm-warning">{t('Test mode. Use fictional details only.', 'சோதனை மட்டும். கற்பனை விவரங்களைப் பயன்படுத்தவும்.', 'పరీక్ష మాత్రమే. కల్పిత వివరాలు వాడండి.', 'परीक्षण मोड। काल्पनिक जानकारी दें।')}</p>}
    {creating && <ListingForm key={user.id} kind={kind} machines={machines} selectedCrop={selectedCrop} tool={tool} unit={unit}
      onDirtyChange={setFormDirty} onDiscard={allowLeave} onAdded={() => {
      allowLeave()
      setFormDirty(false)
      reset()
      setCreating(false)
      reload('added')
    }} />}
    {selling && !creating && <Link className="trade-button" to="/marketplace">
      {t('Browse all offers','எல்லா பதிவுகளும்','అన్ని ప్రకటనలు','सभी ऑफ़र देखें')}
    </Link>}
    {!selling && <div className="trade-panel trade-stack" role="search">
      <div className="offer-search">
        <VoiceSearch value={query} onChange={setQuery} suggestions={matchingNames(items.map(item => item.title), query)} label={crop
          ? t('Search crops', 'பயிர்களைத் தேடு', 'పంటలు వెతకండి', 'फ़सलें खोजें')
          : t('Search equipment', 'கருவிகளைத் தேடு', 'పరికరాలు వెతకండి', 'उपकरण खोजें')} />
          <details>
            <summary><MapPin size={16} aria-hidden="true" /> {[district, state].filter(Boolean).map(value => placeName(value, t)).join(', ') ||
              t('All locations','அனைத்து இடங்கள்','అన్ని ప్రాంతాలు','सभी स्थान')}</summary>
            <div className="trade-fields">
              <LocationFields state={state} district={district} onState={setState} onDistrict={setDistrict} />
            </div>
          </details>
      </div>
      {crop && <CropPicker marketplace value={selectedCrop} onChange={setSelectedCrop} />}
      {!crop && <ToolBrowser machines={machines} listings={result.rows && matching} tool={tool} setTool={setTool} unit={unit} setUnit={setUnit} />}
      <div className="trade-row offer-actions">
      <BrowseFilters active={[photoOnly, sort, mine]}>
      <div className="trade-row">
        <label className="trade-check"><input type="checkbox" checked={photoOnly} onChange={e => setPhotoOnly(e.target.checked)} />
          {t('With uploaded photos','பதிவேற்றிய படங்களுடன்','అప్‌లోడ్ చేసిన ఫోటోలతో','अपलोड की गई फ़ोटो सहित')}
        </label>
        <select className="trade-button" aria-label={t('Sort listings','பதிவுகளை வரிசைப்படுத்து','ప్రకటనల క్రమం','विज्ञापन क्रम')}
          value={sort} onChange={e => setSort(e.target.value)}>
          <option value="">{t('Newest first','புதியவை முதலில்','కొత్తవి ముందు','नए पहले')}</option>
          <option value="asc">{t('By unit · lowest price','அலகு வாரியாக · குறைந்த விலை','యూనిట్ వారీగా · తక్కువ ధర','इकाई अनुसार · कम कीमत')}</option>
          <option value="desc">{t('By unit · highest price','அலகு வாரியாக · அதிக விலை','యూనిట్ వారీగా · ఎక్కువ ధర','इकाई अनुसार · अधिक कीमत')}</option>
        </select>
        {user && <label className="trade-check"><input type="checkbox" checked={mine} onChange={e => setMine(e.target.checked)} />
          {t('My listings only', 'என் விளம்பரங்கள் மட்டும்', 'నా ప్రకటనలు మాత్రమే', 'केवल मेरे विज्ञापन')}
        </label>}
      </div>
      </BrowseFilters>
        {(filtered || sort || state || district) && <button className="trade-button" onClick={reset}>{t('Clear filters', 'வடிகட்டிகளை நீக்கு', 'ఫిల్టర్లు తొలగించండి', 'फ़िल्टर हटाएँ')}</button>}
        <button className="trade-button" onClick={() => reload('')}><RefreshCw size={16} aria-hidden="true" />
          {t('Refresh', 'புதுப்பி', 'తాజాగా చూపండి', 'रीफ़्रेश करें')}</button>
      </div>
    </div>}
    {notice && <strong role="status">{notice === 'added'
      ? t('Listing published.', 'விளம்பரம் வெளியிடப்பட்டது.', 'ప్రకటన ప్రచురించబడింది.', 'विज्ञापन प्रकाशित हुआ।')
      : t('Listing deactivated.', 'விளம்பரம் நிறுத்தப்பட்டது.', 'ప్రకటన నిలిపివేయబడింది.', 'विज्ञापन हटा दिया गया।')}</strong>}
    {!selling && <>{result.rows && <div className="trade-row service-count" role="status">
      <strong>{crop ? t('Matching crops','பொருத்தமான பயிர்கள்','సరిపోలే పంటలు','मिलती फ़सलें')
        : t('Matching services','பொருந்தும் சேவைகள்','సరిపోలే సేవలు','मेल खाती सेवाएँ')}: {items.length}</strong>
      {tool && <button className="trade-button" onClick={() => setTool('')}>
        {t('Remove filter','வடிகட்டியை நீக்கு','ఫిల్టర్ తొలగించండి','फ़िल्टर हटाएँ')}: {machines[tool]} ×
      </button>}
    </div>}
    {result.error && <a href="/offline" target="_blank" rel="noopener noreferrer">{t('Browse offline guides while listings are unavailable',
      'பதிவுகள் கிடைக்காதபோது இணையமில்லா வழிகாட்டிகளைப் பார்க்கவும்',
      'ప్రకటనలు అందుబాటులో లేనప్పుడు ఆఫ్‌లైన్ గైడ్‌లు చూడండి',
      'विज्ञापन उपलब्ध न होने पर ऑफ़लाइन गाइड देखें')}</a>}
    <Results result={result}>{() => {
      if (!items.length) return <div className="trade-empty trade-stack listing-start">
        <h3>{crop ? t('No matching listings yet.', 'பொருந்தும் விளம்பரங்கள் இன்னும் இல்லை.', 'సరిపోలే ప్రకటనలు ఇంకా లేవు.', 'अभी कोई मेल खाता विज्ञापन नहीं मिला।')
          : t('No matching services','பொருந்தும் சேவைகள் இல்லை','సరిపోలే సేవలు లేవు','कोई सेवा नहीं मिली')}</h3>
        <p>{crop ? t('Check mandi prices for comparison or publish your own crop with a quantity and price.',
          'சந்தை விலையை ஒப்பிடவும் அல்லது உங்கள் பயிரின் அளவு மற்றும் விலையைப் பதிவிடவும்.',
          'మార్కెట్ ధరలు పోల్చండి లేదా మీ పంట పరిమాణం, ధరతో ప్రకటన ఇవ్వండి.',
          'मंडी भाव देखें या मात्रा और कीमत के साथ अपनी फ़सल दर्ज करें।')
          : t('Browse the tool guide or list a service with your rate per acre or hour.',
            'கருவி வழிகாட்டியைப் பார்க்கவும் அல்லது ஏக்கர் அல்லது மணிநேரக் கட்டணத்தில் சேவையைப் பதிவிடவும்.',
            'పరికరాల గైడ్ చూడండి లేదా ఎకరం లేదా గంట ధరతో సేవ నమోదు చేయండి.',
            'यंत्र गाइड देखें या प्रति एकड़ या घंटे की दर से सेवा दर्ज करें।')}</p>
        <div className="trade-row">
          {(district || state) && <button className="trade-button" onClick={() => district ? setDistrict('') : setState('')}>
            {district && state ? `${t('Search across','முழுவதும் தேடு','అంతటా వెతకండి','पूरे राज्य में खोजें')}: ${placeName(state, t)}`
              : t('Search all locations','அனைத்து இடங்களிலும் தேடு','అన్ని ప్రాంతాల్లో వెతకండి','सभी स्थानों में खोजें')}
          </button>}
          {filtered && <button className="trade-button" onClick={reset}>{t('Show all offers','அனைத்து பதிவுகள்','అన్ని ప్రకటనలు','सभी ऑफ़र देखें')}</button>}
          {crop ? <Link className="trade-button" to="/marketplace#mandi-title">{t('Check mandi prices','சந்தை விலைகளைப் பார்','మార్కెట్ ధరలు చూడండి','मंडी भाव देखें')}</Link>
            : <><a className="trade-button" href="#tool-browser">{t('Explore equipment','கருவிகளைப் பார்','పరికరాలు చూడండి','यंत्र देखें')}</a><MachineryLink /></>}
          {!creating && user?.phone !== null && (user?.name
            ? crop ? <Link className="trade-button trade-primary" to="/marketplace?tab=sell">{startLabel}</Link>
            : <button className="trade-button trade-primary" onClick={() => {
              setCreating(true)
              setNotice('')
            }}>{startLabel}</button>
            : <Link className="trade-button trade-primary" to={registration}>{startLabel}</Link>)}
        </div>
      </div>
      return <div className="trade-grid">
        {items.map(item => <Listing key={item.id} item={item} offers={offers.get(item.ownerId)} machines={machines} renderBooking={renderBooking} onRemoved={() => {
          reload('removed')
          onRemoved?.()
        }} />)}
      </div>
    }}</Results>
    {items.length > 0 && <small>{mode === 'local'
      ? t('Local test listings only. Not verified offers.', 'உள்ளூர் சோதனைப் பதிவுகள் மட்டும். சரிபார்க்கப்படவில்லை.', 'స్థానిక పరీక్ష ప్రకటనలు మాత్రమే. ధృవీకరించలేదు.', 'केवल स्थानीय परीक्षण विज्ञापन। सत्यापित प्रस्ताव नहीं।')
      : t('Member listings. Confirm price and availability with the owner.', 'பயனர் பதிவுகள். விலை, இருப்பை உரிமையாளரிடம் உறுதி செய்யவும்.', 'సభ్యుల ప్రకటనలు. ధర, లభ్యత యజమానితో నిర్ధారించండి.', 'सदस्यों के विज्ञापन। मालिक से कीमत और उपलब्धता की पुष्टि करें।')}</small>}
    </>}
  </section>
}

function BusinessProfile({ id }) {
  const { t, lang } = useFarm()
  const result = useResults(`/businesses/${encodeURIComponent(id)}`, 0)
  return <Results result={result}>{profile => <section className="trade-panel trade-stack">
    <div className="trade-row">
      {!!profile.hasPhoto && <img className="profile-photo" alt="" width="76" height="76" src={`/api/listings/${profile.listings[0].id}/owner-photo`} />}
      <h1>{profile.name}</h1>
    </div>
    <dl className="analytics-totals">
      <div><dt>{t('Active listings','நடப்பு பதிவுகள்','క్రియాశీల ప్రకటనలు','सक्रिय लिस्टिंग')}</dt><dd>{profile.listings.length}</dd></div>
      <div><dt>{t('Accepted deals','ஏற்ற ஒப்பந்தங்கள்','అంగీకరించిన ఒప్పందాలు','स्वीकृत सौदे')}</dt><dd>{profile.accepted}</dd></div>
    </dl>
    <small>{t('Accepted offers are not verified sales.','ஏற்ற விலைகள் உறுதி செய்த விற்பனைகள் அல்ல.','అంగీకరించిన ఆఫర్లు ధృవీకరించిన అమ్మకాలు కావు.','स्वीकृत प्रस्ताव सत्यापित बिक्री नहीं हैं।')}</small>
    {profile.listings.map(row => <Link key={row.id} className="trade-panel" to={`/${row.kind === 'crop' ? 'marketplace' : 'tools'}?offer=${row.id}`}>
      {row.title} · {placeName(row.district, t)} · {rupees(row.price, lang)} / {row.kind === 'crop' ? row.unit : serviceUnit(row.unit, t)}
    </Link>)}
  </section>}</Results>
}

export default function MarketPlace() {
  const { user, area, t } = useFarm()
  const { hash } = useLocation()
  const [params] = useSearchParams()
  useEffect(() => {
    if (hash === '#mandi-title') document.getElementById('mandi-title')?.scrollIntoView()
  }, [hash])
  const key = `${user?.id}:${area.state}:${area.district}`
  const tabs = {
    buy: t('Buy','வாங்க','కొనండి','खरीदें'),
    sell: t('Sell','விற்க','అమ్మండి','बेचें'),
    requirements: t('Requirements','தேவைகள்','అవసరాలు','माँग'),
    prices: t('Prices','விலைகள்','ధరలు','भाव')
  }
  const tab = params.has('offer') ? 'buy' : params.has('business') ? 'business'
    : ['#mandi-title', '#price-watches'].includes(hash) ? 'prices' : params.get('sell') === '1' ? 'sell'
    : Object.hasOwn(tabs, params.get('tab')) ? params.get('tab') : 'buy'
  return <div className="trade trade-stack">
    <nav className="market-tabs" aria-label={t('Crop marketplace','பயிர்ச் சந்தை','పంటల మార్కెట్','फ़सल बाज़ार')}>
      {Object.entries(tabs).map(([id, label]) => <Link key={id} aria-current={tab === id ? 'page' : undefined}
        to={id === 'buy' ? '/marketplace' : `/marketplace?tab=${id}`}>{label}</Link>)}
    </nav>
    {tab === 'business' ? <BusinessProfile id={params.get('business')} />
      : tab === 'requirements' ? <BuyerBoard key={user?.id} />
      : tab === 'prices' ? <><SellingAdvisor /><div className="farm-home"><Prices key={key} /></div></>
      : <Listings key={`${key}:${tab}`} kind="crop" />}
  </div>
}
