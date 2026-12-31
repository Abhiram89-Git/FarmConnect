import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Bell, Check, ChevronRight, LogOut, MapPin, Package, Phone, ShoppingBag, Store, Tractor, UserRound } from 'lucide-react';
import { adminTitle, api, farmTitle, Loading, useFarm } from './Farm';
import { actionError } from './actionErrors';
import compressPhoto from './compressPhoto';
import { LocationFields } from './components/MarketPlace';
import { placeName } from './placeNames';
import useUnsavedChanges from './useUnsavedChanges';
import { clearListingDrafts } from './useListingDraft';

function firebaseSettings() {
  return {
    apiKey: process.env.REACT_APP_FIREBASE_API_KEY,
    authDomain: process.env.REACT_APP_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.REACT_APP_FIREBASE_PROJECT_ID,
    appId: process.env.REACT_APP_FIREBASE_APP_ID
  };
}

async function firebaseAuth(config) {
  const { getApps, initializeApp } = await import('firebase/app');
  const { getAuth, setPersistence, inMemoryPersistence } = await import('firebase/auth');
  const auth = getAuth(getApps()[0] || initializeApp(config));
  await setPersistence(auth, inMemoryPersistence);
  return auth;
}

async function exchangeCredential(auth, credential) {
  try {
    const token = await credential.user.getIdToken();
    return await api('/auth/firebase', { method: 'POST', body: { token } });
  } finally {
    await auth.signOut();
  }
}

async function sendSMS(phone, container, verifier, config) {
  const auth = await firebaseAuth(config);
  const { RecaptchaVerifier, signInWithPhoneNumber } = await import('firebase/auth');
  verifier.current?.clear();
  verifier.current = null;
  // Invisible reCAPTCHA can keep a cleared element registered with Google.
  const widget = document.createElement('div');
  container.replaceChildren(widget);
  verifier.current = new RecaptchaVerifier(auth, widget, { size: 'invisible' });
  const confirmation = await signInWithPhoneNumber(auth, phone, verifier.current);
  return async code => exchangeCredential(auth, await confirmation.confirm(code));
}

