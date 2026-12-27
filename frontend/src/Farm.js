import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import { Mic, MicOff, Search } from 'lucide-react';

export const languages = { en: 'English', ta: 'தமிழ்', te: 'తెలుగు', hi: 'हिन्दी' };
export const FarmContext = createContext(null);
export const useFarm = () => useContext(FarmContext);

export const adminTitle = t => t('Admin dashboard', 'நிர்வாகப் பலகம்', 'నిర్వాహక డ్యాష్‌బోర్డ్', 'प्रशासन पैनल');

export function PhoneRequired() {
  const { t } = useFarm();
  return <small className="farm-warning">{t(
    'Sign out and use mobile sign-in for selling, equipment bookings, dealer registration and real orders.',
    'விற்பனை, கருவி முன்பதிவு, விற்பனையாளர் பதிவு மற்றும் உண்மையான ஆர்டர்களுக்கு வெளியேறி கைபேசி மூலம் உள்நுழையவும்.',
    'అమ్మకాలు, పరికరాల బుకింగ్, డీలర్ నమోదు, నిజమైన ఆర్డర్ల కోసం లాగ్ అవుట్ చేసి ఫోన్‌తో లాగిన్ అవ్వండి.',
    'बिक्री, उपकरण बुकिंग, डीलर पंजीकरण और असली ऑर्डर के लिए लॉग आउट करके मोबाइल से लॉग इन करें।'
  )}</small>;
}

export async function api(path, { body, ...options } = {}) {
  const response = await fetch(`/api${path}`, {
    ...options,
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-FarmConnect': '1' },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('FarmConnect API unavailable. Check the backend and restart the frontend proxy.');
  }
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || `Request failed (${response.status})`);
  return result;
}

const translators = {
  en: en => en,
  ta: (en, ta) => ta || en,
  te: (en, ta, te) => te || en,
  hi: (en, ta, te, hi) => hi || en
};

export const farmTitle = t => t('My Farm', 'என் பண்ணை', 'నా పొలం', 'मेरा खेत');

export function FarmProvider({ children, offline = false }) {
  const [lang, setLang] = useState(() => {
    const saved = localStorage.getItem('farmLanguage');
    return Object.keys(languages).includes(saved) ? saved : 'en';
  });
  const [session, setSession] = useState({ mode: 'loading', user: null });
  const [areas, setAreas] = useState([]);
  const [areaError, setAreaError] = useState('');
  const [manual, setManual] = useState(null);
  const [weatherNotice, setWeatherNotice] = useState(null);
  useEffect(() => {
    if (!weatherNotice) return;
    const timer = setTimeout(() => setWeatherNotice(null), Math.max(0, weatherNotice.expires - Date.now()));
    return () => clearTimeout(timer);
  }, [weatherNotice]);
  const profile = session.user;
  const selected = manual || profile;
  const state = selected?.state?.trim() || '';
  const district = selected?.district?.trim() || '';
  const coverage = areas.find(item => item.state.toLowerCase() === state.toLowerCase() &&
    item.district.toLowerCase() === district.toLowerCase());
  const area = coverage || { state, district, stock: [] };
  function selectArea(value) {
    setWeatherNotice(null);
    setManual(value ? { state: value.state, district: value.district } : null);
  }
  const [error, setError] = useState('');
  useEffect(() => {
    localStorage.setItem('farmLanguage', lang);
    document.documentElement.lang = lang;
  }, [lang]);
  useEffect(() => {
    if (offline) return;
    const controller = new AbortController();
    api('/session', { signal: controller.signal }).then(setSession).catch(err => {
      if (!controller.signal.aborted) setError(err.message);
    });
    api('/areas', { signal: controller.signal }).then(setAreas).catch(err => {
      if (!controller.signal.aborted) setAreaError(err.message);
    });
    return () => controller.abort();
  }, [offline]);
  const setUser = user => {
    setWeatherNotice(null);
    if (!user) setManual(null);
    setSession(prev => ({ ...prev, user }));
  };
  const t = translators[lang];
  return (
    <FarmContext.Provider value={{ ...session, setUser, lang, setLang, t: translators[lang], areas, area, selectArea, weatherNotice, setWeatherNotice }}>
      {(areaError || error) && <div className="farm-warning" role="alert">
        {error ? t('Could not connect to your account.', 'கணக்கை இணைக்க முடியவில்லை.', 'ఖాతాకు కనెక్ట్ కాలేదు.', 'खाता नहीं जुड़ा।')
          : t('Districts unavailable.', 'மாவட்டங்களைப் பெற முடியவில்லை.', 'జిల్లాలు అందుబాటులో లేవు.', 'ज़िले उपलब्ध नहीं हैं।')}
        <button onClick={() => window.location.reload()}>{t('Retry','மீண்டும் முயலவும்','మళ్లీ ప్రయత్నించండి','फिर कोशिश करें')}</button>
      </div>}
      {children}
    </FarmContext.Provider>
  );
}

