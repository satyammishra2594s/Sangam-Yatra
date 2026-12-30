'use client'
import { useState } from 'react'
import type { AdminTrip } from '../../lib/model'
import { type Point, phases, phaseText } from '../../lib/ride'
import { RideMap } from '../ride-map'
import { RideCard, useTracking } from '../ride-view'
export function RideDesk({ trip }: { trip: AdminTrip }) {
  const [open, toggle] = useState(false)
  const { state, error, refresh, busy, edit, now } = useTracking(trip.id, undefined, true, open)
  const [gps, useGPS] = useState(false)
  const [link, show] = useState(''),
    [warning, alert] = useState('')
  const [replacing, setReplace] = useState(false)
  const [pin, mark] = useState<Point>()
  const route = trip.plan.items.find((i) => i.category === 'ride')?.choice?.route
  const [pickup, start] = useState<Point | undefined>(route?.from.point),
    [drop, end] = useState<Point | undefined>(route?.to.point)
  const [target, setTarget] = useState('pickup')
  const [map, showMap] = useState(false)
  const r = state?.ride
  const active = r && r.expires > now && r.phase !== 'finished'
  const assign = !r || replacing
  const explain = (value?: string) =>
    value === '409'
      ? 'This assignment has changed. Refresh and check the latest details.'
      : value === '400'
        ? 'Check the phone number, landmarks and driver details.'
        : 'Could not update ride. Refresh and try again.'
  const pins = [
    ...(pickup ? [{ point: pickup, role: 'pickup' as const, title: 'Pickup' }] : []),
    ...(drop ? [{ point: drop, role: 'drop' as const, title: 'Drop-off' }] : []),
  ]
  return (
    <details className="deskRide" onToggle={(e) => toggle(e.currentTarget.open)}>
      <summary>Driver assignment & tracking</summary>
      {open && (
        <div className="stack">
          <button
            className="text"
            type="button"
            onClick={() => {
              alert('')
              refresh()
            }}
          >
            Refresh ride
          </button>
          {(warning || error) && <p role="alert">{warning || explain(error)}</p>}
          {state && (
            <fieldset className="stack" disabled={busy}>
              {r && !assign && (
                <>
                  <RideCard ride={r} h={0} now={now} offline={!!error} />
                  {active && (
                    <a className="primary" href={'tel:' + r.phone}>
                      Call driver · {r.phone}
                    </a>
                  )}
                  {link && active && link.includes(r.id) && (
                    <div className="block">
                      <b>Private driver link</b>
                      <textarea
                        readOnly
                        aria-label="Private driver link"
                        value={link}
                        onFocus={(e) => e.target.select()}
                      />
                      <small>
                        Share privately with the assigned driver only. The link expires in 12 hours.
                        After leaving this page, reassign to issue another link.
                      </small>
                      <button type="button" className="secondary" onClick={() => show('')}>
                        Hide link
                      </button>
                    </div>
                  )}
                  {active && (
                    <form
                      key={r.id + r.reported}
                      className="block stack"
                      onSubmit={async (e) => {
                        e.preventDefault()
                        const data = Object.fromEntries(new FormData(e.currentTarget))
                        const result = await edit('ridePhone', {
                          ...data,
                          verified: true,
                          reportedPin: pin,
                          previous: r.phase,
                          reported: r.reported,
                        })
                        if (result) {
                          mark(undefined)
                          showMap(false)
                          alert('')
                        } else
                          alert('Could not save the phone update. Refresh and verify the stage.')
                      }}
                    >
                      <h3>Record a phone update</h3>
                      <small>
                        Call the registered driver and confirm their location. A missed call alone
                        does not establish where they are. Saving this report stops any previous GPS
                        session.
                      </small>
                      <label>
                        Reported stage
                        <select name="phase" defaultValue={r.phase}>
                          {phases.slice(phases.indexOf(r.phase)).map((p) => (
                            <option key={p} value={p}>
                              {phaseText[p][0]}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Reported landmark or gate
                        <input
                          name="landmark"
                          required
                          maxLength={120}
                          minLength={2}
                          placeholder="e.g. Gaya Junction, gate 1"
                        />
                      </label>
                      <button
                        type="button"
                        className="secondary"
                        onClick={() => {
                          showMap(!map)
                          mark(undefined)
                        }}
                      >
                        {map ? 'Leave out the pin' : 'Mark reported location on map'}
                      </button>
                      {map && (
                        <>
                          <small>Tap where the driver reported. Leave this blank if unsure.</small>
                          <RideMap
                            h={0}
                            city={r.city}
                            onPick={mark}
                            pins={[
                              ...(r.pickupPin
                                ? [{ point: r.pickupPin, role: 'pickup' as const, title: r.pickup }]
                                : []),
                              ...(pin
                                ? [
                                    {
                                      point: pin,
                                      role: 'phone' as const,
                                      title: 'Reported by phone',
                                    },
                                  ]
                                : []),
                            ]}
                          />
                        </>
                      )}
                      <label className="check">
                        <input type="checkbox" required />I confirmed this update with the assigned
                        driver.
                      </label>
                      <button className="primary">Send phone update</button>
                    </form>
                  )}
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => {
                      setReplace(true)
                      showMap(false)
                      setTarget('pickup')
                      start(undefined)
                      end(undefined)
                      useGPS(false)
                    }}
                  >
                    Assign another driver or ride
                  </button>
                  <button
                    type="button"
                    className="text"
                    onClick={async () => {
                      if (confirm('End tracking and remove the driver assignment?')) {
                        if (await edit('rideRevoke', {})) {
                          show('')
                          alert('')
                          showMap(false)
                          setTarget('pickup')
                          start(undefined)
                          end(undefined)
                        } else alert('Could not revoke. Refresh and try again.')
                      }
                    }}
                  >
                    Remove assignment
                  </button>
                </>
              )}
              {assign && (
                <form
                  className="stack block"
                  onSubmit={async (e) => {
                    e.preventDefault()
                    const f = Object.fromEntries(new FormData(e.currentTarget))
                    if (r && !confirm('Replace this assignment and invalidate its driver link?'))
                      return
                    const result = await edit('rideAssign', {
                      ...f,
                      consent: true,
                      allowCalls: !!f.allowCalls,
                      dispatchPhone: String(f.dispatchPhone).replace(/[ ()-]/g, ''),
                      pickupPin: pickup,
                      dropPin: drop,
                    })
                    if (!result?.ride) {
                      alert('Assignment failed. Check all fields, including the driver phone.')
                      return
                    }
                    show(
                      result.driverKey
                        ? location.origin +
                            '/driver#' +
                            trip.id +
                            '.' +
                            result.ride.id +
                            '.' +
                            result.driverKey
                        : '',
                    )
                    setReplace(false)
                    alert('')
                    mark(undefined)
                    showMap(false)
                  }}
                >
                  <h3>Assign for the next 12 hours</h3>
                  <label>
                    Update method
                    <select
                      name="mode"
                      value={gps ? 'gps' : 'phone'}
                      onChange={(e) => useGPS(e.target.value === 'gps')}
                    >
                      <option value="phone">Keypad phone · Call updates</option>
                      <option value="gps">Smartphone · Live GPS</option>
                    </select>
                  </label>
                  <small>
                    {gps
                      ? 'The driver gets a private link and chooses when to share.'
                      : 'You record each update after an ordinary call. No driver app or mobile data needed.'}
                  </small>
                  <label>
                    Driver name
                    <input name="driver" minLength={2} maxLength={120} required />
                  </label>
                  <label>
                    Driver phone with country code
                    <input name="dispatchPhone" type="tel" minLength={8} maxLength={20} required />
                  </label>
                  <label>
                    Vehicle and number plate
                    <input name="vehicle" minLength={2} maxLength={120} required />
                  </label>
                  <label>
                    Pickup
                    <input
                      name="pickup"
                      defaultValue={route?.from.name}
                      minLength={2}
                      maxLength={120}
                      required
                    />
                  </label>
                  <label>
                    Drop-off
                    <input
                      name="drop"
                      defaultValue={route?.to.name}
                      minLength={2}
                      maxLength={120}
                      required
                    />
                  </label>
                  <label>
                    Tap the map to place optional pins
                    <select value={target} onChange={(e) => setTarget(e.target.value)}>
                      <option value="pickup">Pickup</option>
                      <option value="drop">Drop-off</option>
                    </select>
                  </label>
                  <RideMap
                    h={0}
                    city={trip.plan.city}
                    pins={pins}
                    onPick={(p) => {
                      if (target === 'pickup') {
                        start(p)
                        setTarget('drop')
                      } else end(p)
                    }}
                  />
                  {pins.length > 0 && (
                    <button
                      type="button"
                      className="text"
                      onClick={() => {
                        start(undefined)
                        end(undefined)
                        setTarget('pickup')
                      }}
                    >
                      Clear pins
                    </button>
                  )}
                  <label className="check">
                    <input type="checkbox" name="allowCalls" />
                    Driver agreed to share their phone number with this traveller.
                  </label>
                  <label className="check">
                    <input type="checkbox" required />
                    Driver agreed to share ride updates and vehicle details with this traveller.
                  </label>
                  <button className="primary">Assign driver</button>
                  {r && (
                    <button type="button" className="secondary" onClick={() => setReplace(false)}>
                      Keep current assignment
                    </button>
                  )}
                </form>
              )}
            </fieldset>
          )}
        </div>
      )}
    </details>
  )
}
