'use client'
import { useState, useEffect } from 'react'
import { request, type City } from '../lib/model'
import type { Purpose } from '../lib/visit'
import type { Service } from '../lib/insights'

const preference = 'sy-usage-permission',
  key = 'sy-usage-session'
type Identity = { session: string; device: string; seq: number; last: number }
function allowed() {
  return (
    navigator.doNotTrack !== '1' &&
    !(navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl
  )
}
function identify() {
  try {
    if (!allowed() || localStorage.getItem(preference) !== 'yes') return
    const old: Identity | null = JSON.parse(localStorage.getItem(key) || 'null')
    const last = Date.now()
    const session = old && last - old.last < 1800000 ? old.session : crypto.randomUUID()
    const device = old?.device || crypto.randomUUID()
    const seq = Math.max(last, (old?.seq || 0) + 1)
    localStorage.setItem(key, JSON.stringify({ session, device, seq, last }))
    return { session, device, consent: true, seq }
  } catch {
    return
  }
}
export function useUsage(
  enabled: boolean,
  city: City,
  purposes: Purpose[],
  services: Service[],
  cart: boolean,
  planning: 'start' | 'finish' | 'keep',
  t: (a: string, b: string) => string,
) {
  const [state, set] = useState('loading')
  useEffect(() => {
    if (!enabled) return
    function read() {
      try {
        set(allowed() ? localStorage.getItem(preference) || 'ask' : 'blocked')
      } catch {
        set('blocked')
      }
    }
    let stopped = false
    if (!allowed()) return
    void request<{ available: boolean }>('usageAvailable')
      .then(({ available }) => {
        if (!stopped && available) read()
      })
      .catch(() => {})
    const listen = (e: StorageEvent) => {
      if (e.key === preference || !e.key) read()
    }
    window.addEventListener('storage', listen)
    return () => {
      stopped = true
      window.removeEventListener('storage', listen)
    }
  }, [enabled])
  const data = JSON.stringify({ city, purposes, services: [...new Set(services)], cart, planning })
  useEffect(() => {
    if (!enabled || state !== 'yes') return
    const pulse = () => {
      if (document.visibilityState !== 'visible') return
      const id = identify()
      if (id) void request('pulse', { visit: { ...id, ...JSON.parse(data) } }).catch(() => {})
    }
    const timer = setTimeout(pulse, 320)
    const tick = setInterval(pulse, 60000)
    document.addEventListener('visibilitychange', pulse)
    return () => {
      clearTimeout(timer)
      clearInterval(tick)
      document.removeEventListener('visibilitychange', pulse)
    }
  }, [enabled, state, data])
  function consent(v: string) {
    try {
      localStorage.setItem(preference, v)
      if (v !== 'yes') localStorage.removeItem(key)
      set(v)
    } catch {
      set('blocked')
    }
  }
  const choice =
    enabled && !['blocked', 'loading'].includes(state) ? (
      <div className="usage">
        {state === 'ask' ? (
          <>
            <span>
              {t(
                'Help us understand what travellers need? If you agree, we use a browser ID, approximate city, services and reasons for visiting. It’s optional.',
                'यात्रियों की ज़रूरत समझने में मदद करेंगे? आपकी मर्ज़ी से हम ब्राउज़र की पहचान, अनुमानित शहर, चुनी सेवाएँ और आने की वजह इस्तेमाल करेंगे।',
              )}
            </span>
            <button onClick={() => consent('yes')}>{t('Allow', 'अनुमति दें')}</button>
            <button onClick={() => consent('no')}>{t('No thanks', 'नहीं')}</button>
          </>
        ) : (
          <button onClick={() => consent(state === 'yes' ? 'no' : 'ask')}>
            {state === 'yes'
              ? t('Turn off usage analytics', 'उपयोग आँकड़े बंद करें')
              : t('Privacy choices', 'गोपनीयता विकल्प')}
          </button>
        )}
      </div>
    ) : null
  return {
    choice,
    link: () => {
      const id = enabled && state === 'yes' ? identify() : null
      return id ? { ...id, purposes } : undefined
    },
  }
}
