import en from './en'
import zh from './zh'
import ms from './ms'

export type LangKey = 'en' | 'zh' | 'ms'
export type Translations = typeof en

// zh/ms have the same keys as en but different string values — cast is intentional.
// Translations = typeof en is kept so t.someKey usage is fully typed at call sites.
export const translations: Record<LangKey, Translations> = {
  en,
  zh: zh as unknown as Translations,
  ms: ms as unknown as Translations,
}
