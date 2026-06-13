import { NextResponse }     from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions }      from '@/lib/authOptions'
import { prisma }           from '@/lib/prisma'

export async function POST(req: Request) {
  const session = await getServerSession(authOptions)
  if (!session?.user || (session.user as any).role !== 'MERCHANT') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { token } = await req.json()
  if (!token || typeof token !== 'string') {
    return NextResponse.json({ error: 'Invalid token' }, { status: 400 })
  }

  const merchantUserId = (session.user as any).merchantUserId
  await prisma.merchantUser.update({
    where: { id: merchantUserId },
    data:  { fcmToken: token },
  })

  return NextResponse.json({ ok: true })
}
