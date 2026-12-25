import raw from './demo-data.json'

export interface Shop {
  id: string
  name: string
  category: string
  pincode: string
  lat: number
  lng: number
  /** Rupees per day. null means no sales at all, treated as closed. */
  actual: (number | null)[]
  /** Median of earlier same weekdays. null means too little history. */
  normal: (number | null)[]
}

interface DemoData {
  seed: number
  days: string[]
  rain: Record<string, number[]>
  shops: Shop[]
}

export const DATA: DemoData = raw
export const SHOPS = DATA.shops
export const DAYS = DATA.days

export const AREAS: Record<string, { name: string; lat: number; lng: number }> = {
  '560034': { name: 'Koramangala', lat: 12.9352, lng: 77.6245 },
  '560103': { name: 'Bellandur', lat: 12.926, lng: 77.6762 },
  '560001': { name: 'MG Road', lat: 12.9756, lng: 77.605 },
  '560066': { name: 'Whitefield', lat: 12.9698, lng: 77.75 },
}

export const SCENARIOS = {
  normal: { label: 'Normal day', day: DAYS.indexOf('2026-07-29'), shopId: 'M052' },
  flood: { label: 'Trigger flood', day: DAYS.indexOf('2026-08-01'), shopId: 'M052' },
  single: { label: 'One shop alone', day: DAYS.indexOf('2026-08-09'), shopId: 'M176' },
} as const

export type ScenarioName = keyof typeof SCENARIOS

export function shopById(id: string): Shop {
  const shop = SHOPS.find((candidate) => candidate.id === id)
  if (!shop) throw new Error(`Unknown shop ${id}`)
  return shop
}
