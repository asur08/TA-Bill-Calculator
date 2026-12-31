/**
 * Turns the CGHS CSV files in data/cghs-raw/ into src/data/cghs-rates.json.
 *   node scripts/import-cghs.ts                 (rate list effective from 2025-10-13)
 *   node scripts/import-cghs.ts --from 2027-01-01   (a newer list; older lists are kept for older claims)
 * Tier, facility and ward are read from the columns of each file, never from its name.
 * Nothing is written if any file has a problem.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { buildRateList, mergeLists } from './cghs/parseCghs.ts'
import { completeTiers, type RateBook } from '../src/rules/medical/cghsTypes.ts'

const RAW = 'data/cghs-raw'
const OUT = 'src/data/cghs-rates.json'
const at = process.argv.indexOf('--from')
const effectiveFrom = at > 0 ? process.argv[at + 1] : '2025-10-13'
if (!/^\d{4}-\d{2}-\d{2}$/.test(effectiveFrom ?? '')) {
  console.error('The --from date must look like 2025-10-13.')
  process.exit(2)
}
const names = readdirSync(RAW).filter((f) => f.toLowerCase().endsWith('.csv')).sort()
if (names.length === 0) {
  console.error(`No CSV files in ${RAW}.`)
  process.exit(1)
}
const result = buildRateList(names.map((name) => ({ name, text: readFileSync(join(RAW, name), 'utf8') })), effectiveFrom)
if (!result.ok) {
  console.error(`Import FAILED. Nothing was written. ${result.errors.length} problem(s):`)
  for (const e of result.errors.slice(0, 50)) console.error(`  - ${e}`)
  if (result.errors.length > 50) console.error(`  … and ${result.errors.length - 50} more`)
  process.exit(1)
}
const old: RateBook = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : { lists: [] }
writeFileSync(OUT, JSON.stringify(mergeLists(old, result.list)) + '\n')
console.log(`Read ${names.length} files. Rate list effective from ${effectiveFrom}: ${Object.keys(result.list.codes).length} codes.`)
for (const line of result.summary) console.log(`  ${line}`)
const tiers = completeTiers(result.list)
console.log(`Tiers with every hospital type and ward (offered to officers): ${tiers.length ? tiers.map((t) => `Tier ${t}`).join(', ') : 'none'}`)
console.log(`Wrote ${OUT}. Run npm test, then commit it.`)
