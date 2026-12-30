'use client'
import { ServiceBuilder } from './services'
import { describe, group, usualRoute } from '../lib/travel'
import { usePathname } from 'next/navigation'
import { demoPlan, demoStorage, resetDemo, sampleOffers, priced } from '../lib/demo'
import { useState, useEffect, useRef, type MouseEvent, type FormEvent, type ReactNode } from 'react'
import {
  Moon,
  Sun,
  Menu,
  ChevronDown,
  ArrowRight,
  CalendarDays,
  UsersRound,
  Wallet,
  Phone,
  House,
  BriefcaseBusiness,
  ShoppingBag,
  CircleHelp,
  Heart,
  Check,
  Trash2,
  MapPin,
  Languages,
  ArrowUpRight,
  Share2,
  MessageCircle,
  Headset,
} from 'lucide-react'
import {
  type Plan,
  type City,
  type Trip,
  type Offer,
  type Item,
  type Category,
  type Config,
  type Saved,
  initial,
  empty,
  mainCategories,
  services,
  label,
  desc,
  options,
  match,
  estimate,
  offerItem,
  generic,
  money,
  request,
  timeLabel,
  today,
  nights,
} from '../lib/model'
import {
  Mark,
  SymbolIcon,
  Sheet,
  Step,
  Dates,
  People,
  Budget,
  TripSummary,
  CityButtons,
} from './ui'
import { Itinerary, Directions } from './itinerary'
import { RidePreview } from './ride-view'
import { Booking } from './booking'
type Panel =
  | 'menu'
  | 'city'
  | 'dates'
  | 'people'
  | 'budget'
  | 'planner'
  | 'packages'
  | 'category'
  | 'offer'
  | 'cart'
  | 'help'
  | 'trips'
  | 'saved'
  | 'apply'
  | 'contact'
  | 'track'
  | 'compare'
  | 'tracking'
  | 'details'
  | 'directions'
  | 'privacy'
  | 'all'
