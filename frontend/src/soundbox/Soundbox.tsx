import { type Dispatch, useEffect, useState } from 'react'
import { AREAS, type Shop } from '../demo/data'
import { assess, deductionOn, offersFor } from '../demo/engine'
import { DEMO_PIN_HINT, isCorrectPin } from '../demo/pin'
import { type Language, offerScript, rupees, speak, stopSpeaking } from '../demo/speech'
import type { Action, ReliefCase } from '../demo/store'
import { TEXT } from './text'

type Step = 'offer' | 'pin' | 'declined'
const MAX_PIN_TRIES = 3
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'clear', '0', 'back']

interface Props {
  shop: Shop
  day: number
  relief: ReliefCase | undefined
  language: Language
  onLanguage: (language: Language) => void
  dispatch: Dispatch<Action>
}

export function Soundbox({ shop, day, relief, language, onLanguage, dispatch }: Props) {
  const [step, setStep] = useState<Step>('offer')
  const [choice, setChoice] = useState(0)
  const [pin, setPin] = useState('')
  const [wrongTries, setWrongTries] = useState(0)
  const [checking, setChecking] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [voiceProblem, setVoiceProblem] = useState<string | null>(null)

  useEffect(() => stopSpeaking, [])

  const t = TEXT[language]
  const evidence = assess(shop, day)
  const offers = offersFor(shop, evidence)
  const offer = offers[choice]

  function say(text: string) {
    const result = speak(text, language, () => setSpeaking(false))
    setSpeaking(result === 'speaking')
    setVoiceProblem(result === 'speaking' ? null : t[result])
  }

  function quiet() {
    stopSpeaking()
    setSpeaking(false)
  }

  async function pressKey(key: string) {
    if (checking) return
    if (key === 'clear') return setPin('')
    if (key === 'back') return setPin(pin.slice(0, -1))
    const next = pin + key
    setPin(next)
    if (next.length < 4 || !offer) return
    setChecking(true)
    const correct = await isCorrectPin(next)
    setChecking(false)
    setPin('')
    if (correct) {
      dispatch({ type: 'consent', shopId: shop.id, kind: offer.kind })
    } else {
      setWrongTries(wrongTries + 1)
      dispatch({ type: 'wrong_pin', shopId: shop.id })
    }
  }

  function screen() {
    if (relief) {
      const { status, offer: agreed, decidedDay } = relief
      const today = decidedDay === null ? null : deductionOn(agreed, decidedDay, day)
      return (
        <>
          <h3>{t[status]}</h3>
          <p>{t[`${status}_detail`]}</p>
          {status === 'approved' && today !== null && (
            <p className="big-number">
              {rupees(today)} <small>{t.deductionToday}</small>
            </p>
          )}
        </>
      )
    }
    if (!offer) {
      const { actual } = evidence
      return (
        <>
          <h3>{actual === null ? t.closed : t.allNormal}</h3>
          {actual !== null && (
            <p className="big-number">
              {rupees(actual)} <small>{t.salesToday}</small>
            </p>
          )}
        </>
      )
    }
    if (step === 'declined') {
      return (
        <>
          <h3>{t.declined}</h3>
          <p>{t.declinedDetail}</p>
        </>
      )
    }
    if (step === 'pin') {
      if (wrongTries >= MAX_PIN_TRIES) {
        return (
          <>
            <h3>{t.locked}</h3>
            <p>{t.lockedDetail}</p>
          </>
        )
      }
      return (
        <>
          <h3>{t.enterPin}</h3>
          <p className="pin-dots" aria-label={`${pin.length} / 4`}>
            {[0, 1, 2, 3].map((index) => (
              <span key={index} className={index < pin.length ? 'filled' : ''} />
            ))}
          </p>
          <p role="alert">{wrongTries > 0 && t.wrongPin(MAX_PIN_TRIES - wrongTries)}</p>
        </>
      )
    }
    return (
      <>
        <p className="option-count">{t.option(choice + 1, offers.length)}</p>
        <h3>{t[offer.kind]}</h3>
        <p className="big-number">
          {offer.kind === 'top_up' ? (
            <>
              {rupees(offer.topUp)} <small>{t.extraMoney}</small>
            </>
          ) : (
            <>
              <s>{rupees(offer.normalDeduction)}</s> {rupees(offer.lowestDeduction)}{' '}
              <small>{t.forDays(offer.reliefDays)}</small>
            </>
          )}
        </p>
        <dl className="cost">
          <div>
            <dt>{t.penalty}</dt>
            <dd>{rupees(0)}</dd>
          </div>
          <div>
            <dt>{t.extraInterest}</dt>
            <dd>{rupees(offer.extraInterest)}</dd>
          </div>
          <div>
            <dt>{t.loanEnds}</dt>
            <dd>{t.daysLater(offer.extraDays)}</dd>
          </div>
        </dl>
      </>
    )
  }

  const canChoose = !relief && offer && step === 'offer'
  const showPad = !relief && offer && step === 'pin' && wrongTries < MAX_PIN_TRIES

  return (
    <div className="soundbox-layout">
      <section className="device" aria-label="Soundbox simulator" lang={language}>
        <div className={speaking ? 'grille speaking' : 'grille'} aria-hidden="true" />
        <div className="screen" aria-live="polite">
          {screen()}
        </div>
        {canChoose && (
          <div className="device-buttons">
            <button
              className="primary"
              onClick={() => {
                quiet()
                setStep('pin')
              }}
            >
              {t.agree}
            </button>
            <button
              onClick={() => (speaking ? quiet() : say(offerScript(evidence, offer, language)))}
            >
              {speaking ? t.stop : t.listen}
            </button>
            {offers.length > 1 && (
              <button
                onClick={() => {
                  quiet()
                  setChoice((choice + 1) % offers.length)
                }}
              >
                {t.nextOption}
              </button>
            )}
            <button
              onClick={() => {
                quiet()
                setStep('declined')
                dispatch({ type: 'declined', shopId: shop.id })
              }}
            >
              {t.decline}
            </button>
          </div>
        )}
        {showPad && (
          <>
            <div className="pin-pad">
              {KEYS.map((key) => (
                <button key={key} disabled={checking} onClick={() => void pressKey(key)}>
                  {key === 'clear' ? t.clear : key === 'back' ? '⌫' : key}
                  {key === 'back' && <span className="visually-hidden">{t.deleteDigit}</span>}
                </button>
              ))}
            </div>
            <button className="text-button" onClick={() => setStep('offer')}>
              {t.goBack}
            </button>
          </>
        )}
        {!relief && offer && step === 'declined' && (
          <button className="text-button" onClick={() => setStep('offer')}>
            {t.seeAgain}
          </button>
        )}
      </section>

      <section className="beside-device">
        <h2>{shop.name}</h2>
        <p>
          {AREAS[shop.pincode]?.name}, PIN code {shop.pincode}
        </p>
        <div className="segmented" role="group" aria-label="Soundbox language">
          {(['en', 'hi'] as const).map((code) => (
            <button
              key={code}
              lang={code}
              aria-pressed={language === code}
              onClick={() => {
                quiet()
                setVoiceProblem(null)
                onLanguage(code)
              }}
            >
              {code === 'en' ? 'English' : 'हिन्दी'}
            </button>
          ))}
        </div>
        {voiceProblem && <p role="alert">{voiceProblem}</p>}

        {canChoose && (
          <>
            <h3>What the soundbox says</h3>
            <blockquote lang={language}>{offerScript(evidence, offer, language)}</blockquote>
          </>
        )}
        {showPad && (
          <p>
            Demo PIN: <strong>{DEMO_PIN_HINT}</strong>
          </p>
        )}
        <h3>{relief ? 'Why relief was offered' : 'What the check found'}</h3>
        <ul>
          {(relief?.evidence ?? evidence).reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
        {!relief && evidence.verdict === 'single_shop' && (
          <p>Only this shop is down, so the offer is smaller and capped.</p>
        )}
      </section>
    </div>
  )
}
