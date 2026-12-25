import { expect, test } from 'vitest'
import { SCENARIOS, SHOPS, shopById } from './data'
import { assess, deductionOn, loanFor, offersFor, repay } from './engine'
import { isCorrectPin } from './pin'
import { initialState, reducer, type State } from './store'
import { offerScript } from './speech'

const at = (name: keyof typeof SCENARIOS) => {
  const { shopId, day } = SCENARIOS[name]
  const shop = shopById(shopId)
  const evidence = assess(shop, day)
  return { shop, day, evidence, offers: offersFor(shop, evidence) }
}

test('a normal day leads to no offer', () => {
  const { evidence, offers } = at('normal')
  expect(evidence.verdict).toBe('no_action')
  expect(offers).toEqual([])
})

test('the flood is confirmed by nearby shops and unlocks all options', () => {
  const { evidence, offers } = at('flood')
  expect(evidence.verdict).toBe('area_event')
  expect(evidence.rainMm).toBeGreaterThanOrEqual(10)
  expect(offers.map(({ kind }) => kind)).toEqual(['step_down', 'pause', 'top_up'])
})

test('one shop alone gets a single, smaller offer', () => {
  const { evidence, offers } = at('single')
  expect(evidence.verdict).toBe('single_shop')
  expect(offers).toHaveLength(1)
  const share = offers[0]!.lowestDeduction / offers[0]!.normalDeduction
  expect(share).toBeCloseTo(0.6, 1)
})

test('schedules climb back to normal and every option shows its cost', () => {
  for (const offer of [...at('flood').offers, ...at('single').offers]) {
    expect(offer.schedule).toEqual([...offer.schedule].sort((a, b) => a - b))
    expect(offer.schedule.every((amount) => amount < offer.normalDeduction)).toBe(true)
    expect(offer.extraInterest).toBeGreaterThan(0)
    expect(offer.extraDays).toBeGreaterThan(0)
  }
})

test('repayment matches a hand calculation', () => {
  // 18% a year on 1000 for one day is 0.4932, then on the 500.4932 left it is 0.2468.
  const { interest, days } = repay(1000, 500)
  expect(days).toBe(3)
  expect(interest).toBeCloseTo(0.4932 + 0.2468 + 0.0004, 3)
})

test('every shop can be assessed on every day, and shops without history get no offer', () => {
  for (const shop of SHOPS) {
    const hasHistory = shop.normal.some((value) => value !== null)
    if (hasHistory) expect(loanFor(shop).dailyDeduction).toBeGreaterThan(0)
    shop.actual.forEach((_, day) => {
      const offers = offersFor(shop, assess(shop, day))
      if (!hasHistory) expect(offers).toEqual([])
    })
  }
  expect(SHOPS.some((shop) => shop.normal.every((value) => value === null))).toBe(true)
})

test('both languages speak exactly the calculated numbers', () => {
  for (const { evidence, offers } of [at('flood'), at('single')]) {
    for (const offer of offers) {
      const numbers = (['en', 'hi'] as const).map((language) =>
        (offerScript(evidence, offer, language).match(/\d[\d,]*/g) ?? []).sort(),
      )
      if (evidence.verdict === 'area_event') expect(numbers[0]).toEqual(numbers[1])
      for (const spoken of numbers) {
        expect(spoken).toContain(offer.extraInterest.toLocaleString('en-IN'))
        expect(spoken).toContain(String(offer.extraDays))
      }
    }
  }
})

test('the loan changes only after consent and approval, and repeats do nothing', () => {
  const { shop, day } = at('flood')
  const approve = { type: 'decide', shopId: shop.id, approve: true } as const
  const consent = { type: 'consent', shopId: shop.id, kind: 'step_down' } as const
  let state: State = reducer(initialState, { type: 'scenario', name: 'flood' })

  expect(reducer(state, approve)).toBe(state)
  state = reducer(state, consent)
  expect(state.cases[shop.id]?.status).toBe('awaiting_lender')
  expect(reducer(state, consent)).toBe(state)
  state = reducer(state, approve)
  expect(state.cases[shop.id]?.status).toBe('approved')
  expect(reducer(state, approve)).toBe(state)
  expect(state.audit.map(({ actor }) => actor)).toEqual(['System', 'Merchant', 'Lender'])

  const { offer } = state.cases[shop.id]!
  expect(deductionOn(offer, day, day)).toBe(offer.normalDeduction)
  expect(deductionOn(offer, day, day + 1)).toBe(offer.lowestDeduction)
  expect(deductionOn(offer, day, day + 1 + offer.schedule.length)).toBe(offer.normalDeduction)
})

test('consent is ignored when there is nothing to offer', () => {
  const state = reducer(initialState, { type: 'consent', shopId: 'M052', kind: 'pause' })
  expect(state).toBe(initialState)
})

test('only the demo PIN is accepted', async () => {
  expect(await isCorrectPin('2580')).toBe(true)
  expect(await isCorrectPin('0000')).toBe(false)
})
