// src/app/api/upload/route.ts
import { NextRequest, NextResponse } from 'next/server'
import sharp from 'sharp'
import { requireMerchantAuth, apiError, rateLimit, getIp } from '@/lib/apiHelper'
import { prisma } from '@/lib/prisma'
import { uploadFile, deleteFile } from '@/lib/r2'
import { randomUUID } from 'crypto'

const MAX_FILE_SIZE = 20 * 1024 * 1024 // 20 MB

const IMAGE_SIZES = {
  LOGO:    { width: 400,  height: 400,  fit: 'cover'  as const },
  BANNER:  { width: 1200, height: 400,  fit: 'cover'  as const },
  GALLERY: { width: 1200, height: 900,  fit: 'cover'  as const },
  RECEIPT: { width: 1600, height: 2400, fit: 'inside' as const },
}

export async function POST(req: NextRequest) {
  const ip = getIp(req)
  const rl = rateLimit(`${ip}:upload`, 30, 60 * 1000)
  if (rl instanceof NextResponse) return rl

  const auth = await requireMerchantAuth()
  if (auth instanceof NextResponse) return auth

  const form = await req.formData().catch(() => null)
  if (!form) return apiError('Invalid form data', 400)

  const file = form.get('file') as File | null
  const type = (form.get('type') as string | null)?.toUpperCase()

  if (!file) return apiError('No file provided', 400)
  if (!type || !(type in IMAGE_SIZES)) return apiError('Invalid type', 400)
  if (file.size > MAX_FILE_SIZE) return apiError('File too large (max 20MB)', 400)

  try {
    const buffer = Buffer.from(await file.arrayBuffer())
    const isReceipt = type === 'RECEIPT'
    const isPdf     = file.type === 'application/pdf'

    let outputBuffer: Buffer
    let outputMime: string
    let ext: string

    if (isReceipt && isPdf) {
      outputBuffer = buffer
      outputMime   = 'application/pdf'
      ext          = 'pdf'
    } else {
      const { width, height, fit } = IMAGE_SIZES[type as keyof typeof IMAGE_SIZES]
      outputBuffer = await sharp(buffer, { failOn: 'none' })
        .rotate()
        .resize(width, height, { fit, withoutEnlargement: true })
        .webp({ quality: 85 })
        .toBuffer()
      outputMime = 'image/webp'
      ext        = 'webp'
    }

    // R2 key: merchants/{merchantId}/{type_lower}/{uuid}.{ext}
    const key = `merchants/${auth.merchantId}/${type.toLowerCase()}/${randomUUID()}.${ext}`
    const url = await uploadFile(key, outputBuffer, outputMime)

    // Persist to DB (LOGO / BANNER → upsert, GALLERY → append, RECEIPT → skip)
    if (type === 'LOGO' || type === 'BANNER') {
      const old = await prisma.merchantPhoto.findFirst({
        where: { merchantId: auth.merchantId, type },
      })
      if (old) {
        await prisma.merchantPhoto.delete({ where: { id: old.id } })
        deleteFile(old.url).catch(() => {}) // best-effort, don't await
      }
      await prisma.merchantPhoto.create({
        data: { merchantId: auth.merchantId, url, type, isCover: type === 'BANNER', order: 0 },
      })
    } else if (type === 'GALLERY') {
      await prisma.merchantPhoto.create({
        data: { merchantId: auth.merchantId, url, type: 'GALLERY', isCover: false, order: 0 },
      })
    }
    // RECEIPT: caller stores the URL themselves (credit topup flow)

    return NextResponse.json({ url })
  } catch (err) {
    console.error('[upload]', err)
    return apiError('Upload failed', 500)
  }
}
