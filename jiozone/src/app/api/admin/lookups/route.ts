import { NextRequest, NextResponse } from 'next/server'
import { getAdminSession } from '@/lib/adminAuth'
import { prisma } from '@/lib/prisma'

// GET /api/admin/lookups?type=SUB_CATEGORY&parent=fnb&country=MY
export async function GET(req: NextRequest) {
  const session = await getAdminSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const type    = searchParams.get('type')
  const parent  = searchParams.get('parent')
  const country = searchParams.get('country') ?? 'MY'

  if (!type) {
    // Return all distinct types
    const types = await prisma.lookup.findMany({
      where:    { country },
      select:   { type: true, parentCode: true },
      distinct: ['type'],
      orderBy:  { type: 'asc' },
    })
    return NextResponse.json(types)
  }

  // Get all rows for this type, grouped by code
  const rows = await prisma.lookup.findMany({
    where: {
      type,
      country,
      ...(parent ? { parentCode: parent } : {}),
    },
    orderBy: [{ sortOrder: 'asc' }, { code: 'asc' }, { lang: 'asc' }],
  })

  return NextResponse.json(rows)
}

// PATCH /api/admin/lookups — batch update
// Body: { updates: [{ id, name?, sortOrder?, isActive? }] }
export async function PATCH(req: NextRequest) {
  const session = await getAdminSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { updates } = await req.json()
  if (!Array.isArray(updates) || updates.length === 0) {
    return NextResponse.json({ error: 'No updates' }, { status: 400 })
  }

  await prisma.$transaction(
    updates.map(({ id, name, sortOrder, isActive }: any) =>
      prisma.lookup.update({
        where: { id },
        data: {
          ...(name      !== undefined ? { name }      : {}),
          ...(sortOrder !== undefined ? { sortOrder } : {}),
          ...(isActive  !== undefined ? { isActive }  : {}),
        },
      })
    )
  )

  return NextResponse.json({ ok: true, updated: updates.length })
}

// POST /api/admin/lookups — add new row(s)
// Body: { rows: [{ type, code, parentCode, country, lang, name, sortOrder }] }
export async function POST(req: NextRequest) {
  const session = await getAdminSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { rows } = await req.json()
  if (!Array.isArray(rows) || rows.length === 0) {
    return NextResponse.json({ error: 'No rows' }, { status: 400 })
  }

  const created = await prisma.lookup.createMany({
    data:           rows,
    skipDuplicates: true,
  })

  return NextResponse.json({ ok: true, created: created.count })
}

// DELETE /api/admin/lookups — delete by code (all langs)
// Body: { type, code, country }
export async function DELETE(req: NextRequest) {
  const session = await getAdminSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { type, code, country } = await req.json()

  const deleted = await prisma.lookup.deleteMany({
    where: { type, code, country: country ?? 'MY' },
  })

  return NextResponse.json({ ok: true, deleted: deleted.count })
}
