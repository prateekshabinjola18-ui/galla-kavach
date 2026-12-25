import { useEffect, useState } from 'react'

type ServerState = 'checking' | 'connected' | 'unavailable'

const STATUS_TEXT: Record<ServerState, string> = {
  checking: 'Checking the server…',
  connected: 'Server and database are running.',
  unavailable: 'Cannot reach the server or its database.',
}

export function App() {
  const [server, setServer] = useState<ServerState>('checking')

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/health', { signal: controller.signal })
      .then((response) => setServer(response.ok ? 'connected' : 'unavailable'))
      .catch(() => {
        if (!controller.signal.aborted) setServer('unavailable')
      })
    return () => controller.abort()
  }, [])

  return (
    <main>
      <h1>Galla Kavach</h1>
      <p>Relief before default.</p>
      <p role="status">{STATUS_TEXT[server]}</p>
      <footer>
        Prototype. All merchant, loan and payment data is synthetic. Not affiliated with Paytm or
        any lender.
      </footer>
    </main>
  )
}
