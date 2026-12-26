import { useState } from 'react'
import { api, useFarm } from '../../Farm'
import { placeName } from '../../placeNames'
import { Failure, Pagination, Results, useAction, useResults } from '../MarketPlace/shared'

function AccountStatus({ account, refresh }) {
  const { t, user } = useFarm()
  const [confirming, setConfirming] = useState(false)
  const { busy, error, run } = useAction()
  const suspended = account.suspendedAt != null
  const action = suspended ? t('Reactivate','மீண்டும் செயல்படுத்து','తిరిగి ప్రారంభించు','फिर सक्रिय करें')
    : t('Suspend','இடைநிறுத்து','నిలిపివేయి','निलंबित करें')
  const protectedAccount = user.id === account.id || (account.admin && !suspended)
  function changeStatus() {
    run(async () => {
      await api(`/admin/users/${account.id}/suspension`, {
        method: 'PATCH', body: { suspend: !suspended, suspendedAt: account.suspendedAt, confirmed: true }
      })
      refresh()
    })
  }
  return <>
    <div className="trade-row">
      <strong>{suspended ? t('Suspended','இடைநிறுத்தப்பட்டது','నిలిపివేయబడింది','निलंबित')
        : account.admin ? t('Admin','நிர்வாகி','నిర్వాహకుడు','प्रशासक') : t('Active','செயலில்','క్రియాశీలం','सक्रिय')}</strong>
      {!protectedAccount && !confirming && <button className="trade-button" onClick={() => setConfirming(true)}>
        {action} #{account.id}
      </button>}
    </div>
    {confirming && <div className="trade-stack account-confirmation">
      <strong>{action} #{account.id}?</strong>
      <p>{suspended
        ? t('New activity resumes and eligible listings become visible again.', 'புதிய செயல்பாடுகளும் தகுதியுள்ள பட்டியல்களும் மீண்டும் செயல்படும்.', 'కొత్త కార్యకలాపాలు తిరిగి ప్రారంభమవుతాయి. అర్హమైన జాబితాలు మళ్లీ కనిపిస్తాయి.', 'नई गतिविधियाँ फिर शुरू होंगी और पात्र लिस्टिंग फिर दिखेंगी।')
        : t('Hide listings and stock and block new activity. Existing orders and bookings can still be managed.', 'பட்டியல்கள் மற்றும் இருப்பு மறைக்கப்படும். புதிய செயல்கள் தடுக்கப்படும். பழைய ஆர்டர்களையும் முன்பதிவுகளையும் நிர்வகிக்கலாம்.', 'జాబితాలు, స్టాక్ దాచబడతాయి. కొత్త కార్యకలాపాలు ఆగుతాయి. పాత ఆర్డర్లు, బుకింగ్‌లను నిర్వహించవచ్చు.', 'लिस्टिंग और स्टॉक छिपेंगे और नई गतिविधियाँ रुकेंगी। पुराने ऑर्डर और बुकिंग का प्रबंधन जारी रहेगा।')}</p>
      <div className="trade-row">
        <button className="trade-button" disabled={busy} onClick={() => setConfirming(false)}>{t('Cancel','ரத்து செய்','రద్దు','रद्द करें')}</button>
        <button className="trade-button trade-primary" disabled={busy} onClick={changeStatus}>{t('Confirm','உறுதிசெய்','నిర్ధారించండి','पुष्टि करें')}</button>
      </div>
      <Failure error={error} />
    </div>}
  </>
}

export default function UserDirectory({ revision, refresh }) {
  const { t } = useFarm()
  const [query, setQuery] = useState('')
  const [provider, setProvider] = useState('all')
  const [page, setPage] = useState(1)
  const params = new URLSearchParams({ q: query.trim(), provider, page })
  const result = useResults(`/admin/users?${params}`, revision, query.trim() ? 300 : 0)
  const phone = t('Phone', 'தொலைபேசி', 'ఫోన్', 'फ़ोन')
  return <section className="trade-panel trade-stack" aria-labelledby="user-management">
    <h2 id="user-management">{t('User management', 'பயனர் நிர்வாகம்', 'వినియోగదారుల నిర్వహణ', 'उपयोगकर्ता प्रबंधन')}</h2>
    <div className="trade-fields">
      <label>{t('Search by name, district or state', 'பெயர், மாவட்டம் அல்லது மாநிலம் மூலம் தேடவும்', 'పేరు, జిల్లా లేదా రాష్ట్రంతో వెతకండి', 'नाम, ज़िला या राज्य से खोजें')}
        <input type="search" maxLength={80} value={query} onChange={event => {
          setQuery(event.target.value)
          setPage(1)
        }} />
      </label>
      <label>{t('Sign-in method', 'உள்நுழைவு முறை', 'లాగిన్ విధానం', 'लॉग इन का तरीका')}
        <select value={provider} onChange={event => {
          setProvider(event.target.value)
          setPage(1)
        }}>
          <option value="all">{t('All', 'அனைத்தும்', 'అన్నీ', 'सभी')}</option>
          <option value="google">Google</option>
          <option value="phone">{phone}</option>
        </select>
      </label>
    </div>
    <Results result={result}>{({ users, hasMore }) => <>
      {users.length ? <ul className="admin-users">
        {users.map(user => <li key={`${user.id}:${user.suspendedAt}`}>
          <strong>#{user.id} · {user.name || t('No name yet', 'பெயர் இல்லை', 'పేరు లేదు', 'नाम नहीं दिया गया')}</strong>
          <span>{[user.district, user.state].filter(Boolean).map(value => placeName(value, t)).join(', ')}</span>
          <span>{user.provider === 'google' ? 'Google' : phone}</span>
          <AccountStatus account={user} refresh={refresh} />
        </li>)}
      </ul> : <p role="status">{t('No matching accounts', 'பொருந்தும் கணக்குகள் இல்லை', 'సరిపోలే ఖాతాలు లేవు', 'कोई खाता नहीं मिला')}</p>}
      <Pagination page={page} setPage={setPage} hasMore={hasMore} />
    </>}</Results>
  </section>
}
