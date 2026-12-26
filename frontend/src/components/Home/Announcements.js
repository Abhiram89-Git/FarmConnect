import { useState } from 'react'
import { api, useFarm } from '../../Farm'
import { Failure, useAction } from '../MarketPlace/shared'

export default function Announcements() {
  const { t } = useFarm()
  const [message, setMessage] = useState('')
  const [preview, setPreview] = useState(null)
  const [sent, setSent] = useState(null)
  const { run, error, busy } = useAction()
  function publish() {
    run(async () => {
      const { recipients } = await api('/admin/announcements', {
        method: 'POST', body: { ...preview, confirmed: true }
      })
      setSent(recipients)
      setPreview(null)
      setMessage('')
    })
  }
  return <section className="trade-panel trade-stack">
    <h2>{t('Announcements', 'அறிவிப்புகள்', 'ప్రకటనలు', 'घोषणाएँ')}</h2>
    <p>{t('This goes to the inbox of every current account, including admins. It cannot be recalled.',
      'நிர்வாகிகள் உட்பட தற்போதுள்ள அனைத்து கணக்குகளுக்கும் அனுப்பப்படும். திரும்பப் பெற முடியாது.',
      'నిర్వాహకులతో సహా ప్రస్తుత ఖాతాలన్నింటికీ పంపబడుతుంది. వెనక్కి తీసుకోలేరు.',
      'यह प्रशासकों सहित सभी मौजूदा खातों के इनबॉक्स में जाएगा। इसे वापस नहीं लिया जा सकता।')}</p>
    {preview ? <>
      <p className="announcement-message">{preview.message}</p>
      <div className="trade-row">
        <button className="trade-button" disabled={busy} onClick={() => setPreview(null)}>
          {t('Edit', 'திருத்து', 'సవరించు', 'संपादित करें')}
        </button>
        <button className="trade-button trade-primary" disabled={busy} onClick={publish}>
          {t('Confirm and send to all', 'உறுதிசெய்து அனைவருக்கும் அனுப்பு', 'నిర్ధారించి అందరికీ పంపండి', 'पुष्टि करें और सभी को भेजें')}
        </button>
      </div>
      <Failure error={error} />
    </> : <>
      <label>{t('Announcement message', 'அறிவிப்பு செய்தி', 'ప్రకటన సందేశం', 'घोषणा संदेश')}
        <textarea rows={3} maxLength={500} value={message} onChange={event => {
          setSent(null)
          setMessage(event.target.value)
        }} />
      </label>
      <div className="trade-row">
        <small>{message.length}/500</small>
        <button className="trade-button" disabled={!message.trim()} onClick={() => setPreview({
          message: message.trim(), requestId: crypto.randomUUID()
        })}>{t('Preview announcement', 'அறிவிப்பு முன்னோட்டம்', 'ప్రకటన ప్రివ్యూ', 'घोषणा का पूर्वावलोकन')}</button>
      </div>
      {sent !== null && <p role="status">{t('Accounts notified', 'அறிவிக்கப்பட்ட கணக்குகள்', 'తెలియజేసిన ఖాతాలు', 'सूचित खाते')}: {sent}</p>}
    </>}
  </section>
}
