export function photoCrop(width, height, { aspect = 'original', zoom = 1, x = 50, y = 50 } = {}) {
  const ratio = aspect === 'square' ? 1 : aspect === 'landscape' ? 4 / 3 : width / height
  const cropWidth = Math.min(width, height * ratio) / zoom
  const cropHeight = cropWidth / ratio
  return { x: (width - cropWidth) * x / 100, y: (height - cropHeight) * y / 100, width: cropWidth, height: cropHeight }
}

export default async function compressPhoto(file, t, crop) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 15 * 1024 * 1024) {
    throw new Error(t('Choose a JPEG, PNG or WebP up to 15 MB.', '15 MB வரை படம் தேர்வு செய்யவும்.', '15 MB వరకు చిత్రం ఎంచుకోండి.', '15 MB तक की तस्वीर चुनें।'))
  }
  const image = await createImageBitmap(file)
  try {
    const rect = photoCrop(image.width, image.height, crop)
    const scale = Math.min(1, 1200 / Math.max(rect.width, rect.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(rect.width * scale))
    canvas.height = Math.max(1, Math.round(rect.height * scale))
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error(t('Could not prepare this photo. Try another browser.', 'படத்தைத் தயாரிக்க முடியவில்லை. மற்றொரு உலாவியை முயலவும்.', 'ఫోటో సిద్ధం కాలేదు. మరో బ్రౌజర్ ప్రయత్నించండి.', 'फ़ोटो तैयार नहीं हुई। दूसरा ब्राउज़र आज़माएँ।'))
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    if (crop) ctx.drawImage(image, rect.x, rect.y, rect.width, rect.height, 0, 0, canvas.width, canvas.height)
    else ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', 0.85).split(',')[1]
  } finally {
    image.close()
  }
}
