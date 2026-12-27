import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { Bell } from 'lucide-react'
import { api, useFarm } from './Farm'
import { locationLabel, placeName } from './placeNames'
import { Failure, rupees, useAction } from './components/MarketPlace/shared'
import { weatherAdvice } from './weatherAlerts'
import { taskName, taskStatus } from './components/Home/FarmCalendar'

export function useNotifications(userId) {
  const { weatherNotice } = useFarm()
  const { pathname } = useLocation()
  const [feed, setFeed] = useState({})
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    if (!userId) {
      setFeed({})
      return
    }
    const controller = new AbortController()
    const { signal } = controller
    let loading = false
    async function load() {
      if (loading || document.hidden || !navigator.onLine) return
      loading = true
      try {
        const rows = await api('/notifications', { signal })
        if (!signal.aborted) setFeed({ userId, rows })
      } catch (error) {
        if (!signal.aborted) setFeed({ userId, error })
      } finally {
        loading = false
      }
    }
    load()
    const timer = setInterval(load, 30000)
    document.addEventListener('visibilitychange', load)
    window.addEventListener('online', load)
    return () => {
      controller.abort()
      clearInterval(timer)
      document.removeEventListener('visibilitychange', load)
      window.removeEventListener('online', load)
    }
  }, [userId, pathname, revision])
  const current = feed.userId === userId ? feed : {}
  const unreadRows = current.rows?.filter(row => !row.readAt)
  const order = unreadRows?.find(row => !['farm', 'price'].includes(row.audience))
  const reminder = unreadRows?.find(row => ['farm', 'price'].includes(row.audience))
  const unread = weatherNotice && !weatherNotice.read ? (unreadRows?.length || 0) + 1 : unreadRows?.length
  return { ...current, unread, order, reminder, refresh: () => setRevision(n => n + 1) }
}

export function NotificationBell({ feed, title }) {
  const { t } = useFarm()
  const count = feed.error && !feed.unread ? '!' : feed.unread
  const label = count === '!' ? t('Notifications unavailable','அறிவிப்புகள் கிடைக்கவில்லை','నోటిఫికేషన్లు అందుబాటులో లేవు','सूचनाएँ उपलब्ध नहीं हैं')
    : count === undefined ? title : `${title} (${count})`
  return <NavLink to="/notifications" aria-label={label} title={label}>
    <Bell size={20} aria-hidden="true" />
    {!!count && <b>{count}</b>}
  </NavLink>
}

