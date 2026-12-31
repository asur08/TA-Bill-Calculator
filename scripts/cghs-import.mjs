#!/usr/bin/env node
/**
 * Load the official CGHS rate list into the app.
 *   node scripts/cghs-import.mjs <list.xlsx|list.csv> <version> <source> <effectiveFrom YYYY-MM-DD>
 * The first sheet needs the columns: code, name, group, rate (rupees), wardAdjust (Y/N), packageDays (blank if none).
 * The list is checked with the app's own checker; src/rules/medical/data/cghs-rates.json is written only if it passes.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createServer } from 'vite'
import * as XLSX from 'xlsx'

const [input, version, source, effectiveFrom] = process.argv.slice(2)
if (!input || !version || !source || !effectiveFrom) {
  console.error('Usage: node scripts/cghs-import.mjs <list.xlsx|list.csv> <version> <source> <effectiveFrom YYYY-MM-DD>')
  process.exit(2)
}
const wb = XLSX.read(readFileSync(input), { type: 'buffer' })
const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' })
const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' })
try {
  const { rowsToRateBook } = await server.ssrLoadModule('/src/rules/medical/rateBook.ts')
  const { importReport } = await server.ssrLoadModule('/src/rules/medical/rateBookImport.ts')
  const r = rowsToRateBook(rows, { version, source, effectiveFrom })
  console.log(importReport(r))
  if (r.ok) {
    writeFileSync(resolve('src/rules/medical/data/cghs-rates.json'), JSON.stringify(r.book, null, 1) + '\n')
    console.log('Saved src/rules/medical/data/cghs-rates.json. Run npm test, then commit it.')
  } else {
    process.exitCode = 1
  }
} finally {
  await server.close()
}
