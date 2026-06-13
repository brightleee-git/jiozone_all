'use client'
import { useState, useEffect } from 'react'
import { signIn } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { Loader2, Eye, EyeOff, ArrowLeft, ChevronRight } from 'lucide-react'
import { useLang } from '@/lib/i18n/useLang'
import type { LangKey } from '@/lib/i18n/translations'

function AppleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor">
      <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.013.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1 3.86-1 .617 0 2.876.06 4.355 2.18-.115.07-2.605 1.51-2.605 4.61 0 3.7 3.246 5.01 3.236 5.02z"/>
    </svg>
  )
}

async function nativeAppleSignIn(): Promise<{ idToken: string | null; error: string | null }> {
  try {
    const { SignInWithApple } = await import('@capacitor-community/apple-sign-in')
    const { response } = await SignInWithApple.authorize({
      clientId:    'zone.jio.merchant',
      redirectURI: 'https://jio.zone/merchant/login',
      scopes:      'email name',
    })
    return { idToken: response.identityToken ?? null, error: null }
  } catch (e: any) {
    return { idToken: null, error: e?.message ?? String(e) }
  }
}

async function getNativeIdToken(): Promise<{ idToken: string | null; error: string | null }> {
  try {
    const { Capacitor } = await import('@capacitor/core')
    if (!Capacitor.isNativePlatform()) return { idToken: null, error: 'Not native platform' }
    const { GoogleAuth } = await import('@codetrix-studio/capacitor-google-auth')
    await GoogleAuth.initialize({
      clientId: '980516803944-jlvdnusbdriojleh22accu3a10l74eoi.apps.googleusercontent.com',
      scopes: ['profile', 'email'],
      grantOfflineAccess: false,
    })
    const user = await GoogleAuth.signIn()
    return { idToken: user.authentication.idToken ?? null, error: null }
  } catch (e: any) {
    return { idToken: null, error: e?.message ?? String(e) }
  }
}

const LANGS: { key: LangKey; label: string }[] = [
  { key: 'en', label: 'EN'   },
  { key: 'zh', label: '中文' },
  { key: 'ms', label: 'BM'   },
]

interface StoreOption {
  merchantId: string
  storeName:  string
  role:       string
}

type View = 'login' | 'forgot' | 'select-store'

