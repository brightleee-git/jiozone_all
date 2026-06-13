'use client'
import { useState, useEffect, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { useLang } from '@/lib/i18n/useLang'
import { Loader2, CheckCircle2, Eye, EyeOff } from 'lucide-react'

function ResetForm() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const { setLang, t } = useLang()
  
  const token = searchParams.get('token')
  const urlLang = searchParams.get('lang')

  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [isSuccess, setIsSuccess] = useState(false)

  useEffect(() => {
    if (urlLang) setLang(urlLang as any)
  }, [urlLang, setLang])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!token) return
    setLoading(true)
    setError('')

    try {
      const res = await fetch('/api/merchants/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password })
      })

      if (res.ok) {
        setIsSuccess(true)
        // 成功后 2 秒直接跳转到登录页，让用户用新密码登录一次
        setTimeout(() => router.push('/merchant/login'), 2000)
      } else {
        const data = await res.json()
        setError(data.error || 'Failed')
      }
    } catch (err) {
      setError('Error')
    } finally {
      setLoading(false)
    }
  }

  if (isSuccess) {
    return (
      <div className="text-center py-10">
        <CheckCircle2 className="mx-auto text-green-500 mb-2" size={40} />
        <p className="text-sm font-medium text-gray-600">
          {urlLang === 'zh' ? '密码更新成功！' : urlLang === 'ms' ? 'Berjaya dikemas kini!' : 'Success!'}
        </p>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
          {urlLang === 'zh' ? '设置新密码' : urlLang === 'ms' ? 'Kata Laluan Baru' : 'New Password'}
        </label>
        <div className="relative">
          <input
            type={showPw ? 'text' : 'password'}
            className="input w-full pr-10"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={8}
          />
          <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
            {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
      </div>

      {error && <p className="text-xs text-red-500">{error}</p>}

      <button disabled={loading || !token} className="btn-primary w-full py-3 flex justify-center items-center gap-2">
        {loading && <Loader2 className="w-4 h-4 animate-spin" />}
        {urlLang === 'zh' ? '确定' : urlLang === 'ms' ? 'Kemas Kini' : 'Update'}
      </button>
    </form>
  )
}

export default function ResetPasswordPage() {
  return (
    <div className="theme-dark min-h-screen bg-gray-950 text-white flex items-center justify-center p-6">
      <div className="w-full max-w-[360px] bg-white p-8 rounded-2xl shadow-sm border border-gray-100">
        <Suspense fallback={<Loader2 className="animate-spin mx-auto text-gray-300" />}>
          <ResetForm />
        </Suspense>
      </div>
    </div>
  )
}