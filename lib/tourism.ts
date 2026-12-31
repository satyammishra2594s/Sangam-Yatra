export const header = 'month,destination,domestic,international'
export type Destination = 'gaya' | 'bodh' | 'mela'
export type Statistic = {
  month: string
  destination: Destination
  domestic: number | null
  international: number | null
  source: string
}
export const place = { gaya: 'Gaya', bodh: 'Bodh Gaya', mela: 'Pitrapaksha Mela Gaya' }
export const key = (r: Pick<Statistic, 'month' | 'destination'>) => r.month + ' ' + r.destination
export function parseHistory(csv: string, source: string, today: string) {
  const lines = csv
    .trim()
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
  if (
    lines.shift()?.trim().toLowerCase() !== header ||
    !lines.length ||
    lines.length > 1200 ||
    source.trim().length < 3 ||
    source.length > 160
  )
    throw Error('Use the template header, a source and 1–1,200 monthly rows.')
  const seen = new Set<string>()
  return lines.map((s, i) => {
    const cells = s.split(',').map((x) => x.trim().replace(/^"([^"]*)"$/, '$1'))
    const [month, name, d, f] = cells
    const destination = (
      {
        gaya: 'gaya',
        bodhgaya: 'bodh',
        bodh: 'bodh',
        pitrapakshamelagaya: 'mela',
        mela: 'mela',
      } as Record<string, Destination>
    )[name?.toLowerCase().replaceAll(' ', '')]
    const invalid = () => {
      throw Error(
        'Check month, destination and whole visit counts on line ' +
          (i + 2) +
          '. Duplicate rows are not allowed.',
      )
    }
    if (
      cells.length !== 4 ||
      !['gaya', 'bodh', 'mela'].includes(destination) ||
      !/^((19|20)\d\d)-(0[1-9]|1[0-2])$/.test(month) ||
      month > today.slice(0, 7) ||
      (!d && !f)
    )
      invalid()
    const num = (v: string) => (v === '' ? null : /^\d{1,10}$/.test(v) ? Number(v) : invalid())
    const row = {
      month,
      destination,
      domestic: num(d),
      international: num(f),
      source: source.trim(),
    }
    if (seen.has(key(row))) invalid()
    seen.add(key(row))
    return row
  })
}
export function merge(old: Statistic[], next: Statistic[]) {
  return Array.from(new Map([...old, ...next].map((r) => [key(r), r])).values()).sort((a, b) =>
    key(a).localeCompare(key(b)),
  )
}
export function forecast(data: Statistic[], now: string) {
  const [year, month] = now.split('-').map(Number)
  const result: Statistic[] = []
  for (const destination of ['gaya', 'bodh'] as const) {
    const past = data.filter((x) => x.destination === destination && x.month < now.slice(0, 7))
    for (let offset = 0; offset < 12; offset++) {
      const target = new Date(Date.UTC(year, month + offset, 1)).toISOString().slice(0, 7)
      const samples = past.filter((x) => x.month.slice(-2) === target.slice(-2))
      const estimate = (field: 'domestic' | 'international') => {
        const v = samples.map((x) => x[field]).filter((x) => x !== null)
        return v.length >= 2 ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null
      }
      const domestic = estimate('domestic'),
        international = estimate('international')
      if (domestic !== null || international !== null)
        result.push({
          month: target,
          destination,
          domestic,
          international,
          source: 'Same-month average',
        })
    }
  }
  return result
}
export function csv(records: unknown[][]) {
  return records
    .map((row) =>
      row
        .map((x) => {
          let s = String(x ?? '')
          if (typeof x === 'string' && /^\s*[=+@\-\t\r\n]/.test(s)) s = "'" + s
          return '"' + s.replaceAll('"', '""') + '"'
        })
        .join(','),
    )
    .join('\r\n')
}
