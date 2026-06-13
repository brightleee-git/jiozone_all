import { NextRequest, NextResponse } from 'next/server'
import sharp from 'sharp'
import { requireUserAuth, apiError, rateLimit, getIp } from '@/lib/apiHelper'
import { prisma } from '@/lib/prisma'
import { uploadFile, deleteFile } from '@/lib/r2'
import { randomUUID } from 'crypto'

const MAX_SIZE = 10 * 1024 * 1024 // 10 MB

export async function POST(req: NextRequest) {
  const ip = getIp(req)
  const rl = rateLimit(`${ip}:user-avatar`, 10, 60 * 1000)
  if (rl instanceof NextResponse) return rl

  const auth = await requireUserAuth()
  if (auth instanceof NextResponse) return auth

  const form = await req.formData().catch(() => null)
  if (!form) return apiError('Invalid form data', 400)

  const file = form.get('file') as File | null
  if (!file) return apiError('No file provided', 400)
  if (file.size > MAX_SIZE) return apiError('File too large (max 10MB)', 400)

  try {
    const buffer = Buffer.from(await file.arrayBuffer())
    const output = await sharp(buffer, { failOn: 'none' })
      .rotate()
      .resize(256, 256, { fit: 'cover' })
      .webp({ quality: 85 })
      .toBuffer()

    const key = `users/${auth.userId}/avatar/${randomUUID()}.webp`
    const url = await uploadFile(key, output, 'image/webp')

    const user = await prisma.user.findUnique({ where: { id: auth.userId }, select: { avatarUrl: true } })
    if (user?.avatarUrl) deleteFile(user.avatarUrl).catch(() => {})

    await prisma.user.update({ where: { id: auth.userId }, data: { avatarUrl: url } })

    return NextResponse.json({ url })
  } catch (err) {
    console.error('[user-avatar]', err)
    return apiError('Upload failed', 500)
  }
}
