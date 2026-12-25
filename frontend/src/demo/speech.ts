import type { Evidence, Offer } from './engine'

export type Language = 'en' | 'hi'

export const rupees = (value: number) => `₹${Math.round(value).toLocaleString('en-IN')}`

function situation(evidence: Evidence, language: Language): string {
  const drop = Math.round((evidence.drop ?? 0) * 100)
  if (language === 'hi') {
    return evidence.verdict === 'area_event'
      ? `आपकी बिक्री सामान्य से ${drop}% कम है। आसपास की ${evidence.peersCompared} में से ${evidence.peersDown} दुकानों पर भी असर है।`
      : `आपकी बिक्री सामान्य से ${drop}% कम है। आसपास की ज़्यादातर दुकानें सामान्य हैं।`
  }
  return evidence.verdict === 'area_event'
    ? `Your sales are ${drop}% below normal. ${evidence.peersDown} of ${evidence.peersCompared} similar shops nearby are down too.`
    : `Your sales are ${drop}% below normal. Most similar shops nearby are doing normal business.`
}

function terms(offer: Offer, language: Language): string {
  const low = rupees(offer.lowestDeduction)
  const normal = rupees(offer.normalDeduction)
  const cost = rupees(offer.extraInterest)
  if (language === 'hi') {
    const main = {
      step_down: `आपकी रोज़ की कटौती ${offer.reliefDays} दिन के लिए ${normal} से घटकर ${low} हो सकती है।`,
      pause: `आपकी रोज़ की ${normal} की कटौती ${offer.reliefDays} दिन के लिए रुक सकती है।`,
      top_up: `आपको सामान के लिए ${rupees(offer.topUp)} और मिल सकते हैं। रोज़ की कटौती ${normal} ही रहेगी।`,
    }[offer.kind]
    return `${main} कोई जुर्माना नहीं है। कुल ${cost} ब्याज ज़्यादा लगेगा और लोन ${offer.extraDays} दिन बाद खत्म होगा।`
  }
  const main = {
    step_down: `Your daily deduction can drop from ${normal} to ${low} for ${offer.reliefDays} days.`,
    pause: `Your daily deduction of ${normal} can stop for ${offer.reliefDays} days.`,
    top_up: `You can get ${rupees(offer.topUp)} more for stock. Your daily deduction stays ${normal}.`,
  }[offer.kind]
  return `${main} There is no penalty. You pay ${cost} more interest in total, and the loan ends ${offer.extraDays} days later.`
}

export function offerScript(evidence: Evidence, offer: Offer, language: Language): string {
  return `${situation(evidence, language)} ${terms(offer, language)}`
}

const LOCALE: Record<Language, string> = { en: 'en-IN', hi: 'hi-IN' }

export type SpeechResult = 'speaking' | 'unsupported' | 'no_voice'

export function speak(text: string, language: Language, onDone: () => void): SpeechResult {
  if (!('speechSynthesis' in window)) return 'unsupported'
  const voices = window.speechSynthesis.getVoices()
  const voice =
    voices.find((candidate) => candidate.lang.replace('_', '-') === LOCALE[language]) ??
    voices.find((candidate) => candidate.lang.startsWith(language))
  if (!voice) return 'no_voice'
  window.speechSynthesis.cancel()
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = LOCALE[language]
  utterance.voice = voice
  utterance.rate = 0.95
  utterance.onend = onDone
  utterance.onerror = onDone
  window.speechSynthesis.speak(utterance)
  return 'speaking'
}

export function stopSpeaking() {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel()
}
