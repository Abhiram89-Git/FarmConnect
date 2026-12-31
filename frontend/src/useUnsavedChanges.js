import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { useBlocker } from 'react-router-dom'
import { useFarm } from './Farm'

export default function useUnsavedChanges(dirty) {
  const { t } = useFarm()
  const enabled = useRef(dirty)
  enabled.current = dirty
  const blocker = useBlocker(useCallback(({ currentLocation, nextLocation }) =>
    enabled.current && (currentLocation.pathname !== nextLocation.pathname || currentLocation.search !== nextLocation.search), []))
  const currentBlocker = useRef(blocker)
  currentBlocker.current = blocker
  const [action, setAction] = useState(null)
  const dialog = useRef(null)
  const id = useId()
  const blocked = blocker.state === 'blocked' || action !== null

  useEffect(() => {
    if (!dirty) return
    function beforeUnload(event) {
      if (!enabled.current) return
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', beforeUnload)
    return () => window.removeEventListener('beforeunload', beforeUnload)
  }, [dirty])

  useEffect(() => {
    const node = dialog.current
    if (!node) return
    if (blocked && !node.open) node.showModal()
    else if (!blocked && node.open) node.close()
  }, [blocked])

  function stay() {
    setAction(null)
    if (currentBlocker.current.state === 'blocked') currentBlocker.current.reset()
  }
  function allowLeave() {
    enabled.current = false
    stay()
  }
  function confirmLeave(callback) {
    if (!enabled.current) return callback()
    setAction(() => callback)
  }
  const prompt = <dialog ref={dialog} className="unsaved-dialog" role="alertdialog"
    aria-labelledby={`${id}-title`} aria-describedby={`${id}-message`} onCancel={event => {
      event.preventDefault()
      stay()
    }} onKeyDown={event => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      stay()
    }}>
    <h2 id={`${id}-title`}>{t('Leave without saving?', 'சேமிக்காமல் வெளியேறவா?', 'సేవ్ చేయకుండా వెళ్లాలా?', 'बिना सहेजे छोड़ें?')}</h2>
    <p id={`${id}-message`}>{t(
      'You have unsaved changes. Changes not kept as a draft, including profile edits and selected photos, will be lost.',
      'சேமிக்காத மாற்றங்கள் உள்ளன. வரைவாகச் சேமிக்காத மாற்றங்கள், சுயவிவர மாற்றங்கள் மற்றும் தேர்ந்தெடுத்த படங்கள் இழக்கப்படும்.',
      'సేవ్ చేయని మార్పులు ఉన్నాయి. డ్రాఫ్ట్‌గా ఉంచని మార్పులు, ప్రొఫైల్ మార్పులు, ఎంచుకున్న ఫోటోలు పోతాయి.',
      'बदलाव सहेजे नहीं गए हैं। ड्राफ़्ट में न रखे गए बदलाव, प्रोफ़ाइल के बदलाव और चुनी गई फ़ोटो खो जाएँगी।'
    )}</p>
    <div className="trade-row">
      <button type="button" className="trade-button trade-primary" autoFocus onClick={stay}>
        {t('Stay on page', 'பக்கத்தில் இரு', 'పేజీలో ఉండండి', 'पेज पर रहें')}
      </button>
      <button type="button" className="trade-button" onClick={() => {
        const callback = action
        enabled.current = false
        setAction(null)
        if (blocker.state === 'blocked') blocker.proceed()
        else callback?.()
      }}>{t('Leave without saving', 'சேமிக்காமல் வெளியேறு', 'సేవ్ చేయకుండా వెళ్లండి', 'बिना सहेजे छोड़ें')}</button>
    </div>
  </dialog>
  return { prompt, allowLeave, confirmLeave }
}
