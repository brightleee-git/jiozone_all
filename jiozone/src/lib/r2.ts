// src/lib/r2.ts
// Cloudflare R2 storage (S3-compatible)
// USE_R2=true  → uploads go to R2, served via cdn.jio.zone
// USE_R2=false → fallback to local public/uploads/ (dev without R2 creds)

import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3'
import { writeFile, unlink, mkdir } from 'fs/promises'
import path from 'path'

const R2_ACCOUNT_ID        = process.env.R2_ACCOUNT_ID
const R2_ACCESS_KEY_ID     = process.env.R2_ACCESS_KEY_ID
const R2_SECRET_ACCESS_KEY = process.env.R2_SECRET_ACCESS_KEY
const R2_BUCKET_NAME       = process.env.R2_BUCKET_NAME ?? 'jiozone'
const R2_PUBLIC_URL        = process.env.R2_PUBLIC_URL  // https://cdn.jio.zone

export const USE_R2 = !!(R2_ACCOUNT_ID && R2_ACCESS_KEY_ID && R2_SECRET_ACCESS_KEY)

// Lazy S3 client
let _s3: S3Client | null = null
function getS3(): S3Client {
  if (!_s3) {
    _s3 = new S3Client({
      region:   'auto',
      endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId:     R2_ACCESS_KEY_ID!,
        secretAccessKey: R2_SECRET_ACCESS_KEY!,
      },
    })
  }
  return _s3
}

/**
 * Upload buffer to R2 or local filesystem.
 * Key format: merchants/{merchantId}/{type}/{uuid}.{ext}
 * Returns public URL.
 */
export async function uploadFile(
  key: string,
  buffer: Buffer,
  mimeType: string,
): Promise<string> {
  if (USE_R2) {
    await getS3().send(new PutObjectCommand({
      Bucket:      R2_BUCKET_NAME,
      Key:         key,
      Body:        buffer,
      ContentType: mimeType,
    }))
    const base = R2_PUBLIC_URL?.replace(/\/$/, '')
      ?? `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${R2_BUCKET_NAME}`
    return `${base}/${key}`
    // e.g. https://cdn.jio.zone/merchants/abc/logo/uuid.webp
  } else {
    const localPath = path.join(process.cwd(), 'public', 'uploads', key)
    await mkdir(path.dirname(localPath), { recursive: true })
    await writeFile(localPath, buffer)
    return `/uploads/${key}`
  }
}

/**
 * Delete a file by its public URL.
 * Silently ignores missing files.
 */
export async function deleteFile(url: string): Promise<void> {
  if (USE_R2) {
    const key = urlToKey(url)
    if (!key) return
    try {
      await getS3().send(new DeleteObjectCommand({ Bucket: R2_BUCKET_NAME, Key: key }))
    } catch { /* already gone */ }
  } else {
    try {
      const match = url.match(/\/uploads\/(.+)$/)
      if (!match) return
      await unlink(path.join(process.cwd(), 'public', 'uploads', match[1]))
    } catch { /* already gone */ }
  }
}

/** Extract R2 key from full public URL */
function urlToKey(url: string): string | null {
  try { return new URL(url).pathname.replace(/^\//, '') || null }
  catch { return url || null }
}
