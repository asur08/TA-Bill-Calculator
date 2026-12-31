/** Is this the very same claim? Field order and the checker's decisions do not matter. (For LTC and medical claims.) */
function canonical(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonical).join(',')}]`
  if (v !== null && typeof v === 'object') {
    const o = v as Record<string, unknown>
    return `{${Object.keys(o).sort().filter((k) => o[k] !== undefined).map((k) => `${JSON.stringify(k)}:${canonical(o[k])}`).join(',')}}`
  }
  return JSON.stringify(v)
}

export function sameContent<C extends { decisions: unknown }>(a: C, b: C): boolean {
  return canonical({ ...a, decisions: {} }) === canonical({ ...b, decisions: {} })
}
