import { DAYS, SCENARIOS, type ScenarioName, shopById } from './data'
import { assess, type Evidence, type Offer, offersFor, type OfferKind } from './engine'

export type CaseStatus = 'awaiting_lender' | 'approved' | 'rejected'

export interface ReliefCase {
  shopId: string
  evidence: Evidence
  offer: Offer
  status: CaseStatus
  decidedDay: number | null
}

export interface AuditEntry {
  id: number
  day: number
  shopId: string
  actor: 'System' | 'Merchant' | 'Lender'
  action: string
}

export interface State {
  day: number
  shopId: string
  cases: Record<string, ReliefCase>
  audit: AuditEntry[]
}

export type Action =
  | { type: 'scenario'; name: ScenarioName }
  | { type: 'day'; day: number }
  | { type: 'shop'; shopId: string }
  | { type: 'declined'; shopId: string }
  | { type: 'wrong_pin'; shopId: string }
  /** Sent only after the button press and a correct PIN. */
  | { type: 'consent'; shopId: string; kind: OfferKind }
  | { type: 'decide'; shopId: string; approve: boolean }

export const initialState: State = {
  day: SCENARIOS.normal.day,
  shopId: SCENARIOS.normal.shopId,
  cases: {},
  audit: [],
}

function log(state: State, shopId: string, actor: AuditEntry['actor'], action: string): State {
  const entry = { id: state.audit.length + 1, day: state.day, shopId, actor, action }
  return { ...state, audit: [...state.audit, entry] }
}

export const OFFER_NAMES: Record<OfferKind, string> = {
  step_down: 'Lower daily deduction',
  pause: 'Pause deductions',
  top_up: 'Extra money for stock',
}

export function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'scenario': {
      const { day, shopId } = SCENARIOS[action.name]
      return { ...initialState, day, shopId }
    }
    case 'day': {
      // Time only moves forward once a case exists, so the audit trail stays in order.
      const earliest = Math.max(0, ...state.audit.map((entry) => entry.day))
      return { ...state, day: Math.min(DAYS.length - 1, Math.max(earliest, action.day)) }
    }
    case 'shop':
      return { ...state, shopId: action.shopId }
    case 'declined':
      return log(state, action.shopId, 'Merchant', 'Declined the relief offer')
    case 'wrong_pin':
      return log(state, action.shopId, 'Merchant', 'Entered a wrong PIN; nothing changed')
    case 'consent': {
      if (state.cases[action.shopId]) return state
      const shop = shopById(action.shopId)
      const evidence = assess(shop, state.day)
      const offer = offersFor(shop, evidence).find(({ kind }) => kind === action.kind)
      if (!offer) return state
      const relief: ReliefCase = {
        shopId: shop.id,
        evidence,
        offer,
        status: 'awaiting_lender',
        decidedDay: null,
      }
      const verdict = evidence.verdict === 'area_event' ? 'area event' : 'single-shop drop'
      const logged = log(
        log(state, shop.id, 'System', `Checked the drop: ${verdict}`),
        shop.id,
        'Merchant',
        `Agreed with button and PIN: ${OFFER_NAMES[offer.kind].toLowerCase()}`,
      )
      return { ...logged, cases: { ...state.cases, [shop.id]: relief } }
    }
    case 'decide': {
      const current = state.cases[action.shopId]
      if (current?.status !== 'awaiting_lender') return state
      const status = action.approve ? 'approved' : 'rejected'
      const logged = log(
        state,
        action.shopId,
        'Lender',
        action.approve ? 'Approved; relief starts the next day' : 'Rejected; loan unchanged',
      )
      const decided: ReliefCase = { ...current, status, decidedDay: state.day }
      return { ...logged, cases: { ...state.cases, [action.shopId]: decided } }
    }
  }
}

export function formatDay(day: number): string {
  return new Date(`${DAYS[day]}T00:00:00Z`).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  })
}
