import { lazy, Suspense, useRef, useState } from 'react'
import { Copy, Download, Share2 } from 'lucide-react'
import { useFarm } from '../Farm'

const QRCode = lazy(() => import('qrcode.react').then(module => ({ default: module.QRCodeCanvas })))

export default function ShareOffer({ path, title }) {
  const { t } = useFarm()
  const [open, setOpen] = useState(false)
  const [status, setStatus] = useState('')
  const canvas = useRef(null)
  const url = new URL(path, window.location.origin).href
  const text = `FarmConnect · ${title}\n${url}`
  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setStatus('copied')
    } catch (error) {
      if (error.name !== 'NotAllowedError' && navigator.clipboard) throw error
      setStatus('manual')
    }
  }
  function download() {
    const link = document.createElement('a')
    link.href = canvas.current.toDataURL('image/png')
    link.download = `FarmConnect-${path.slice(1).replace(/[?=]/g, '-')}.png`
    link.click()
  }
  return <div className="share-offer">
    <button type="button" className="trade-button" aria-expanded={open} onClick={() => {
      setOpen(!open)
      setStatus('')
    }}><Share2 size={17} aria-hidden="true" />{t('Share','பகிர்','పంచుకోండి','साझा करें')}</button>
    {open && <div className="trade-stack trade-panel">
      <a className="trade-button trade-primary" href={`https://wa.me/?text=${encodeURIComponent(text)}`}
        target="_blank" rel="noopener noreferrer">WhatsApp ↗</a>
      <a href={url}>{url}</a>
      <button type="button" className="trade-button" onClick={copy}>
        <Copy size={17} aria-hidden="true" />{t('Copy link','இணைப்பை நகலெடு','లింక్ కాపీ','लिंक कॉपी करें')}
      </button>
      {status && <small role="status">{status === 'copied'
        ? t('Link copied','இணைப்பு நகலானது','లింక్ కాపీ అయింది','लिंक कॉपी हुआ')
        : t('Copy blocked. Select the link above to copy it.', 'மேலே உள்ள இணைப்பைத் தேர்ந்து நகலெடுக்கவும்.',
          'పై లింక్ ఎంచుకుని కాపీ చేయండి.', 'ऊपर का लिंक चुनकर कॉपी करें।')}</small>}
      <Suspense fallback={<span role="status">{t('Loading…','ஏற்றுகிறது…','లోడ్ అవుతోంది…','लोड हो रहा है…')}</span>}>
        <QRCode ref={canvas} value={url} size={512} level="M" marginSize={4} title={`FarmConnect · ${title}`} />
        <button type="button" className="trade-button" onClick={download}>
          <Download size={17} aria-hidden="true" />{t('Download QR code','QR குறியீட்டைப் பதிவிறக்கு','QR కోడ్ డౌన్‌లోడ్','QR कोड डाउनलोड करें')}
        </button>
      </Suspense>
    </div>}
  </div>
}
