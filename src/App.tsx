import { useState, useEffect } from 'react'
import confetti from 'canvas-confetti'
import { R, DEX, sprite, fmt, beep } from './game'

// [id de tipo en PokeAPI, nombre, color], en orden de desbloqueo
const BOXES = ([[1,'Normal','#a8a77a'],[7,'Bicho','#a8b820'],[11,'Agua','#6890f0'],[12,'Planta','#78c850'],[10,'Fuego','#f08030'],[4,'Veneno','#a040a0'],[5,'Tierra','#e0c068'],[6,'Roca','#b8a038'],[3,'Volador','#a890f0'],[13,'Eléctrico','#f8d030'],[2,'Lucha','#c03028'],[15,'Hielo','#98d8d8'],[14,'Psíquico','#f85888'],[18,'Hada','#ee99ac'],[9,'Acero','#b8b8d0'],[17,'Siniestro','#705848'],[8,'Fantasma','#705898'],[16,'Dragón','#7038f8']] as [number, string, string][])
  .map(([type, name, c], i) => { const cost = Math.round(5 * 1.6 ** i); return { name, c, icon: [133, 10, 7, 1, 4, 109, 50, 74, 16, 25, 66, 131, 150, 35, 208, 197, 94, 149][i], cost, unlock: i ? cost * 6 : 0, pools: [0, 1, 2, 3].map(r => DEX.filter(p => p.r === r && p.t.includes(type))) } })
