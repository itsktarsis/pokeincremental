import ALL from './dex'
export const R = [
  { name: 'Común', color: '#4b69ff', odds: 70, bonus: 0.02 },
  { name: 'Raro', color: '#8847ff', odds: 22, bonus: 0.05 },
  { name: 'Épico', color: '#d32ce6', odds: 7, bonus: 0.15 },
  { name: 'Legendario', color: '#ffc21a', odds: 1, bonus: 0.6 },
]
export const DEX = ALL
export const sprite = (id: number, shiny?: boolean) => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${shiny ? 'shiny/' : ''}${id}.png`
export const GENS = [
  ['Ruta 1', 15, 0.5], ['Bosque Verde', 120, 4], ['Cueva Oscura', 1300, 30],
  ['Central Eléctrica', 15000, 220], ['Islas Espuma', 200000, 1600], ['Liga Añil', 3000000, 12000],
] as const
export type Save = {
  candies: number; balls: number; total: number; gens: number[]; factory: number
  dex: Record<number, { n: number; s: number }>; boxes: number; pity: number; medals: number; goal: number; last: number
}
export const fresh = (): Save => ({ candies: 0, balls: 15, total: 0, gens: GENS.map(() => 0), factory: 0, dex: {}, boxes: 0, pity: 0, medals: 0, goal: 0, last: Date.now() })
export const level = (n: number) => Math.floor(Math.sqrt(n))
export const mult = (s: Save) => (1 + DEX.reduce((a, p) => { const d = s.dex[p.id]; return d ? a + R[p.r].bonus * level(d.n) * (d.s ? 3 : 1) : a }, 0)) * (1 + s.medals * 0.25)
export const cps = (s: Save) => GENS.reduce((a, g, i) => a + g[2] * s.gens[i] * 2 ** Math.floor(s.gens[i] / 25), 0) * mult(s)
export const price = (base: number, n: number) => Math.ceil(base * 1.15 ** n)
export const gain = (s: Save, v: number): Save => ({ ...s, candies: s.candies + v, total: s.total + v })
export const fmt = (n: number) => Intl.NumberFormat('es', { notation: n >= 1e5 ? 'compact' : 'standard', maximumFractionDigits: 1 }).format(Math.floor(n))
export type Drop = { id: number; name: string; r: number; shiny: boolean }
export function roll(pity: number, mythic: boolean): Drop {
  let x = Math.random() * 100, r = 0
  const odds = mythic ? [0, 70, 25, 5] : R.map(q => q.odds)
  while (r < 3 && x >= odds[r]) x -= odds[r++]
  if (pity >= 59) r = 3
  const pool = DEX.filter(p => p.r === r)
  return { ...pool[Math.floor(Math.random() * pool.length)], shiny: Math.random() < 0.01 }
}
export function load(): Save {
  try {
    const v2 = localStorage.getItem('poke_v2')
    if (v2) return { ...fresh(), ...JSON.parse(v2) }
    const old = JSON.parse(localStorage.getItem('pokeincremental_gacha_save') || 'null')
    if (!old) return fresh()
    const s = { ...fresh(), candies: old.candies || 0, total: old.candies || 0, balls: old.pokeballs || 0 }
    for (const p of old.pokemonList || []) { const d = DEX.find(q => q.name === p.name); if (d) s.dex[d.id] = { n: (s.dex[d.id]?.n || 0) + 1, s: 0 } }
    return s
  } catch { return fresh() }
}
let ac: AudioContext | undefined
export function beep(f: number, d = 0.06) {
  try {
    ac ??= new AudioContext()
    const o = ac.createOscillator(), g = ac.createGain()
    o.frequency.value = f; o.type = 'triangle'
    g.gain.setValueAtTime(0.08, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + d)
    o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + d)
  } catch { /* sin audio */ }
}
