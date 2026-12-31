'use client'
import { useState, useEffect, type FormEvent } from 'react'
import {
  type Trip,
  type AdminTrip,
  type Plan,
  type City,
  type Category,
  type Offer,
  type Unit,
  initial,
  request,
  allowed,
  services,
  cities,
  label,
  money,
  generic,
  hasStay,
  offerItem,
} from '../../lib/model'
import { savedMeals } from '../../lib/meals'
import { includesRide } from '../../lib/ride'
import { Analytics } from './analytics'
import { snapshot } from '../../lib/insights'
import { Drivers } from './drivers'
import { RideDesk } from './ride-desk'
import type { Application, Catalog } from '../../lib/store'
import { Thread, Dates, People, Budget, TripSummary, Mark } from '../ui'

type Dashboard = {
  trips: AdminTrip[]
  config: Catalog & { revision: number }
  apps: (Application & { id: string; version: number })[]
}
type Operation = (action: string, body: object) => Promise<boolean>
const sections = [
  'Requests',
  'Analytics',
  'Assisted booking',
  'Listings',
  'Drivers',
  'Applications',
  'Settings',
] as const
const amountFields = ['received', 'providerCost', 'expenses', 'refund'] as const
const names = ['Received', 'Provider cost', 'Other expenses', 'Refunded']
const blank: Offer = {
  id: '',
  city: 'gaya',
  category: 'stay',
  unit: 'night',
  price: 0,
  capacity: 2,
  name: '',
  info: '',
  image: '',
  location: '',
  individual: 0,
  parts: [],
  active: false,
}
const margin = (r: AdminTrip) => r.received - r.refund - r.providerCost - r.expenses
function values(e: FormEvent<HTMLFormElement>) {
  e.preventDefault()
  return Object.fromEntries(new FormData(e.currentTarget))
}
function Destination({ city, change }: { city: City; change: (c: City) => void }) {
  return (
    <label>
      Destination
      <select value={city} onChange={(e) => change(e.target.value as City)}>
        {cities.map((c) => (
          <option key={c} value={c}>
            {label[c][0]}
          </option>
        ))}
      </select>
    </label>
  )
}
function Parts({
  city,
  selected,
  update,
}: {
  city: City
  selected: Category[]
  update: (next: Category[]) => void
}) {
  return (
    <div className="pair">
      {services(city).map((k) => (
        <label className="check" key={k}>
          <input
            type="checkbox"
            checked={selected.includes(k)}
            onChange={(e) =>
              update(e.target.checked ? [...selected, k] : selected.filter((i) => i !== k))
            }
          />
          {label[k][0]}
        </label>
      ))}
    </div>
  )
}
function ListingForm({
  item,
  offers,
  save,
  cancel,
}: {
  item: Offer
  offers: Offer[]
  save: (o: Offer) => Promise<void>
  cancel: () => void
}) {
  const [o, set] = useState(item)
  const edit = (patch: Partial<Offer>) => set((v) => ({ ...v, ...patch }))
  const bundle = o.category === 'package'
  return (
    <form
      className="block stack"
      onSubmit={(e) => {
        e.preventDefault()
        save({
          ...o,
          individual: bundle || o.promotion?.trim() ? o.individual : 0,
          id: o.id || crypto.randomUUID(),
        })
      }}
    >
      <h2>{item.id ? 'Edit listing' : 'New listing'}</h2>
      <div className="pair">
        <Destination
          city={o.city}
          change={(city) => edit({ ...blank, id: o.id, city, active: false })}
        />
        <label>
          Type
          <select
            value={o.category}
            onChange={(e) =>
              edit({
                category: e.target.value as Offer['category'],
                parts: [],
                individual: 0,
                unit:
                  e.target.value === 'meal'
                    ? 'person'
                    : e.target.value === 'stay'
                      ? 'night'
                      : e.target.value === 'ride'
                        ? 'vehicle'
                        : 'unit',
                hotelId: undefined,
                point: undefined,
                restaurant: undefined,
                entrance: undefined,
                mealPhone: undefined,
                roomService: false,
                perKm: undefined,
                vehicle: undefined,
                duration: undefined,
                languages: undefined,
              })
            }
          >
            {([...services(o.city), 'package'] as const).map((k) => (
              <option value={k} key={k}>
                {label[k][0]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label>
        Name
        <input
          required
          minLength={2}
          maxLength={90}
          value={o.name}
          onChange={(e) => edit({ name: e.target.value })}
        />
      </label>
      <label>
        Provider or partner name
        <input
          value={o.partnerName || ''}
          maxLength={90}
          onChange={(e) => edit({ partnerName: e.target.value })}
        />
      </label>
      {o.category === 'stay' && (
        <label>
          Lodging type
          <select
            value={o.lodgingType || ''}
            onChange={(e) =>
              edit({ lodgingType: (e.target.value || undefined) as Offer['lodgingType'] })
            }
          >
            <option value="">Unspecified</option>
            <option>Hotel</option>
            <option>Dharamshala</option>
            <option>Other lodging</option>
          </select>
        </label>
      )}
      <label>
        Promotion name (optional)
        <input
          value={o.promotion || ''}
          maxLength={90}
          onChange={(e) => edit({ promotion: e.target.value })}
        />
      </label>
      <label>
        Public profile and inclusions
        <textarea
          rows={5}
          required
          maxLength={1400}
          value={o.info}
          onChange={(e) => edit({ info: e.target.value })}
        />
      </label>
      <small>
        {o.category === 'panda'
          ? 'Describe the priest’s languages, experience, tradition, ceremony duration and included materials. Keep voluntary dakshina separate. Publish only details shared with consent.'
          : 'Include capacity, timing, service limits, exclusions and any extra charges. Describe accessibility and facilities for stays.'}
      </small>
      <div className="pair">
        <label>
          Price (₹)
          <input
            type="number"
            required
            min="1"
            max="10000000"
            value={o.price || ''}
            onChange={(e) => edit({ price: +e.target.value })}
          />
        </label>
        <label>
          Basis
          <select
            disabled={bundle}
            value={o.unit}
            onChange={(e) => edit({ unit: e.target.value as Unit })}
          >
            {(['unit', 'night', 'bed', 'person', 'vehicle', 'km'] as const).map((k) => (
              <option key={k} value={k}>
                {label[k][0]}
              </option>
            ))}
          </select>
        </label>
      </div>
      {(['night', 'vehicle', 'km'].includes(o.unit) || o.category === 'guide') && (
        <label>
          People per room, vehicle or guide
          <input
            type="number"
            min="1"
            max="100"
            required
            value={o.capacity || ''}
            onChange={(e) => edit({ capacity: +e.target.value })}
          />
        </label>
      )}
      {['stay', 'meal'].includes(o.category) && (
        <>
          <label>
            Restaurant name
            <input
              value={o.restaurant || ''}
              required={o.category === 'meal'}
              maxLength={90}
              onChange={(e) => edit({ restaurant: e.target.value })}
            />
          </label>
          {o.category === 'meal' && (
            <>
              <label>
                Hotel serving this dish
                <select
                  value={o.hotelId || ''}
                  onChange={(e) => {
                    const hotel = offers.find((s) => s.id === e.target.value)
                    edit({
                      hotelId: hotel?.id,
                      restaurant: hotel?.restaurant || hotel?.name || '',
                      roomService: false,
                      point: undefined,
                    })
                  }}
                >
                  <option value="">Independent restaurant</option>
                  {offers
                    .filter((s) => s.category === 'stay' && s.city === o.city)
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                </select>
              </label>
              {o.hotelId && (
                <label className="check">
                  <input
                    type="checkbox"
                    checked={!!o.roomService}
                    onChange={(e) => edit({ roomService: e.target.checked })}
                  />
                  Room delivery available
                </label>
              )}
              <label className="check">
                <input
                  type="checkbox"
                  checked={!!o.extraOnly}
                  onChange={(e) => edit({ extraOnly: e.target.checked })}
                />
                Snack, drink or extra only (exclude from meal plans)
              </label>
              <small>
                Use the dish name and price for one serving. Add another listing for each menu item.
              </small>
            </>
          )}
          {!o.hotelId && (
            <>
              <label className="check">
                <input
                  type="checkbox"
                  checked={!!o.point}
                  onChange={(e) =>
                    edit({ point: e.target.checked ? { lat: 0, lng: 0 } : undefined })
                  }
                />
                Show distance from travellers
              </label>
              {o.point && (
                <div className="pair">
                  {(['lat', 'lng'] as const).map((k) => (
                    <label key={k}>
                      {k === 'lat' ? 'Latitude' : 'Longitude'}
                      <input
                        required
                        step="any"
                        type="number"
                        min={k === 'lat' ? -85 : -180}
                        max={k === 'lat' ? 85 : 180}
                        value={o.point![k] || ''}
                        onChange={(e) => edit({ point: { ...o.point!, [k]: +e.target.value } })}
                      />
                    </label>
                  ))}
                </div>
              )}
            </>
          )}
        </>
      )}
      {o.category === 'guide' && (
        <>
          <label>
            Guide languages, separated by commas
            <input
              value={o.languages || ''}
              maxLength={120}
              onChange={(e) => edit({ languages: e.target.value })}
            />
          </label>
          <label>
            Hours covered by the listed rate
            <input
              type="number"
              min={1}
              max={12}
              required
              value={o.duration || ''}
              onChange={(e) => edit({ duration: +e.target.value })}
            />
          </label>
        </>
      )}
      {o.category === 'ride' && (
        <>
          <label>
            Vehicle class
            <select
              required
              value={o.vehicle || ''}
              onChange={(e) => edit({ vehicle: e.target.value as Offer['vehicle'] })}
            >
              <option value="">Select vehicle</option>
              <option value="auto">Auto</option>
              <option value="erickshaw">E-rickshaw</option>
              <option value="cab">Cab</option>
              <option value="van">Van</option>
            </select>
          </label>
          {o.unit === 'vehicle' && (
            <label>
              Extra ₹ per km above base fare
              <input
                type="number"
                min="0"
                max={10000}
                value={o.perKm || ''}
                onChange={(e) => edit({ perKm: +e.target.value })}
              />
            </label>
          )}
        </>
      )}
      {!bundle && o.promotion && (
        <label>
          Regular price before promotion (₹, optional)
          <input
            type="number"
            min={o.price}
            max={10000000}
            value={o.individual || ''}
            onChange={(e) => edit({ individual: +e.target.value })}
          />
        </label>
      )}
      {bundle && (
        <>
          <strong>Select at least two services</strong>
          <Parts city={o.city} selected={o.parts} update={(parts) => edit({ parts })} />
          <label>
            Total when booked separately (₹, optional)
            <input
              type="number"
              min={o.price}
              max="10000000"
              value={o.individual || ''}
              onChange={(e) => edit({ individual: +e.target.value })}
            />
          </label>
          <small>Use current separate prices for exactly the same services.</small>
        </>
      )}
      <label>
        Destination address for Google Maps
        <input
          maxLength={220}
          value={o.location}
          onChange={(e) => edit({ location: e.target.value })}
        />
      </label>
      {(['meal', 'stay'].includes(o.category) || (bundle && o.parts.includes('meal'))) && (
        <>
          <label>
            Meal entrance, floor and nearby landmark
            <input
              maxLength={220}
              value={o.entrance || ''}
              onChange={(e) => edit({ entrance: e.target.value })}
            />
          </label>
          <label>
            Public dining contact with country code (optional)
            <input
              type="tel"
              placeholder="+91…"
              maxLength={16}
              value={o.mealPhone || ''}
              onChange={(e) => edit({ mealPhone: e.target.value })}
            />
          </label>
          <small>
            Provide a full street address above. Add the name guests will see on the sign and how to
            find the counter. Only use a number approved for guests.
          </small>
        </>
      )}
      <label>
        Approved photo URL
        <input
          type="url"
          placeholder="https://"
          pattern="https://.+"
          maxLength={750}
          value={o.image}
          onChange={(e) => edit({ image: e.target.value })}
        />
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={o.active}
          onChange={(e) => edit({ active: e.target.checked })}
        />
        I verified the provider, rates and publication permissions. Publish this listing.
      </label>
      <div className="pair">
        <button type="button" className="secondary" onClick={cancel}>
          Cancel
        </button>
        <button className="primary" disabled={bundle && o.parts.length < 2}>
          Save listing
        </button>
      </div>
    </form>
  )
}
function TripPanel({ r, run }: { r: AdminTrip; run: Operation }) {
  const allocations = r.insights?.lines || snapshot(r.plan, [])
  const stops = savedMeals(r)
  const send = (action: string, body: object) =>
    run(action, { owner: true, id: r.id, version: r.version, ...body })
  return (
    <details>
      <summary>
        {r.ref} · {r.guest} · {label[r.status][0]}
        <small>
          {label[r.plan.city][0]} ·{' '}
          {hasStay(r.plan) && r.plan.start && 'Check-in ' + r.plan.start + ' · '}{' '}
          {r.amount ? money(r.amount) : 'Awaiting quote'} · {r.notes.length} messages
        </small>
      </summary>
      <div className="stack">
        <TripSummary p={r.plan} h={0} />
        {r.status === 'confirmed' && includesRide(r) && <RideDesk trip={r} />}
        <div>
          {hasStay(r.plan) && r.plan.start && (
            <div>
              Stay · {r.plan.start} to {r.plan.end}
            </div>
          )}
          {r.traveller && 'For ' + r.traveller + ' · '}
          <a className="text" href={'tel:' + r.contact}>
            {r.contact}
          </a>
        </div>
        {r.amount > 0 &&
          stops.map((s) => (
            <article className="block" key={s.index}>
              <b>
                {s.place} · {s.when} IST
              </b>
              <p>
                {s.address} · {s.entrance}
              </p>
              {s.phone}
            </article>
          ))}
        {r.amount > 0 && (
          <article className="block">
            <b>Quote · {money(r.amount)}</b>
            <p>{r.terms}</p>
          </article>
        )}
        {(r.status === 'requested' || r.status === 'quoted') && (
          <form
            key={r.status}
            className="stack"
            onSubmit={(e) => {
              const f = values(e)
              send('manage', {
                next: 'quoted',
                terms: f.terms,
                amount: Number(f.amount),
                meals: stops.map((s, i) => ({
                  place: f['venue' + i],
                  address: f['addr' + i],
                  entrance: f['enter' + i],
                  driverHi: f['hindi' + i],
                  when: f['when' + i],
                  phone: f['tel' + i],
                })),
              })
            }}
          >
            <label>
              Total quote (₹)
              <input
                required
                name="amount"
                defaultValue={r.amount || ''}
                type="number"
                min="1"
                max="10000000"
              />
            </label>
            {stops.map((s, i) => (
              <article className="block stack" key={s.index}>
                <b>Meal instructions · {r.plan.items[s.index]?.name || 'Custom meal'}</b>
                <small>
                  Confirm these with the kitchen before quoting. Guests see these details. A changed
                  venue or address replaces pin navigation with address directions.
                </small>
                <label>
                  Restaurant and hotel name
                  <input
                    name={'venue' + i}
                    required
                    minLength={2}
                    maxLength={210}
                    defaultValue={s.place}
                  />
                </label>
                <label>
                  Full street address
                  <input
                    name={'addr' + i}
                    required
                    minLength={3}
                    maxLength={220}
                    defaultValue={s.address}
                  />
                </label>
                <label>
                  Landmark, entrance or delivery instructions
                  <input
                    name={'enter' + i}
                    required
                    minLength={2}
                    maxLength={220}
                    defaultValue={s.entrance}
                  />
                </label>
                <label>
                  Destination and landmark in Hindi for local drivers
                  <input
                    name={'hindi' + i}
                    required={r.plan.items[s.index]?.choice?.dining !== 'room'}
                    maxLength={250}
                    defaultValue={s.driverHi || ''}
                    placeholder="रेस्टोरेंट का नाम, पता और पास की पहचान"
                  />
                </label>
                <label>
                  Serving day and local time (IST)
                  <input
                    name={'when' + i}
                    required
                    minLength={2}
                    maxLength={90}
                    placeholder="Day and time confirmed by kitchen"
                    defaultValue={s.when}
                  />
                </label>
                <label>
                  Public dining contact with country code (optional)
                  <input type="tel" name={'tel' + i} maxLength={16} defaultValue={s.phone || ''} />
                </label>
              </article>
            ))}
            <label>
              Itemised prices, inclusions, pickup, extra fees and cancellation terms
              <textarea name="terms" defaultValue={r.terms} required rows={4} maxLength={1400} />
            </label>
            <button className="primary">
              {r.status === 'quoted' ? 'Send revised quote' : 'Send quote'}
            </button>
          </form>
        )}
        {r.status === 'quoted' && <p>Waiting for the traveller to accept the quote.</p>}
        {r.status === 'accepted' && (
          <button
            className="primary"
            onClick={() => {
              if (confirm('Have all providers confirmed availability and terms?'))
                send('manage', { next: 'confirmed' })
            }}
          >
            Confirm booking
          </button>
        )}
        {r.status === 'confirmed' && (
          <button
            className="primary"
            onClick={() => {
              if (confirm('Have all services been delivered?'))
                send('manage', { next: 'completed' })
            }}
          >
            Mark completed
          </button>
        )}
        {allowed(r.status, 'cancelled') && (
          <button
            className="secondary"
            onClick={() => {
              if (confirm('Cancel this request? Handle refunds separately.'))
                send('manage', { next: 'cancelled' })
            }}
          >
            Cancel request
          </button>
        )}
        {r.rating && (
          <p>
            Review · {r.rating}/5 · {r.review}
          </p>
        )}
        <details>
          <summary>Private accounts · {money(margin(r))} net</summary>
          <form
            className="stack"
            key={r.version}
            onSubmit={(e) => {
              const f = values(e)
              const optional = (k: string) => (f[k] ? Number(f[k]) : undefined)
              send('costs', {
                ...Object.fromEntries(amountFields.map((k) => [k, Number(f[k])])),
                commission: optional('commission'),
                mela: f.mela === 'on',
                lines: allocations.map((l, i) => ({
                  provider: f['provider' + i] || l.provider,
                  response: f['response' + i] || undefined,
                  rating: optional('rating' + i),
                  complaints: optional('complaints' + i),
                  paid: optional('paid' + i),
                  cost: optional('cost' + i),
                  refund: optional('refund' + i),
                })),
              })
            }}
          >
            <div className="pair">
              {amountFields.map((k, i) => (
                <label key={k}>
                  {names[i]} (₹)
                  <input
                    required
                    type="number"
                    name={k}
                    min="0"
                    max={k === 'received' ? r.amount : 10000000}
                    defaultValue={r[k]}
                  />
                </label>
              ))}
            </div>
            <small>
              Record offline transactions only. Received cannot exceed the quote. Refunds cannot
              exceed receipts.
            </small>
            <label>
              Commission already included in receipts (₹)
              <input
                name="commission"
                type="number"
                min={0}
                defaultValue={r.insights?.commission}
              />
            </label>
            {r.plan.city === 'gaya' && (
              <label className="check">
                <input name="mela" type="checkbox" defaultChecked={r.insights?.mela} />
                Pitrapaksha Mela booking
              </label>
            )}
            <small>
              Enter cumulative amounts. Include only documented feedback. For a multi-service
              request, split receipts, costs and refunds exactly across all lines or leave all three
              blank. Enter 0 where applicable.
            </small>
            {allocations.map((l, i) => (
              <div className="block stack" key={i}>
                <b>
                  {r.plan.items[i].name || label[l.category][0]} · {l.type}
                </b>
                <label>
                  Provider
                  <input required maxLength={90} name={'provider' + i} defaultValue={l.provider} />
                </label>
                <label>
                  Provider response
                  <select name={'response' + i} defaultValue={l.response || ''}>
                    <option value="">Unrecorded</option>
                    <option value="accepted">Accepted</option>
                    <option value="declined">Declined</option>
                    <option value="cancelled">Provider cancelled</option>
                  </select>
                </label>
                <div className="pair">
                  {(['rating', 'complaints', 'paid', 'cost', 'refund'] as const)
                    .filter((k) => allocations.length > 1 || k === 'rating' || k === 'complaints')
                    .map((k) => (
                      <label key={k}>
                        {
                          {
                            rating: 'Customer rating / 5',
                            complaints: 'Complaints',
                            paid: 'Received ₹',
                            cost: 'Provider cost ₹',
                            refund: 'Refund ₹',
                          }[k]
                        }
                        <input
                          name={k + i}
                          defaultValue={l[k]}
                          type="number"
                          min={k === 'rating' ? 1 : 0}
                          max={k === 'rating' ? 5 : 10000000}
                        />
                      </label>
                    ))}
                </div>
              </div>
            ))}
            <button className="secondary">Save accounts</button>
          </form>
        </details>
        <h3>Messages</h3>
        <Thread admin trip={r} h={0} send={(text) => send('message', { text })} />
      </div>
    </details>
  )
}
function Assisted({ submit, config }: { submit: (b: object) => Promise<void>; config: Catalog }) {
  const [p, set] = useState<Plan>(initial)
  const update = (a: Partial<Plan>) => set((v) => ({ ...v, ...a }))
  return (
    <form className="stack block" onSubmit={(e) => submit({ ...values(e), plan: p })}>
      <h2>Plan for a caller</h2>
      <Destination
        city={p.city}
        change={(city) => update({ city, items: [], start: '', end: '' })}
      />
      <People p={p} h={0} change={update} />
      <Budget budgets={config.budgets} p={p} h={0} change={update} />
      {hasStay(p, config.offers) && <Dates p={p} h={0} change={update} />}
      <strong>Services requested</strong>
      <Parts
        city={p.city}
        selected={p.items.filter((i) => !i.id).map((i) => i.category as Category)}
        update={(parts) =>
          update({ items: [...parts.map(generic), ...p.items.filter((i) => i.id)] })
        }
      />
      {config.offers
        .filter((o) => o.city === p.city && o.active)
        .map((o) => (
          <label className="check" key={o.id}>
            <input
              type="checkbox"
              checked={p.items.some((i) => i.id === o.id)}
              onChange={(e) =>
                update({
                  items: e.target.checked
                    ? [...p.items, offerItem(o)]
                    : p.items.filter((i) => i.id !== o.id),
                })
              }
            />
            {o.name} · {money(o.price)} {label[o.unit][0]}
          </label>
        ))}
      <label>
        Caller name
        <input required minLength={2} maxLength={90} name="guest" />
      </label>
      <label>
        Phone with country code
        <input required type="tel" name="contact" minLength={8} maxLength={16} />
      </label>
      <label>
        Traveller if different
        <input name="traveller" maxLength={90} />
      </label>
      <label>
        Details visible to traveller
        <textarea name="message" maxLength={900} />
      </label>
      <label className="check">
        <input required type="checkbox" />
        The caller agreed to this request and callback.
      </label>
      <button className="primary" disabled={!p.items.length}>
        Create assisted request
      </button>
    </form>
  )
}
export default function Owner() {
  const [dashboard, set] = useState<Dashboard>(),
    [state, status] = useState('checking'),
    [busy, wait] = useState(false),
    [err, warn] = useState(''),
    [note, notice] = useState('')
  const [tab, select] = useState<(typeof sections)[number]>('Requests'),
    [edit, open] = useState<Offer>(),
    [offset, page] = useState(0),
    [filter, query] = useState(''),
    [link, share] = useState('')
  async function load(skip = offset) {
    const d = await request<Dashboard>('dashboard', { offset: skip })
    set(d)
    page(skip)
    status('ready')
  }
  async function run(action: string, body: object = {}) {
    if (busy) return false
    wait(true)
    warn('')
    notice('')
    let saved = false
    try {
      if (action === 'init') {
        const s = await request<{ admin: boolean; configured: boolean; active: boolean }>('status')
        if (!s.configured) {
          status('setup')
          return false
        }
        if (!s.active) {
          status('activate')
          return false
        }
        if (!s.admin) {
          status('login')
          return false
        }
      } else if (action !== 'refresh') {
        const result = await request<{ trip: Trip; key: string }>(action, body)
        if (action === 'logout' || action === 'rotate' || action === 'activate') {
          if (action === 'activate') notice('Owner access activated. Sign in below.')
          if (action === 'rotate') notice('Password updated. Sign in again.')
          set(undefined)
          status('login')
          select('Requests')
          share('')
          open(undefined)
          return true
        }
        if (action === 'submit') {
          share(location.origin + '/#trip=' + result.trip.id + '.' + result.key)
          query('')
          select('Requests')
        }
        saved = true
      }
      await load(action === 'submit' ? 0 : 'offset' in body ? Number(body.offset) : offset)
      if (saved && action !== 'login') notice('Saved')
      return true
    } catch (ex) {
      const code = (ex as Error).message
      if (code === '401') {
        set(undefined)
        if (action !== 'activate') status('login')
        share('')
        open(undefined)
      }
      warn(
        saved
          ? 'Saved. Refresh to reload the latest records.'
          : code === '401'
            ? action === 'activate'
              ? 'Check your private activation code or refresh if setup is complete.'
              : 'Check the owner username and password.'
            : code === '409'
              ? 'This record changed or the action is unavailable. Refresh before continuing.'
              : code === '400'
                ? 'Check names, phone, amounts and any accommodation details.'
                : code === '429'
                  ? 'Too many attempts. Wait a minute.'
                  : 'Could not connect. Check the database settings and retry.',
      )
      return saved
    } finally {
      wait(false)
    }
  }
  useEffect(() => {
    run('init')
  }, [])
  const config = dashboard?.config
  const update = (a: Partial<Catalog>) => run('updateCatalog', { config: { ...config, ...a } })
  const visible =
    dashboard?.trips.filter((t) =>
      [t.guest, t.contact, t.traveller, t.ref, t.status, t.plan.start, t.driverSearch]
        .join(' ')
        .toLowerCase()
        .includes(filter.toLowerCase()),
    ) || []
  const reset = () => {
    open(undefined)
    notice('')
    warn('')
  }
  return (
    <main className="owner">
      <div className="flex bar">
        <a href="/" className="brand">
          <Mark />
          Sangam Yatra
        </a>
        {dashboard && (
          <button className="secondary" disabled={busy} onClick={() => run('logout')}>
            Sign out
          </button>
        )}
      </div>
      <h1>Owner desk</h1>
      {state === 'checking' && !err && <p>Connecting…</p>}
      {state === 'setup' && (
        <p>Owner access is off. Connect private storage using the setup guide in the repository.</p>
      )}
      {state === 'activate' && (
        <form
          key="activate"
          method="post"
          className="stack"
          onSubmit={(e) => {
            const data = values(e)
            if (data.password !== data.repeat) {
              warn('Passwords must match.')
              return
            }
            run('activate', {
              username: data.username,
              password: data.password,
              activation: data.activation,
            })
          }}
        >
          <h2>Activate owner access</h2>
          <p>
            Only the project owner can complete this one-time setup. Use your private activation
            code. Never share it with visitors.
          </p>
          <label>
            Private activation code
            <input name="activation" type="password" required autoComplete="off" maxLength={128} />
          </label>
          <label>
            Owner username
            <input name="username" minLength={3} maxLength={96} autoComplete="username" required />
          </label>
          <label>
            New password (16 or more characters)
            <input
              type="password"
              name="password"
              minLength={16}
              maxLength={256}
              required
              autoComplete="new-password"
            />
          </label>
          <label>
            Repeat new password
            <input
              type="password"
              name="repeat"
              minLength={16}
              maxLength={256}
              required
              autoComplete="new-password"
            />
          </label>
          <button disabled={busy} className="primary">
            Activate owner access
          </button>
        </form>
      )}
      {state === 'login' && note && <p role="status">{note}</p>}
      {state === 'login' && (
        <form key="login" method="post" className="stack" onSubmit={(e) => run('login', values(e))}>
          <label>
            Owner username
            <input name="username" autoComplete="username" required minLength={3} maxLength={96} />
          </label>
          <label>
            Owner password
            <input
              type="password"
              name="password"
              autoComplete="current-password"
              required
              maxLength={256}
            />
          </label>
          <button className="primary" disabled={busy}>
            Sign in
          </button>
        </form>
      )}
      {err && (
        <div className="statusline" role="alert">
          {err}{' '}
          <button className="text" disabled={busy} onClick={() => run('init')}>
            Retry
          </button>
        </div>
      )}
      {dashboard && config && (
        <fieldset disabled={busy}>
          <div className="actionbar flex">
            <div className="chips">
              {sections.map((k) => (
                <button
                  key={k}
                  className={'chip ' + (k === tab ? 'picked' : '')}
                  onClick={() => {
                    reset()
                    select(k)
                  }}
                >
                  {k}
                </button>
              ))}
            </div>
            <button className="text" onClick={() => run('refresh')}>
              Refresh
            </button>
          </div>
          {note && <div role="status">{note}</div>}
          {link && (
            <div className="block">
              <b>Private traveller link</b>
              <p>
                Send this only to the caller through a trusted channel. Anyone with it can read
                messages and accept the quote. Save it now. It cannot be recovered after leaving.
              </p>
              <textarea readOnly value={link} onFocus={(e) => e.target.select()} />
              <button className="secondary" onClick={() => share('')}>
                Dismiss link
              </button>
            </div>
          )}
          {tab === 'Analytics' && <Analytics refreshed={dashboard} />}
          {tab === 'Drivers' && <Drivers />}
          {tab === 'Requests' && (
            <section>
              <div className="stats">
                {[
                  [
                    'Awaiting quote',
                    dashboard.trips.filter((t) => t.status === 'requested').length,
                  ],
                  [
                    'Ready to confirm',
                    dashboard.trips.filter((t) => t.status === 'accepted').length,
                  ],
                  ['Confirmed', dashboard.trips.filter((t) => t.status === 'confirmed').length],
                  ['Completed', dashboard.trips.filter((t) => t.status === 'completed').length],
                ].map(([name, count]) => (
                  <div key={name}>
                    <strong>{count}</strong>
                    {name}
                  </div>
                ))}
              </div>
              <label>
                Search this page
                <input
                  value={filter}
                  onChange={(e) => query(e.target.value)}
                  placeholder="Name, phone, driver, plate, reference or check-in"
                />
              </label>
              <p>
                {visible.length} requests · Net after recorded costs and refunds for these requests{' '}
                <strong>{money(visible.reduce((v, r) => v + margin(r), 0))}</strong>
              </p>
              {visible.map((t) => (
                <TripPanel key={t.id} r={t} run={run} />
              ))}
            </section>
          )}
          {tab === 'Assisted booking' && (
            <Assisted
              config={config}
              submit={async (b) => {
                await run('submit', { ...b, owner: true })
              }}
            />
          )}
          {tab === 'Listings' && (
            <section>
              {edit ? (
                <ListingForm
                  item={edit}
                  offers={config.offers}
                  cancel={reset}
                  save={async (o) => {
                    if (
                      await update({ offers: [o, ...config.offers.filter((x) => x.id !== o.id)] })
                    )
                      open(undefined)
                  }}
                />
              ) : (
                <>
                  <button
                    className="primary"
                    disabled={config.offers.length >= 500}
                    onClick={() => open(blank)}
                  >
                    Add listing or package
                  </button>
                  <p>
                    Drafts stay hidden. Review identity, permissions and prices before publication.
                  </p>
                  {config.offers.map((o) => (
                    <div className="flex block" key={o.id}>
                      <b>
                        {o.name} · {money(o.price)}
                      </b>
                      <small>
                        {label[o.city][0]} · {label[o.category][0]} ·{' '}
                        {o.active ? 'Published' : 'Draft'}
                      </small>
                      <div className="chips">
                        <button className="chip" onClick={() => open(o)}>
                          Edit
                        </button>
                        {o.category === 'meal' && (
                          <button
                            className="chip"
                            disabled={config.offers.length >= 500}
                            onClick={() =>
                              open({
                                ...o,
                                id: '',
                                name: '',
                                price: 0,
                                info: '',
                                image: '',
                                active: false,
                              })
                            }
                          >
                            Add another dish here
                          </button>
                        )}
                        {o.active && (
                          <button
                            className="chip"
                            onClick={() =>
                              update({
                                offers: config.offers.map((a) =>
                                  a.id === o.id ? { ...a, active: false } : a,
                                ),
                              })
                            }
                          >
                            Unpublish
                          </button>
                        )}
                        <button
                          className="chip"
                          onClick={() => {
                            if (
                              confirm(
                                'Remove this listing? Previous requests will retain the name.',
                              )
                            )
                              update({ offers: config.offers.filter((a) => a.id !== o.id) })
                          }}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </>
              )}
            </section>
          )}
          {tab === 'Settings' && (
            <section>
              <form
                key={config.revision}
                className="stack block"
                onSubmit={(e) => {
                  const f = values(e)
                  const budgets = [
                    ...new Set(
                      String(f.budgets)
                        .split(',')
                        .map((n) => Number(n.trim())),
                    ),
                  ]
                  if (
                    budgets.length > 5 ||
                    budgets.some((n) => !Number.isInteger(n) || n < 1 || n > 1e7)
                  ) {
                    warn('Use one to five whole rupee amounts, separated by commas.')
                    return
                  }
                  update({
                    phone: String(f.phone).trim(),
                    paused: !!f.paused,
                    applications: !!f.applications,
                    hours: String(f.hours),
                    notice: String(f.notice),
                    noticeHi: String(f.noticeHi),
                    terms: String(f.terms),
                    termsHi: String(f.termsHi),
                    budgets,
                  })
                }}
              >
                <label>
                  Public help number with country code
                  <input
                    type="tel"
                    name="phone"
                    defaultValue={config.phone}
                    placeholder="Leave empty to hide phone support"
                    maxLength={16}
                  />
                </label>
                <label className="check">
                  <input type="checkbox" name="paused" defaultChecked={config.paused} />
                  Pause new online trip requests
                </label>
                <label className="check">
                  <input type="checkbox" name="applications" defaultChecked={config.applications} />
                  Accept provider applications
                </label>
                <label>
                  Support hours
                  <input name="hours" maxLength={120} defaultValue={config.hours} />
                </label>
                <label>
                  Suggested budgets in rupees, separated by commas
                  <input required name="budgets" defaultValue={config.budgets.join(', ')} />
                </label>
                <label>
                  Homepage announcement
                  <input name="notice" maxLength={240} defaultValue={config.notice} />
                </label>
                <label>
                  Announcement in Hindi
                  <input name="noticeHi" maxLength={240} defaultValue={config.noticeHi} />
                </label>
                <label>
                  Additional booking and cancellation policy
                  <textarea name="terms" maxLength={1400} defaultValue={config.terms} />
                </label>
                <label>
                  Policy in Hindi
                  <textarea name="termsHi" maxLength={1400} defaultValue={config.termsHi} />
                </label>
                <button className="primary">Save settings</button>
              </form>
              <details>
                <summary>Change owner password</summary>
                <form
                  className="stack"
                  onSubmit={(e) => {
                    const f = values(e)
                    if (f.replacement !== f.repeat) {
                      warn('Passwords must match.')
                      return
                    }
                    run('rotate', { current: f.current, replacement: f.replacement })
                  }}
                >
                  <label>
                    Current password
                    <input
                      type="password"
                      name="current"
                      required
                      maxLength={256}
                      autoComplete="current-password"
                    />
                  </label>
                  <label>
                    New password (16 or more characters)
                    <input
                      type="password"
                      name="replacement"
                      required
                      minLength={16}
                      maxLength={256}
                      autoComplete="new-password"
                    />
                  </label>
                  <label>
                    Repeat new password
                    <input
                      type="password"
                      name="repeat"
                      required
                      minLength={16}
                      maxLength={256}
                      autoComplete="new-password"
                    />
                  </label>
                  <small>
                    Changing the password ends all current owner sessions. Save it in a password
                    manager.
                  </small>
                  <button className="primary">Change password</button>
                </form>
              </details>
            </section>
          )}
          {tab === 'Applications' && (
            <section>
              {!dashboard.apps.length && <p>No provider applications on this page.</p>}
              {dashboard.apps.map((v) => (
                <article className="block" key={v.id}>
                  <strong>
                    {v.name} · {v.city === 'gaya' ? 'Gaya Ji' : 'Bodh Gaya'}
                  </strong>
                  <small>{new Date(v.at).toLocaleDateString('en-IN')}</small>
                  <p>{v.details}</p>
                  <a className="text" href={'tel:' + v.contact}>
                    {v.contact}
                  </a>
                  <label>
                    Review decision
                    <select
                      value={v.decision || 'pending'}
                      onChange={(e) =>
                        run('reviewApplication', {
                          id: v.id,
                          version: v.version,
                          decision: e.target.value,
                        })
                      }
                    >
                      <option value="pending">Pending</option>
                      <option value="shortlisted">Shortlisted</option>
                      <option value="declined">Declined</option>
                    </select>
                  </label>
                  {v.decision === 'shortlisted' && (
                    <button
                      className="secondary"
                      onClick={() => {
                        open({ ...blank, name: v.name, city: v.city as City })
                        select('Listings')
                      }}
                    >
                      Start a private listing draft
                    </button>
                  )}
                </article>
              ))}
            </section>
          )}
          {(tab === 'Requests' || tab === 'Applications') && (
            <div className="flex">
              <button
                className="secondary"
                disabled={!offset}
                onClick={() => run('refresh', { offset: offset - 100 })}
              >
                Previous
              </button>
              Page {offset / 100 + 1}
              <button
                className="secondary"
                disabled={(tab === 'Requests' ? dashboard.trips : dashboard.apps).length < 100}
                onClick={() => run('refresh', { offset: offset + 100 })}
              >
                Next
              </button>
            </div>
          )}
        </fieldset>
      )}
    </main>
  )
}
