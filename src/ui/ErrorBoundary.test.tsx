import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { ErrorBoundary } from './ErrorBoundary'

function Boom(): never {
  throw new Error('something odd')
}

afterEach(() => vi.restoreAllMocks())

describe('ErrorBoundary', () => {
  test('shows its children when all is well', () => {
    render(<ErrorBoundary onReset={() => {}}><p>fine</p></ErrorBoundary>)
    expect(screen.getByText('fine')).toBeInTheDocument()
  })

  test('a screen that breaks is replaced by a plain message instead of a blank page', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    render(<ErrorBoundary onReset={() => {}}><Boom /></ErrorBoundary>)
    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong')
    expect(screen.queryByText('fine')).toBeNull()
  })

  test('the saved draft can be cleared from there, so a bad draft cannot lock the officer out', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    localStorage.setItem('ta.draft', '{"half":"typed"}')
    localStorage.setItem('ta.settings', '{"roundTotal":false}')
    const onReset = vi.fn()
    render(<ErrorBoundary onReset={onReset}><Boom /></ErrorBoundary>)
    await userEvent.click(screen.getByRole('button', { name: 'Clear the saved draft and start again' }))
    expect(localStorage.getItem('ta.draft')).toBeNull()
    expect(localStorage.getItem('ta.settings')).not.toBeNull()
    expect(onReset).toHaveBeenCalledTimes(1)
  })
})
