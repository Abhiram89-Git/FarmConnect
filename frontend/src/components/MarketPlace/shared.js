import { useEffect, useState } from 'react'
import { Phone } from 'lucide-react'
import { api, Loading, useFarm } from '../../Farm'
import { actionError } from '../../actionErrors'

export function OrderAddress({ order }) {
  const { t } = useFarm()
  return <details className="order-address">
    <summary>{t('Delivery address','விநியோக முகவரி','డెలివరీ చిరునామా','डिलीवरी पता')}</summary>
    <p>{order.address} · {order.pin}</p>
  </details>
}

export function BrowseFilters({ active, children }) {
  const { t } = useFarm()
  const count = active.filter(Boolean).length
  return <details className="browse-filters">
    <summary>{t('Sort & filter','வரிசை மற்றும் வடிகட்டி','క్రమం, ఫిల్టర్లు','क्रम और फ़िल्टर')}{count > 0 && ` (${count})`}</summary>
    {children}
  </details>
}

export function useResults(path, revision, delay = 0, poll = false) {
  const [result, setResult] = useState({})
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    const { signal } = controller
    let pending = false
    async function load() {
      if (pending) return
      pending = true
      try {
        const rows = await api(path, { signal })
        if (!signal.aborted) setResult({ path, revision, rows, attempt })
      } catch (error) {
        if (!signal.aborted) setResult(previous => {
          if (poll && previous.path === path && previous.revision === revision && previous.rows) {
            return { ...previous, attempt, refreshError: error }
          }
          return { path, revision, error, attempt }
        })
      } finally {
        pending = false
      }
    }
    const timer = setTimeout(load, delay)
    const refresh = () => {
      if (!document.hidden && navigator.onLine) load()
    }
    let interval
    if (poll) {
      interval = setInterval(refresh, 30000)
      window.addEventListener('online', refresh)
      document.addEventListener('visibilitychange', refresh)
    }
    return () => {
      controller.abort()
      clearTimeout(timer)
      clearInterval(interval)
      window.removeEventListener('online', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [path, revision, delay, attempt, poll])
  if (result.path !== path || result.revision !== revision || result.attempt !== attempt) return {}
  return result.error || result.refreshError ? { ...result, retry: () => setAttempt(n => n + 1) } : result
}

export function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  async function run(action) {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await action()
    } catch (error) {
      setError(error)
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, run }
}

export function Failure({ error, retry }) {
  const { t } = useFarm()
  if (!error) return null
  return <p className="trade-error" role="alert">
    {retry && error.message !== 'Request timed out. Please try again.'
      ? t('Could not load this information.', 'தகவலைப் பெற முடியவில்லை.', 'వివరాలు అందుబాటులో లేవు.', 'जानकारी लोड नहीं हुई।') : actionError(error.message, t)}
    {retry && <button type="button" className="trade-button" onClick={retry}>{t('Retry','மீண்டும் முயலவும்','మళ్లీ ప్రయత్నించండి','फिर कोशिश करें')}</button>}
  </p>
}

export function Pagination({ page, setPage, hasMore }) {
  const { t } = useFarm()
  if (page === 1 && !hasMore) return null
  return <div className="trade-row">
    <button className="trade-button" disabled={page === 1} onClick={() => setPage(page - 1)}>{t('Previous', 'முந்தைய', 'మునుపటి', 'पिछला')}</button>
    <span>{t('Page', 'பக்கம்', 'పేజీ', 'पृष्ठ')} {page}</span>
    <button className="trade-button" disabled={!hasMore} onClick={() => setPage(page + 1)}>{t('Next', 'அடுத்தது', 'తదుపరి', 'अगला')}</button>
  </div>
}

export function Results({ result, children, loadingLabel }) {
  if (result.error) return <Failure error={result.error} retry={result.retry} />
  if (!result.rows) return <Loading label={loadingLabel} />
  return <>{result.refreshError && <Failure error={result.refreshError} retry={result.retry} />}{children(result.rows)}</>
}

export function Call({ name, phone }) {
  return <a className="trade-button" href={`tel:${phone.replace(/[^\d+]/g, '')}`}>
    <Phone size={17} aria-hidden="true" /> {name} · {phone}
  </a>
}

export function rupees(value, lang) {
  return new Intl.NumberFormat(`${lang}-IN`, {
    style: 'currency', currency: 'INR', minimumFractionDigits: 0,
  }).format(value)
}
