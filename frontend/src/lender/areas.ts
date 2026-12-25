import { AREAS, DATA, SHOPS } from '../demo/data'
import { dropOf, RULES } from '../demo/engine'

export interface AreaSummary {
  pincode: string
  name: string
  /** Share of normal sales lost across all open shops. */
  loss: number
  shopsDown: number
  shopsOpen: number
  rainMm: number
}

export const LOSS_STEPS = [
  { upTo: 0.2, label: 'Under 20% down', colour: '#f3dcc3' },
  { upTo: 0.4, label: '20–40%', colour: '#e8b681' },
  { upTo: 0.6, label: '40–60%', colour: '#d58436' },
  { upTo: 0.8, label: '60–80%', colour: '#a9560a' },
  { upTo: 1.01, label: '80% or more', colour: '#6b3300' },
]

export function lossColour(loss: number): string {
  return (LOSS_STEPS.find(({ upTo }) => loss < upTo) ?? LOSS_STEPS[0]!).colour
}

export function summariseAreas(day: number): AreaSummary[] {
  return Object.entries(AREAS).map(([pincode, { name }]) => {
    const open = SHOPS.filter((shop) => shop.pincode === pincode && dropOf(shop, day) !== null)
    const actual = open.reduce((sum, shop) => sum + (shop.actual[day] ?? 0), 0)
    const normal = open.reduce((sum, shop) => sum + (shop.normal[day] ?? 0), 0)
    return {
      pincode,
      name,
      loss: normal ? Math.max(0, 1 - actual / normal) : 0,
      shopsDown: open.filter((shop) => (dropOf(shop, day) ?? 0) >= RULES.dropThreshold).length,
      shopsOpen: open.length,
      rainMm: DATA.rain[pincode]?.[day] ?? 0,
    }
  })
}
