import Link from 'next/link'
import { CheckCircle2 } from 'lucide-react'
import Topbar from '@/components/layout/Topbar'

export default function SuccessScreen({ storeName }: { storeName: string }) {
  return (
    <div className="min-h-screen flex flex-col bg-gray-50">
      <Topbar />
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-md w-full text-center card p-10">
          <div className="w-14 h-14 bg-green-50 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-7 h-7 text-green-600" />
          </div>
          <h1 className="text-xl font-semibold text-gray-900 mb-2">Registration submitted!</h1>
          <p className="text-sm text-gray-500 leading-relaxed mb-3">
            <span className="font-medium text-gray-700">{storeName}</span> is pending review.
            We will verify your details within 1 business day and send a WhatsApp confirmation.
          </p>
          <p className="text-sm text-gray-500 leading-relaxed mb-6">
            Once approved, you can log in and complete your store profile — upload your logo, banner, and add your description.
          </p>
          <Link href="/merchant/login" className="btn-primary block text-center">
            Go to login →
          </Link>
        </div>
      </div>
    </div>
  )
}
