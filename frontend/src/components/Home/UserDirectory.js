import { useState } from 'react'
import { useFarm } from '../../Farm'
import { placeName } from '../../placeNames'
import { Results, useResults } from '../MarketPlace/shared'

export default function UserDirectory({ revision }) {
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
        {users.map(user => <li key={user.id}>
          <strong>#{user.id} · {user.name || t('No name yet', 'பெயர் இல்லை', 'పేరు లేదు', 'नाम नहीं दिया गया')}</strong>
          <span>{[user.district, user.state].filter(Boolean).map(value => placeName(value, t)).join(', ')}</span>
          <span>{user.provider === 'google' ? 'Google' : phone}</span>
        </li>)}
      </ul> : <p role="status">{t('No matching accounts', 'பொருந்தும் கணக்குகள் இல்லை', 'సరిపోలే ఖాతాలు లేవు', 'कोई खाता नहीं मिला')}</p>}
      {(page > 1 || hasMore) && <div className="trade-row">
        <button className="trade-button" disabled={page === 1} onClick={() => setPage(page - 1)}>{t('Previous', 'முந்தைய', 'మునుపటి', 'पिछला')}</button>
        <span>{t('Page', 'பக்கம்', 'పేజీ', 'पृष्ठ')} {page}</span>
        <button className="trade-button" disabled={!hasMore} onClick={() => setPage(page + 1)}>{t('Next', 'அடுத்தது', 'తదుపరి', 'अगला')}</button>
      </div>}
    </>}</Results>
  </section>
}