const UPS = [
  { name: 'Aguja extra', desc: 'Un premio más por tirada', base: 500, g: 8, max: 2 },
  { name: 'Aguja dorada', desc: 'La aguja central paga doble', base: 5000, g: 1, max: 1 },
  { name: 'Imán shiny', desc: '+0,5% de shiny', base: 200, g: 2, max: 10 },
  { name: 'Regateo', desc: 'Vendes x1,15 más caro', base: 100, g: 1.5, max: 40 },
  { name: 'Apertura en masa', desc: 'Nv 1: todas las de un tipo. Nv 2: todas', base: 1500, g: 17, max: 2 },
  { name: 'Brazo mecánico', desc: 'Abre las cajas solo', base: 2000, g: 3, max: 5 },
  { name: 'Trébol', desc: 'Menos pérdidas y más premios gordos', base: 25, g: 1.4, max: 30 },
]
const REGIONS: [string, number, number][] = [['Kanto', 1, 151], ['Johto', 152, 251], ['Hoenn', 252, 386], ['Sinnoh', 387, 493], ['Teselia', 494, 649], ['Kalos', 650, 721], ['Alola', 722, 809], ['Galar', 810, 905], ['Paldea', 906, 1025]]
const DEBT = 1000000
const BOSS = 'Don Ramiro'
type S = { money: number; peak: number; stock: { id: number; t: number }[]; next: number; opened: number[]; ups: number[]; dex: Record<number, number>; shiny: number[]; flags: string[]; won: boolean; streak: number }
type Prize = { v: number; r: number; id: number; shiny: boolean; lv: number; steps: [string, number][] }
const start: S = { money: 0, peak: 0, stock: [], next: 0, opened: BOXES.map(() => 0), ups: UPS.map(() => 0), dex: {}, shiny: [], flags: [], won: false, streak: 0 }
const level = (n: number) => Math.min(10, 1 + Math.floor(Math.sqrt(n / 4)))
const monLv = (n: number) => 1 + Math.floor(Math.sqrt(Math.max(0, n - 1)))
const load = (): S => {
  try {
    const now = localStorage.getItem('poke_v8')
    if (now) return { ...start, ...JSON.parse(now) }
    const old = { ...start, ...JSON.parse(localStorage.getItem('poke_v7') || '{}') }
    return { ...old, ups: old.ups.map((n: number, i: number) => (i === 4 ? 0 : n)) }
  } catch { return start }
}
const streakX = (n: number) => 1 + Math.min(n, 20) * 0.1
function draw(i: number, s: S, golden = false): Prize {
  const l = level(s.opened[i]), b = BOXES[i]
  const t = [[0.4, 50], [1, 30], [2, 16], [6, 4]].map(([m, w]) => [m * (1 + 0.35 * (l - 1)), m < 1 ? w * 0.8 ** (l - 1) * 0.93 ** s.ups[6] : m >= 2 ? w * (1 + 0.08 * s.ups[6]) : w])
  let x = Math.random() * t.reduce((a, q) => a + q[1], 0), r = 0
  while (r < 3 && x >= t[r][1]) x -= t[r++][1]
  while (r > 0 && !b.pools[r].length) r--
  const p = b.pools[r][Math.floor(Math.random() * b.pools[r].length)]
  const shiny = Math.random() < 0.01 + s.ups[2] * 0.005, lv = monLv((s.dex[p.id] ?? 0) + 1)
  const steps: [string, number][] = [['Caja', b.cost], ['Suerte', t[r][0]]]
  if (lv > 1) steps.push([`Nivel ${lv}`, 1 + 0.2 * (lv - 1)])
  if (s.ups[3]) steps.push(['Regateo', 1.15 ** s.ups[3]])
  if (s.streak) steps.push([`Racha ${s.streak}`, streakX(s.streak)])
  if (shiny) steps.push(['SHINY', 5])
  if (golden) steps.push(['Aguja dorada', 2])
  const v = steps.reduce((q, [, f]) => q * f, 1)
  return { v: Math.max(1, Math.round(v)), r, id: p.id, shiny, lv, steps }
}
// número que rueda hasta su valor
function useRoll(to: number, from = to) {
  const [n, setN] = useState(from)
  useEffect(() => {
    const t = setInterval(() => setN(v => (Math.abs(to - v) < 1 ? to : v + (to - v) * 0.18)), 30)
    return () => clearInterval(t)
  }, [to])
  return n
}
const Count = ({ to }: { to: number }) => <>{fmt(useRoll(to, 0))}</>
function Tally({ p, extra, cost }: { p: Prize; extra: number; cost: number }) {
  const [k, setK] = useState(1)
  const done = k >= p.steps.length
  const total = done ? p.v + extra : p.steps.slice(0, k).reduce((q, [, f]) => q * f, 1)
  const ratio = (p.v + extra) / cost
  useEffect(() => {
    if (done) {
      if (ratio >= 2) confetti({ particleCount: Math.min(400, Math.round(ratio * 40)), spread: 140, startVelocity: 55, shapes: ['circle'], colors: ['#ffd45c', '#ff8a3d', '#fff'] })
      return
    }
    const t = setTimeout(() => { beep(400 + k * 160, 0.12); setK(k + 1) }, 260)
    return () => clearTimeout(t)
  }, [k, done, ratio])
  return (
    <div className="tally" key={k} style={{ '--q': `${k * 2}px` } as React.CSSProperties}>
      <div>{p.steps.slice(0, k).map(([n, f], i) => <span key={n} className={`chip ${i ? 'x' : ''}`}>{n} {i ? `x${+f.toFixed(2)}` : `${fmt(f)} €`}</span>)}
        {done && extra > 0 && <span className="chip">Otras agujas +{fmt(extra)} €</span>}</div>
      <strong><Count to={total} /> €</strong>
      {done && <em className={ratio >= 1 ? '' : 'bad'}>{ratio >= 5 ? '¡¡BRUTAL!!' : ratio >= 2 ? '¡GORDO!' : ratio >= 1 ? 'Bien' : 'Ay...'}</em>}
    </div>
  )
}
// suma los premios de una caja abierta
function apply(p: S, box: { id: number; t: number }, wins: Prize[]): S {
  const dex = { ...p.dex }
  for (const w of wins) dex[w.id] = (dex[w.id] ?? 0) + 1
  const money = p.money + wins.reduce((t, w) => t + w.v, 0)
  const streak = wins.reduce((t, w) => t + w.v, 0) >= BOXES[box.t].cost ? p.streak + 1 : 0
  return { ...p, streak, money, peak: Math.max(p.peak, money), dex, stock: p.stock.filter(q => q.id !== box.id), opened: p.opened.map((n, j) => (j === box.t ? n + 1 : n)), shiny: [...new Set([...p.shiny, ...wins.filter(w => w.shiny).map(w => w.id)])] }
}
const needlesOf = (s: S) => [0, -1, 1].slice(0, 1 + s.ups[0])
const css = (c: string) => ({ '--c': c }) as React.CSSProperties
const Card = ({ p }: { p: Prize }) => (
  <div className={`card ${p.r === 3 || p.shiny ? 'shine' : ''}`} style={css(R[p.r].color)}><img src={sprite(p.id, p.shiny)} alt="" /><b>{p.shiny ? 'SHINY ' : ''}nv {p.lv}: {fmt(p.v)} €</b></div>
)
const TYPES: Record<string, string> = { normal: 'Normal', fire: 'Fuego', water: 'Agua', grass: 'Planta', electric: 'Eléctrico', ice: 'Hielo', fighting: 'Lucha', poison: 'Veneno', ground: 'Tierra', flying: 'Volador', psychic: 'Psíquico', bug: 'Bicho', rock: 'Roca', ghost: 'Fantasma', dragon: 'Dragón', dark: 'Siniestro', steel: 'Acero', fairy: 'Hada' }
const STATS = ['PS', 'Ataque', 'Defensa', 'At. esp.', 'Def. esp.', 'Velocidad']

