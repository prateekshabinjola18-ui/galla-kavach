import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { App } from './App'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

test('says the data is synthetic and claims no affiliation', () => {
  vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})))
  render(<App />)
  expect(screen.getByText(/data is synthetic\. Not affiliated with Paytm/)).toBeTruthy()
})

test('reports a running server', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 200 })))
  render(<App />)
  expect(await screen.findByText('Server and database are running.')).toBeTruthy()
})

test.each([
  ['an error response', () => Promise.resolve(new Response('{}', { status: 503 }))],
  ['a network failure', () => Promise.reject(new TypeError('failed'))],
])('does not claim success after %s', async (_name, reply) => {
  vi.stubGlobal('fetch', vi.fn(reply))
  render(<App />)
  expect(await screen.findByText('Cannot reach the server or its database.')).toBeTruthy()
})
