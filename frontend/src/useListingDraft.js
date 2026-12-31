import { useEffect, useState } from 'react'

const keyFor = (userId, kind) => `farmListingDraft:${userId}:${kind}`
const limits = { crop: 32, title: 120, description: 1500, state: 80, district: 80, price: 32, quantity: 32, unit: 30, machine: 80, rateUnit: 4 }

function read(key, defaults) {
  try {
    const saved = sessionStorage.getItem(key)
    if (!saved) return { values: defaults, restored: false, error: false }
    const draft = JSON.parse(saved)
    const values = draft?.values
    if (draft?.version !== 1 || !values || Array.isArray(values) ||
        Object.keys(values).length !== Object.keys(defaults).length ||
        !Object.keys(defaults).every(field => typeof values[field] === 'string' && values[field].length <= limits[field]) ||
        !['acre', 'hour'].includes(values.rateUnit)) throw new Error('Invalid listing draft.')
    return { values, restored: true, error: false }
  } catch (error) {
    console.warn('Cannot restore listing draft', error)
    return { values: defaults, restored: false, error: true }
  }
}

export function clearListingDrafts(userId) {
  try {
    for (const kind of ['crop', 'equipment']) sessionStorage.removeItem(keyFor(userId, kind))
  } catch (error) {
    console.warn('Cannot clear signed-out listing drafts', error)
  }
}

export default function useListingDraft(userId, kind, defaults) {
  const key = keyFor(userId, kind)
  const [saved] = useState(() => read(key, defaults))
  const [values, setValues] = useState(saved.values)
  const [restored, setRestored] = useState(saved.restored)
  const [restoreError, setRestoreError] = useState(saved.error)
  const [storageError, setStorageError] = useState(false)
  const changed = Object.keys(defaults).some(field => values[field] !== defaults[field])
  useEffect(() => {
    try {
      if (changed) sessionStorage.setItem(key, JSON.stringify({ version: 1, values }))
      else sessionStorage.removeItem(key)
      setStorageError(false)
    } catch (error) {
      console.warn('Cannot save listing draft', error)
      setStorageError(true)
    }
  }, [key, values, changed])
  function clear() {
    try {
      sessionStorage.removeItem(key)
    } catch (error) {
      console.warn('Cannot clear listing draft', error)
      setStorageError(true)
    }
    setValues(defaults)
    setRestored(false)
    setRestoreError(false)
  }
  return { values, setValues, changed, restored, restoreError, storageError, clear }
}
