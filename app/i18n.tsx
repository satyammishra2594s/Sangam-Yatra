'use client'
import { createContext, useContext } from 'react'
import { Languages } from 'lucide-react'
import { phrases } from './languages'
const locales = { en: 'English', hi: 'हिन्दी', th: 'ไทย', zh: '简体中文' }
export type Locale = keyof typeof locales
export const Language = createContext<Locale>('en')
export function translated(locale: Locale) {
  return (en: string, hi: string) => {
    if (locale === 'hi') return hi
    if (locale === 'en') return en
    const index = locale === 'th' ? 0 : 1
    if (Object.hasOwn(phrases, en)) return phrases[en][index]
    return en.replace(/^(\d+) (person|people)$/, (_, n) => n + ' ' + phrases.people[index])
  }
}
export function useText(h: number) {
  const locale = useContext(Language)
  return translated(h ? 'hi' : locale)
}
export function LanguagesMenu({ locale, select }: { locale: Locale; select: (v: Locale) => void }) {
  return (
    <span className="locale">
      <Languages size={17} />
      {locale === 'en' ? 'EN' : locale === 'hi' ? 'हिंदी' : locale === 'zh' ? '中文' : 'ไทย'} ▾
      <select
        aria-label="Language / भाषा / ภาษา / 语言"
        value={locale}
        onChange={(e) => select(e.target.value as Locale)}
      >
        {Object.entries(locales).map(([code, name]) => (
          <option lang={code} key={code} value={code}>
            {name}
          </option>
        ))}
      </select>
    </span>
  )
}
