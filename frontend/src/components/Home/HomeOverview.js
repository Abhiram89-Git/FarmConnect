import { ArrowRight, CalendarDays, Sprout, TrendingUp } from 'lucide-react'
import { Link } from 'react-router-dom'
import { farmTitle, Loading, useFarm } from '../../Farm'
import { placeName } from '../../placeNames'
import { cropNames } from '../MarketPlace/CropPicker'
import { Results, rupees, useResults } from '../MarketPlace/shared'
import { taskName } from './FarmCalendar'

function shortDate(day, lang) {
  return new Date(day).toLocaleDateString(`${lang}-IN`, { month: 'short', day: 'numeric', timeZone: 'UTC' })
}

export function FarmOverview() {
  const { t, user, lang, mode } = useFarm()
  const summary = useResults(user ? '/my-farm/summary' : null, user?.id)
  const names = cropNames(t)
  const welcome = <div className="home-start">
    <h2><Sprout />{farmTitle(t)}</h2>
    <p>{t('Plan crop cycles, track daily work and count down to harvest.',
      'பயிர் சுழற்சியைத் திட்டமிட்டு, தினசரி பணிகளையும் அறுவடை நாட்களையும் கண்காணிக்கவும்.',
      'పంట కాలం, రోజువారీ పనులు, కోతకు మిగిలిన రోజులు చూడండి.',
      'फ़सल चक्र, रोज़ के काम और कटाई तक बचे दिन एक जगह देखें।')}</p>
    <Link className="trade-button trade-primary" to="/my-farm">{user
      ? t('Set up my farm','என் பண்ணையை அமை','నా పొలం నమోదు','खेत जोड़ें')
      : t('Sign in to get started','தொடங்க உள்நுழையவும்','ప్రారంభించడానికి సైన్ ఇన్ చేయండి','शुरू करने के लिए साइन इन करें')} <ArrowRight size={17} /></Link>
  </div>
  return <section className="trade trade-panel home-farm">
    {mode === 'loading' || (user && !summary.rows && !summary.error)
      ? <Loading label={t('Loading farm','பண்ணை ஏற்றப்படுகிறது','పొలం లోడ్ అవుతోంది','खेत लोड हो रहा है')}><div className="home-skeleton" aria-hidden="true" /></Loading>
      : mode === 'unavailable' ? <p>{t('Retry the account connection to view your farm.',
        'உங்கள் பண்ணையைக் காண கணக்கை மீண்டும் இணைக்கவும்.',
        'మీ పొలం చూడటానికి ఖాతాను మళ్లీ కనెక్ట్ చేయండి.',
        'अपना खेत देखने के लिए खाता फिर जोड़ें।')}</p>
      : !user ? welcome : <Results result={summary}>{farm => !farm.name ? welcome : <>
        <Link to="/my-farm" className="home-section-link">
          <h2><Sprout />{farm.name}</h2><ArrowRight />
        </Link>
        <dl className="home-counts">
          <div><dt>{t('Acres','ஏக்கர்','ఎకరాలు','एकड़')}</dt><dd>{farm.acres}</dd></div>
          <div><dt>{t('Active crops','வளரும் பயிர்கள்','ప్రస్తుత పంటలు','सक्रिय फ़सलें')}</dt><dd>{farm.active}</dd></div>
          <div><dt>{t('Pending tasks','நிலுவை பணிகள்','మిగిలిన పనులు','बाकी काम')}</dt><dd>{farm.pending}</dd></div>
        </dl>
        {farm.overdue > 0 && <strong className="farm-warning">
          {t('Overdue tasks','தாமதமான பணிகள்','గడువు దాటిన పనులు','लंबित काम')}: {farm.overdue}
        </strong>}
        {!farm.tasks.length && <p>{t('No pending tasks.','நிலுவை பணிகள் இல்லை.','పనులు మిగలలేదు.','कोई काम बाकी नहीं।')}</p>}
        {farm.tasks.map(row => <Link key={row.id} to="/my-farm" state={{ farmDate: row.date }} className="home-task">
          <CalendarDays size={18} /><span>{taskName(row, t)}</span>
          <time dateTime={row.date}>{new Date(row.date).toLocaleDateString(`${lang}-IN`, { timeZone: 'UTC' })}</time>
        </Link>)}
        {!!farm.harvests?.length && <div className="dashboard-harvest">
          <strong>{t('Upcoming harvests','அடுத்த அறுவடைகள்','రాబోయే కోతలు','आगामी कटाई')}</strong>
          {farm.harvests.map(({ crop, harvest }, index) => <Link className="home-task" key={index} to="/my-farm" state={{ farmDate: harvest }}>
            <Sprout size={18} /><span>{names[crop]} · {shortDate(harvest, lang)}</span>
            <strong>{(Date.parse(harvest) - Date.parse(farm.today)) / 86400000} {t('days','நாட்கள்','రోజులు','दिन')}</strong>
          </Link>)}
          <Link className="trade-button" to="/marketplace?tab=requirements">
            {t('Find buyers','வாங்குபவர்களைத் தேடு','కొనుగోలుదారులను కనుగొనండి','खरीदार खोजें')} <ArrowRight size={16} />
          </Link>
        </div>}
      </>}</Results>}
  </section>
}

