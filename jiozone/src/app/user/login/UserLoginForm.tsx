'use client'
// src/app/user/login/UserLoginForm.tsx

import { useState, useEffect }            from 'react'
import Link                               from 'next/link'
import Image                              from 'next/image'
import { useRouter, useSearchParams }     from 'next/navigation'
import { signIn }                         from 'next-auth/react'
import { Mail, Lock, Eye, EyeOff, ChevronRight } from 'lucide-react'

async function nativeAppleSignIn(): Promise<{ idToken: string; fullName?: string } | null> {
  try {
    const { SignInWithApple } = await import('@capacitor-community/apple-sign-in')
    const { response } = await SignInWithApple.authorize({
      clientId:    'zone.jio.user',
      redirectURI: 'https://jio.zone/user/login',
      scopes:      'email name',
    })
    const fullName = [response.givenName, response.familyName].filter(Boolean).join(' ') || undefined
    return { idToken: response.identityToken, fullName }
  } catch (e) {
    console.error('[AppleSignIn] error:', e)
    return null
  }
}

async function nativeGoogleSignIn(): Promise<{ idToken: string } | null> {
  try {
    const { GoogleAuth } = await import('@codetrix-studio/capacitor-google-auth')
    await GoogleAuth.initialize({
      clientId: '980516803944-jlvdnusbdriojleh22accu3a10l74eoi.apps.googleusercontent.com',
      scopes: ['profile', 'email'],
      grantOfflineAccess: false,
    })
    const result = await GoogleAuth.signIn()
    return { idToken: result.authentication.idToken }
  } catch (e) {
    console.error('[GoogleAuth] error:', e)
    return null
  }
}

function AppleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor">
      <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.013.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1 3.86-1 .617 0 2.876.06 4.355 2.18-.115.07-2.605 1.51-2.605 4.61 0 3.7 3.246 5.01 3.236 5.02z"/>
    </svg>
  )
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/>
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
    </svg>
  )
}

export default function UserLoginForm() {
  const router      = useRouter()
  const params      = useSearchParams()
  const callbackUrl = params.get('callbackUrl') ?? '/user/dashboard'

  const [form, setForm]         = useState({ email: '', password: '' })
  const [show, setShow]         = useState(false)
  const [error, setError]       = useState('')
  const [loading, setLoading]   = useState(false)
  const [gLoading, setGLoading] = useState(false)
  const [aLoading, setALoading] = useState(false)
  const [platform, setPlatform] = useState<'web' | 'android' | 'ios'>('web')

  useEffect(() => {
    import('@capacitor/core' as any).then(({ Capacitor }) => {
      setPlatform(Capacitor.isNativePlatform() ? Capacitor.getPlatform() : 'web')
    })
  }, [])

  const handleAppleSignIn = async () => {
    setALoading(true)
    setError('')
    try {
      const result = await nativeAppleSignIn()
      if (!result) { setError('Apple sign-in cancelled'); setALoading(false); return }
      const res = await signIn('apple-native', { idToken: result.idToken, fullName: result.fullName, redirect: false })
      if (res?.ok) { router.push(callbackUrl) }
      else { setError('Apple sign-in failed') }
    } catch {
      setError('Apple sign-in failed')
    }
    setALoading(false)
  }

  const handleGoogleSignIn = async () => {
    setGLoading(true)
    setError('')
    try {
      const { Capacitor } = await import('@capacitor/core' as any)
      if (Capacitor.isNativePlatform()) {
        // Native app: use Capacitor Google Auth
        const result = await nativeGoogleSignIn()
        if (!result) { setError('Google sign-in cancelled'); setGLoading(false); return }
        const res = await signIn('google-native', { idToken: result.idToken, redirect: false })
        if (res?.ok) { router.push(callbackUrl) }
        else { setError('Google sign-in failed') }
      } else {
        // Web: use OAuth redirect
        await signIn('google', { callbackUrl })
      }
    } catch {
      setError('Google sign-in failed')
    }
    setGLoading(false)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    const res = await signIn('user-credentials', {
      email:    form.email,
      password: form.password,
      redirect: false,
    })

    if (res?.ok) {
      router.push(callbackUrl)
    } else {
      setError('Invalid email or password')
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-green-50 flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="text-center mb-8">
          <Image
            src="/jio.png"
            alt="jio.zone"
            width={170}
            height={71}
            priority
            className="object-contain mx-auto mb-4"
            style={{ width: 'auto', height: '80px' }}
          />
          <h1 className="text-2xl font-bold text-gray-900">Welcome back</h1>
          <p className="text-sm text-gray-500 mt-1">Sign in to see your rewards</p>
        </div>

        <form onSubmit={handleSubmit} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-4">
          <div>
            <label className="text-xs font-medium text-gray-600 mb-1.5 block">Email</label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="email"
                required
                value={form.email}
                onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                placeholder="you@email.com"
                className="w-full pl-10 pr-4 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-gray-600 mb-1.5 block">Password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type={show ? 'text' : 'password'}
                required
                value={form.password}
                onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                placeholder="Your password"
                className="w-full pl-10 pr-10 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button type="button" onClick={() => setShow(s => !s)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div className="bg-red-50 text-red-600 text-xs p-3 rounded-xl">{error}</div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold py-3 rounded-xl text-sm transition-colors flex items-center justify-center gap-2"
          >
            {loading
              ? <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              : <>Sign in <ChevronRight className="w-4 h-4" /></>
            }
          </button>
        </form>

        {/* Social login */}
        <div className="mt-4 space-y-3">
          <div className="flex items-center gap-3">
            <div className="flex-1 h-px bg-gray-200" />
            <span className="text-xs text-gray-400">or continue with</span>
            <div className="flex-1 h-px bg-gray-200" />
          </div>
          {platform !== 'ios' && (
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={gLoading}
              className="w-full flex items-center justify-center gap-3 bg-white border border-gray-200 hover:bg-gray-50 disabled:opacity-60 text-gray-700 font-medium py-2.5 rounded-xl text-sm transition-colors shadow-sm"
            >
              {gLoading
                ? <span className="w-4 h-4 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
                : <GoogleIcon />
              }
              Continue with Google
            </button>
          )}
          {platform === 'ios' && (
            <button
              type="button"
              onClick={handleAppleSignIn}
              disabled={aLoading}
              className="w-full flex items-center justify-center gap-3 bg-black hover:bg-gray-900 disabled:opacity-60 text-white font-medium py-2.5 rounded-xl text-sm transition-colors shadow-sm"
            >
              {aLoading
                ? <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                : <AppleIcon />
              }
              Continue with Apple
            </button>
          )}
        </div>

        <p className="text-center text-sm text-gray-500 mt-4">
          No account yet?{' '}
          <Link href="/user/register" className="text-blue-600 font-medium hover:underline">Sign up free</Link>
        </p>
        <p className="text-center text-xs text-gray-400 mt-3 space-x-3">
          <Link href="/privacy" className="hover:underline">Privacy Policy</Link>
          <span>·</span>
          <Link href="/data-deletion" className="hover:underline">Data Deletion</Link>
        </p>
      </div>
    </div>
  )
}
