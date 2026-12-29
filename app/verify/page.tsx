'use client'
import { useEffect, useState } from 'react'
import { request, type Stage, label, money } from '../../lib/model'
export default function Verify() {
  const [value, set] = useState('Checking…')
  useEffect(() => {
    request<{ ref: string; status: Stage; amount: number }>('verify', {
      id: new URLSearchParams(location.search).get('id'),
    })
      .then((r) => set(r.ref + ' · ' + label[r.status][0] + ' · ' + money(r.amount)))
      .catch(() => set('Unable to verify this reference.'))
  }, [])
  return (
    <main className="owner">
      <a href="/">Sangam Yatra</a>
      <h1>Trip status</h1>
      <p>{value}</p>
      <p>Booking verification only. This is not proof of payment.</p>
    </main>
  )
}
