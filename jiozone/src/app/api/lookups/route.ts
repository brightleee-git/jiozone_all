import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

// GET /api/lookups?type=SUB_CATEGORY&parent=fnb&lang=zh&country=MY
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const type    = searchParams.get('type')
  const parent  = searchParams.get('parent')
  const lang    = searchParams.get('lang')    ?? 'en'
  const country = searchParams.get('country') ?? 'MY'

  if (!type) return NextResponse.json({ error: 'type required' }, { status: 400 })

  const items = await prisma.lookup.findMany({
    where: {
      type,
      lang,
      country,
      isActive: true,
      ...(parent ? { parentCode: parent } : {}),
    },
    orderBy: { sortOrder: 'asc' },
    select:  { code: true, name: true, parentCode: true },
  })

  return NextResponse.json(items)
}
