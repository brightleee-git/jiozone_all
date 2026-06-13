'use client'
import { useState, useEffect } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import Topbar from '@/components/layout/Topbar'
import StepSidebar from '@/components/ui/StepSidebar'
import Step1BusinessInfo from '@/components/forms/Step1BusinessInfo'
import Step2Review from '@/components/forms/Step2Review'
import SuccessScreen from '@/components/forms/SuccessScreen'
import type { Step1Data } from '@/lib/validations'

export type RegisterFormData = {
  step1?: Step1Data
}

export default function MerchantRegisterPage() {
  const { data: session, status } = useSession()
  const router = useRouter()

  const [step,        setStep]        = useState(0)
  const [data,        setData]        = useState<RegisterFormData>({})
  const [submitted,   setSubmitted]   = useState(false)
  const [loading,     setLoading]     = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [mounted,     setMounted]     = useState(false)

  useEffect(() => {
    // v11: only redirect if this is a merchant session (has merchantUserId)
    // Prevents User/Admin sessions from being incorrectly redirected
    if (status === 'authenticated') {
      const user = session?.user as any
      if (user?.merchantUserId) {
        router.replace('/merchant/dashboard')
      }
    }
  }, [status, session, router])

  const openSidebar  = () => { setMounted(true); requestAnimationFrame(() => requestAnimationFrame(() => setSidebarOpen(true))) }
  const closeSidebar = () => { setSidebarOpen(false); setTimeout(() => setMounted(false), 200) }

  const next = (patch: Partial<RegisterFormData>) => {
    setData(prev => ({ ...prev, ...patch }))
    setStep(s => s + 1)
    closeSidebar()
    window.scrollTo(0, 0)
  }
  const back = () => { setStep(s => s - 1); window.scrollTo(0, 0) }

  const handleSubmit = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/merchants/register', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ step1: data.step1 }),
      })
      if (!res.ok) throw new Error(await res.text())
      setSubmitted(true)
    } catch (e) {
      alert('Registration failed. Please try again.')
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  if (status === 'loading') return (
    <div className="theme-dark min-h-screen flex items-center justify-center bg-gray-950 text-white">
      <div className="w-6 h-6 border-2 border-jio-blue border-t-transparent rounded-full animate-spin" />
    </div>
  )

  if (submitted) return <SuccessScreen storeName={data.step1?.storeName ?? 'Your store'} />

  return (
    <div className="theme-dark min-h-screen flex flex-col bg-gray-950 text-white">
      <Topbar onMenuClick={openSidebar} menuOpen={sidebarOpen} />

      <div className="flex flex-1 relative overflow-hidden">
        <div className="hidden md:block h-full">
          <StepSidebar current={step} onNavigate={i => { if (i < step) setStep(i) }} />
        </div>

        {mounted && (
          <div className="fixed inset-0 z-50 md:hidden flex">
            <div
              className="absolute inset-0 bg-black transition-opacity duration-200 ease-out"
              style={{ opacity: sidebarOpen ? 0.4 : 0 }}
              onClick={closeSidebar}
            />
            <div
              className="relative h-full shadow-xl transition-transform duration-200 ease-out flex-shrink-0"
              style={{ transform: sidebarOpen ? 'translateX(0)' : 'translateX(-100%)' }}
            >
              <StepSidebar
                current={step}
                mobileFullscreen
                onNavigate={i => { if (i < step) { setStep(i); closeSidebar() } }}
                onClose={closeSidebar}
              />
            </div>
          </div>
        )}

        <main className="flex-1 overflow-y-auto">
          <div className="p-5 md:p-8 max-w-2xl">
            {step === 0 && <Step1BusinessInfo data={data.step1} onNext={d => next({ step1: d })} />}
            {step === 1 && <Step2Review data={data} onSubmit={handleSubmit} onBack={back} loading={loading} />}
          </div>
        </main>
      </div>
    </div>
  )
}
