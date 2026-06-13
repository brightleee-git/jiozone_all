import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'

export const metadata = {
  title: 'Data Deletion Request — jio.zone',
}

export default function DataDeletionPage() {
  const email = 'noreply@jio.zone'

  return (
    <div className="max-w-2xl mx-auto px-6 py-12 text-gray-700 text-sm leading-relaxed">
      <Link href="javascript:history.back()" className="inline-flex items-center gap-1.5 text-gray-500 hover:text-gray-700 mb-6 text-xs">
        <ArrowLeft className="w-3.5 h-3.5" />
        Back
      </Link>
      <h1 className="text-2xl font-bold text-gray-900 mb-2">Data Deletion Request</h1>
      <p className="text-gray-400 mb-8">jio.zone — Face One Enterprise</p>

      <section className="mb-6">
        <p>
          If you would like to delete your jio.zone account and all associated personal data,
          please send an email to{' '}
          <a href={`mailto:${email}?subject=Data Deletion Request`}
             className="text-blue-600 hover:underline font-medium">
            {email}
          </a>{' '}
          with the subject line <strong>"Data Deletion Request"</strong>.
        </p>
      </section>

      <section className="mb-6">
        <h2 className="font-semibold text-gray-900 mb-2">What will be deleted</h2>
        <ul className="list-disc pl-5 space-y-1">
          <li>Your account profile (name, email, profile picture)</li>
          <li>Your coupon and purchase history</li>
          <li>Your rewards wallet and earnings records</li>
          <li>Your device notification token</li>
        </ul>
      </section>

      <section className="mb-6">
        <h2 className="font-semibold text-gray-900 mb-2">Processing time</h2>
        <p>
          We will process your request within <strong>7 business days</strong> and send
          a confirmation email once your data has been deleted.
        </p>
      </section>

      <section className="mb-6">
        <h2 className="font-semibold text-gray-900 mb-2">Note</h2>
        <p>
          Deletion is permanent and cannot be undone. Any pending rewards wallet balance
          will be forfeited upon deletion.
        </p>
      </section>
    </div>
  )
}