type Store = {
  plans: Record<City, Plan>
  city: City
  mode: 'dark' | 'light'
  h: number
  trips: Saved[]
  favourites: string[]
}
const base: Store = {
  plans: { gaya: initial, bodh: { ...initial, city: 'bodh' } },
  city: 'gaya',
  mode: 'dark',
  h: 0,
  trips: [],
  favourites: [],
}
const liveStorage = 'sy-planner-v2'
function tilt(e: MouseEvent<HTMLElement>) {
  if (!matchMedia('(hover:hover) and (prefers-reduced-motion:no-preference)').matches) return
  const el = e.currentTarget,
    b = el.getBoundingClientRect()
  el.style.setProperty('--ry', ((e.clientX - b.x) / b.width - 0.5) * 7 + 'deg')
  el.style.setProperty('--rx', (0.5 - (e.clientY - b.y) / b.height) * 6 + 'deg')
}
const same = (a: Item, b: Item) => a.category === b.category && a.id === b.id
export default function Home() {
  const demo = usePathname() === '/demo'
  const storage = demo ? demoStorage : liveStorage
  const [s, set] = useState(base),
    [loaded, load] = useState(false),
    [writable, write] = useState(true),
    [config, settings] = useState<Config>(empty)
  const [stack, nav] = useState<Panel[]>([]),
    [cat, setCat] = useState<Category>('stay'),
    [chosen, choose] = useState(''),
    [compare, compareIds] = useState<string[]>([]),
    [tracking, track] = useState<Saved | null>(null)
  const [note, notice] = useState(''),
    [busy, lock] = useState(false),
    [message, error] = useState(''),
    [copy, showCopy] = useState(''),
    [selected, select] = useState<Category[]>([]),
    [draft, edit] = useState(initial)
  const alertTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const { city, mode, h, trips, favourites } = s
  const p = s.plans[city],
    count = p.adults + p.children,
    offers = config.offers,
    lines = estimate(p, offers)
  const announcement = h ? config.noticeHi || config.notice : config.notice
  const policy = h ? config.termsHi || config.terms : config.terms
  const missing = (it: Item) =>
    !!it.id && !offers.some((o) => o.id === it.id && o.city === city && o.category === it.category)
  const panel = stack.at(-1)
  const [editing, setEditing] = useState<number | null>(null)
  const [kitchen, openKitchen] = useState('')
  const [preferred, focusOffer] = useState<Item>()
  const priorStay = tracking?.plan.items.find(
    (i) => i.category === 'stay' && offers.some((o) => o.category === 'meal' && o.hotelId === i.id),
  )
  const builder = ['stay', 'meal', 'ride', 'guide'].includes(cat)
  const roomConflict = p.items.some(
    (it) =>
      it.choice?.dining === 'room' &&
      !offers.some(
        (o) =>
          o.id === it.id &&
          o.roomService &&
          o.hotelId &&
          (p.items.some((s) => s.category === 'stay' && s.id === o.hotelId) ||
            (!p.items.some((s) => s.category === 'stay') &&
              it.choice?.existingHotel === o.hotelId)),
      ),
  )
  const current = offers.find((o) => o.id === chosen)
  const t = (en: string, hi: string) => (h ? hi : en)
  const guestText = group(p, h)
  const phone = /^\+?[1-9]\d{7,14}$/.test(config.phone) ? config.phone : ''
  const canSend = config.connected && !config.paused
  const activeOffers = offers.filter((o) => o.city === city)
  const refresh = () =>
    request<Config>('config')
      .then(settings)
      .catch(() => settings(empty))
  useEffect(() => {
    try {
      const o = JSON.parse((demo ? sessionStorage : localStorage).getItem(storage) || 'null')
      if (demo && !o) set({ ...base, plans: { gaya: demoPlan('gaya'), bodh: demoPlan('bodh') } })
      if (
        o?.plans?.gaya?.items &&
        o.plans?.bodh?.items &&
        ['gaya', 'bodh'].includes(o.city) &&
        [0, 1].includes(o.h)
      )
        set(o)
    } catch {
      write(false)
    }
    load(true)
    refresh()
    const hash = location.hash.slice(1)
    if (
      [
        'trips',
        'cart',
        'help',
        'packages',
        'privacy',
        'menu',
        'tracking',
        'details',
        'directions',
      ].includes(hash)
    )
      nav([hash as Panel])
    if (['meal', 'stay', 'ride', 'guide'].includes(hash)) {
      setCat(hash as Category)
      nav(['category'])
    }
    const token = /^trip=([a-f0-9-]{36})\.([a-f0-9]{64})$/.exec(hash)
    if (token) {
      history.replaceState(null, '', location.pathname)
      const [, id, key] = token
      request<Trip>('read', { id, key })
        .then((r) => {
          const entry = { id, key, at: r.at, plan: r.plan }
          set((old) => ({
            ...old,
            city: r.plan.city,
            trips: [entry, ...old.trips.filter((a) => a.id !== id)],
          }))
          track(entry)
          nav(['track'])
        })
        .catch(() => {
          nav(['trips'])
          error('Unable to open this private link. / निजी लिंक नहीं खुला।')
        })
    }
    const focus = () => {
      refresh()
    }
    window.addEventListener('focus', focus)
    return () => window.removeEventListener('focus', focus)
  }, [])
  useEffect(() => {
    if (!loaded) return
    document.documentElement.lang = h ? 'hi' : 'en'
    document.documentElement.style.colorScheme = mode
    try {
      ;(demo ? sessionStorage : localStorage).setItem(storage, JSON.stringify(s))
    } catch {
      write(false)
    }
  }, [s, loaded])
  const latestStack = useRef(stack)
  latestStack.current = stack
  const pushedPanel = useRef(false)
  useEffect(() => {
    const pop = () => {
      if (!latestStack.current.length) return
      pushedPanel.current = false
      nav((old) => old.slice(0, -1))
      error('')
      showCopy('')
    }
    window.addEventListener('popstate', pop)
    return () => window.removeEventListener('popstate', pop)
  }, [])
  useEffect(() => {
    if (stack.length && !pushedPanel.current) {
      history.pushState(
        { ...history.state, syPanel: true },
        '',
        location.pathname + location.search,
      )
      pushedPanel.current = true
    } else if (!stack.length && pushedPanel.current) {
      pushedPanel.current = false
      if (history.state?.syPanel) history.back()
    }
  }, [stack])
  function patch(a: Partial<Store>) {
    set((old) => ({ ...old, ...a }))
  }
  function change(a: Partial<Plan>) {
    set((old) => ({ ...old, plans: { ...old.plans, [city]: { ...old.plans[city], ...a } } }))
  }
  const update = (a: Partial<Plan>) => edit((old) => ({ ...old, ...a }))
  function toast(text: string) {
    notice(text)
    if (alertTimer.current) clearTimeout(alertTimer.current)
    alertTimer.current = setTimeout(() => notice(''), 3300)
  }
  function go(next?: Panel, root = false, target: City = city) {
    error('')
    showCopy('')
    if (next && ['dates', 'budget', 'people', 'planner'].includes(next)) {
      const plan = s.plans[target]
      edit(plan)
      select(
        plan.items.length
          ? [
              ...new Set(
                plan.items.flatMap((it) =>
                  it.category === 'package'
                    ? offers.find((o) => o.id === it.id)?.parts || []
                    : [it.category],
                ),
              ),
            ]
          : options(target, h)[2].parts,
      )
    }
    nav((old) => (!next ? [] : root ? [next] : old.at(-1) === next ? old : [...old, next]))
  }
  function back() {
    nav((a) => a.slice(0, -1))
    error('')
    showCopy('')
  }
  function toggle() {
    patch({ mode: mode === 'dark' ? 'light' : 'dark' })
  }
  function browse(c: Category, index: number | null = null, hotel = '', offer?: Offer) {
    openKitchen(hotel)
    focusOffer(offer ? offerItem(offer) : undefined)
    setEditing(index)
    setCat(c)
    compareIds([])
    go('category')
  }
  function commit(item: Item, a: Partial<Plan> = {}, more = false) {
    const items = p.items.filter(
      (n, i) =>
        i !== editing &&
        !(
          n.category === item.category &&
          (item.category !== 'meal' || n.id === item.id || !n.id || n.suggested)
        ),
    )
    if (items.length >= 25) {
      error(t('Cart is full. Remove an item first.', 'कार्ट भरा है। पहले कोई सेवा हटाएँ।'))
      return
    }
    items.splice(editing ?? items.length, 0, item)
    change({ ...a, items })
    setEditing(null)
    if (!more) go('cart', true)
  }
  function adjust(item: Item, remove = false) {
    if (!remove && p.items.length >= 25) {
      toast(t('Cart limit reached. Remove a service first.', 'कार्ट भरा है। पहले कोई सेवा हटाएँ।'))
      return
    }
    const items = p.items.filter((v) => !same(v, item))
    change({ items: remove ? items : [...items, item] })
  }
  function sampleCart() {
    const plan = demoPlan(city)
    const example = p.items.length
      ? priced({
          ...plan,
          ...(p.start && p.end ? { start: p.start, end: p.end } : {}),
          adults: p.adults,
          children: p.children,
          budget: p.budget || plan.budget,
          items: p.items.map((i) =>
            i.category === 'package'
              ? {
                  ...offerItem(
                    sampleOffers.find((o) => o.city === city && o.category === 'package')!,
                  ),
                  qty: i.qty,
                }
              : {
                  ...generic(i.category),
                  qty: i.qty,
                  choice:
                    i.choice?.dining === 'room'
                      ? { ...i.choice, dining: 'restaurant' as const }
                      : i.choice,
                },
          ),
        })
      : {
          ...plan,
          items: [
            offerItem(sampleOffers.filter((o) => o.city === city && o.category === 'package')[1]),
          ],
        }
    if (demo) {
      change(example)
      return
    }
    const prev = JSON.parse(sessionStorage.getItem(demoStorage) || 'null') || {
      ...base,
      plans: { gaya: demoPlan('gaya'), bodh: demoPlan('bodh') },
    }
    sessionStorage.setItem(
      demoStorage,
      JSON.stringify({ ...prev, city, h, mode, plans: { ...prev.plans, [city]: example } }),
    )
    location.assign('/demo#cart')
  }
  function save() {
    if (!p.items.length) return
    const entry: Saved = { plan: p, at: new Date().toISOString(), id: crypto.randomUUID() }
    patch({
      trips: [entry, ...trips.filter((a) => a.key || JSON.stringify(a.plan) !== JSON.stringify(p))],
    })
    go('trips', true)
  }
  function orderText(plan: Plan) {
    return [
      'Sangam Yatra | ' + label[plan.city][h],
      plan.start ? plan.start + ' / ' + plan.end : '',
      guestText,
      plan.budget ? t('Around ', 'लगभग ') + money(plan.budget) : '',
      ...plan.items.map((i) => (i.name || label[i.category][h]) + (i.qty > 1 ? ' × ' + i.qty : '')),
      t(
        'Enquiry only. Please confirm availability and total price.',
        'कृपया उपलब्धता और कुल राशि की पुष्टि करें।',
      ),
    ]
      .filter(Boolean)
      .join('\n')
  }
  async function share() {
    const text = orderText(p)
    try {
      if (navigator.share) {
        await navigator.share({ text })
        return
      }
      await navigator.clipboard.writeText(text)
      toast(t('Trip details copied', 'यात्रा की जानकारी कॉपी हुई'))
    } catch (e) {
      if ((e as Error).name !== 'AbortError') showCopy(text)
    }
  }
  async function form(e: FormEvent<HTMLFormElement>, apply = false) {
    e.preventDefault()
    if (busy) return
    const data = Object.fromEntries(new FormData(e.currentTarget))
    data.contact = String(data.contact).replace(/[\s()-]/g, '')
    error('')
    lock(true)
    try {
      if (apply) {
        await request('apply', { ...data, city })
        go()
        toast(
          demo
            ? t('Demo complete. No details were sent.', 'डेमो पूरा हुआ। कोई जानकारी नहीं भेजी गई।')
            : t('Application received for review', 'आवेदन समीक्षा के लिए मिला'),
        )
      } else {
        const r = await request<{ trip: Trip; key: string }>('submit', { plan: p, ...data, h })
        const entry: Saved = { plan: p, at: r.trip.at, id: r.trip.id, key: r.key }
        patch({
          trips: [
            entry,
            ...trips.filter((a) => a.key || JSON.stringify(a.plan) !== JSON.stringify(p)),
          ],
          plans: { ...s.plans, [city]: { ...p, items: [] } },
        })
        track(entry)
        go('track', true)
      }
    } catch (e) {
      error(
        (e as Error).message === '400'
          ? t('Check dates, name and phone number.', 'तिथि, नाम और फ़ोन जाँचें।')
          : t(
              'Could not send. Check the connection and availability. Your plan is unchanged.',
              'अनुरोध नहीं भेजा गया। उपलब्धता और इंटरनेट जाँचें।',
            ),
      )
      refresh()
    } finally {
      lock(false)
    }
  }
  const titles: Record<Panel, string> = {
    tracking: t('Ride tracking preview', 'सवारी ट्रैकिंग का उदाहरण'),
    menu: t('Menu', 'मेन्यू'),
    city: t('Select destination', 'गंतव्य चुनें'),
    dates: t('Travel dates', 'यात्रा की तिथियाँ'),
    people: t('People', 'व्यक्ति'),
    budget: t('Approx. budget', 'अनुमानित बजट'),
    planner: t('Plan my Yatra', 'यात्रा बनाएं'),
    packages: t('Yatra packages', 'यात्रा पैकेज'),
    category: label[cat][h],
    offer: current?.name || t('Service', 'सेवा'),
    cart: t('Cart', 'कार्ट'),
    help: t('Booking help', 'बुकिंग में सहायता'),
    trips: t('My trips', 'मेरी यात्राएँ'),
    saved: t('Favourites', 'पसंदीदा'),
    apply: t('List your service', 'सेवा जोड़ें'),
    contact: demo ? t('Preview checkout', 'नमूना बुकिंग') : t('Request a quote', 'कीमत पूछें'),
    track: t('Trip details', 'यात्रा विवरण'),
    compare: t('Compare', 'तुलना करें'),
    details: t('Family itinerary', 'परिवार की यात्रा'),
    directions: t('Maps & directions', 'नक्शे और रास्ते'),
    privacy: t('Privacy & terms', 'गोपनीयता व शर्तें'),
    all: t('All services', 'सभी सेवाएँ'),
  }
  const row = (text: string, fn: () => void, icon?: ReactNode) => (
    <button className="row" onClick={fn}>
      {icon}
      <b>{text}</b>
      <ArrowRight size={19} />
    </button>
  )
  const contactFields = demo ? (
    <div className="summary">
      {t(
        'Example traveller · Sharma family. Please use fictional information only.',
        'नमूना यात्री • शर्मा परिवार। केवल काल्पनिक जानकारी दें।',
      )}
    </div>
  ) : (
    <>
      <label>
        {t('Your name', 'आपका नाम')}
        <input
          required
          minLength={2}
          maxLength={90}
          autoComplete="name"
          name={panel === 'apply' ? 'name' : 'guest'}
        />
      </label>
      <label>
        {t('Phone with country code', 'देश कोड सहित फोन')}
        <input
          type="tel"
          name="contact"
          required
          maxLength={20}
          minLength={8}
          autoComplete="tel"
          placeholder="+91 …"
        />
      </label>
    </>
  )
  const noService = config.paused
    ? t(
        'New requests are paused. You can still save and share your plan.',
        'नए अनुरोध रुके हैं। आप योजना सहेज और साझा कर सकते हैं।',
      )
    : t(
        'Online enquiries are not open yet. Save your plan or share it with your family.',
        'ऑनलाइन अनुरोध अभी बंद हैं। योजना सहेजें या परिवार से साझा करें।',
      )
  const citySwitch = (
    <>
      <CityButtons
        city={city}
        h={h}
        select={(c) => {
          patch({ city: c })
          go()
        }}
      />
      <p className="soft">
        {t(
          'Each destination has its own cart. Your selections stay on this device.',
          'हर शहर का कार्ट अलग है। चयन इस डिवाइस पर सहेजा जाता है।',
        )}
      </p>
    </>
  )
  const fav = (o: Offer) => (
    <button
      className={'round ' + (favourites.includes(o.id) ? 'picked' : '')}
      aria-label={titles.saved}
      aria-pressed={favourites.includes(o.id)}
      onClick={() =>
        patch({
          favourites: favourites.includes(o.id)
            ? favourites.filter((id) => id !== o.id)
            : [...favourites, o.id],
        })
      }
    >
      <Heart size={19} fill={favourites.includes(o.id) ? 'currentColor' : 'none'} />
    </button>
  )
  const price = (o: Offer) => (
    <b>
      {money(o.price)} <small>{label[o.unit][h]}</small>
    </b>
  )
  const card = (o: Offer, comparable = false) => (
    <div className="block" key={o.id}>
      <div className="flex">
        <button
          className="offerLine"
          onClick={() => {
            choose(o.id)
            go('offer')
          }}
        >
          {o.image ? (
            <img referrerPolicy="no-referrer" alt="" src={o.image} />
          ) : (
            <SymbolIcon kind={o.category} />
          )}
          <span>
            <strong>{o.name}</strong>
            {price(o)}
          </span>
        </button>
        {fav(o)}
      </div>
      {comparable && (
        <label className="check">
          <input
            type="checkbox"
            checked={compare.includes(o.id)}
            onChange={() =>
              compareIds(
                compare.includes(o.id) ? compare.filter((id) => id !== o.id) : [...compare, o.id],
              )
            }
          />
          {titles.compare}
        </label>
      )}
    </div>
  )
  function addButton(it: Item) {
    const present = p.items.some((v) => same(v, it))
    return (
      <button
        className="primary"
        onClick={() => {
          if (!present) adjust(it)
          go('cart', true)
        }}
      >
        {present ? t('View cart', 'कार्ट देखें') : t('Add to cart', 'कार्ट में जोड़ें')}{' '}
        <ShoppingBag size={19} />
      </button>
    )
  }
  const shellNav: [ReactNode, string, Panel?][] = [
    [<House key="a" />, t('Home', 'होम')],
    [<BriefcaseBusiness key="b" />, titles.trips, 'trips'],
    [<ShoppingBag key="c" />, titles.cart, 'cart'],
    [<CircleHelp key="d" />, t('Help', 'सहायता'), 'help'],
  ]
  const navBar = (
    <nav className="navGlass glass" aria-label={t('Navigation', 'नेविगेशन')}>
      {shellNav.map(([icon, name, to]) => (
        <button
          key={name}
          className={'navItem ' + (!to ? 'here' : '')}
          onClick={() => {
            go(to, true)
            if (!to) window.scrollTo(0, 0)
          }}
        >
          <span>
            {icon}
            {to === 'cart' && p.items.length > 0 && <i>{p.items.length}</i>}
          </span>
          {name}
        </button>
      ))}
    </nav>
  )
  const cityMenu = (
    <button className="cityTitle" onClick={() => go('city')} aria-label={titles.city}>
      {label[city][h]}
      <ChevronDown />
    </button>
  )
  return (
    <main className={'site ' + mode + ' ' + city} lang={h ? 'hi' : 'en'}>
      <div className="heroImage" aria-hidden="true">
        <div className={'photo ' + city} />
      </div>
      <div className="wrap">
        {demo && (
          <div className="demoNav">
            <strong>{t('Pitch demo', 'डेमो')}</strong>
            <button
              onClick={() => {
                resetDemo()
                location.replace('/demo')
              }}
            >
              {t('Restart', 'फिर शुरू करें')}
            </button>
            <a href="/">{t('Exit demo', 'डेमो बंद करें')}</a>
          </div>
        )}
        <header className="mast">
          <a className="brand" href={demo ? '/demo' : '/'} aria-label="Sangam Yatra">
            <Mark />
            Sangam Yatra
          </a>
          {navBar}
          <div className="tools">
            <button className="language" onClick={() => patch({ h: 1 - h })}>
              <Languages size={20} />
              {h ? 'English' : 'हिन्दी'}
            </button>
            <button
              className="orb glass"
              aria-label={t('Switch colour mode', 'थीम बदलें')}
              onClick={toggle}
            >
              {mode === 'dark' ? <Moon fill="currentColor" /> : <Sun />}
            </button>
            <button className="orb glass" aria-label={titles.menu} onClick={() => go('menu')}>
              <Menu />
            </button>
          </div>
        </header>
        <section className="welcome" aria-label={label[city][h]}>
          {cityMenu}
        </section>
        {announcement && <p className="announcement glass">{announcement}</p>}
        <section className="planner glass">
          <button className="field" onClick={() => go('dates')}>
            <CalendarDays />
            <span>
              <small>{titles.dates}</small>
              <strong>{timeLabel(p, h)}</strong>
            </span>
          </button>
          <button className="field" onClick={() => go('people')}>
            <UsersRound />
            <span>
              <small>{titles.people}</small>
              <strong>{guestText}</strong>
            </span>
          </button>
          <button className="field amount" onClick={() => go('budget')}>
            <Wallet />
            <span>
              <small>{titles.budget}</small>
              <strong>
                {p.budget ? '≈ ' + money(p.budget) : t('Choose ₹', 'बजट चुनें')}{' '}
                <ChevronDown size={18} />
              </strong>
            </span>
          </button>
          <button className="primary planButton" onClick={() => go('planner')}>
            {titles.planner} <ArrowRight />
          </button>
        </section>
        <div className="homeBottom">
          <div className="services">
            {mainCategories(city).map((c) => (
              <button key={c} className="service" onMouseMove={tilt} onClick={() => browse(c)}>
                <span className="glass">
                  <SymbolIcon kind={c} />
                </span>
                {label[c][h]}
              </button>
            ))}
          </div>
          <button className="package glass lift" onMouseMove={tilt} onClick={() => go('packages')}>
            <span>
              {h ? (
                'यात्रा पैकेज'
              ) : (
                <>
                  Yatra
                  <br />
                  packages
                </>
              )}
            </span>
            <span className="circleArrow">
              <ArrowRight />
            </span>
          </button>
        </div>
        {phone ? (
          <a href={'tel:' + phone} className="call glass lift">
            <Phone fill="currentColor" />
            {t('Call for booking help', 'बुकिंग के लिए कॉल करें')}
            <ArrowRight />
          </a>
        ) : (
          <button onClick={() => go('help')} className="call glass lift">
            <Headset />
            {titles.help}
            <ArrowRight />
          </button>
        )}
        {!demo && (
          <div className="pitchLinks">
            <a href="/demo">{t('Try a sample booking', 'नमूना बुकिंग देखें')}</a>
            <a href="/admin">{t('Owner sign-in', 'संचालक लॉगिन')}</a>
          </div>
        )}
      </div>
      {panel && (
        <Sheet
          title={titles[panel]}
          key={panel}
          h={h}
          onClose={() => go()}
          onBack={back}
          quick={
            <nav className="quickNav noPrint">
              <button onClick={() => go()}>
                <House size={15} />
                {t('Home', 'होम')}
              </button>
              <button onClick={() => go('all', true)}>
                <Menu size={15} />
                {t('Services', 'सेवाएँ')}
              </button>
              <button onClick={() => go('planner', true)}>
                <CalendarDays size={15} />
                {t('Plan', 'योजना')}
              </button>
              <button aria-label={t('Open cart', 'कार्ट खोलें')} onClick={() => go('cart', true)}>
                <ShoppingBag size={15} />
                {titles.cart} ({p.items.length})
              </button>
            </nav>
          }
        >
          {demo && (
            <div className="demoTag">
              {t(
                'Demo · Sample prices only. No real reservations.',
                'डेमो • नमूना दरें। कोई वास्तविक बुकिंग नहीं।',
              )}
            </div>
          )}
          {panel === 'menu' && (
            <>
              {row(h ? 'English' : 'हिन्दी', () => patch({ h: 1 - h }), <Languages />)}
              {row(titles.city, () => go('city'), <MapPin />)}
              {row(titles.all, () => go('all'), <ShoppingBag />)}
              {row(titles.packages, () => go('packages'))}
              {row(titles.saved, () => go('saved'), <Heart />)}
              {row(titles.details, () => go('details'))}
              {row(titles.directions, () => go('directions'), <MapPin />)}
              {row(titles.trips, () => go('trips'))}
              {row(titles.help, () => go('help'))}
              {row(titles.apply, () => go('apply'))}
              <a href={demo ? '/' : '/demo'} className="row">
                <b>
                  {demo ? t('Exit demo', 'डेमो बंद करें') : t('Try a sample booking', 'नमूना बुकिंग देखें')}
                </b>
                <ArrowRight />
              </a>
              <a className="row" href="/admin">
                <b>{t('Owner sign-in', 'संचालक लॉगिन')}</b>
                <ArrowRight />
              </a>
              {row(titles.privacy, () => go('privacy'))}
            </>
          )}
          {panel === 'city' && (
            <>
              {citySwitch}
              {row(titles.details, () => go('details'))}
            </>
          )}
          {panel === 'directions' && <Directions city={city} h={h} />}
          {panel === 'details' && (
            <Itinerary
              h={h}
              carts={s.plans}
              trips={trips}
              offers={offers}
              maps={() => go('directions')}
              plan={(c) => {
                patch({ city: c })
                go('planner', true, c)
              }}
            />
          )}
          {panel === 'all' &&
            services(city).map((c) => (
              <div key={c}>{row(label[c][h], () => browse(c), <SymbolIcon kind={c} />)}</div>
            ))}
          {(panel === 'dates' ||
            panel === 'people' ||
            panel === 'budget' ||
            panel === 'planner') && (
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault()
                if (panel === 'planner') {
                  const updated = {
                    ...draft,
                    items: selected.flatMap((c) => {
                      const existing = draft.items.filter((i) => i.category === c)
                      return existing.length ? existing : [generic(c)]
                    }),
                  }
                  updated.items = match(updated, offers).map((it) => {
                    const stay = offers.find(
                      (o) => o.category === 'stay' && updated.items.some((i) => i.id === o.id),
                    )
                    return it.category === 'ride' && !it.choice?.route
                      ? {
                          ...it,
                          choice: {
                            ...it.choice,
                            route: {
                              ...usualRoute(city),
                              ...(stay?.point
                                ? { to: { name: stay.name, point: stay.point } }
                                : {}),
                            },
                          },
                        }
                      : it
                  })
                  change(updated)
                  go('cart', true)
                } else {
                  if (draft.items.some((i) => i.suggested)) {
                    change({ ...draft, items: match(draft, offers) })
                  } else change(draft)
                  back()
                }
              }}
            >
              {panel === 'planner' && (
                <div className="summary">
                  {label[city][h]} ·{' '}
                  {t('Choose what you need for this trip.', 'यात्रा के लिए सेवाएँ चुनें।')}
                </div>
              )}
              {(panel === 'dates' || panel === 'planner') && (
                <Dates p={draft} h={h} change={update} />
              )}
              {(panel === 'people' || panel === 'planner') && (
                <People p={draft} h={h} change={update} />
              )}
              {(panel === 'budget' || panel === 'planner') && (
                <Budget budgets={config.budgets} p={draft} h={h} change={update} />
              )}
              {panel === 'planner' && (
                <>
                  <div className="pair">
                    {services(city).map((c) => (
                      <label className="check" key={c}>
                        <input
                          type="checkbox"
                          checked={selected.includes(c)}
                          onChange={() =>
                            select(
                              selected.includes(c)
                                ? selected.filter((x) => x !== c)
                                : [...selected, c],
                            )
                          }
                        />
                        {label[c][h]}
                      </label>
                    ))}
                  </div>
                  <p className="soft">
                    {t(
                      'Find a combination close to your budget. You can customise every service in the cart.',
                      'आपके अनुमानित बजट के आसपास की योजना बनेगी। कार्ट में सेवाएँ बदल सकते हैं।',
                    )}
                  </p>
                </>
              )}
              <button className="primary" disabled={panel === 'planner' && !selected.length}>
                {panel === 'planner' ? t('Build my plan', 'योजना बनाएं') : t('Done', 'हो गया')}
                <Check size={20} />
              </button>
            </form>
          )}
          {panel === 'tracking' && <RidePreview h={h} city={city} />}
          {panel === 'category' && (
            <>
              {builder ? (
                <ServiceBuilder
                  key={cat}
                  p={p}
                  h={h}
                  offers={offers}
                  demo={demo}
                  hotel={kitchen}
                  original={
                    preferred ||
                    (editing === null ? generic(cat) : p.items[editing] || generic(cat))
                  }
                  commit={commit}
                  inspect={(o) => {
                    focusOffer(offerItem(o))
                    choose(o.id)
                    go('offer')
                  }}
                  openDemo={() => {
                    const prev = JSON.parse(sessionStorage.getItem(demoStorage) || 'null') || {
                      ...base,
                      plans: { gaya: demoPlan('gaya'), bodh: demoPlan('bodh') },
                    }
                    sessionStorage.setItem(demoStorage, JSON.stringify({ ...prev, city, h, mode }))
                    location.assign('/demo#' + cat)
                  }}
                />
              ) : (
                <p>{desc[cat][h]}</p>
              )}
              {cat === 'ride' && (
                <div className="stack">
                  {row(t('Track a booked ride', 'अपनी सवारी देखें'), () => go('trips'), <MapPin />)}
                  {row(titles.tracking, () => go('tracking'))}
                </div>
              )}
              {builder && activeOffers.some((o) => o.category === cat) && (
                <details>
                  <summary>{t('Compare & save favourites', 'तुलना करें और पसंदीदा चुनें')}</summary>
                  <div className="stack">
                    {activeOffers.filter((o) => o.category === cat).map((o) => card(o, true))}
                    {compare.length >= 2 && (
                      <button className="secondary" onClick={() => go('compare')}>
                        {titles.compare} ({compare.length})
                      </button>
                    )}
                  </div>
                </details>
              )}
              {!builder && (
                <>
                  {activeOffers.filter((o) => o.category === cat).map((o) => card(o, true))}
                  {compare.length >= 2 && (
                    <button className="secondary" onClick={() => go('compare')}>
                      {titles.compare} ({compare.length})
                    </button>
                  )}
                  {!activeOffers.some((o) => o.category === cat) && (
                    <div className="summary">
                      {t(
                        'No verified listings for this service yet. Add it to your plan to request a price later.',
                        'अभी सत्यापित सूची नहीं है। कीमत बाद में पूछने के लिए इसे योजना में जोड़ें।',
                      )}
                    </div>
                  )}
                  {activeOffers.some((o) => o.category === cat) && (
                    <b>{t('Prefer a custom quote?', 'अपनी ज़रूरत के अनुसार कीमत पूछें')}</b>
                  )}
                  {addButton(generic(cat))}
                </>
              )}
              {row(titles.all, () => go('all'))}
            </>
          )}
          {panel === 'compare' && (
            <div className="compare">
              {activeOffers
                .filter((o) => compare.includes(o.id))
                .map((o) => (
                  <div key={o.id} className="block stack">
                    <h3>{o.name}</h3>
                    {price(o)}
                    <p>{o.info}</p>
                    <p>{o.location}</p>
                    {builder ? (
                      <button
                        className="primary"
                        onClick={() => {
                          focusOffer(offerItem(o))
                          back()
                        }}
                      >
                        {t('Customise', 'बदलें')}
                      </button>
                    ) : (
                      addButton(offerItem(o))
                    )}
                  </div>
                ))}
            </div>
          )}
          {panel === 'saved' && (
            <>
              {offers.filter((o) => favourites.includes(o.id)).map((o) => card(o))}
              {!offers.some((o) => favourites.includes(o.id)) && (
                <p>
                  {t(
                    'Tap the heart on a published service to save it here.',
                    'पसंदीदा सेवाओं को सहेजने के लिए दिल पर टैप करें।',
                  )}
                </p>
              )}
              {row(titles.all, () => go('all'))}
            </>
          )}
          {panel === 'offer' && !current && (
            <p>{t('This listing is no longer available.', 'यह सेवा अब उपलब्ध नहीं है।')}</p>
          )}
          {panel === 'offer' && current && (
            <>
              {current.image && (
                <img
                  className="cover"
                  referrerPolicy="no-referrer"
                  src={current.image}
                  alt={current.name}
                />
              )}
              <div className="flex">
                {price(current)}
                {fav(current)}
              </div>
              <b>
                {label[current.city][h]} · {label[current.category][h]}
              </b>
              <p>{current.info}</p>
              {current.parts.length > 0 && (
                <p>{current.parts.map((c) => label[c][h]).join(' · ')}</p>
              )}
              {current.individual > current.price && (
                <p>
                  {t('Booked individually', 'अलग कीमत')} {money(current.individual)} ·{' '}
                  {t('Save', 'बचत')} {money(current.individual - current.price)}
                </p>
              )}
              {current.location && (
                <a
                  className="secondary"
                  target="_blank"
                  rel="noopener noreferrer"
                  href={
                    'https://www.google.com/maps/dir/?api=1&destination=' +
                    encodeURIComponent(current.location + ', Bihar, India')
                  }
                >
                  {current.location}
                  <ArrowUpRight />
                </a>
              )}
              {current.city === city ? (
                ['stay', 'ride', 'meal', 'guide'].includes(current.category) ? (
                  <button
                    className="primary"
                    onClick={() => {
                      if (stack.at(-2) === 'category') back()
                      else {
                        choose(current.id)
                        browse(current.category as Category, null, '', current)
                      }
                    }}
                  >
                    {t('Customise', 'बदलें')}
                  </button>
                ) : (
                  addButton(offerItem(current))
                )
              ) : (
                <button className="secondary" onClick={() => patch({ city: current.city })}>
                  {label[current.city][h]}
                </button>
              )}
            </>
          )}
          {panel === 'packages' && (
            <>
              {activeOffers.filter((o) => o.category === 'package').map((o) => card(o))}
              <p>
                {t(
                  'Customise a suggested itinerary. Prices and availability need confirmation.',
                  'अपनी यात्रा की योजना चुनें। दर और उपलब्धता की पुष्टि जरूरी है।',
                )}
              </p>
              {options(city, h).map((o) => (
                <article key={o.title} className="block stack">
                  <h3>{o.title}</h3>
                  <p>{o.text}</p>
                  <small>{o.parts.map((c) => label[c][h]).join(' · ')}</small>
                  <button
                    className="secondary"
                    onClick={() => {
                      go('planner')
                      select(o.parts)
                    }}
                  >
                    {t('Customise', 'बदलें')}
                    <ArrowRight size={18} />
                  </button>
                </article>
              ))}
            </>
          )}
          {panel === 'cart' && (
            <>
              <div className="flex">
                <strong>{label[city][h]}</strong>
                <button className="text" onClick={() => go('city')}>
                  {t('Switch city', 'शहर बदलें')}
                </button>
              </div>
              {!p.items.length ? (
                <>
                  <p>
                    {t(
                      'Your cart is empty for this city. Start with a service or customise a package.',
                      'इस शहर का कार्ट खाली है। कोई सेवा या पैकेज चुनें।',
                    )}
                  </p>
                  {row(titles.packages, () => go('packages'))}
                  <button className="primary" onClick={sampleCart}>
                    {t('Try a sample cart', 'नमूना कार्ट देखें')}
                  </button>
                </>
              ) : (
                <>
                  <div className="chips">
                    <button className="chip" onClick={() => go('dates')}>
                      {timeLabel(p, h)}
                    </button>
                    <button className="chip" onClick={() => go('people')}>
                      {guestText}
                    </button>
                    <button className="chip" onClick={() => go('budget')}>
                      {p.budget ? '≈ ' + money(p.budget) : titles.budget}
                    </button>
                  </div>
                  {lines.total > 0 && (
                    <div className="summary">
                      <b>
                        {lines.complete
                          ? t('Estimate', 'अनुमानित राशि')
                          : t('Priced items only', 'केवल तय दर वाली सेवाएँ')}{' '}
                        · {money(lines.total)}
                      </b>
                      {p.budget > 0 && lines.complete && (
                        <p>
                          {lines.total === p.budget
                            ? t('Matches your estimate', 'आपके अनुमान के अनुसार')
                            : money(Math.abs(lines.total - p.budget)) +
                              (lines.total > p.budget
                                ? t(' above your target', ' अनुमान से अधिक')
                                : t(' below your target', ' अनुमान से कम'))}
                        </p>
                      )}
                    </div>
                  )}
                  {p.items.map((it, i) => (
                    <div className="block" key={it.category + it.id}>
                      <div className="flex">
                        <span>
                          <b>{it.name || label[it.category][h]}</b>
                          <small className="linePrice">
                            {missing(it)
                              ? t(
                                  'Unavailable. Remove or replace this item.',
                                  'अनुपलब्ध। इस सेवा को हटाएँ या बदलें।',
                                )
                              : lines.lines[i]
                                ? money(lines.lines[i])
                                : t('Price on request', 'कीमत पूछें')}
                          </small>
                        </span>
                        <button
                          aria-label={t('Remove ', 'हटाएँ ') + (it.name || label[it.category][h])}
                          className="round"
                          onClick={() => adjust(it, true)}
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                      {['stay', 'guide', 'meal', 'ride'].includes(it.category) ? (
                        <>
                          <p className="serviceContext">
                            {(() => {
                              const o = offers.find((o) => o.id === it.id)
                              if (it.category === 'stay')
                                return (
                                  (o?.unit === 'bed'
                                    ? count + t(count === 1 ? ' bed' : ' beds', ' बेड')
                                    : Math.max(
                                        it.choice?.rooms || 1,
                                        Math.ceil(count / (o?.capacity || count)),
                                      ) +
                                      t(
                                        Math.max(
                                          it.choice?.rooms || 1,
                                          Math.ceil(count / (o?.capacity || count)),
                                        ) === 1
                                          ? ' room'
                                          : ' rooms',
                                        ' कमरे',
                                      )) +
                                  ' · ' +
                                  Math.max(nights(p), 1) +
                                  t(nights(p) > 1 ? ' nights' : ' night', ' रात') +
                                  ' · ' +
                                  guestText
                                )
                              if (it.category === 'meal')
                                return (
                                  (o?.restaurant ? o.restaurant + ' · ' : '') +
                                  (it.choice?.plates
                                    ? describe(it, h)
                                    : count + t(count === 1 ? ' serving' : ' servings', ' प्लेट'))
                                )
                              if (it.category === 'guide')
                                return (
                                  describe(it, h) ||
                                  (o?.duration || 1) +
                                    ' h · ' +
                                    (o?.languages || t('Choose language', 'भाषा चुनें'))
                                )
                              return (
                                describe(it, h) ||
                                t('Choose your pickup and destination', 'पिकअप और मंज़िल चुनें')
                              )
                            })()}
                          </p>
                          <div className="chips">
                            <button
                              className="chip"
                              onClick={() => browse(it.category as Category, i)}
                            >
                              {t('Customise ', 'बदलें • ') + label[it.category][h]}
                            </button>
                            {it.category === 'stay' &&
                              activeOffers.some(
                                (x) => x.hotelId === it.id && x.category === 'meal',
                              ) && (
                                <button
                                  className="chip"
                                  onClick={() => browse('meal', null, it.id)}
                                >
                                  {t('Order from my stay', 'होटल से भोजन मँगाएँ')}
                                </button>
                              )}
                          </div>
                        </>
                      ) : (
                        <Step
                          title={
                            it.category === 'kit'
                              ? t('Kits', 'किट')
                              : it.category === 'panda'
                                ? t('Ceremonies', 'पूजा')
                                : t('Packages', 'पैकेज')
                          }
                          value={it.qty}
                          onChange={(qty) =>
                            change({ items: p.items.map((n, k) => (k === i ? { ...n, qty } : n)) })
                          }
                        />
                      )}
                    </div>
                  ))}
                  {roomConflict && (
                    <p role="alert">
                      {t(
                        'Your hotel has changed. Update the meal to dine in or choose the new hotel’s menu.',
                        'होटल बदल गया है। भोजन का विकल्प बदलें।',
                      )}
                    </p>
                  )}
                  {!nights(p) && p.items.some((o) => o.category === 'stay') && (
                    <small>
                      {t(
                        'For stays, the estimate includes at least one night.',
                        'कमरे का अनुमान कम से कम एक रात के लिए है।',
                      )}
                    </small>
                  )}
                  <small>
                    {demo
                      ? t(
                          'Sample checkout only. No payment or reservation will be made.',
                          'यह केवल डेमो है। कोई भुगतान या बुकिंग नहीं होगी।',
                        )
                      : canSend
                        ? t(
                            'Your request will be checked before any booking. No payment now.',
                            'पहले उपलब्धता की जाँच होगी। अभी भुगतान नहीं होगा।',
                          )
                        : noService}
                  </small>
                  {!demo && (
                    <button className="primary" onClick={sampleCart}>
                      {t('Purchase · Demo only', 'खरीदें • केवल डेमो')}
                      <ArrowRight />
                    </button>
                  )}
                  {canSend && (
                    <button
                      className="primary"
                      disabled={roomConflict || p.items.some(missing) || p.items.length > 25}
                      onClick={() => go('contact')}
                    >
                      {demo ? t('Purchase', 'खरीदें') : titles.contact}
                      <ArrowRight />
                    </button>
                  )}
                  <button className="secondary" onClick={save}>
                    {t('Save trip on this device', 'योजना सहेजें')}
                    <BriefcaseBusiness size={18} />
                  </button>
                  <button className="secondary" onClick={share}>
                    <Share2 size={18} />
                    {t('Share plan', 'योजना साझा करें')}
                  </button>
                  {copy && <textarea readOnly value={copy} onFocus={(e) => e.target.select()} />}
                </>
              )}
              {row(t('Edit my plan', 'योजना बदलें'), () => go('planner'))}
              {row(t('Add a service', 'सेवा जोड़ें'), () => go('all'))}
              {row(titles.details, () => go('details'))}
            </>
          )}
          {panel === 'contact' && (
            <form className="stack" onSubmit={form}>
              <TripSummary p={p} h={h} />
              <Dates p={p} h={h} change={change} />
              {contactFields}
              {!demo && (
                <>
                  {' '}
                  <label>
                    {t(
                      'Travelling on behalf of someone? Enter their name.',
                      'किसी और के लिए बुकिंग? उनका नाम लिखें।',
                    )}
                    <input name="traveller" maxLength={90} />
                  </label>
                  <label>
                    {t('Pickup, check-in or other needs', 'पिकअप, चेक-इन या अन्य ज़रूरतें')}
                    <textarea name="message" maxLength={900} />
                  </label>
                  {policy && (
                    <div className="summary">
                      <p>{policy}</p>
                    </div>
                  )}
                  <label className="check">
                    <input required type="checkbox" />
                    {t(
                      'I have permission to share these details for this trip and receive a callback.',
                      'मुझे जानकारी साझा करने और कॉल लेने की अनुमति है।',
                    )}
                  </label>
                  <p className="soft">
                    {t(
                      'Keep this device to view replies. This sends an enquiry only.',
                      'जवाब इसी डिवाइस पर देखें। यह केवल अनुरोध है।',
                    )}
                  </p>
                </>
              )}
              <button disabled={busy || !canSend} className="primary">
                {demo ? t('Review purchase', 'खरीद विवरण देखें') : t('Send request', 'अनुरोध भेजें')}
              </button>
            </form>
          )}
          {panel === 'trips' && (
            <>
              <p className="soft">
                {t(
                  'Private to this browser. Clearing its data removes access here.',
                  'इस ब्राउज़र में सहेजा गया है। डेटा हटाने से यहाँ पहुँच खत्म होगी।',
                )}
              </p>
              {row(titles.details, () => go('details'), <MapPin />)}
              {!trips.length && (
                <p>{t('No saved plans or requests yet.', 'अभी कोई योजना या अनुरोध नहीं है।')}</p>
              )}
              {trips.map((r) => (
                <article className="block stack" key={r.id}>
                  <small>
                    {r.key
                      ? 'SY-' + r.id.split('-')[0].toUpperCase()
                      : t('Saved plan • Unbooked', 'योजना • बुक नहीं')}
                  </small>
                  <TripSummary p={r.plan} h={h} />
                  {r.key ? (
                    <button
                      className="secondary"
                      onClick={() => {
                        track(r)
                        go('track')
                      }}
                    >
                      {t('Status & messages', 'स्थिति और संदेश')}
                    </button>
                  ) : (
                    <div className="flex">
                      <button
                        className="secondary"
                        onClick={() => {
                          patch({ city: r.plan.city, plans: { ...s.plans, [r.plan.city]: r.plan } })
                          go('cart', true)
                        }}
                      >
                        {t('Load into cart', 'कार्ट में खोलें')}
                      </button>
                      <button
                        className="round"
                        aria-label={t('Delete saved trip', 'योजना हटाएँ')}
                        onClick={() => patch({ trips: trips.filter((x) => x.id !== r.id) })}
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  )}
                </article>
              ))}
              {row(titles.planner, () => go('planner'))}
            </>
          )}
          {panel === 'track' && tracking && (
            <Booking
              saved={tracking}
              h={h}
              demo={demo}
              orderFood={
                priorStay
                  ? () => {
                      patch({ city: tracking.plan.city })
                      browse('meal', null, priorStay.id)
                    }
                  : undefined
              }
            />
          )}
          {panel === 'help' && (
            <>
              {demo && (
                <>
                  {row(t('Try ride tracking', 'सवारी का डेमो'), () => go('tracking'))}
                  {row(t('Plan a trip', 'यात्रा बनाएं'), () => go('planner'))}
                </>
              )}
              {config.hours && (
                <p>
                  {t('Support hours', 'सहायता समय')} · {config.hours}
                </p>
              )}
              {phone && (
                <a className="primary" href={'tel:' + phone}>
                  <Phone size={19} />
                  {phone}
                </a>
              )}
              <p>
                {phone
                  ? t('Call for help with a quote or an existing trip.', 'सहायता के लिए कॉल करें।')
                  : t('Telephone support is not available yet.', 'फ़ोन सहायता अभी उपलब्ध नहीं है।')}
              </p>
              {canSend ? (
                <p>
                  {t(
                    'To ask for a callback, add a service and request a quote in Cart. For updates, open your request in My trips.',
                    'कॉल के लिए कार्ट से कीमत पूछें। जवाब मेरी यात्राएँ में देखें।',
                  )}
                </p>
              ) : (
                <div className="summary">{noService}</div>
              )}
              {row(titles.directions, () => go('directions'), <MapPin />)}
              {row(titles.trips, () => go('trips'), <MessageCircle />)}
              {row(titles.cart, () => go('cart'), <ShoppingBag />)}
              {row(titles.privacy, () => go('privacy'))}
            </>
          )}
          {panel === 'apply' &&
            (config.connected && config.applications ? (
              <form className="stack" onSubmit={(e) => form(e, true)}>
                <p>
                  {label[city][h]} ·{' '}
                  {t('Applications are reviewed before publication.', 'प्रकाशन से पहले समीक्षा होगी।')}
                </p>
                {contactFields}
                <label>
                  {t('Service, locality and rates', 'सेवा, स्थान और दरें')}
                  <textarea name="details" maxLength={1400} required />
                </label>
                <button className="primary" disabled={busy}>
                  {t('Submit application', 'आवेदन भेजें')}
                </button>
              </form>
            ) : (
              <p>{t('Partner applications are not open yet.', 'आवेदन अभी बंद हैं।')}</p>
            ))}
          {panel === 'privacy' && (
            <>
              <h3>{t('Your information', 'आपकी जानकारी')}</h3>
              <p>
                {t(
                  'Plans and favourites stay in this browser. If you send an enquiry or an application, the team receives the details you enter. Keep request links private. Never send payment credentials or identity documents in messages.',
                  'योजनाएँ और पसंद इस ब्राउज़र में रहती हैं। अनुरोध या आवेदन भेजने पर दी गई जानकारी टीम को मिलती है। निजी लिंक, भुगतान की जानकारी और पहचान पत्र संदेशों में साझा न करें।',
                )}
              </p>
              <h3>{t('Prices and confirmation', 'दर और पुष्टि')}</h3>
              <p>
                {t(
                  'Plans are estimates. Only an explicit confirmation secures arrangements. Check inclusions, provider availability, early arrival fees and cancellation terms in your quote. Voluntary dakshina is separate. No online payments are collected here.',
                  'योजना केवल अनुमान है। स्पष्ट पुष्टि पर ही बुकिंग होती है। कीमत, उपलब्धता, जल्दी आगमन और रद्द करने की शर्तें जाँचें। स्वैच्छिक दक्षिणा अलग है। यहाँ ऑनलाइन भुगतान नहीं लिया जाता।',
                )}
              </p>
              {policy && <p>{policy}</p>}
              <small>
                {t('The destination artwork is illustrative.', 'गंतव्य की छवियाँ सांकेतिक हैं।')}
              </small>
            </>
          )}
          {message && <p role="alert">{message}</p>}
          {!writable && (
            <p role="alert">
              {t('Browser storage unavailable. Changes may be lost.', 'ब्राउज़र सहेज नहीं सकता।')}
            </p>
          )}
          {note && <p role="status">{note}</p>}
        </Sheet>
      )}
      {!panel && note && (
        <div className="toast" role="status">
          {note}
        </div>
      )}
    </main>
  )
}