function Profile({ busy, saved, error, onEdit, onSave, onLogout, goal }) {
  const { user, mode, t } = useFarm();
  const original = { name: user.name || '', state: user.state || '', district: user.district || '' };
  const [edits, setEdits] = useState(null);
  const [photo, setPhoto] = useState();
  const [processing, setProcessing] = useState(false);
  const [photoError, setPhotoError] = useState(false);
  const photoInput = useRef(null);
  const photoLabel = t('Profile photo','சுயவிவரப் படம்','ప్రొఫైల్ ఫోటో','प्रोफ़ाइल फ़ोटो');
  const preview = photo ? `data:image/jpeg;base64,${photo}` : photo === undefined && user.hasProfilePhoto ? '/api/profile/photo' : '';
  const draft = edits || original;
  const fields = [
    ['name', t('Name','பெயர்','పేరు','नाम')],
    ['state', t('State','மாநிலம்','రాష్ట్రం','राज्य')],
    ['district', t('District','மாவட்டம்','జిల్లా','ज़िला')]
  ];
  const missing = fields.filter(([key]) => !draft[key].trim());
  const changed = photo !== undefined || Object.keys(original).some(key => draft[key] !== original[key]);
  const { prompt, allowLeave, confirmLeave } = useUnsavedChanges(changed || processing);
  const ready = !processing && !user.suspendedAt && !missing.length;
  function clearEdits() {
    allowLeave();
    setEdits(null);
    setPhoto(undefined);
    setPhotoError(false);
  }
  async function choosePhoto(event) {
    const file = event.target.files[0];
    if (!file) return;
    event.target.value = '';
    onEdit();
    setPhotoError(false);
    setProcessing(true);
    try {
      setPhoto(await compressPhoto(file, t));
    } catch {
      setPhotoError(true);
    } finally {
      setProcessing(false);
    }
  }
  function change(field, value) {
    onEdit();
    setEdits({ ...draft, [field]: value });
  }
  const links = [
    ['/my-farm', Tractor, farmTitle(t)],
    ...(user.name ? [
      ['/orders', Package, t('Orders','ஆர்டர்கள்','ఆర్డర్లు','ऑर्डर')],
      ['/fertilizers', ShoppingBag, t('Shop','கடை','షాప్','दुकान')]
    ] : []),
    ['/notifications', Bell, t('Notifications','அறிவிப்புகள்','నోటిఫికేషన్లు','सूचनाएँ')],
    user.admin ? ['/admin', Store, adminTitle(t)]
      : ['/dealer', Store, t('Dealer registration & dashboard','விற்பனையாளர் பதிவு மற்றும் நிர்வாகம்','డీలర్ నమోదు, నిర్వహణ','विक्रेता पंजीकरण और पैनल')],
    ...(user.name && user.phone !== null ? [
      ['/marketplace?sell=1', Store, t('Sell a crop','பயிர் விற்க','పంట అమ్మండి','फ़सल बेचें')],
      ['/tools?sell=1', Tractor, user.operatorRegisteredAt
      ? t('Operator · Add another service','இயக்குநர் · மற்றொரு சேவை சேர்க்கவும்','ఆపరేటర్ · మరో సేవ జోడించండి','चालक · दूसरी सेवा जोड़ें')
      : t('Offer tractor or tool services','டிராக்டர் அல்லது கருவி சேவை வழங்கவும்','ట్రాక్టర్ లేదా పరికర సేవలు అందించండి','ट्रैक्टर या यंत्र सेवाएँ दें')]] : [])
  ];
  return <section className="account-panel profile-settings">
    {prompt}
    <header className="profile-summary">
      {preview ? <img className="profile-photo" src={preview} width="76" height="76" alt={photoLabel} />
        : <UserRound size={52} aria-hidden="true" />}
      <div>
        <h1>{t('My profile', 'என் சுயவிவரம்', 'నా ప్రొఫైల్', 'मेरी प्रोफ़ाइल')}</h1>
        <strong>{user.name || t('Add your name below','கீழே பெயரைச் சேர்க்கவும்','కింద మీ పేరు నమోదు చేయండి','नीचे अपना नाम जोड़ें')}</strong>
        {user.phone ? <span><Phone size={16} aria-hidden="true" />{user.phone}</span>
          : <span>{t('Signed in with Google', 'Google மூலம் உள்நுழைந்துள்ளீர்கள்', 'Google ద్వారా లాగిన్ అయ్యారు', 'Google से लॉग इन किया है')}</span>}
        <span><MapPin size={16} aria-hidden="true" />{[user.district, user.state].filter(Boolean).map(name => placeName(name, t)).join(', ') ||
          t('Choose your district below','கீழே மாவட்டத்தைத் தேர்வு செய்யவும்','కింద జిల్లా ఎంచుకోండి','नीचे अपना ज़िला चुनें')}</span>
      </div>
    </header>
    {!user.suspendedAt && fields.some(([key]) => !original[key].trim()) && <div className="profile-progress">
      <strong>{t('Complete your profile','சுயவிவரத்தை நிறைவு செய்யவும்','ప్రొఫైల్ పూర్తి చేయండి','प्रोफ़ाइल पूरी करें')} · {fields.length - missing.length}/{fields.length}</strong>
      <progress value={fields.length - missing.length} max={fields.length} aria-label={t('Profile progress','சுயவிவர முன்னேற்றம்','ప్రొఫైల్ పురోగతి','प्रोफ़ाइल प्रगति')} />
      <span aria-live="polite">{missing.length
        ? `${t('Still needed','இன்னும் தேவை','ఇంకా కావాలి','अभी ज़रूरी')}: ${missing.map(([, label]) => label).join(', ')}`
        : t('Save your profile to continue.','தொடர சுயவிவரத்தை சேமிக்கவும்.','కొనసాగడానికి ప్రొఫైల్ సేవ్ చేయండి.','आगे बढ़ने के लिए प्रोफ़ाइल सहेजें।')}</span>
      {goal && <small>{t('Next','அடுத்து','తర్వాత','आगे')}: {goal}</small>}
    </div>}
    {mode === 'local' && <small className="farm-warning">{t('Test account · Use fictional details only.', 'சோதனைக் கணக்கு · மாதிரி விவரங்களை மட்டும் பயன்படுத்தவும்.', 'పరీక్ష ఖాతా · కల్పిత వివరాలు మాత్రమే వాడండి.', 'टेस्ट खाता · केवल काल्पनिक जानकारी दें।')}</small>}
    <div className="profile-columns">
      <form onSubmit={event => {
        event.preventDefault();
        if (ready && changed && !busy) onSave({ ...draft, photo }, clearEdits);
      }}>
        <h2>{t('Personal details','தனிப்பட்ட விவரங்கள்','వ్యక్తిగత వివరాలు','व्यक्तिगत जानकारी')}</h2>
        <fieldset disabled={busy || !!user.suspendedAt}>
          <div className="profile-photo-controls">
            <strong>{photoLabel}</strong>
            <small id="photo-visibility">{t('Optional. Public on your active crop and equipment listings after saving.',
              'விருப்பத்தேர்வு. சேமித்ததும் உங்கள் செயலில் உள்ள பயிர் மற்றும் கருவி விளம்பரங்களில் அனைவருக்கும் தெரியும்.',
              'ఐచ్ఛికం. సేవ్ చేసిన తర్వాత మీ క్రియాశీల పంట, పరికర ప్రకటనల్లో అందరికీ కనిపిస్తుంది.',
              'वैकल्पिक। सहेजने के बाद आपकी सक्रिय फ़सल और उपकरण लिस्टिंग पर सबको दिखेगी।')} JPEG, PNG, WebP ≤ 15 MB</small>
            <input hidden ref={photoInput} type="file" aria-label={photoLabel} accept="image/jpeg,image/png,image/webp" onChange={choosePhoto} />
            <div className="profile-actions">
              <button type="button" className="secondary" disabled={processing} aria-describedby="photo-visibility" onClick={() => photoInput.current.click()}>
                {processing ? t('Preparing photo…','படம் தயாராகிறது…','ఫోటో సిద్ధమవుతోంది…','फ़ोटो तैयार हो रही है…')
                  : preview ? t('Change photo','படத்தை மாற்று','ఫోటో మార్చండి','फ़ोटो बदलें')
                    : t('Upload photo','படத்தைப் பதிவேற்று','ఫోటో అప్‌లోడ్ చేయండి','फ़ोटो अपलोड करें')}
              </button>
              {preview && <button type="button" className="secondary" disabled={processing} onClick={() => {
                onEdit();
                setPhotoError(false);
                setPhoto(user.hasProfilePhoto ? null : undefined);
              }}>{t('Remove photo','படத்தை நீக்கு','ఫోటో తీసివేయండి','फ़ोटो हटाएँ')}</button>}
            </div>
            {photoError && <p role="alert">{t('Could not read this photo. Choose a valid JPEG, PNG or WebP up to 15 MB.',
              'படத்தைப் படிக்க முடியவில்லை. 15 MB வரை JPEG, PNG அல்லது WebP படத்தைத் தேர்வு செய்யவும்.',
              'ఫోటో చదవలేకపోయాం. 15 MB వరకు JPEG, PNG లేదా WebP ఎంచుకోండి.',
              'फ़ोटो नहीं पढ़ सके। 15 MB तक की JPEG, PNG या WebP चुनें।')}</p>}
          </div>
          <label>{fields[0][1]}<input required maxLength={80} name="name" value={draft.name} autoComplete="name" onChange={e => change('name', e.target.value)} /></label>
          <LocationFields required state={draft.state} district={draft.district}
            onState={value => change('state', value)} onDistrict={value => change('district', value)} />
        </fieldset>
        <small>{t('Your district sets the default for weather and local stock.',
          'வானிலை மற்றும் உள்ளூர் இருப்புக்கு உங்கள் மாவட்டம் இயல்பாகப் பயன்படுத்தப்படும்.',
          'వాతావరణం, స్థానిక స్టాక్ కోసం మీ జిల్లాను మొదట చూపిస్తాము.',
          'मौसम और स्थानीय स्टॉक के लिए आपका ज़िला डिफ़ॉल्ट रहेगा।')}</small>
        <div className="profile-actions">
          <button disabled={busy || !ready || !changed}>{t('Save profile', 'சேமிக்கவும்', 'సేవ్ చేయండి', 'सहेजें')}</button>
          {changed && <button type="button" className="secondary" disabled={busy || processing} onClick={() => { clearEdits(); onEdit(); }}>
            {t('Discard changes','மாற்றங்களை நீக்கு','మార్పులు రద్దు చేయండి','बदलाव हटाएँ')}
          </button>}
        </div>
        {saved && <span role="status"><Check size={18} aria-hidden="true" />{t('Profile saved', 'சேமிக்கப்பட்டது', 'సేవ్ అయింది', 'सहेजा गया')}</span>}
        {error && <p role="alert">{actionError(error, t)}</p>}
      </form>
      <div className="profile-shortcuts">
        <h2>{t('Quick links','விரைவு இணைப்புகள்','త్వరిత లింకులు','त्वरित लिंक')}</h2>
        {!user.suspendedAt && links.map(([path, Icon, label]) => <Link key={path} to={path}>
          <Icon size={19} aria-hidden="true" />{label}<ChevronRight size={16} aria-hidden="true" />
        </Link>)}
        <button className="secondary" type="button" disabled={busy} onClick={() => confirmLeave(onLogout)}>
          <LogOut size={18} aria-hidden="true" />{t('Sign out', 'வெளியேறு', 'లాగ్ అవుట్', 'लॉग आउट')}
        </button>
      </div>
    </div>
  </section>;
}

