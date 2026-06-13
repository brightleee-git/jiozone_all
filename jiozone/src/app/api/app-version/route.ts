import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

// GET /api/app-version?app=merchant&platform=android
// Reuses the lookups table: type="app_version", code="<app>_<platform>",
// name=minVersionCode, parentCode=storeUrl. Bump `name` to force-update users.
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const app      = searchParams.get('app')
  const platform = searchParams.get('platform')

  if (!app || !platform) {
    return NextResponse.json({ error: 'app and platform required' }, { status: 400 })
  }

  const lookup = await prisma.lookup.findFirst({
    where: {
      type: 'app_version',
      code: `${app}_${platform}`,
      isActive: true,
    },
    select: { name: true, parentCode: true },
  })

  return NextResponse.json({
    minVersionCode: lookup ? parseInt(lookup.name, 10) || 0 : 0,
    storeUrl: lookup?.parentCode ?? null,
  })
}
