import { lazy, Suspense, useEffect, useReducer, useState } from 'react'
import { AREAS, DAYS, SCENARIOS, type ScenarioName, shopById, SHOPS } from './demo/data'
import type { Language } from './demo/speech'
import { formatDay, initialState, reducer } from './demo/store'
import { Soundbox } from './soundbox/Soundbox'

const LenderConsole = lazy(() => import('./lender/LenderConsole'))

type View = 'soundbox' | 'lender'
const viewFromUrl = (): View => (window.location.hash === '#lender' ? 'lender' : 'soundbox')

export function App() {
  const [state, dispatch] = useReducer(reducer, initialState)
  const [view, setView] = useState<View>(viewFromUrl)
  const [language, setLanguage] = useState<Language>('en')
  const [run, setRun] = useState(0)

  useEffect(() => {
    const update = () => setView(viewFromUrl())
    window.addEventListener('hashchange', update)
    // Browsers load voices in the background; asking early has them ready.
    window.speechSynthesis?.getVoices()
    return () => window.removeEventListener('hashchange', update)
  }, [])

  const waiting = Object.values(state.cases).filter((c) => c.status === 'awaiting_lender').length
  const firstDay = Math.max(0, ...state.audit.map((entry) => entry.day))

  return (
    <>
      <p className="notice">
        Prototype. All merchant, loan and payment data is synthetic. Not affiliated with Paytm or
        any lender. This demo runs in your browser and saves nothing.
      </p>
      <header className="top">
        <div>
          <h1>Galla Kavach</h1>
          <p>Relief before default</p>
        </div>
        <nav aria-label="Views">
          <a href="#soundbox" aria-current={view === 'soundbox' ? 'page' : undefined}>
            Merchant soundbox
          </a>
          <a href="#lender" aria-current={view === 'lender' ? 'page' : undefined}>
            Lender console{waiting > 0 && ` (${waiting} waiting)`}
          </a>
        </nav>
      </header>

      <section className="controls" aria-label="Demo controls">
        <div className="scenarios" role="group" aria-label="Scenarios">
          {(Object.keys(SCENARIOS) as ScenarioName[]).map((name) => (
            <button
              key={name}
              className={name === 'flood' ? 'primary' : undefined}
              onClick={() => {
                dispatch({ type: 'scenario', name })
                setRun(run + 1)
              }}
            >
              {SCENARIOS[name].label}
            </button>
          ))}
        </div>
        <div className="day-control">
          <button
            aria-label="Previous day"
            disabled={state.day <= firstDay}
            onClick={() => dispatch({ type: 'day', day: state.day - 1 })}
          >
            ‹
          </button>
          <output>{formatDay(state.day)}</output>
          <button
            aria-label="Next day"
            disabled={state.day >= DAYS.length - 1}
            onClick={() => dispatch({ type: 'day', day: state.day + 1 })}
          >
            ›
          </button>
        </div>
        <label>
          Shop{' '}
          <select
            value={state.shopId}
            onChange={(event) => dispatch({ type: 'shop', shopId: event.target.value })}
          >
            {Object.entries(AREAS).map(([pincode, area]) => (
              <optgroup key={pincode} label={area.name}>
                {SHOPS.filter((shop) => shop.pincode === pincode).map((shop) => (
                  <option key={shop.id} value={shop.id}>
                    {shop.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
      </section>

      <main>
        {view === 'soundbox' ? (
          <Soundbox
            key={`${run}-${state.shopId}-${state.day}`}
            shop={shopById(state.shopId)}
            day={state.day}
            relief={state.cases[state.shopId]}
            language={language}
            onLanguage={setLanguage}
            dispatch={dispatch}
          />
        ) : (
          <Suspense fallback={<p>Loading the console…</p>}>
            <LenderConsole state={state} dispatch={dispatch} />
          </Suspense>
        )}
      </main>
    </>
  )
}