export function useDictation(onTranscript) {
  const { lang, t } = useFarm();
  const recognition = useRef(null);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState('');
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  const cancel = useCallback(() => {
    const current = recognition.current;
    if (current) {
      current.onresult = current.onerror = current.onend = null;
      current.abort();
      recognition.current = null;
    }
    setListening(false);
    setError('');
  }, []);
  useEffect(() => cancel, [lang, cancel]);

  function toggle() {
    if (recognition.current) return recognition.current.stop();
    setError('');
    try {
      const speech = new Speech();
      speech.lang = `${lang}-IN`;
      speech.onresult = event => onTranscript(event.results[0][0].transcript.trim());
      speech.onerror = event => setError(['not-allowed', 'service-not-allowed'].includes(event.error)
        ? t('Microphone access blocked. Allow it in browser settings or type instead.', 'மைக்ரோஃபோனை அனுமதிக்கவும் அல்லது தட்டச்சு செய்யவும்.', 'మైక్రోఫోన్‌కు అనుమతి ఇవ్వండి లేదా టైప్ చేయండి.', 'माइक्रोफ़ोन की अनुमति दें या टाइप करें।')
        : `${t('Voice input unavailable', 'குரல் உள்ளீடு கிடைக்கவில்லை', 'వాయిస్ ఇన్‌పుట్ అందుబాటులో లేదు', 'आवाज़ से इनपुट उपलब्ध नहीं है')}: ${event.error}`);
      speech.onend = () => { recognition.current = null; setListening(false); };
      recognition.current = speech;
      setListening(true);
      speech.start();
    } catch (err) {
      recognition.current = null;
      setListening(false);
      setError(err.message);
    }
  }
  return { supported: Boolean(Speech), listening, toggle, cancel, error, setError };
}

export function VoiceSearch({ label, value, onChange, suggestions = [], onSelect, maxLength = 150 }) {
  const { t } = useFarm();
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const visible = open && !!value.trim() && suggestions.length > 0;
  function change(next) {
    setError('');
    setActive(-1);
    setOpen(true);
    onChange(next);
  }
  function choose(item) {
    setOpen(false);
    setActive(-1);
    if (onSelect) onSelect(item);
    else onChange(item.label);
  }
  function keyDown(event) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Escape' && visible) {
      event.preventDefault();
      setOpen(false);
    } else if (suggestions.length && ['ArrowDown', 'ArrowUp'].includes(event.key)) {
      event.preventDefault();
      setOpen(true);
      const next = event.key === 'ArrowDown' ? (active + 1) % suggestions.length
        : active <= 0 ? suggestions.length - 1 : active - 1;
      setActive(next);
      document.getElementById(`${listId}-${next}`)?.scrollIntoView?.({ block: 'nearest' });
    } else if (visible && event.key === 'Enter') {
      event.preventDefault();
      choose(suggestions[active] || suggestions[0]);
    }
  }
  const { supported, listening, toggle, error, setError } = useDictation(change);
  const action = listening ? t('Stop listening', 'நிறுத்து', 'ఆపండి', 'रोकें') :
    t('Voice search', 'குரல் தேடல்', 'వాయిస్ శోధన', 'वॉइस खोज');
  return (
    <div className="voice-field" onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }}>
      <div className="search-bar">
        <Search size={19} aria-hidden="true" />
        <input type="search" aria-label={label} placeholder={label} value={value} autoComplete="off"
          maxLength={maxLength} aria-autocomplete="list" aria-controls={visible ? listId : undefined}
          aria-activedescendant={visible && suggestions[active] ? `${listId}-${active}` : undefined}
          onFocus={() => { setActive(-1); setOpen(true); }} onKeyDown={keyDown}
          onChange={event => change(event.target.value)} />
        {supported && <button type="button" className="voice-toggle" onClick={toggle} title={action} aria-label={action} aria-pressed={listening}>
          {listening ? <MicOff size={20} /> : <Mic size={20} />}
        </button>}
      </div>
      {visible && <ul className="farm-suggestions" role="listbox" id={listId} aria-label={label}>
        {suggestions.map((item, i) => <li key={`${item.label}-${i}`} id={`${listId}-${i}`}
          role="option" aria-selected={active === i} onMouseDown={e => e.preventDefault()}
          onClick={() => choose(item)}>
          <span>{item.label}</span>{item.detail && <small>{item.detail}</small>}
        </li>)}
      </ul>}
      {error && <small role="alert">{error}</small>}
    </div>
  );
}

export function matchingNames(names, value) {
  const query = value.trim().toLowerCase();
  if (!query) return [];
  return [...new Set(names)].filter(name => name.toLowerCase().includes(query))
    .slice(0, 6).map(label => ({ label }));
}
