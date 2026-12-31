import { type City, type Plan, label, money, stayDatesOnly } from './model'

export const landmarks: Record<City, string[][]> = {
  gaya: [
    ['Gaya Junction railway station', 'गया जंक्शन रेलवे स्टेशन'],
    ['Vishnupad Temple, Gaya', 'विष्णुपद मंदिर, गया'],
    ['Devghat, Falgu River, Gaya', 'देवघाट, फल्गु नदी, गया'],
    ['Akshayavat, Gaya', 'अक्षयवट, गया'],
  ],
  bodh: [
    ['Mahabodhi Temple, Bodh Gaya', 'महाबोधि मंदिर, बोधगया'],
    ['Great Buddha Statue, Bodh Gaya', 'विशाल बुद्ध प्रतिमा, बोधगया'],
    ['Thai Monastery, Bodh Gaya', 'थाई मठ, बोधगया'],
    ['Gaya International Airport', 'गया अंतरराष्ट्रीय हवाई अड्डा'],
  ],
}
export function directions(destination: string, origin?: string) {
  const url = new URL('https://www.google.com/maps/dir/')
  url.searchParams.set('api', '1')
  url.searchParams.set('destination', destination + ', Bihar, India')
  if (origin) url.searchParams.set('origin', origin + ', Bihar, India')
  return url.href
}
export function orderedStops(plans: Plan[]) {
  return plans
    .filter((p) => p.items.length)
    .map((p) => stayDatesOnly(p))
    .sort((a, b) => (a.start || '9999').localeCompare(b.start || '9999'))
}
// Share a deliberately small selection of fields. Never serialize the saved request or its key.
export function familyText(
  plans: Plan[],
  h: number,
  t = (en: string, hi: string) => (h ? hi : en),
) {
  const stops = orderedStops(plans)
  return [
    'Sangam Yatra',
    t('Travel plan • No booking confirmation', 'यात्रा योजना • बुकिंग की पुष्टि नहीं'),
    ...stops.map((p) =>
      [
        t(label[p.city][0], label[p.city][1]),
        p.start ? t('Stay · ', 'ठहरना · ') + p.start + ' – ' + p.end : '',
        p.adults + p.children + ' ' + t(p.adults + p.children === 1 ? 'person' : 'people', 'यात्री'),
        p.budget ? t('Around ', 'लगभग ') + money(p.budget) : '',
        ...p.items.map(
          (i) =>
            (i.name || t(label[i.category][0], label[i.category][1])) +
            (i.qty > 1 ? ' × ' + i.qty : ''),
        ),
        directions(landmarks[p.city][0][0]),
      ]
        .filter(Boolean)
        .join('\n'),
    ),
  ].join('\n\n')
}
