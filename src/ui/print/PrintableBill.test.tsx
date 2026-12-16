import { render, screen } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import { PrintableBill } from './PrintableBill'
import { calculateClaim, DEFAULT_SETTINGS, ENGINE_VERSION, RATES_VERSION, type Claim } from '../../rules'
import { level5AirClaim, test1Claim } from '../../rules/fixtures'

const bill = (c: Claim, qrText: string | null = 'TAB1:abc', fileName = 'TA-E1001-2026-01-18.tabill') =>
  render(<PrintableBill claim={c} result={calculateClaim(c, DEFAULT_SETTINGS)} qrText={qrText} fileName={fileName} />)

describe('PrintableBill', () => {
  test('is the one element used for paper', () => {
    const { container } = bill(test1Claim())
    expect(container.querySelector('.printable-bill')).not.toBeNull()
  })

  test('with a QR text it shows the QR image', () => {
    bill(test1Claim())
    const img = screen.getByAltText('Claim QR code') as HTMLImageElement
    expect(img.src.startsWith('data:image/svg+xml')).toBe(true)
  })

  test('with no QR text it tells the reader to submit the file, by name', () => {
    bill(test1Claim(), null)
    expect(screen.queryByAltText('Claim QR code')).toBeNull()
    expect(screen.getByText(/Claim too large for a QR code/)).toHaveTextContent('TA-E1001-2026-01-18.tabill')
  })

  test('always carries the OM para 4 footnote', () => {
    bill(test1Claim())
    expect(screen.getByText(/OM para 4/)).toHaveTextContent('This calculator does not apply that protection; checker to confirm if relevant.')
    bill(test1Claim(), null)
    expect(screen.getAllByText(/OM para 4/)).toHaveLength(2)
  })

  test('shows the officer, the claim ID and the versions used', () => {
    bill(test1Claim())
    expect(screen.getByText('Test Officer')).toBeInTheDocument()
    expect(screen.getByText('TA-TEST-0001')).toBeInTheDocument()
    expect(screen.getByText(new RegExp(`Calculation ${ENGINE_VERSION.replace(/\./g, '\\.')}`))).toBeInTheDocument()
    expect(screen.getByText(new RegExp(RATES_VERSION))).toBeInTheDocument()
  })

  test('lists the journeys and every line with its reason and rule', () => {
    bill(test1Claim())
    expect(screen.getAllByText(/Kochi to Bengaluru/).length).toBeGreaterThan(0)
    expect(screen.getByText('Rs 5,118.75')).toBeInTheDocument()
    expect(screen.getByText('Rs 5,119.00')).toBeInTheDocument()
    expect(screen.getAllByText(/Food slab — DoE OM 19030\/1\/2017-E\.IV dt 13\.07\.2017, para 2 E\(iv\), E\(v\)/).length).toBe(3)
  })

  test('Level 5 flying: both figures and Provisional', () => {
    bill(level5AirClaim())
    expect(screen.getAllByText(/Rs 6,000\.00/).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Rs 2,500\.00/).length).toBeGreaterThan(0)
    expect(screen.getByText(/Provisional — 1 decision pending/)).toBeInTheDocument()
  })

  test('has places to sign and the documents to attach', () => {
    bill(test1Claim())
    for (const who of ['Signature of the officer', 'Checked by', 'Sanctioning authority']) {
      expect(screen.getByText(who)).toBeInTheDocument()
    }
    expect(screen.getByText(/Hotel self-certificate/)).toBeInTheDocument()
  })
})