export default function App() {
  const [s, setS] = useState<S>(() => { const x = load(); return { ...x, ups: UPS.map((_, i) => x.ups[i] ?? 0) } })
  const [talk, setTalk] = useState<string[]>([])
  const [scrub, setScrub] = useState(0)
  const [region, setRegion] = useState(0)
  const [sel, setSel] = useState(479)
  const [say, setSay] = useState('¡Bzzt! Aquí apunto todo lo que te salga.')
  const [info, setInfo] = useState<{ id: number; types: string; h: number; w: number; stats: [string, number][] } | null>(null)
  const [reel, setReel] = useState<{ strip: Prize[]; x: number; sec: number; cost: number; needles: number[]; done: boolean } | null>(null)
  const [page, setPage] = useState(0)
  const [qty, setQty] = useState(1)
  const [bulk, setBulk] = useState<{ n: number; gain: number; top: Prize[] } | null>(null)
  const [last, setLast] = useState(0)
  const cash = useRoll(s.money)
  const busy = !!reel && !reel.done
  const broke = s.money < BOXES[0].cost && s.stock.length === 0 && !busy

  useEffect(() => { try { localStorage.setItem('poke_v8', JSON.stringify(s)) } catch { /* lleno */ } }, [s])
  // ficha en directo desde PokeAPI
  useEffect(() => {
    let alive = true
    fetch(`https://pokeapi.co/api/v2/pokemon/${sel}`).then(r => r.json()).then(d => {
      if (alive) setInfo({ id: sel, types: d.types.map((t: any) => TYPES[t.type.name] ?? t.type.name).join(' / '), h: d.height / 10, w: d.weight / 10, stats: d.stats.map((q: any, k: number) => [STATS[k], q.base_stat]) })
    }).catch(() => {})
    return () => { alive = false }
  }, [sel])

  useEffect(() => {
    if (talk.length) return
    const events: [string, boolean, string[]][] = [
      ['intro', true, ['Bichos Legales S.A. te reclama 1.000.000 €. Trabajas para mí: abres cajas y vendes lo que salga.', 'Cuanto más te salga un Pokémon, más nivel tiene y más caro se vende.', 'No tienes un duro. Friega hasta juntar 5 € y compra tu primera caja.']],
      ['ups', s.peak >= 25, ['Ya te llega para mejorar tu equipo. Mira las habilidades, debajo del catálogo.']],
      ...BOXES.slice(1).map((b, k): [string, boolean, string[]] => ['box' + k, s.peak >= b.unlock && !busy, [`Mercancía nueva: caja de tipo ${b.name}, a ${fmt(b.cost)} €.`]]),
    ]
    const e = events.find(([id, ok]) => ok && !s.flags.includes(id))
    if (e) { setTalk(e[2]); setS(p => ({ ...p, flags: [...p.flags, e[0]] })) }
  }, [s, talk, busy])

  const wash = () => {
    beep(250 + scrub * 150)
    if (scrub < 2) return setScrub(scrub + 1)
    setScrub(0); setS(p => ({ ...p, money: p.money + 1 }))
  }
  const buy = (i: number, n: number) => {
    const cost = BOXES[i].cost * n
    if (s.money < cost) return
    setS(p => ({ ...p, money: p.money - cost, next: p.next + n, stock: [...p.stock, ...Array.from({ length: n }, (_, k) => ({ id: p.next + k, t: i }))] }))
    beep(800)
  }
  const show = (id: number) => {
    const k = REGIONS.findIndex(g => id <= g[2])
    setSel(id); setRegion(k); setPage(Math.floor((id - REGIONS[k][1]) / 24))
  }
  const openMany = (type: number | null) => {
    const list = s.stock.filter(q => type === null || q.t === type)
    if (busy || !list.length) return
    let cur = s, gain = 0
    const all: Prize[] = []
    for (const box of list) {
      const wins = needlesOf(cur).map(n => draw(box.t, cur, n === 0 && cur.ups[1] > 0))
      gain += wins.reduce((t, w) => t + w.v, 0) - BOXES[box.t].cost
      all.push(...wins)
      cur = apply(cur, box, wins)
    }
    all.sort((x, y) => +y.shiny - +x.shiny || y.r - x.r || y.v - x.v)
    setS(cur); setReel(null); setBulk({ n: list.length, gain, top: all.slice(0, 8) }); show(all[0].id)
    beep(1000, 0.4); confetti({ particleCount: all[0].r === 3 || all[0].shiny ? 300 : 80, spread: 120 })
  }
  const open = (id: number) => {
    const box = s.stock.find(q => q.id === id)
    if (busy || !box) return
    const i = box.t
    const needles = needlesOf(s)
    setBulk(null); setLast(i)
    const strip = Array.from({ length: 36 }, (_, k) => draw(i, s, k === 30 && s.ups[1] > 0))
    const sec = 4
    setReel({ strip, x: 0, sec, cost: BOXES[i].cost, needles, done: false })
    const x = 30 * 128 + 12 + Math.random() * 96
    setTimeout(() => setReel(r => r && { ...r, x }), 50)
    for (let k = 0; k < 18; k++) setTimeout(() => beep(700, 0.03), sec * 900 * (k / 18) ** 2)
    setTimeout(() => {
      const wins = needles.map(n => strip[30 + n])
      const best = wins.reduce((a, b) => (b.v > a.v ? b : a))
      setReel(r => r && { ...r, done: true })
      setS(p => apply(p, box, wins))
      setSel(best.id); show(best.id)
      setSay(best.shiny ? '¡¡BZZT!! ¡Brilla! ¡Haz captura y restriégaselo a tus colegas!' : best.r === 3 ? '¡Bzzzt! ¡Un legendario!' : best.lv > 1 ? `¡Otro más! Ya va por el nivel ${best.lv}.` : '¡Registro nuevo!')
      beep(best.v >= BOXES[i].cost ? 1000 : 150, 0.3)
      if (best.r === 3 || best.shiny) confetti({ particleCount: 300, spread: 110 })
    }, sec * 1000 + 100)
  }
  useEffect(() => {
    if (!s.ups[5] || busy || talk.length || !s.stock.length) return
    const t = setTimeout(() => open(s.stock[0].id), (6 - s.ups[5]) * 700)
    return () => clearTimeout(t)
  }, [s.stock, s.ups, busy, talk])

  const got = reel?.done ? reel.needles.reduce((t, n) => t + reel.strip[30 + n].v, 0) : null
  const entry = DEX.find(d => d.id === sel)
  const count = s.dex[sel] ?? 0
  const known = sel === 479 || count > 0
  return (
    <div className={`app ${busy ? 'spinning' : ''} ${reel?.done && reel.strip[30].r === 3 ? 'shake' : ''}`}>
      <div className="swirl" />
      <header>
        <b className="logo">PokéDeuda</b>
        <strong key={s.money} className="pill">{fmt(cash)} €</strong>
        <div key={s.streak} className={`meter ${s.streak ? 'hot' : ''}`}>Racha {s.streak}: x{streakX(s.streak).toFixed(1)}<progress value={Math.min(s.streak, 20)} max={20} /></div>
        <button className="pay" disabled={s.won || s.money < DEBT} onClick={() => { setS(p => ({ ...p, money: p.money - DEBT, won: true })); setTalk(['Deuda saldada. Eres libre... aunque las cajas siguen aquí.']); confetti({ particleCount: 400, spread: 160 }) }}>
          {s.won ? 'Deuda pagada' : `Pagar deuda: ${fmt(DEBT)} €`}
        </button>
      </header>
      <main>
        <aside className="panel">
          <h2>Catálogo</h2>
          <button onClick={() => setQty(qty === 1 ? 5 : 1)}>Comprar de {qty} en {qty}</button>
          <div className="tiles">{BOXES.map((b, i) => s.peak >= b.unlock && <button key={b.name} className="tile pop" style={css(b.c)} disabled={s.money < b.cost * qty} onClick={() => buy(i, qty)}>
            <img src={sprite(b.icon)} alt="" /><b>{b.name}</b><small>nv {level(s.opened[i])}</small><small>{fmt(b.cost * qty)} €</small>
          </button>)}</div>
          {s.peak >= 25 && <><h2>Habilidades</h2>{[6, 0, 1, 2, 3, 4, 5].map(i => {
            const u = UPS[i]
            const c = Math.ceil(u.base * u.g ** s.ups[i]), max = s.ups[i] >= u.max
            return <button key={u.name} className="up" disabled={max || s.money < c} onClick={() => setS(p => ({ ...p, money: p.money - c, ups: p.ups.map((n, j) => (j === i ? n + 1 : n)) }))}>
              <b>{u.name} {s.ups[i]}/{u.max}</b><small>{u.desc}</small><small>{max ? 'Al máximo' : `${fmt(c)} €`}</small></button>
          })}</>}
        </aside>

        <section className="store">
          {reel && <div className="opening">
            <div className="reel">
              {reel.needles.map(n => <span key={n} className={`needle ${n === 0 && s.ups[1] ? 'gold' : ''}`} style={{ left: `calc(50% + ${n * 128}px)` }} />)}
              <div className="strip" style={{ transform: `translateX(calc(50% - ${reel.x}px))`, transition: reel.x ? `transform ${reel.sec}s cubic-bezier(.1,.7,.1,1)` : 'none' }}>
                {reel.strip.map((p, k) => <Card key={k} p={p} />)}
              </div></div>
            {got !== null && <Tally p={reel.needles.map(n => reel.strip[30 + n]).reduce((x, y) => (y.v > x.v ? y : x))} extra={got - Math.max(...reel.needles.map(n => reel.strip[30 + n].v))} cost={reel.cost} />}
            {got !== null && <p className="result">{s.ups[4] > 0 && s.stock.some(q => q.t === last) && <button onClick={() => openMany(last)}>Tirar todas las de {BOXES[last].name} ({s.stock.filter(q => q.t === last).length})</button>}{s.ups[4] > 1 && s.stock.length > 0 && <button onClick={() => openMany(null)}>Tirar TODAS ({s.stock.length})</button>}<button onClick={() => setReel(null)}>Cerrar</button></p>}
          </div>}
          {bulk && <div className="opening pop">
            <p className="result">{bulk.n} cajas: {bulk.gain >= 0 ? 'ganas' : 'pierdes'} <strong className="big"><Count to={Math.abs(bulk.gain)} /> €</strong></p>
            <div className="drops">{bulk.top.map((p, k) => <Card key={k} p={p} />)}</div>
            {s.ups[4] > 0 && s.stock.some(q => q.t === last) && <button onClick={() => openMany(last)}>Tirar todas las de {BOXES[last].name} ({s.stock.filter(q => q.t === last).length})</button>}{s.ups[4] > 1 && s.stock.length > 0 && <button onClick={() => openMany(null)}>Tirar TODAS ({s.stock.length})</button>}<button onClick={() => setBulk(null)}>Cerrar</button>
          </div>}
          <div className="rack">{s.stock.slice(0, 100).map(q => <button key={q.id} className="crate fall" style={css(BOXES[q.t].c)} disabled={busy} onClick={() => open(q.id)} title={BOXES[q.t].name}><img src={sprite(BOXES[q.t].icon)} alt={BOXES[q.t].name} /></button>)}</div>
          {s.stock.length > 100 && <b>+{s.stock.length - 100} cajas en la trastienda</b>}
          {broke && <div className="sink pop">
            <img src={sprite(7)} alt="Squirtle" />
            <button className="plate" key={scrub} onClick={wash} aria-label="Frotar plato" />
            <p>Frota 3 veces para ganar 1 € ({scrub}/3)</p>
          </div>}
        </section>

        <aside className="dex">
          <p className="say pop" key={say}>{say}</p>
          <div className="screen">
            <img src={sprite(sel, s.shiny.includes(sel))} alt="" className={known ? '' : 'unknown'} />
            <h3>N.º {sel} {known ? entry?.name ?? 'Rotom' : '???'}</h3>
            {known && info?.id === sel ? <>
              <p>{info.types}<br />{info.h} m, {info.w} kg</p>
              {info.stats.map(([n, v]) => <label key={n}><span>{n}</span><progress value={v} max={160} /><span>{v}</span></label>)}
              {entry && <p style={{ color: R[entry.r].color }}>{R[entry.r].name}. Nivel {monLv(count)}, conseguido {count} {count === 1 ? 'vez' : 'veces'}{s.shiny.includes(sel) ? ', SHINY' : ''}</p>}
            </> : <p>{known ? 'Consultando...' : 'Todavía no te ha salido.'}</p>}
          </div>
          <p>Registrados: {Object.keys(s.dex).length}/{DEX.length}. Shinies: {s.shiny.length}</p>
          <select value={region} onChange={e => { setRegion(+e.target.value); setPage(0) }}>
            {REGIONS.map(([n, from, to], k) => <option key={n} value={k}>{n} ({Object.keys(s.dex).filter(id => +id >= from && +id <= to).length}/{to - from + 1})</option>)}
          </select>
          <div className="list">{DEX.slice(REGIONS[region][1] - 1, REGIONS[region][2]).slice(page * 24, page * 24 + 24).map(d => <button key={d.id} className={sel === d.id ? 'on' : ''} onClick={() => setSel(d.id)} title={s.dex[d.id] ? d.name : '???'}>
            <img src={sprite(d.id)} loading="lazy" alt="" className={s.dex[d.id] ? '' : 'unknown'} /></button>)}</div>
          <div className="pager">
            <button disabled={page === 0} onClick={() => setPage(page - 1)}>‹</button>
            <span>{page + 1}/{Math.ceil((REGIONS[region][2] - REGIONS[region][1] + 1) / 24)}</span>
            <button disabled={(page + 1) * 24 > REGIONS[region][2] - REGIONS[region][1]} onClick={() => setPage(page + 1)}>›</button>
          </div>
        </aside>
      </main>

      {talk.length > 0 && <div className="shade"><div className="dialog pop" key={talk[0]}>
        <img className="face" src={sprite(52)} alt="" /><div><b>{BOSS}</b><p>{talk[0]}</p><button onClick={() => setTalk(talk.slice(1))}>Vale</button></div>
      </div></div>}
    </div>
  )
}
