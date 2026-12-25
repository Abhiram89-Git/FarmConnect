export default async function compressPhoto(file, t) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 15 * 1024 * 1024) {
    throw new Error(t('Choose a JPEG, PNG or WebP up to 15 MB.', '15 MB வரை படம் தேர்வு செய்யவும்.', '15 MB వరకు చిత్రం ఎంచుకోండి.', '15 MB तक की तस्वीर चुनें।'))
  }
  const image = await createImageBitmap(file)
  try {
    const scale = Math.min(1, 1200 / Math.max(image.width, image.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.width * scale))
    canvas.height = Math.max(1, Math.round(image.height * scale))
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', 0.85).split(',')[1]
  } finally {
    image.close()
  }
}
