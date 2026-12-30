'use client'
import { useEffect, useState } from 'react'
import { request, label, type City } from '../../lib/model'
import { vehicleLabel } from '../../lib/travel'
type Partner = {
  id: string
  name: string
  plate: string
  city: City
  seats: number
  status: string
}
export function Drivers() {
  const [list, set] = useState<Partner[]>([]),
    [link, show] = useState(''),
    [note, warn] = useState(''),
    [busy, lock] = useState(false)
  async function run(action: string, data: object = {}) {
    lock(true)
    warn('')
    try {
      const r = await request<{ invite?: string; partners: Partner[] }>(action, data)
      if (r.invite) {
        show(location.origin + '/standby#' + r.invite)
        set((await request<{ partners: Partner[] }>('fleetList')).partners)
      } else set(r.partners)
    } catch {
      warn(
        'Check the details and refresh. Each phone and plate may have only one active invitation.',
      )
    } finally {
      lock(false)
    }
  }
  useEffect(() => {
    run('fleetList')
  }, [])
  return (
    <section className="stack">
      <h2>Nearby drivers</h2>
      <p>
        Invite verified drivers for a 12-hour shift. Drivers choose when to go online. For keypad
        phones, call and assign the driver from the confirmed request.
      </p>
      {note && <p role="alert">{note}</p>}
      {link && (
        <div className="block">
          <b>Private shift link</b>
          <small>
            Share only with the verified driver. Removing a driver ends new offers. End active
            tracking in Requests.
          </small>
          <textarea readOnly onFocus={(e) => e.target.select()} value={link} />
          <button className="text" onClick={() => show('')}>
            Hide link
          </button>
        </div>
      )}
      <button className="text" disabled={busy} onClick={() => run('fleetList')}>
        Refresh drivers
      </button>
      {list.map((p) => (
        <article className="block" key={p.id}>
          <b>
            {p.name} · {p.plate}
          </b>
          <small>
            {label[p.city][0]} · {p.seats} seats · {p.status}
          </small>
          <button
            className="secondary"
            disabled={busy}
            onClick={() => {
              if (confirm('Revoke this driver’s shift link?')) {
                show('')
                run('fleetRemove', { partner: p.id })
              }
            }}
          >
            Remove from shift
          </button>
        </article>
      ))}
      <form
        className="stack block"
        onSubmit={(e) => {
          e.preventDefault()
          const f = Object.fromEntries(new FormData(e.currentTarget))
          run('fleetInvite', { ...f, seats: Number(f.seats), verified: true })
        }}
      >
        <label>
          Driver name
          <input name="name" required minLength={2} maxLength={80} />
        </label>
        <label>
          Phone with country code
          <input name="phone" type="tel" required maxLength={16} />
        </label>
        <div className="pair">
          <label>
            City
            <select name="city">
              <option value="gaya">Gaya Ji</option>
              <option value="bodh">Bodh Gaya</option>
            </select>
          </label>
          <label>
            Vehicle
            <select name="vehicle">
              {Object.entries(vehicleLabel).map(([k, v]) => (
                <option key={k} value={k}>
                  {v[0]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="pair">
          <label>
            Number plate
            <input name="plate" required maxLength={32} />
          </label>
          <label>
            Seats
            <input name="seats" type="number" required min={1} max={20} defaultValue={3} />
          </label>
        </div>
        <label className="check">
          <input type="checkbox" required />I verified this driver, vehicle, consent and agreed
          rates.
        </label>
        <button disabled={busy} className="primary">
          Create private shift link
        </button>
      </form>
    </section>
  )
}