export default function MerchantLoginPage() {
  const router = useRouter()
  const { lang, setLang, t } = useLang()

  const [view,     setView]     = useState<View>('login')
  const [email,    setEmail]    = useState('')
  const [password, setPassword] = useState('')
  const [showPw,   setShowPw]   = useState(false)
  const [loading,       setLoading]       = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const [appleLoading,  setAppleLoading]  = useState(false)
  const [error,         setError]         = useState('')
  const [message,       setMessage]       = useState('')
  const [platform,      setPlatform]      = useState<'web' | 'ios' | 'android'>('web')

  // Multi-store state
  const [stores,          setStores]          = useState<StoreOption[]>([])
  const [selectingStore,  setSelectingStore]  = useState(false)
  const [pendingIdToken,  setPendingIdToken]  = useState<string | null>(null)
  const [pendingProvider, setPendingProvider] = useState<'google' | 'apple' | null>(null)

  useEffect(() => {
    import('@capacitor/core' as any).then(({ Capacitor }) => {
      setPlatform(Capacitor.isNativePlatform() ? Capacitor.getPlatform() : 'web')
    })
  }, [])

  // ── Login ────────────────────────────────────────────────
  const handleLogin = async (merchantId?: string) => {
    setLoading(true)
    setError('')

    const result = await signIn('merchant-credentials', {
      email,
      password,
      merchantId: merchantId ?? '',
      redirect:   false,
    })

    if (result?.ok) {
      router.push('/merchant/dashboard')
      return
    }

    // Login failed — check if this is a multi-store scenario
    // (same email exists in multiple merchant_users records)
    if (!merchantId) {
      try {
        const res  = await fetch('/api/merchants/stores-by-email', {
          method:  'POST',
          headers: { 'Content-Type': 'application/json' },
          body:    JSON.stringify({ email, password }),
        })
        const data = await res.json()
        if (res.ok && data.stores?.length > 1) {
          setStores(data.stores)
          setView('select-store')
          setLoading(false)
          return
        }
      } catch {}
    }

    setLoading(false)
    setError(t.loginError)
  }

  // Store selected — sign in with specific merchantId (email, Google, or Apple)
  const handleSelectStore = async (merchantId: string) => {
    setSelectingStore(true)
    if (pendingIdToken && pendingProvider === 'apple') {
      await handleAppleSignIn(pendingIdToken, merchantId)
    } else if (pendingIdToken) {
      await handleGoogleSignIn(pendingIdToken, merchantId)
    } else {
      await handleLogin(merchantId)
    }
    setSelectingStore(false)
  }

  // ── Google Sign-In ───────────────────────────────────
  const handleGoogleSignIn = async (idToken?: string, merchantId?: string) => {
    setGoogleLoading(true)
    setError('')

    const result = idToken ? { idToken, error: null } : await getNativeIdToken()
    const token = result.idToken
    if (!token) {
      setError(`Google sign-in failed: ${result.error ?? 'unknown error'}`)
      setGoogleLoading(false)
      return
    }

    const signInResult = await signIn('google-native-merchant', {
      idToken:    token,
      merchantId: merchantId ?? '',
      redirect:   false,
    })

    if (signInResult?.ok) {
      router.push('/merchant/dashboard')
      return
    }

    // Multi-store: fetch store list
    if (!merchantId) {
      try {
        const res  = await fetch('/api/merchants/stores-by-google', {
          method:  'POST',
          headers: { 'Content-Type': 'application/json' },
          body:    JSON.stringify({ idToken: token }),
        })
        const data = await res.json()
        if (res.ok && data.stores?.length > 1) {
          setPendingIdToken(token)
          setPendingProvider('google')
          setStores(data.stores)
          setView('select-store')
          setGoogleLoading(false)
          return
        }
        if (!res.ok) {
          setError(data.error || 'No merchant account linked to this Google account.')
          setGoogleLoading(false)
          return
        }
      } catch {}
    }

    setGoogleLoading(false)
    setError('No merchant account linked to this Google account.')
  }

  // ── Apple Sign-In ─────────────────────────────────────
  const handleAppleSignIn = async (idToken?: string, merchantId?: string) => {
    setAppleLoading(true)
    setError('')

    const result = idToken ? { idToken, error: null } : await nativeAppleSignIn()
    const token = result.idToken
    if (!token) {
      setError(`Apple sign-in failed: ${result.error ?? 'unknown error'}`)
      setAppleLoading(false)
      return
    }

    const signInResult = await signIn('apple-native-merchant', {
      idToken:    token,
      merchantId: merchantId ?? '',
      redirect:   false,
    })

    if (signInResult?.ok) {
      router.push('/merchant/dashboard')
      return
    }

    // Multi-store: fetch store list
    if (!merchantId) {
      try {
        const res  = await fetch('/api/merchants/stores-by-apple', {
          method:  'POST',
          headers: { 'Content-Type': 'application/json' },
          body:    JSON.stringify({ idToken: token }),
        })
        const data = await res.json()
        if (res.ok && data.stores?.length > 1) {
          setPendingIdToken(token)
          setPendingProvider('apple')
          setStores(data.stores)
          setView('select-store')
          setAppleLoading(false)
          return
        }
        if (!res.ok) {
          setError(data.error || 'No merchant account linked to this Apple account.')
          setAppleLoading(false)
          return
        }
      } catch {}
    }

    setAppleLoading(false)
    setError('No merchant account linked to this Apple account.')
  }

  // ── Forgot password ──────────────────────────────────────
  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    setMessage('')
    try {
      const res  = await fetch('/api/merchants/forgot-password', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ email, lang }),
      })
      const data = await res.json()
      if (res.ok) {
        setMessage(t.resetSuccess)
      } else {
        setError(data.error || t.loginError)
      }
    } catch {
      setError(t.loginError)
    } finally {
      setLoading(false)
    }
  }

  const switchView = (v: View) => { setView(v); setError(''); setMessage('') }

  // ── Render ───────────────────────────────────────────────
  return (
    <div className="theme-dark min-h-screen bg-gray-950 text-white flex flex-col">

      {/* Language switcher */}
      <div
        className="flex items-center justify-end gap-1.5 px-5 pt-4"
        style={{ paddingTop: 'calc(env(safe-area-inset-top) + 1rem)' }}
      >
        {LANGS.map(l => (
          <button
            key={l.key}
            onClick={() => setLang(l.key)}
            className={`text-[11px] font-medium px-2.5 py-1 rounded-full border transition-colors ${
              lang === l.key
                ? 'bg-blue-500/20 text-blue-400 border-blue-500/30'
                : 'text-gray-400 border-gray-700 hover:bg-gray-800'
            }`}
          >
            {l.label}
          </button>
        ))}
      </div>

      <div className="flex-1 flex items-center justify-center p-5">
        <div className="w-full max-w-sm">

          {/* ── Logo + title ── */}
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
            <h1 className="text-xl font-semibold text-gray-900">
              {view === 'forgot'       ? t.forgotTitle  :
               view === 'select-store' ? 'Select Store' :
               t.loginTitle}
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              {view === 'forgot'       ? t.forgotSub               :
               view === 'select-store' ? `Logged in as ${email}`   :
               t.loginSub}
            </p>
          </div>

          {/* ── Select Store view ── */}
          {view === 'select-store' && (
            <div className="space-y-3">
              {stores.map(store => (
                <button
                  key={store.merchantId}
                  onClick={() => handleSelectStore(store.merchantId)}
                  disabled={selectingStore}
                  className="w-full flex items-center gap-3 p-4 bg-white border border-gray-200 rounded-xl hover:border-blue-300 hover:bg-blue-50 transition-colors text-left"
                >
                  <div className="w-10 h-10 rounded-lg bg-jio-blue flex items-center justify-center flex-shrink-0">
                    <span className="text-white font-bold text-sm">
                      {store.storeName[0]}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">
                      {store.storeName}
                    </p>
                    <p className="text-xs text-gray-400 capitalize">
                      {store.role.toLowerCase()}
                    </p>
                  </div>
                  {selectingStore ? (
                    <Loader2 className="w-4 h-4 text-gray-400 animate-spin flex-shrink-0" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-gray-400 flex-shrink-0" />
                  )}
                </button>
              ))}

              <button
                type="button"
                onClick={() => switchView('login')}
                className="w-full flex items-center justify-center gap-1 text-sm text-gray-500 hover:text-gray-700 mt-2"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to login
              </button>
            </div>
          )}

          {/* ── Login / Forgot form ── */}
          {view !== 'select-store' && (
            <form onSubmit={e => e.preventDefault()} className="space-y-4">

              {/* Email */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  {t.email}
                </label>
                <input
                  className="input"
                  type="email"
                  placeholder={t.emailPh}
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  required
                />
              </div>

              {/* Password — login only */}
              {view === 'login' && (
                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="block text-sm font-medium text-gray-700">
                      {t.password}
                    </label>
                    <button
                      type="button"
                      onClick={() => switchView('forgot')}
                      className="text-xs text-jio-blue hover:underline font-medium"
                    >
                      {t.forgotPassword}
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      className="input pr-10"
                      type={showPw ? 'text' : 'password'}
                      placeholder={t.passwordPh}
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      required
                      autoComplete="current-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPw(v => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    >
                      {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              {/* Error / success */}
              {error && (
                <div className="p-3 bg-red-50 border border-red-100 rounded-lg">
                  <p className="text-xs text-red-600">{error}</p>
                </div>
              )}
              {message && (
                <div className="p-3 bg-green-50 border border-green-100 rounded-lg">
                  <p className="text-xs text-green-600">{message}</p>
                </div>
              )}

              {/* Submit */}
              <button
                type="button"
                onClick={view === 'forgot'
                  ? handleForgotPassword
                  : () => handleLogin()
                }
                disabled={loading || googleLoading}
                className="btn-primary w-full flex items-center justify-center gap-2 py-2.5"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                {loading
                  ? (view === 'forgot' ? t.resetSending : t.loggingIn)
                  : (view === 'forgot' ? t.resetSendBtn : t.loginBtn)
                }
              </button>

              {/* Social sign-in — native app only */}
              {view === 'login' && (
                <>
                  <div className="flex items-center gap-3 my-1">
                    <div className="flex-1 h-px bg-gray-200" />
                    <span className="text-xs text-gray-400">or</span>
                    <div className="flex-1 h-px bg-gray-200" />
                  </div>
                  {platform !== 'ios' && (
                    <button
                      type="button"
                      onClick={() => handleGoogleSignIn()}
                      disabled={loading || googleLoading}
                      className="w-full flex items-center justify-center gap-3 py-2.5 px-4 bg-white border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50"
                    >
                      {googleLoading ? (
                        <Loader2 className="w-4 h-4 animate-spin text-gray-400" />
                      ) : (
                        <svg className="w-4 h-4" viewBox="0 0 24 24">
                          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                        </svg>
                      )}
                      {googleLoading ? 'Signing in…' : 'Continue with Google'}
                    </button>
                  )}
                  {platform === 'ios' && (
                    <button
                      type="button"
                      onClick={() => handleAppleSignIn()}
                      disabled={loading || appleLoading}
                      className="w-full flex items-center justify-center gap-3 bg-black hover:bg-gray-900 disabled:opacity-60 text-white font-medium py-2.5 rounded-xl text-sm transition-colors shadow-sm"
                    >
                      {appleLoading
                        ? <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        : <AppleIcon />
                      }
                      {appleLoading ? 'Signing in…' : 'Continue with Apple'}
                    </button>
                  )}
                </>
              )}

              {/* Back to login — forgot only */}
              {view === 'forgot' && (
                <button
                  type="button"
                  onClick={() => switchView('login')}
                  className="w-full flex items-center justify-center gap-1 text-sm text-gray-500 hover:text-gray-700 mt-2"
                >
                  <ArrowLeft className="w-4 h-4" />
                  {t.backToLogin}
                </button>
              )}
            </form>
          )}

          <p className="text-center text-sm text-gray-500 mt-4">
            {t.noAccount}{' '}
            <Link href="/merchant/register" className="text-jio-blue font-medium hover:underline">
              {t.registerNow}
            </Link>
          </p>
          <p className="text-center text-xs text-gray-400 mt-3 space-x-3">
            <Link href="/privacy" className="hover:underline">{t.privacyPolicy}</Link>
            <span>·</span>
            <Link href="/data-deletion" className="hover:underline">{t.dataDeletion}</Link>
          </p>

        </div>
      </div>
    </div>
  )
}
