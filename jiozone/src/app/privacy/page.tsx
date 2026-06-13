import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'

export const metadata = {
  title: 'Privacy Policy — jio.zone',
}

export default function PrivacyPage() {
  const updated = 'June 1, 2026'
  const company = 'Face One Enterprise (202203292092)'
  const email   = 'noreply@jio.zone'
  const app     = 'jio.zone'

  return (
    <div className="max-w-2xl mx-auto px-6 py-12 text-gray-700 text-sm leading-relaxed">
      <Link href="javascript:history.back()" className="inline-flex items-center gap-1.5 text-gray-500 hover:text-gray-700 mb-6 text-xs">
        <ArrowLeft className="w-3.5 h-3.5" />
        Back
      </Link>
      <h1 className="text-2xl font-bold text-gray-900 mb-2">Privacy Policy</h1>
      <p className="text-gray-400 mb-8">Last updated: {updated}</p>

      <section className="mb-6">
        <h2 className="font-semibold text-gray-900 mb-2">1. Introduction</h2>
        <p>
          {company} ("we", "our") operates the {app} mobile and web application.
          This Privacy Policy explains how we collect, use, and protect your personal information
          when you use our service.
        </p>
      </section>

      <section className="mb-6">
        <h2 className="font-semibold text-gray-900 mb-2">2. Information We Collect</h2>
        <ul className="list-disc pl-5 space-y-1">
          <li>Name and email address (when you register or sign in with Google or Facebook)</li>
          <li>Profile picture (from your social login provider, optional)</li>
          <li>Purchase and coupon redemption history</li>
          <li>Device token for push notifications (optional)</li>
        </ul>
      </section>

      <section className="mb-6">
        <h2 className="font-semibold text-gray-900 mb-2">3. How We Use Your Information</h2>
        <ul className="list-disc pl-5 space-y-1">
          <li>To provide and operate the {app} rewards and coupon service</li>
          <li>To send you notifications about your rewards and purchases</li>
          <li>To calculate and distribute referral earnings</li>
          <li>To improve our service and user experience</li>
        </ul>
      </section>

      <section className="mb-6">
        <h2 className="font-semibold text-gray-900 mb-2">4. Information Sharing</h2>
        <p>
          We do not sell, trade, or rent your personal information to third parties.
          We share information only with merchants you interact with through our platform,
          and only to the extent necessary to process your transactions.
        </p>
      </section>

      <section className="mb-6">
        <h2 className="font-semibold text-gray-900 mb-2">5. Third-Party Login</h2>
        <p>
          If you sign in using Google or Facebook, we receive your name, email address,
          and profile picture from those providers. We do not receive your passwords.
          Your use of those services is governed by their respective privacy policies.
        </p>
      </section>

      <section className="mb-6">
        <h2 className="font-semibold text-gray-900 mb-2">6. Data Retention</h2>
        <p>
          We retain your account data for as long as your account is active.
          You may request deletion of your account and data by contacting us at {email}.
        </p>
      </section>

      <section className="mb-6">
        <h2 className="font-semibold text-gray-900 mb-2">7. Security</h2>
        <p>
          We use industry-standard security measures to protect your data,
          including encrypted connections (HTTPS) and secure password storage.
        </p>
      </section>

      <section className="mb-6">
        <h2 className="font-semibold text-gray-900 mb-2">8. Children's Privacy</h2>
        <p>
          Our service is not directed to children under 13.
          We do not knowingly collect personal information from children.
        </p>
      </section>

      <section className="mb-6">
        <h2 className="font-semibold text-gray-900 mb-2">9. Contact Us</h2>
        <p>
          If you have any questions about this Privacy Policy, please contact us at{' '}
          <a href={`mailto:${email}`} className="text-blue-600 hover:underline">{email}</a>.
        </p>
      </section>
    </div>
  )
}
