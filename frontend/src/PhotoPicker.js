import { useEffect, useRef, useState } from 'react'
import { api, useFarm } from './Farm'
import compressPhoto, { photoCrop } from './compressPhoto'

const initialCrop = { aspect: 'original', zoom: 1, x: 50, y: 50 }

export default function PhotoPicker({ label, value, onChange, disabled, onBusyChange, savedUrl }) {
  const { t } = useFarm()
  const input = useRef(null)
  const editor = useRef(null)
  const editButton = useRef(null)
  const wasEditing = useRef(false)
  const mounted = useRef(false)
  const [source, setSource] = useState(null)
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [crop, setCrop] = useState(initialCrop)
  const [dimensions, setDimensions] = useState(null)
  const locked = disabled || busy
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])
  useEffect(() => {
    onBusyChange(busy || editing)
    return () => onBusyChange(false)
  }, [busy, editing, onBusyChange])
  useEffect(() => {
    if (editing) editor.current?.querySelector('select')?.focus()
    else if (wasEditing.current) editButton.current?.focus()
    wasEditing.current = editing
  }, [editing])
  useEffect(() => {
    if (!value) {
      setSource(null)
      setEditing(false)
      setError('')
    }
  }, [value])

  async function prepare(file, adjustment) {
    setBusy(true)
    setError('')
    try {
      const photo = await compressPhoto(file, t, adjustment)
      if (!mounted.current) return
      onChange(photo)
      if (!adjustment) {
        setSource({ file, url: `data:image/jpeg;base64,${photo}` })
        setDimensions(null)
        setCrop(initialCrop)
      }
      setEditing(false)
    } catch (error) {
      console.warn('Cannot prepare selected photo', error)
      if (mounted.current) setError(t('Could not prepare this photo. Choose a JPEG, PNG or WebP up to 15 MB.',
        'படத்தைத் தயாரிக்க முடியவில்லை. 15 MB வரை JPEG, PNG அல்லது WebP படத்தைத் தேர்வு செய்யவும்.',
        'ఫోటో సిద్ధం కాలేదు. 15 MB వరకు JPEG, PNG లేదా WebP ఎంచుకోండి.',
        'फ़ोटो तैयार नहीं हुई। 15 MB तक की JPEG, PNG या WebP चुनें।'))
    } finally {
      if (mounted.current) setBusy(false)
    }
  }
  async function edit() {
    if (!value && savedUrl && !source) {
      setBusy(true)
      setError('')
      try {
        const file = await api('/profile/photo', { jpeg: true, cache: 'no-store' })
        if (!mounted.current) return
        setSource({ file, url: savedUrl })
        setDimensions(null)
      } catch (error) {
        console.warn('Cannot load profile photo', error)
        if (mounted.current) setError(t('Could not load saved photo. Try again.', 'படத்தை ஏற்ற முடியவில்லை. மீண்டும் முயலவும்.', 'ఫోటో లోడ్ కాలేదు. మళ్లీ ప్రయత్నించండి.', 'फ़ोटो लोड नहीं हुई। फिर कोशिश करें।'))
        return
      } finally {
        if (mounted.current) setBusy(false)
      }
    } else if (!source) {
      const bytes = Uint8Array.from(atob(value), character => character.charCodeAt(0))
      setSource({ file: new File([bytes], 'photo.jpg', { type: 'image/jpeg' }), url: `data:image/jpeg;base64,${value}` })
      setDimensions(null)
    }
    setCrop(initialCrop)
    setEditing(true)
  }
  const rect = dimensions && photoCrop(dimensions.width, dimensions.height, crop)
  return <div className="photo-picker">
    <label>{label} · JPEG, PNG, WebP ≤ 15 MB
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" disabled={locked || editing}
        onChange={event => {
          const file = event.target.files[0]
          event.target.value = ''
          if (file) prepare(file)
        }} />
    </label>
    {value && !editing && <img className="photo-preview" src={`data:image/jpeg;base64,${value}`}
      alt={t('Photo preview','பட முன்னோட்டம்','ఫోటో ప్రివ్యూ','फ़ोटो पूर्वावलोकन')}
      onError={() => setError(t('Photo preview unavailable. Remove it and choose the photo again.',
        'பட முன்னோட்டம் கிடைக்கவில்லை. நீக்கி மீண்டும் படத்தைத் தேர்வு செய்யவும்.',
        'ఫోటో ప్రివ్యూ లేదు. తీసివేసి మళ్లీ ఎంచుకోండి.', 'फ़ोटो प्रीव्यू नहीं मिला। हटाकर फिर चुनें।'))} />}
    {source && <div ref={editor} hidden={!editing} className="photo-editor">
      <div className="photo-crop-preview" style={rect ? { aspectRatio: rect.width / rect.height,
        width: `min(100%, 320px, ${360 * rect.width / rect.height}px)` } : undefined}>
        <img src={source.url} alt={t('Crop preview','வெட்டிய பட முன்னோட்டம்','క్రాప్ ప్రివ్యూ','क्रॉप प्रीव्यू')}
          onLoad={event => setDimensions({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })}
          style={rect ? { width: `${dimensions.width / rect.width * 100}%`, height: `${dimensions.height / rect.height * 100}%`,
            left: `${-rect.x / rect.width * 100}%`, top: `${-rect.y / rect.height * 100}%` } : undefined} />
      </div>
      <label>{t('Crop shape','வெட்டும் வடிவம்','క్రాప్ ఆకారం','क्रॉप आकार')}
        <select disabled={locked} value={crop.aspect} onChange={event => setCrop({ ...crop, aspect: event.target.value })}>
          <option value="original">{t('Original','அசல்','అసలు','मूल')}</option>
          <option value="square">{t('Square','சதுரம்','చతురస్రం','वर्ग')}</option>
          <option value="landscape">{t('Landscape (4:3)','அகலம் (4:3)','అడ్డం (4:3)','लैंडस्केप (4:3)')}</option>
        </select>
      </label>
      {[
        ['zoom', t('Zoom','பெரிதாக்கு','జూమ్','ज़ूम'), 1, 3, 0.1],
        ['x', t('Horizontal position','கிடைமட்ட நிலை','అడ్డ స్థానం','क्षैतिज स्थिति'), 0, 100, 1],
        ['y', t('Vertical position','செங்குத்து நிலை','నిలువు స్థానం','ऊर्ध्वाधर स्थिति'), 0, 100, 1]
      ].map(([field, text, min, max, step]) => <label key={field}>{text}
        <input type="range" min={min} max={max} step={step} value={crop[field]} disabled={locked}
          onChange={event => setCrop({ ...crop, [field]: Number(event.target.value) })} />
      </label>)}
      <div className="trade-row">
        <button type="button" disabled={locked} className="trade-button trade-primary" onClick={() => prepare(source.file, crop)}>
          {t('Apply crop','வெட்டியதைப் பயன்படுத்து','క్రాప్ వర్తింపజేయండి','क्रॉप लागू करें')}
        </button>
        <button type="button" disabled={locked} className="trade-button" onClick={() => setEditing(false)}>
          {t('Cancel crop','வெட்டுவதை ரத்து செய்','క్రాప్ రద్దు చేయండి','क्रॉप रद्द करें')}
        </button>
      </div>
    </div>}
    {(value || savedUrl) && !editing && <div className="trade-row">
      <button ref={editButton} type="button" className="trade-button" disabled={locked} onClick={edit}>
        {t('Crop / zoom','வெட்டு / பெரிதாக்கு','క్రాప్ / జూమ్','क्रॉप / ज़ूम')}
      </button>
      {value && <button type="button" className="trade-button" disabled={locked} onClick={() => {
        onChange('')
        setSource(null)
        setError('')
        input.current.value = ''
      }}>{t('Remove photo','படத்தை நீக்கு','ఫోటో తీసివేయండి','फ़ोटो हटाएँ')}</button>}
    </div>}
    {busy && <p role="status">{t('Preparing photo…','படம் தயாராகிறது…','ఫోటో సిద్ధమవుతోంది…','फ़ोटो तैयार हो रही है…')}</p>}
    {error && <p role="alert">{error}</p>}
  </div>
}
