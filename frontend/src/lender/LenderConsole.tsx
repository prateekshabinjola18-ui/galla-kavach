import { type Dispatch, useState } from 'react'
import { shopById } from '../demo/data'
import { deductionOn, loanFor } from '../demo/engine'
import { rupees } from '../demo/speech'
import {
  type Action,
  type CaseStatus,
  formatDay,
  OFFER_NAMES,
  type ReliefCase,
  type State,
} from '../demo/store'
import { AreaMap } from './AreaMap'
import { summariseAreas } from './areas'
import { SalesChart } from './SalesChart'

const STATUS: Record<CaseStatus, string> = {
  awaiting_lender: 'Needs a decision',
  approved: '✓ Approved',
  rejected: '✕ Rejected',
}

export default function LenderConsole({
  state,
  dispatch,
}: {
  state: State
  dispatch: Dispatch<Action>
}) {
  const [openId, setOpenId] = useState<string | null>(null)
  const areas = summariseAreas(state.day)
  const cases = Object.values(state.cases)
  const selected = cases.find(({ shopId }) => shopId === openId) ?? cases.at(-1)

  return (
    <div className="lender">
      <section>
        <h2>Sales by PIN code, {formatDay(state.day)}</h2>
        <div className="area-layout">
          <AreaMap areas={areas} day={state.day} />
          <table>
            <thead>
              <tr>
                <th>Area</th>
                <th className="number">Below normal</th>
                <th className="number">Shops down by half</th>
                <th className="number">Rain</th>
              </tr>
            </thead>
            <tbody>
              {areas.map((area) => (
                <tr key={area.pincode}>
                  <td>
                    {area.name} <small>{area.pincode}</small>
                  </td>
                  <td className="number">{Math.round(area.loss * 100)}%</td>
                  <td className="number">
                    {area.shopsDown} of {area.shopsOpen}
                  </td>
                  <td className="number">{area.rainMm} mm</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2>Relief requests</h2>
        {cases.length === 0 && (
          <p>
            No requests yet. A request appears here after a merchant agrees on the soundbox with
            their PIN.
          </p>
        )}
        {cases.length > 1 && (
          <div className="case-list" role="group" aria-label="Choose a request">
            {cases.map(({ shopId, status }) => (
              <button
                key={shopId}
                aria-pressed={selected?.shopId === shopId}
                onClick={() => setOpenId(shopId)}
              >
                {shopById(shopId).name} <small>{STATUS[status]}</small>
              </button>
            ))}
          </div>
        )}
        {selected && <CaseFile relief={selected} day={state.day} dispatch={dispatch} />}
      </section>

      <section>
        <h2>Audit trail</h2>
        {state.audit.length === 0 ? (
          <p>Nothing recorded yet.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Day</th>
                <th>Shop</th>
                <th>Who</th>
                <th>What happened</th>
              </tr>
            </thead>
            <tbody>
              {state.audit.map((entry) => (
                <tr key={entry.id}>
                  <td>{formatDay(entry.day)}</td>
                  <td>{shopById(entry.shopId).name}</td>
                  <td>{entry.actor}</td>
                  <td>{entry.action}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  )
}

function CaseFile({
  relief,
  day,
  dispatch,
}: {
  relief: ReliefCase
  day: number
  dispatch: Dispatch<Action>
}) {
  const shop = shopById(relief.shopId)
  const { offer, evidence, status, decidedDay } = relief
  const decide = (approve: boolean) => dispatch({ type: 'decide', shopId: shop.id, approve })
  const facts: [string, string][] = [
    ['Verdict', evidence.verdict === 'area_event' ? 'Area-wide event' : 'Single-shop drop'],
    ['Relief agreed', OFFER_NAMES[offer.kind]],
    ['Loan balance', rupees(loanFor(shop).balance)],
    offer.kind === 'top_up'
      ? ['Extra money', rupees(offer.topUp)]
      : [
          'Daily deduction',
          `${rupees(offer.normalDeduction)} to ${rupees(offer.lowestDeduction)} for ${offer.reliefDays} days`,
        ],
    ['Extra interest', rupees(offer.extraInterest)],
    ['Loan ends', `${offer.extraDays} days later`],
  ]
  return (
    <article className="case-file">
      <header>
        <h3>{shop.name}</h3>
        <span className={`status ${status}`}>{STATUS[status]}</span>
      </header>
      <div className="case-layout">
        <div>
          <SalesChart shop={shop} day={day} />
          <h4>Evidence from {formatDay(evidence.day)}</h4>
          <ul>
            {evidence.reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        </div>
        <div>
          <dl className="facts">
            {facts.map(([name, value]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          {status === 'awaiting_lender' && (
            <div className="decision">
              <button className="primary" onClick={() => decide(true)}>
                Approve relief
              </button>
              <button onClick={() => decide(false)}>Reject</button>
            </div>
          )}
          {status === 'approved' && decidedDay !== null && (
            <>
              <p>
                Deduction on {formatDay(day)}:{' '}
                <strong>{rupees(deductionOn(offer, decidedDay, day))}</strong>
              </p>
              {offer.schedule.length > 0 && (
                <>
                  <h4>Planned deductions, back to {rupees(offer.normalDeduction)}</h4>
                  <ol className="ramp">
                    {offer.schedule.map((amount, index) => (
                      <li
                        key={index}
                        className={day === decidedDay + 1 + index ? 'today' : undefined}
                      >
                        <span>Day {index + 1}</span> {rupees(amount)}
                      </li>
                    ))}
                  </ol>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </article>
  )
}
