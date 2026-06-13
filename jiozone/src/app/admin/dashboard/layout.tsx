// src/app/admin/dashboard/layout.tsx
// Server Component — session validation + AdminShell wrapper
// Mirrors merchant dashboard/layout.tsx pattern

import { requireAdminSession } from '@/lib/adminAuth'
import AdminShell              from './AdminShell'

export default async function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // Single session check for all admin sub-pages
  const session = await requireAdminSession()

  return (
    <AdminShell admin={{ name: session.name, email: session.email, role: session.role }}>
      {children}
    </AdminShell>
  )
}
