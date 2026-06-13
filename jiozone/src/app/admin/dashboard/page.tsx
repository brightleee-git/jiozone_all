// src/app/admin/dashboard/page.tsx
// Overview — session already validated by layout.tsx

import { getServerSession } from 'next-auth'
import { authOptions }      from '@/lib/authOptions'
import { prisma }           from '@/lib/prisma'

export default async function AdminOverviewPage() {
  const session = await getServerSession(authOptions)
  const user    = session?.user as any

  const counts = await prisma.merchant.groupBy({
    by:     ['status'],
    _count: { id: true },
  })

  const stats = { PENDING: 0, ACTIVE: 0, REJECTED: 0, SUSPENDED: 0, TOTAL: 0 }
  counts.forEach(c => {
    stats[c.status as keyof typeof stats] = c._count.id
    stats.TOTAL += c._count.id
  })

  const pendingTopups = await prisma.creditTopup.count({
    where: { status: 'PENDING' },
  })

  return (
    <div>
      <h1 className="text-lg font-medium text-white mb-1">Overview</h1>
      <p className="text-sm text-gray-500 mb-8">
        Welcome back, {user?.name ?? 'Admin'}.
      </p>

      {/* Merchant stats */}
      <p className="text-xs text-gray-500 uppercase tracking-wide mb-3">Merchants</p>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-8">
        {[
          { label: 'Total',     value: stats.TOTAL,     color: 'text-white'     },
          { label: 'Pending',   value: stats.PENDING,   color: 'text-amber-400' },
          { label: 'Active',    value: stats.ACTIVE,    color: 'text-teal-400'  },
          { label: 'Rejected',  value: stats.REJECTED,  color: 'text-red-400'   },
          { label: 'Suspended', value: stats.SUSPENDED, color: 'text-gray-400'  },
        ].map(s => (
          <div key={s.label} className="admin-card p-4">
            <div className="text-xs text-gray-500 uppercase tracking-wide mb-1">{s.label}</div>
            <div className={`text-3xl font-light font-mono ${s.color}`}>{s.value}</div>
          </div>
        ))}
      </div>

      {/* Quick actions */}
      <p className="text-xs text-gray-500 uppercase tracking-wide mb-3">Needs attention</p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <a
          href="/admin/dashboard/merchants?status=PENDING"
          className="admin-card p-4 flex items-center justify-between hover:bg-gray-800 transition-colors group"
        >
          <div>
            <p className="text-sm font-medium text-white">Pending merchants</p>
            <p className="text-xs text-gray-500 mt-0.5">Awaiting approval</p>
          </div>
          <span className={`text-2xl font-mono font-light ${stats.PENDING > 0 ? 'text-amber-400' : 'text-gray-600'}`}>
            {stats.PENDING}
          </span>
        </a>
        <a
          href="/admin/dashboard/topups"
          className="admin-card p-4 flex items-center justify-between hover:bg-gray-800 transition-colors group"
        >
          <div>
            <p className="text-sm font-medium text-white">Pending credit requests</p>
            <p className="text-xs text-gray-500 mt-0.5">Awaiting review</p>
          </div>
          <span className={`text-2xl font-mono font-light ${pendingTopups > 0 ? 'text-amber-400' : 'text-gray-600'}`}>
            {pendingTopups}
          </span>
        </a>
      </div>
    </div>
  )
}
