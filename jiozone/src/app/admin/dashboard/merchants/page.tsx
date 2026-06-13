// src/app/admin/dashboard/merchants/page.tsx
// Session already validated by layout.tsx — no header needed here

import MerchantTable from './MerchantTable'

export default function AdminMerchantsPage() {
  return (
    <div>
      <h1 className="text-lg font-medium text-white mb-1">Merchants</h1>
      <p className="text-sm text-gray-500 mb-6">
        Manage merchant accounts and approvals.
      </p>
      <MerchantTable />
    </div>
  )
}
