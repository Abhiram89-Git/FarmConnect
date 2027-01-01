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
    const photo = draft.photo
    const validPhoto = typeof photo === 'string' && photo.length <= 2800000 && /^\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(photo)
    if (photo !== undefined && !validPhoto) console.warn('Cannot restore listing photo', new Error('Invalid listing draft photo.'))
    return { values, photo: validPhoto ? photo : '', restored: true, error: photo !== undefined && !validPhoto }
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
  const [photo, setPhoto] = useState(saved.photo || '')
  const [keepPhoto, setKeepPhoto] = useState(!!saved.photo)
  const changed = Object.keys(defaults).some(field => values[field] !== defaults[field])
  const retainedPhoto = keepPhoto ? photo : ''
  useEffect(() => {
    try {
      if (retainedPhoto.length > 2800000) throw new Error('Photo too large for draft storage.')
      if (changed || retainedPhoto) sessionStorage.setItem(key, JSON.stringify({ version: 1, values, ...(retainedPhoto ? { photo: retainedPhoto } : {}) }))
      else sessionStorage.removeItem(key)
      setStorageError(false)
    } catch (error) {
      console.warn('Cannot save listing draft', error)
      setStorageError(true)
      if (retainedPhoto) {
        try {
          sessionStorage.setItem(key, JSON.stringify({ version: 1, values }))
        } catch (textError) {
          console.warn('Cannot save listing text without photo', textError)
        }
      }
    }
  }, [key, values, changed, retainedPhoto])
  function clear() {
    try {
      sessionStorage.removeItem(key)
    } catch (error) {
      console.warn('Cannot clear listing draft', error)
      setStorageError(true)
    }
    setValues(defaults)
    setPhoto('')
    setKeepPhoto(false)
    setRestored(false)
    setRestoreError(false)
  }
  function changePhoto(value) {
    setPhoto(value)
    if (!value) setKeepPhoto(false)
  }
  return { values, setValues, photo, setPhoto: changePhoto, keepPhoto, setKeepPhoto, changed, restored, restoreError, storageError, clear }
}