export function Notifications({ feed, title }) {
  const { t, lang, weatherNotice, setWeatherNotice } = useFarm()
  const advice = weatherAdvice(t)
  const { run, busy, error } = useAction()
  const messages = {
    placed: t('Order placed','ஆர்டர் செய்யப்பட்டது','ఆర్డర్ చేశారు','ऑर्डर दिया गया'),
    confirmed: t('Order confirmed','ஆர்டர் உறுதி செய்யப்பட்டது','ఆర్డర్ నిర్ధారించారు','ऑर्डर की पुष्टि हुई'),
    dispatched: t('Order dispatched','ஆர்டர் அனுப்பப்பட்டது','ఆర్డర్ పంపారు','ऑर्डर भेजा गया'),
    delivered: t('Order delivered','ஆர்டர் வழங்கப்பட்டது','ఆర్డర్ అందించారు','ऑर्डर पहुँचाया गया'),
    cancelled: t('Order cancelled','ஆர்டர் ரத்தானது','ఆర్డర్ రద్దైంది','ऑर्डर रद्द किया गया')
  }
  function markRead() {
    run(async () => {
      if (feed.order) {
        await api('/notifications/read', { method: 'PATCH', body: { through: feed.order.id } })
        feed.refresh()
      }
      if (feed.reminder) {
        const { revision, day } = feed.reminder
        const priceIds = feed.rows.filter(row => row.audience === 'price' && !row.readAt).map(row => row.id)
        await api('/my-farm', { method: 'PATCH', body: { kind: 'reminders', action: 'read', revision, day, priceIds } })
        feed.refresh()
      }
      if (weatherNotice) setWeatherNotice(current => current === weatherNotice ? { ...current, read: true } : current)
    })
  }
  return <section className="trade trade-stack notification-list">
    <div className="trade-row">
      <h1>{title}</h1>
      {!!feed.unread && <button className="trade-button" disabled={busy} onClick={markRead}>
        {t('Mark all as read','அனைத்தையும் படித்ததாகக் குறி','అన్నీ చదివినట్లు గుర్తించండి','सभी को पढ़ा हुआ चिह्नित करें')}
      </button>}
    </div>
    <Failure error={error} />
    <Failure error={feed.error} retry={feed.refresh} />
    {!feed.rows && !feed.error && <p role="status">{t('Loading…','ஏற்றுகிறது…','లోడ్ అవుతోంది…','लोड हो रहा है…')}</p>}
    {!weatherNotice && feed.rows?.length === 0 && <p>{t('No notifications yet.','அறிவிப்புகள் இல்லை.','నోటిఫికేషన్లు లేవు.','अभी कोई सूचना नहीं है।')}</p>}
    {weatherNotice && <article className={`trade-panel notification-row${weatherNotice.read ? '' : ' unread'}`}>
      <strong>{t('Weather reminders','வானிலை நினைவூட்டல்கள்','వాతావరణ సూచనలు','मौसम के सुझाव')} · {locationLabel(weatherNotice.location, t)}</strong>
      {weatherNotice.alerts.map(key => <p key={key}>{advice[key]}</p>)}
      <small>{!weatherNotice.read && `${t('Unread','படிக்காதது','చదవలేదు','अपठित')} · `}{weatherNotice.time.replace('T', ' ')}</small>
    </article>}
    {feed.rows?.map(row => {
      const className = `trade-panel notification-row${row.readAt ? '' : ' unread'}`
      const unread = !row.readAt && `${t('Unread','படிக்காதது','చదవలేదు','अपठित')} · `
      if (row.audience === 'price') return <Link key={`price-${row.id}`} className={className} to="/marketplace#price-watches">
        <strong>{t('Price alert','விலை அறிவிப்பு','ధర అలర్ట్','भाव अलर्ट')} · {[row.commodity, row.variety, row.grade].filter(Boolean).join(' · ')}</strong>
        <span>{[row.market, row.district, row.state].map(value => placeName(value, t)).join(', ')}</span>
        <small>{unread}{row.date} · {rupees(row.modal, lang)} {row.direction === 'above' ? '≥' : '≤'} {rupees(row.target, lang)} / 100 kg</small>
      </Link>
      if (row.audience === 'farm') return <Link key={`farm-${row.id}`} className={className} to="/my-farm" state={{ farmDate: row.date }}>
        <strong>{taskName(row, t)}</strong>
        <small>{unread}{taskStatus(row.stage, t)} · {new Date(row.date).toLocaleDateString(`${lang}-IN`, { dateStyle: 'medium', timeZone: 'UTC' })}</small>
      </Link>
      const timestamp = <small>{unread}{new Date(row.createdAt).toLocaleString(`${lang}-IN`)}</small>
      if (row.audience === 'announcement') return <article key={row.id} className={className}>
        <strong>{t('FarmConnect announcement','FarmConnect அறிவிப்பு','FarmConnect ప్రకటన','FarmConnect घोषणा')}</strong>
        <p className="announcement-message">{row.announcement}</p>
        {timestamp}
      </article>
      const seller = row.audience === 'seller'
      const message = seller && row.stage === 'placed' ? t('New customer order','புதிய வாடிக்கையாளர் ஆர்டர்','కొత్త కస్టమర్ ఆర్డర్','नया ग्राहक ऑर्डर') : messages[row.stage]
      return <Link key={row.id} className={className} to={seller ? '/dealer' : '/orders'}>
        <strong>{row.audience === 'demo' && `${t('Test','சோதனை','పరీక్ష','टेस्ट')} · `}{message} #{row.orderId}</strong>
        {timestamp}
      </Link>
    })}
  </section>
}
