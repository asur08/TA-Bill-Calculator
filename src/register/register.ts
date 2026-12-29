/** The register of passed bills, kept in this browser (IndexedDB). Nothing leaves the computer. */
import { openDB, type IDBPDatabase } from 'idb'
import { migrateClaim } from '../codec/codec'
import type { Claim } from '../rules'
import type { RegisterEntry } from './entry'

/** Entries passed with an older claim format are upgraded as they are read (the stored data is left as it was). */
const upgrade = (e: RegisterEntry): RegisterEntry => ({ ...e, claim: (migrateClaim(e.claim) as Claim | null) ?? e.claim })

export interface Register {
  add(entry: RegisterEntry): Promise<void>
  /** Newest first. */
  list(): Promise<RegisterEntry[]>
  get(claimId: string): Promise<RegisterEntry | undefined>
  close(): void
}

const STORE = 'bills'

export function openRegister(dbName = 'ta-bill-register'): Register {
  let opened: Promise<IDBPDatabase> | undefined
  const db = () =>
    (opened ??= openDB(dbName, 1, {
      upgrade(d) {
        const store = d.createObjectStore(STORE, { keyPath: 'claimId' })
        store.createIndex('employeeId', 'employeeId')
      },
    }))

  return {
    async add(entry) {
      try {
        await (await db()).add(STORE, entry)
      } catch (e) {
        if (e instanceof DOMException && e.name === 'ConstraintError') {
          throw new Error(`Claim ${entry.claimId} is already in the register`)
        }
        throw e
      }
    },
    async list() {
      const all = ((await (await db()).getAll(STORE)) as RegisterEntry[]).map(upgrade)
      return all.sort((a, b) => (a.passedAt === b.passedAt ? (a.claimId < b.claimId ? -1 : 1) : a.passedAt < b.passedAt ? 1 : -1))
    },
    async get(claimId) {
      const e = (await (await db()).get(STORE, claimId)) as RegisterEntry | undefined
      return e && upgrade(e)
    },
    close() {
      void opened?.then((d) => d.close())
      opened = undefined
    },
  }
}
