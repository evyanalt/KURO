import { argbFromRgb, hexFromArgb, QuantizerCelebi, Score } from '@material/material-color-utilities'

const MAX_BACKGROUND_LENGTH = 800_000
const BACKGROUND_DATA_URL = /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/

export async function processThemeImage(file: File): Promise<{ seedColor: string; dataUrl: string }> {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 10_000_000) {
    throw new Error('Choose a PNG, JPEG, or WebP image smaller than 10 MB.')
  }

  const imageUrl = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = imageUrl
    await image.decode()
    if (image.naturalWidth * image.naturalHeight > 40_000_000) {
      throw new Error('Image dimensions are too large to process safely.')
    }

    const scale = Math.min(1, 1200 / Math.max(image.naturalWidth, image.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context) throw new Error('Image color extraction is unavailable in this browser.')
    context.drawImage(image, 0, 0, canvas.width, canvas.height)

    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data
    const argbPixels: number[] = []
    const stride = Math.max(1, Math.floor(pixels.length / (4 * 16_384)))
    for (let index = 0; index < pixels.length; index += 4 * stride) {
      if (pixels[index + 3] < 128) continue
      argbPixels.push(argbFromRgb(pixels[index], pixels[index + 1], pixels[index + 2]))
    }
    const ranked = Score.score(QuantizerCelebi.quantize(argbPixels, 128))
    if (ranked.length === 0) throw new Error('No usable colors were found in this image.')
    const dataUrl = canvas.toDataURL('image/webp', 0.8)
    if (dataUrl.length > MAX_BACKGROUND_LENGTH || !BACKGROUND_DATA_URL.test(dataUrl)) {
      throw new Error('Processed background image exceeds the supported size limit.')
    }
    return { seedColor: hexFromArgb(ranked[0]), dataUrl }
  } finally {
    URL.revokeObjectURL(imageUrl)
  }
}
