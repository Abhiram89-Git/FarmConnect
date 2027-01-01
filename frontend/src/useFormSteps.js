import { useState } from 'react'
import { useFarm } from './Farm'

export default function useFormSteps(count, enabled, locked) {
  const { t } = useFarm()
  const [step, setStep] = useState(1)
  const current = enabled ? step : 0
  const last = !current || current === count
  function advance(event) {
    if (last) return false
    event.preventDefault()
    const panel = event.currentTarget.querySelector(`[data-step="${current}"]`)
    if (!locked && [...panel.querySelectorAll('input,select,textarea')].every(input => input.reportValidity())) {
      setStep(current + 1)
    }
    return true
  }
  return {
    last, advance, reset: () => setStep(1),
    panel: number => ({ 'data-step': number, hidden: !!current && current !== number }),
    header: enabled && <div className="step-heading">
      {!!current && <strong aria-live="polite">{t('Step','படி','దశ','चरण')} {current}/{count}</strong>}
      <button type="button" className="trade-button" disabled={locked} onClick={() => setStep(current ? 0 : 1)}>
        {current ? t('Show all fields','அனைத்தையும் காட்டு','అన్నీ చూపించు','सभी फ़ील्ड दिखाएँ')
          : t('Step by step','படிப்படியாக','దశల వారీగా','चरण दर चरण')}
      </button>
    </div>,
    controls: !!current && <div className="step-heading">
      {current > 1 && <button type="button" className="trade-button" disabled={locked} onClick={() => setStep(current - 1)}>
        {t('Back','பின்','వెనుకకు','पीछे')}
      </button>}
      {!last && <button type="submit" className="trade-button trade-primary" disabled={locked}>
        {t('Continue','தொடரவும்','కొనసాగించండి','आगे बढ़ें')}
      </button>}
    </div>
  }
}
