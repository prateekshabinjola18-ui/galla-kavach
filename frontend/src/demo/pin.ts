/** Demo PINs are stored only as salted PBKDF2 hashes. The backend will take this over. */
const SALT = 'galla-kavach-demo'
const DEMO_PIN_HASH = '7b442fbfc5fbd0570f2adf8148bed67aaba84523fe50540487cb5eaddaf604f4'
export const DEMO_PIN_HINT = '2580'

export async function hashPin(pin: string): Promise<string> {
  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', encoder.encode(pin), 'PBKDF2', false, [
    'deriveBits',
  ])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: encoder.encode(SALT), iterations: 200_000 },
    key,
    256,
  )
  return Array.from(new Uint8Array(bits), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

export async function isCorrectPin(pin: string): Promise<boolean> {
  return (await hashPin(pin)) === DEMO_PIN_HASH
}
