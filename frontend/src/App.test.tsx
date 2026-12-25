import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { App } from './App'

beforeEach(() => {
  window.location.hash = ''
})
afterEach(cleanup)

const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))

async function enterPin(pin: string) {
  for (const digit of pin) press(digit)
  await waitFor(() => expect(screen.queryByLabelText('4 / 4')).toBeNull())
}

function openLender() {
  window.location.hash = '#lender'
  fireEvent(window, new HashChangeEvent('hashchange'))
}

test('says the data is synthetic and claims no affiliation', () => {
  render(<App />)
  expect(screen.getByText(/data is synthetic\. Not affiliated with Paytm/)).toBeTruthy()
})

test('a normal day shows no offer', () => {
  render(<App />)
  expect(screen.getByText('Business as usual')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Agree' })).toBeNull()
})

test('flood story: offer, consent with PIN, lender approval', async () => {
  render(<App />)
  press('Trigger flood')
  expect(screen.getByText('Option 1 of 3')).toBeTruthy()
  press('Agree')
  await enterPin('2580')
  expect(await screen.findByText('Sent to the lender')).toBeTruthy()

  openLender()
  fireEvent.click(await screen.findByRole('button', { name: 'Approve relief' }, { timeout: 15000 }))
  expect(screen.getByText('✓ Approved')).toBeTruthy()
  expect(screen.getByText('Approved; relief starts the next day')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Approve relief' })).toBeNull()
}, 30000)

test('three wrong PINs lock the offer without changing the loan', async () => {
  render(<App />)
  press('Trigger flood')
  press('Agree')
  for (let attempt = 0; attempt < 3; attempt++) await enterPin('1111')
  expect(await screen.findByText('Too many wrong tries')).toBeTruthy()
  expect(screen.queryByText('Sent to the lender')).toBeNull()
})

test('one shop alone gets one capped offer, also in Hindi', () => {
  render(<App />)
  press('One shop alone')
  expect(screen.getByText('Option 1 of 1')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Next option' })).toBeNull()
  press('हिन्दी')
  expect(screen.getByRole('button', { name: 'मंज़ूर है' })).toBeTruthy()
})

test('tells the merchant when the browser cannot speak', () => {
  render(<App />)
  press('Trigger flood')
  press('Listen')
  expect(screen.getByRole('alert').textContent).toMatch(/cannot speak/)
})
