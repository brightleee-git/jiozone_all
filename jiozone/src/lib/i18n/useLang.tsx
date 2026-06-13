'use client'
import { createContext, useContext, useState, useEffect, ReactNode } from 'react'
import { translations, type LangKey } from './translations'

interface LangContextType {
  lang:    LangKey
  setLang: (l: LangKey) => void
  t:       typeof translations.en
}

const LangContext = createContext<LangContextType>({
  lang:    'en',
  setLang: () => {},
  t:       translations.en,
})

interface LangProviderProps {
  children:     ReactNode
  initialLang?: LangKey  // from DB when logged in
  merchantId?:  string   // if set, syncs lang changes to DB
}

export function LangProvider({ children, initialLang, merchantId }: LangProviderProps) {
  const [lang, setLangState] = useState<LangKey>(initialLang ?? 'en')

  useEffect(() => {
    if (!initialLang) {
      const saved = localStorage.getItem('jiozone_lang') as LangKey | null
      if (saved && translations[saved]) setLangState(saved)
    }
  }, [initialLang])

  const setLang = (l: LangKey) => {
    setLangState(l)
    localStorage.setItem('jiozone_lang', l)
    if (merchantId) {
      fetch('/api/merchants/lang', {
        method:  'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ lang: l }),
      }).catch(err => console.error('[lang sync]', err))
    }
  }

  return (
    <LangContext.Provider value={{ lang, setLang, t: translations[lang] }}>
      {children}
    </LangContext.Provider>
  )
}

export const useLang = () => useContext(LangContext)
