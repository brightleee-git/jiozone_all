// src/app/[slug]/not-found.tsx
import Link from 'next/link'

export default function StoreNotFound() {
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-6">
      <div className="text-5xl mb-4">🏪</div>
      <h1 className="text-xl font-bold text-gray-900 mb-2">Store not found</h1>
      <p className="text-sm text-gray-500 text-center mb-6 max-w-xs">
        This store page doesn't exist or is not active yet.
      </p>
      <Link href="/"
        className="text-sm font-medium text-jio-blue border border-blue-200 bg-blue-50
          px-4 py-2 rounded-full hover:bg-blue-100 transition-colors">
        Back to jio.zone
      </Link>
    </div>
  )
}
