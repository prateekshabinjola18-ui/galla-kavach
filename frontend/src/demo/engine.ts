/** Rules that decide relief. Plain code and policy.json only; no language model. */
import { AREAS, DATA, SHOPS, type Shop } from './data'
import policy from './policy.json'

export type Verdict = 'area_event' | 'single_shop' | 'no_action'
export type OfferKind = 'step_down' | 'pause' | 'top_up'

export interface Evidence {
  verdict: Verdict
  day: number
  actual: number | null
  normal: number | null
  /** Share of normal sales lost, from 0 to 1. */
  drop: number | null
  peersDown: number
  peersCompared: number
  rainMm: number
  reasons: string[]
}

export interface Loan {
  balance: number
  dailyDeduction: number
}

export interface Offer {
  kind: OfferKind
  reliefDays: number
  /** Deduction for each day from the start, until it is back to normal. */
  schedule: number[]
  topUp: number
  lowestDeduction: number
  normalDeduction: number
  extraInterest: number
  extraDays: number
}

export const RULES = policy

export function dropOf(shop: Shop, day: number): number | null {
  const actual = shop.actual[day]
  const normal = shop.normal[day]
  if (actual == null || !normal) return null
  return Math.max(0, 1 - actual / normal)
}

const isDown = (drop: number) => drop >= policy.dropThreshold
const percent = (share: number) => `${Math.round(share * 100)}%`

export function assess(shop: Shop, day: number): Evidence {
  const drop = dropOf(shop, day)
  const peerDrops = SHOPS.filter(
    (peer) =>
      peer.id !== shop.id && peer.pincode === shop.pincode && peer.category === shop.category,
  )
    .map((peer) => dropOf(peer, day))
    .filter((value) => value !== null)
  const peersDown = peerDrops.filter(isDown).length
  const rainMm = DATA.rain[shop.pincode]?.[day] ?? 0
  const evidence: Evidence = {
    verdict: 'no_action',
    day,
    actual: shop.actual[day] ?? null,
    normal: shop.normal[day] ?? null,
    drop,
    peersDown,
    peersCompared: peerDrops.length,
    rainMm,
    reasons: [],
  }
  if (drop === null) {
    evidence.reasons.push('The shop was closed or has too little history to compare.')
    return evidence
  }
  if (!isDown(drop)) {
    evidence.reasons.push(`Sales are within the normal range (less than ${percent(policy.dropThreshold)} down).`)
    return evidence
  }
  evidence.reasons.push(`Sales are ${percent(drop)} below normal for this weekday.`)
  evidence.reasons.push(
    `${peersDown} of ${peerDrops.length} similar shops in ${AREAS[shop.pincode]?.name ?? shop.pincode} are also down.`,
  )
  const confirmed =
    peerDrops.length >= policy.minimumPeers &&
    peersDown / peerDrops.length >= policy.peerShareThreshold
  evidence.verdict = confirmed ? 'area_event' : 'single_shop'
  if (rainMm >= policy.heavyRainMm) {
    evidence.reasons.push(`Heavy rain was recorded: ${rainMm} mm.`)
  }
  return evidence
}

export function loanFor(shop: Shop): Loan {
  const known = shop.normal.filter((value) => value !== null).sort((a, b) => a - b)
  const typical = known[Math.floor(known.length / 2)]
  if (typical === undefined) throw new Error(`No normal sales for ${shop.id}`)
  const dailyDeduction = Math.max(50, Math.round((typical * policy.deductionShareOfSales) / 10) * 10)
  return { dailyDeduction, balance: dailyDeduction * policy.remainingDeductions }
}

/** Repays day by day, charging interest on the balance that is left. */
export function repay(balance: number, normalDeduction: number, schedule: number[] = []) {
  const dailyRate = policy.annualInterestPercent / 100 / 365
  let left = balance
  let interest = 0
  let days = 0
  while (left > 0.005) {
    const charge = left * dailyRate
    const deduction = schedule[days] ?? normalDeduction
    interest += charge
    left = Math.max(0, left + charge - deduction)
    days += 1
    if (days > 3650) throw new Error('This loan would never be repaid')
  }
  return { interest, days }
}

/** Equal steps from the reduced deduction back to the normal one. */
function reliefSchedule(normal: number, share: number, days: number): number[] {
  const low = Math.round((normal * share) / 10) * 10
  const ramp = Array.from({ length: policy.rampDays }, (_, index) => {
    const step = (index + 1) / (policy.rampDays + 1)
    return Math.round((low + (normal - low) * step) / 10) * 10
  })
  return [...Array<number>(days).fill(low), ...ramp]
}

export function offersFor(shop: Shop, evidence: Evidence): Offer[] {
  if (evidence.verdict === 'no_action' || evidence.normal === null) return []
  const loan = loanFor(shop)
  const before = repay(loan.balance, loan.dailyDeduction)
  const normalSales = evidence.normal
  return policy.options[evidence.verdict].map((option) => {
    const topUp =
      'salesDays' in option && option.salesDays && option.maxAmount
        ? Math.min(option.maxAmount, Math.floor((normalSales * option.salesDays) / 500) * 500)
        : 0
    const reliefDays = 'days' in option && option.days ? option.days : 0
    const share = 'deductionShare' in option ? (option.deductionShare ?? 1) : 1
    const schedule = reliefDays ? reliefSchedule(loan.dailyDeduction, share, reliefDays) : []
    const after = repay(loan.balance + topUp, loan.dailyDeduction, schedule)
    return {
      kind: option.kind as OfferKind,
      reliefDays,
      schedule,
      topUp,
      lowestDeduction: schedule[0] ?? loan.dailyDeduction,
      normalDeduction: loan.dailyDeduction,
      extraInterest: Math.ceil(after.interest - before.interest),
      extraDays: after.days - before.days,
    }
  })
}

/** The deduction due on a day, once the lender has approved. Relief starts the next day. */
export function deductionOn(offer: Offer, approvedDay: number, day: number): number {
  if (day <= approvedDay) return offer.normalDeduction
  return offer.schedule[day - approvedDay - 1] ?? offer.normalDeduction
}