export function useMarketHighlights({ state, district }) {
  const local = useResults(state ? `/market-highlights?${new URLSearchParams({ state, district })}` : null, 0)
  const broader = !!district && local.rows?.length === 0
  const statewide = useResults(broader ? `/market-highlights?${new URLSearchParams({ state })}` : null, 0)
  return { result: broader ? statewide : local, broader }
}

export function MarketHighlights() {
  const { t, lang, area } = useFarm()
  const { state, district } = area
  const { result, broader } = useMarketHighlights(area)
  const names = cropNames(t)
  return <section className="home-markets trade trade-panel">
    <Link to="/marketplace#mandi-title" className="home-section-link">
      <h2><TrendingUp />{t('Market highlights','சந்தை நிலவரம்','మార్కెట్ ధరలు','मंडी की झलक')}</h2><ArrowRight />
    </Link>
    {!state ? <p>{t('Choose a district for local prices.','உள்ளூர் விலைக்கு மாவட்டம் தேர்ந்தெடுக்கவும்.',
      'స్థానిక ధరల కోసం జిల్లా ఎంచుకోండి.','स्थानीय भाव के लिए ज़िला चुनें।')}</p> :
      <Results result={result}>{rows => rows.length ? <>
        {broader && <p>{t('No recent district reports. Showing saved prices from other districts.',
          'சமீபத்திய மாவட்டத் தரவு இல்லை. பிற மாவட்டங்களின் சேமித்த விலைகள்.',
          'తాజా జిల్లా నివేదికలు లేవు. ఇతర జిల్లాల నిల్వ ధరలు చూపుతున్నాం.',
          'हाल के ज़िला भाव नहीं मिले। अन्य ज़िलों के सहेजे हुए भाव दिखाए गए हैं।')}</p>}
        <small>{placeName(broader ? state : district || state, t)} · {t('Saved modal prices','சேமித்த பொதுவான விலை','నిల్వ చేసిన సాధారణ ధరలు','सहेजे गए सामान्य भाव')} / 100 kg</small>
        <div className="home-quotes">
          {rows.map(row => <article key={row.commodity}>
            <strong>{names[row.commodity.toLowerCase().replaceAll(' ', '-')] || row.commodity}</strong>
            <b>{rupees(row.modal, lang)}</b>
            <small>{[row.variety, row.grade, placeName(row.market, t), !district || broader ? placeName(row.district, t) : ''].filter(Boolean).join(' · ')}</small>
            <time dateTime={row.date}>{shortDate(row.date, lang)}</time>
          </article>)}
        </div>
      </> : <Link to="/marketplace#mandi-title" className="home-more">
        {t('No recent local reports saved. Check state prices →','சமீபத்திய உள்ளூர் பதிவு இல்லை. மாநில விலைகள் →',
          'ఇటీవలి స్థానిక నివేదికలు లేవు. రాష్ట్ర ధరలు చూడండి →','हाल के स्थानीय भाव नहीं मिले। राज्य के भाव देखें →')}
      </Link>}</Results>}
  </section>
}