export default function Account() {
  const { user, mode, googleEnabled, setUser, t } = useFarm();
  const config = firebaseSettings();
  const loginDisabled = mode === 'disabled' || (mode === 'firebase' && Object.values(config).some(value => !value?.trim()));
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [choice, setChoice] = useState('');
  const goals = [
    ['marketplace', '/marketplace', t('Buy crops','பயிர் வாங்க','పంట కొనండి','फ़सल खरीदें')],
    ['fertilizers', '/fertilizers', t('Shop for supplies','பொருட்கள் வாங்க','సామగ్రి కొనండి','सामान खरीदें')],
    ['seller', '/marketplace?sell=1', t('Sell a crop','பயிர் விற்க','పంట అమ్మండి','फ़सल बेचें')],
    ['operator', '/tools?sell=1', t('Offer a service','சேவை வழங்கு','సేవ అందించండి','सेवा दें')],
    ['tools', '/tools', t('Hire tools','கருவி வாடகை','పరికరాల అద్దె','किराए पर लें')],
    ['my-farm', '/my-farm', farmTitle(t)]
  ];
  const next = params.get('sell') === '1' ? 'seller' : params.get('next');
  const goal = goals.find(([id]) => id === (next || choice));
  const sharedKey = next === 'fertilizers' ? 'stock' : ['marketplace', 'tools'].includes(next) ? 'offer' : null;
  const sharedId = sharedKey && params.get(sharedKey);
  const destination = sharedId && /^[1-9]\d*$/.test(sharedId) && Number.isSafeInteger(Number(sharedId))
    ? `${goal[1]}?${sharedKey}=${sharedId}`
    : goal?.[1] || (['cart', 'orders', 'dealer'].includes(next) ? `/${next}` : null);
  const phoneOnly = ['seller', 'operator', 'tools'].includes(goal?.[0]);
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const verify = useRef(null);
  const container = useRef(null);
  const verifier = useRef(null);
  useEffect(() => () => verifier.current?.clear(), []);

  async function run(action, google = false) {
    setBusy(true);
    setError('');
    setSaved(false);
    try {
      await action();
    } catch (err) {
      if (google && err.code === 'auth/popup-closed-by-user') {
        setError(t('Google sign-in cancelled.', 'Google உள்நுழைவு ரத்து செய்யப்பட்டது.', 'Google లాగిన్ రద్దయింది.', 'Google लॉग इन रद्द हुआ।'));
      } else if (google && err.code === 'auth/popup-blocked') {
        setError(t('Allow pop-ups for this site and try again.', 'இந்தத் தளத்தில் பாப்-அப்களை அனுமதித்து மீண்டும் முயலவும்.', 'ఈ సైట్‌లో పాప్‌అప్‌లను అనుమతించి మళ్లీ ప్రయత్నించండి.', 'इस साइट के लिए पॉप-अप की अनुमति देकर फिर कोशिश करें।'));
      } else if (google) {
        setError(t('Google sign-in failed. Try again or use your phone.', 'Google உள்நுழைவு தோல்வி. மீண்டும் முயலவும் அல்லது கைபேசியைப் பயன்படுத்தவும்.', 'Google లాగిన్ విఫలమైంది. మళ్లీ ప్రయత్నించండి లేదా ఫోన్ ఉపయోగించండి.', 'Google लॉग इन विफल रहा। फिर कोशिश करें या फ़ोन इस्तेमाल करें।'));
      } else if (err.code === 'auth/billing-not-enabled') {
        setError(t('SMS sign-in is unavailable because Firebase billing is off. For testing, check that the number is saved as a test number in this Firebase project.',
          'Firebase கட்டண வசதி செயல்பாட்டில் இல்லை. SMS உள்நுழைவு கிடைக்கவில்லை. சோதனைக்கு இந்தத் திட்டத்தில் எண் சோதனை எண்ணாகச் சேமிக்கப்பட்டுள்ளதா எனச் சரிபார்க்கவும்.',
          'Firebase బిల్లింగ్ ఆఫ్‌లో ఉంది. SMS లాగిన్ అందుబాటులో లేదు. పరీక్ష కోసం ఈ ప్రాజెక్ట్‌లో నంబర్‌ను పరీక్ష నంబర్‌గా సేవ్ చేశారో చూడండి.',
          'Firebase बिलिंग बंद है, इसलिए SMS लॉग इन उपलब्ध नहीं है। परीक्षण के लिए जाँचें कि नंबर इसी प्रोजेक्ट में टेस्ट नंबर के रूप में सेव है।'));
      } else if (err.code === 'auth/operation-not-allowed') {
        setError(t('Phone sign-in is unavailable. Ask the administrator to check Firebase Phone sign-in and the SMS region policy for India (+91).',
          'தொலைபேசி உள்நுழைவு கிடைக்கவில்லை. Firebase தொலைபேசி உள்நுழைவு மற்றும் இந்தியாவுக்கான (+91) SMS பகுதி அமைப்பைச் சரிபார்க்க நிர்வாகியிடம் கேளுங்கள்.',
          'ఫోన్ లాగిన్ అందుబాటులో లేదు. Firebase ఫోన్ లాగిన్, భారత్ (+91) కోసం SMS ప్రాంత విధానాన్ని తనిఖీ చేయమని నిర్వాహకుడిని అడగండి.',
          'फ़ोन लॉग इन उपलब्ध नहीं है। व्यवस्थापक से Firebase फ़ोन लॉग इन और भारत (+91) की SMS क्षेत्र नीति जाँचने को कहें।'));
      } else if (err.code === 'auth/invalid-verification-code') {
        setError(t('Incorrect code. Check the SMS and try again.', 'குறியீடு தவறு. SMS பார்த்து மீண்டும் முயலவும்.', 'కోడ్ తప్పు. SMS చూసి మళ్లీ ప్రయత్నించండి.', 'गलत कोड। SMS देखकर फिर कोशिश करें।'));
      } else if (err.code === 'auth/code-expired') {
        setError(t('Code expired. Start again to get a new code.', 'குறியீடு காலாவதியானது. புதிய குறியீட்டுக்கு மீண்டும் தொடங்கவும்.', 'కోడ్ గడువు ముగిసింది. కొత్త కోడ్ కోసం మళ్లీ ప్రారంభించండి.', 'कोड की अवधि समाप्त हो गई। नए कोड के लिए फिर से शुरू करें।'));
      } else {
        setError(err.message);
      }
    } finally {
      setBusy(false);
    }
  }
  function finishLogin(account) {
    verifier.current?.clear();
    verifier.current = verify.current = null;
    setSent(false);
    setPhone('');
    setCode('');
    setUser(account);
    if (destination && account.name && (!goal || (account.state && account.district))) navigate(destination, { replace: true });
  }
  function googleLogin() {
    run(async () => {
      const auth = await firebaseAuth(config);
      const { GoogleAuthProvider, signInWithPopup } = await import('firebase/auth');
      const credential = await signInWithPopup(auth, new GoogleAuthProvider());
      finishLogin(await exchangeCredential(auth, credential));
    }, true);
  }
  function authenticate(event) {
    event.preventDefault();
    if (busy) return;
    run(async () => {
      if (sent) {
        finishLogin(await verify.current(code));
      } else {
        const number = `+91${phone}`;
        if (mode === 'local') {
          const { id } = await api('/auth/code', { method: 'POST', body: { phone: number } });
          verify.current = value => api('/auth/verify', { method: 'POST', body: { id, code: value } });
        } else {
          verify.current = await sendSMS(number, container.current, verifier, config);
        }
        setSent(true);
      }
    });
  }
  function save(body, clearEdits) {
    run(async () => {
      setUser(await api('/profile', { method: 'PUT', body }));
      clearEdits();
      setSaved(true);
      if (destination) navigate(destination, { replace: true });
    });
  }
  if (user) return <Profile key={user.id} goal={goal?.[2]}
    busy={busy} saved={saved} error={error} onSave={save}
    onEdit={() => { setSaved(false); setError(''); }}
    onLogout={() => run(async () => {
      await api('/logout', { method: 'POST' });
      clearListingDrafts(user.id);
      setUser(null);
    })} />;
  return (
    <section className="account-panel sign-in-panel">
      <h1><UserRound aria-hidden="true" />{sent
        ? t('Verify your number','எண்ணைச் சரிபார்க்கவும்','మీ నంబర్‌ను ధృవీకరించండి','नंबर सत्यापित करें')
        : t('Sign in or register', 'உள்நுழையவும் அல்லது பதிவு செய்யவும்', 'లాగిన్ లేదా నమోదు', 'लॉग इन या पंजीकरण करें')}</h1>
      {!next && !sent && !params.has('sell') && <label className="account-goal">
        {t('What would you like to do?','நீங்கள் என்ன செய்ய விரும்புகிறீர்கள்?','మీరు ఏమి చేయాలనుకుంటున్నారు?','आप क्या करना चाहते हैं?')}
        <select disabled={busy} value={choice} onChange={event => setChoice(event.target.value)}>
          <option value="">{t('Open my profile','என் சுயவிவரம்','నా ప్రొఫైల్','मेरी प्रोफ़ाइल')}</option>
          {goals.map(([id, , label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>}
      {goal && <p className="profile-progress"><strong>{goal[2]}</strong>
        {phoneOnly ? t('Use mobile sign-in. Complete your profile, then continue.', 'கைபேசியில் உள்நுழைந்து சுயவிவரத்தை நிறைவு செய்யவும்.',
          'మొబైల్‌తో లాగిన్ అయి ప్రొఫైల్ పూర్తి చేయండి.', 'मोबाइल से लॉग इन करके प्रोफ़ाइल पूरी करें।')
          : t('Sign in and complete your profile to continue.', 'தொடர உள்நுழைந்து சுயவிவரத்தை நிறைவு செய்யவும்.',
            'కొనసాగడానికి లాగిన్ అయి ప్రొఫైల్ పూర్తి చేయండి.', 'आगे बढ़ने के लिए लॉग इन करके प्रोफ़ाइल पूरी करें।')}
      </p>}
      {mode === 'local' && <p className="farm-warning">{t('Test mode only. No SMS. Read the code in the backend terminal. Use fictional data.', 'சோதனை மட்டும். SMS இல்லை. பின்தளத்தில் குறியீட்டைப் பார்க்கவும். மாதிரி விவரங்களைப் பயன்படுத்தவும்.', 'పరీక్ష మాత్రమే. SMS రాదు. బ్యాకెండ్ టెర్మినల్‌లో కోడ్ చూడండి. నమూనా సమాచారం వాడండి.', 'केवल परीक्षण। SMS नहीं आएगा। बैकएंड टर्मिनल में कोड देखें। काल्पनिक जानकारी दें।')}</p>}
      {loginDisabled && <p role="status">{t('Phone login is not configured. See setup instructions.', 'தொலைபேசி உள்நுழைவு அமைக்கப்படவில்லை.', 'ఫోన్ లాగిన్ ఏర్పాటు కాలేదు.', 'फ़ोन लॉग इन सेट नहीं है।')}</p>}
      {mode === 'loading' && <Loading label={t('Checking session…', 'சரிபார்க்கிறது…', 'తనిఖీ చేస్తోంది…', 'जाँच जारी है…')} />}
      {!loginDisabled && ['firebase', 'local'].includes(mode) && (
        <form key="login" onSubmit={authenticate}>
          {mode === 'firebase' && googleEnabled && !sent && !phoneOnly && <>
            <button type="button" className="secondary" disabled={busy} onClick={googleLogin}>
              {t('Continue with Google', 'Google மூலம் தொடரவும்', 'Googleతో కొనసాగండి', 'Google से जारी रखें')}
            </button>
            <small>{t('Google and phone sign-ins use separate profiles.', 'Google மற்றும் கைபேசி உள்நுழைவுகளுக்குத் தனித்தனி சுயவிவரங்கள் உள்ளன.', 'Google, ఫోన్ లాగిన్‌లకు వేర్వేరు ప్రొఫైళ్లు ఉంటాయి.', 'Google और फ़ोन से लॉग इन करने पर अलग-अलग प्रोफ़ाइल मिलती हैं।')}</small>
            <div className="sign-in-divider">{t('or','அல்லது','లేదా','या')}</div>
          </>}
          <label>{t('Mobile number (+91)', 'கைபேசி எண் (+91)', 'మొబైల్ నంబర్ (+91)', 'मोबाइल नंबर (+91)')}
            <input type="tel" pattern="[6-9][0-9]{9}" maxLength={10} autoComplete="tel-national" value={phone} readOnly={sent || busy} required onChange={event => setPhone(event.target.value)} />
          </label>
          {mode === 'firebase' && <small>{t('Google processes your number for verification and abuse prevention. SMS rates may apply.', 'சரிபார்ப்புக்காக Google உங்கள் எண்ணைப் பயன்படுத்தும். SMS கட்டணம் பொருந்தலாம்.', 'ధృవీకరణకు Google మీ నంబర్‌ను వాడుతుంది. SMS ఛార్జీలు వర్తించవచ్చు.', 'Google सत्यापन के लिए आपके नंबर का उपयोग करता है। SMS शुल्क लग सकता है।')}</small>}
          <div ref={container} />
          {sent && <label>{t('Six-digit code', 'ஆறு இலக்கக் குறியீடு', 'ఆరు అంకెల కోడ్', 'छह अंकों का कोड')}
            <input autoFocus required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} onChange={event => setCode(event.target.value)} />
          </label>}
          <button disabled={busy}>{sent ? <Check size={18} aria-hidden="true" /> : <Phone size={18} aria-hidden="true" />}
            {sent ? t('Verify code','சரிபார்','ధృవీకరించండి','सत्यापित करें') : t('Send code','குறியீடு அனுப்பு','కోడ్ పంపండి','कोड भेजें')}</button>
          {sent && <button type="button" className="secondary" disabled={busy} onClick={() => {
            setCode(''); setSent(false); setError('');
          }}>{t('Start again','மீண்டும் தொடங்கு','మళ్లీ ప్రయత్నించండి','फिर से शुरू करें')}</button>}
        </form>
      )}
      {error && <p role="alert">{actionError(error, t)}</p>}
      {!sent && <Link className="browse-guest" to="/marketplace">{t('Browse crops without signing in','உள்நுழையாமல் பயிர்களைப் பார்க்க','లాగిన్ లేకుండా పంటలు చూడండి','बिना लॉग इन किए फ़सलें देखें')} →</Link>}
    </section>
  );
}
