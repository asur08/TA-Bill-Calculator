/**
 * The register of passed LTC or medical bills, in this browser (IndexedDB), one database per kind of claim.
 * The TA register (register.ts, database 'ta-bill-register') is separate and is not touched.
 */
import { openDB, type IDBPDatabase } from 'idb'
import type { LocalDateTime } from '../rules/datetime'

export interface KindEntryBase { claimId: string; passedAt: LocalDateTime }

export interface KindStore<E extends KindEntryBase> {
  add(e: E): Promise<void>
  /** Newest first. */
  list(): Promise<E[]>
  get(claimId: string): Promise<E | undefined>
  close(): void
}

const STORE = 'bills'

export function openKindStore<E extends KindEntryBase>(dbName: string, upgrade: (e: E) => E = (e) => e): KindStore<E> {
  let opened: Promise<IDBPDatabase> | undefined
  const db = () => (opened ??= openDB(dbName, 1, { upgrade(d) { d.createObjectStore(STORE, { keyPath: 'claimId' }) } }))
  return {
    async add(e) {
      try {
        await (await db()).add(STORE, e)
      } catch (err) {
        if (err instanceof DOMException && err.name === 'ConstraintError') throw new Error(`Claim ${e.claimId} is already in the register`)
        throw err
      }
    },
    async list() {
      const all = ((await (await db()).getAll(STORE)) as E[]).map(upgrade)
      return all.sort((a, b) => (a.passedAt === b.passedAt ? (a.claimId < b.claimId ? -1 : 1) : a.passedAt < b.passedAt ? 1 : -1))
    },
    async get(claimId) {
      const e = (await (await db()).get(STORE, claimId)) as E | undefined
      return e && upgrade(e)
    },
    close() {
      void opened?.then((d) => d.close())
      opened = undefined
    },
  }
}
