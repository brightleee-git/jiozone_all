// src/app/admin/dashboard/lookups/page.tsx
// Session already validated by layout.tsx — no header needed here

import { prisma }    from '@/lib/prisma'
import LookupsTable  from './LookupsTable'

const LOOKUP_TYPES = [
  { value: 'MERCHANT_CATEGORY', label: 'Merchant Category', hasParent: false },
  { value: 'SUB_CATEGORY',      label: 'Sub Category',      hasParent: true  },
  { value: 'STATE',             label: 'State',             hasParent: false },
  { value: 'CITY',              label: 'City',              hasParent: true  },
]

export default async function AdminLookupsPage() {
  const [subCategoryParents, cityParents] = await Promise.all([
    prisma.lookup.findMany({
      where:   { type: 'MERCHANT_CATEGORY', lang: 'en', country: 'MY' },
      select:  { code: true, name: true },
      orderBy: { sortOrder: 'asc' },
    }),
    prisma.lookup.findMany({
      where:   { type: 'STATE', lang: 'en', country: 'MY' },
      select:  { code: true, name: true },
      orderBy: { sortOrder: 'asc' },
    }),
  ])

  return (
    <div>
      <h1 className="text-lg font-medium text-white mb-1">Lookup Tables</h1>
      <p className="text-sm text-gray-500 mb-6">
        Manage categories, states, cities and other dropdown values. Click any cell to edit.
      </p>
      <LookupsTable
        lookupTypes={LOOKUP_TYPES}
        parentOptions={{
          SUB_CATEGORY: subCategoryParents,
          CITY:         cityParents,
        }}
      />
    </div>
  )
}
