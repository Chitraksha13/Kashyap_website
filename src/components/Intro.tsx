import { useEffect, useRef, useState } from 'react'

export type Phase = 'outside' | 'entering' | 'inside'

// Scene coordinates (viewBox 1600x900). Ground is flat at the edges with hills in the middle.
const BASE = 850
const DOOR_X = 1480
const DOOR_W = 70
const DOOR_H = 120
const SC = 0.75 // figure scale
const bump = (x: number, from: number, to: number, h: number) => {
  const u = (x - from) / (to - from)
  return u > 0 && u < 1 ? h * (0.5 - 0.5 * Math.cos(2 * Math.PI * u)) : 0
}
// three hills: a low one, the big one (dog on top at x=800), and another low one before the door
const hill = (x: number) => bump(x, 320, 620, 50) + bump(x, 560, 1040, 100) + bump(x, 1000, 1340, 48)
const ground = (x: number) => BASE - hill(x)
const GROUND_PATH = (() => {
  let d = `M-2000 ${BASE + 400}L-2000 ${ground(-2000)}`
  for (let x = -2000; x <= 3600; x += 10) d += `L${x} ${ground(x).toFixed(1)}`
  return d + `L3600 ${BASE + 400}Z`
})()

const RUN_SPEED = 480
const DEG = Math.PI / 180
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

function setLine(el: SVGLineElement | null, x1: number, y1: number, x2: number, y2: number) {
  if (!el) return
  el.setAttribute('x1', String(x1))
  el.setAttribute('y1', String(y1))
  el.setAttribute('x2', String(x2))
  el.setAttribute('y2', String(y2))
}

export function Intro({ phase, onEnter, onDone }: { phase: Phase; onEnter: () => void; onDone: () => void }) {
  const [blue, setBlue] = useState(false)
  const [open, setOpen] = useState(false)
  const [zoom, setZoom] = useState(false)
  const phaseRef = useRef(phase)
  phaseRef.current = phase
  const root = useRef<HTMLDivElement>(null)
  const world = useRef<HTMLDivElement>(null)
  const man = useRef<SVGGElement>(null)
  const dog = useRef<SVGGElement>(null)
  const parts = useRef<Record<string, SVGLineElement | null>>({})
  const tail = useRef<SVGLineElement | null>(null)
  const leash = useRef<SVGLineElement | null>(null)
  const dogLegs = useRef<(SVGLineElement | null)[]>([])

  useEffect(() => {
    let raf = 0
    let last = performance.now()
    const S = { mode: 'idle', t: 0, mx: 200, dx: 800, dogGo: false, alpha: 1 }
    const p = parts.current

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      S.t += dt
      const t = S.t

      if (S.mode === 'idle' && phaseRef.current === 'entering') {
        if (reduced()) {
          S.mode = 'skip'
          setZoom(true)
        } else S.mode = 'run1'
      }
      let running = false
      if (S.mode === 'run1' || S.mode === 'run2') {
        running = true
        S.mx += RUN_SPEED * dt
        if (S.mode === 'run1' && S.mx >= 790) {
          S.mode = 'run2'
          setBlue(true)
        }
        if (S.mode === 'run2') {
          if (S.mx - 55 > S.dx) S.dx = S.mx - 55
          S.dogGo = S.mx - 55 > 800
          if (S.mx >= 1395) {
            S.mode = 'stop'
            S.t = 0
            setOpen(true)
          }
        }
      } else if (S.mode === 'stop') {
        if (t > 0.9) S.mode = 'in'
      } else if (S.mode === 'in') {
        S.mx += 130 * dt
        S.dx = Math.min(S.mx - 55, DOOR_X)
        S.dogGo = true
        running = true
        S.alpha = Math.max(0, 1 - (S.mx - 1395) / (DOOR_X - 1395))
        if (S.mx >= DOOR_X + 5) {
          S.mode = 'zoom'
          const k = Math.min(innerWidth / 1600, innerHeight / 900)
          const ox = innerWidth / 2 + (DOOR_X - 800) * k
          const oy = innerHeight - (900 - (BASE - DOOR_H / 2)) * k
          if (world.current) world.current.style.transformOrigin = `${ox}px ${oy}px`
          setZoom(true)
        }
      }

      // man pose
      const mx = S.mx
      let by = 0
      let lean = 0
      let legL: number, legR: number, armL: number, armR: number
      if (running) {
        const s = Math.sin(t * 13)
        legL = s * 38 * DEG
        legR = -s * 38 * DEG
        armL = -s * 55 * DEG
        armR = s * 55 * DEG
        by = -Math.abs(Math.cos(t * 13)) * 7
        lean = 9
      } else if (S.mode === 'idle') {
        armL = 0.12
        armR = -(150 + Math.sin(t * 9) * 22) * DEG
        legL = 0.05
        legR = -0.05
      } else {
        legL = legR = armL = armR = 0
        armL = 0.15
        armR = -0.15
      }
      const hipY = -56 + by * 0
      const shY = -92
      if (man.current) {
        man.current.setAttribute('transform', `translate(${mx} ${ground(mx) + by}) rotate(${lean}) scale(${SC})`)
        man.current.setAttribute('opacity', String(S.alpha))
      }
      setLine(p.legL, 0, hipY, Math.sin(legL) * 56, hipY + Math.cos(legL) * 56)
      setLine(p.legR, 0, hipY, Math.sin(legR) * 56, hipY + Math.cos(legR) * 56)
      // armL swings by angle from straight down (positive = to the right/forward when running; outward in jacks)
      if (S.mode === 'idle') {
        setLine(p.armL, 0, shY, -Math.sin(armL) * 40, shY + Math.cos(armL) * 40)
        setLine(p.armR, 0, shY, -Math.sin(armR) * 40, shY + Math.cos(armR) * 40)
        setLine(p.legL, 0, hipY, -Math.sin(legL) * 56, hipY + Math.cos(legL) * 56)
        setLine(p.legR, 0, hipY, -Math.sin(legR) * 56, hipY + Math.cos(legR) * 56)
      } else {
        setLine(p.armL, 0, shY, Math.sin(armL) * 40, shY + Math.cos(armL) * 40)
        setLine(p.armR, 0, shY, Math.sin(armR) * 40, shY + Math.cos(armR) * 40)
      }

      // dog pose
      const dx = S.dx
      if (dog.current) {
        dog.current.setAttribute('transform', `translate(${dx} ${ground(dx)}) scale(${SC})`)
        dog.current.setAttribute('opacity', String(S.alpha))
      }
      const w = Math.sin(t * 14) * 28 * DEG
      const ta = -40 * DEG + w
      setLine(tail.current, -26, -34, -26 + Math.sin(ta) * 18, -34 - Math.cos(ta) * 18)
      const swing = S.dogGo ? Math.sin(t * 13) * 38 * DEG : 0
      const legsX = [16, 10, -20, -26]
      dogLegs.current.forEach((el, i) => {
        const a = i % 2 ? -swing : swing
        setLine(el, legsX[i], -34, legsX[i] + Math.sin(a) * 30, -34 + Math.cos(a) * 30)
      })
      // leash
      if (leash.current) {
        const show = S.mode !== 'idle' && S.mode !== 'run1'
        leash.current.setAttribute('opacity', show ? String(S.alpha) : '0')
        if (show) {
          const hx = mx + 14 * SC
          const hy = ground(mx) + by - 52 * SC
          setLine(leash.current, hx, hy, dx + 24 * SC, ground(dx) - 40 * SC)
        }
      }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [])

  const cls = ['welcome', phase === 'entering' ? 'entering' : '', blue ? 'blue' : '', open ? 'open' : '', zoom ? 'zoom' : '']
    .filter(Boolean)
    .join(' ')
  const line = (key: string) => <line ref={(el) => { parts.current[key] = el }} />

  return (
    <div className={cls} ref={root} role="dialog" aria-label="Welcome">
      <div
        className="welcome-world"
        ref={world}
        onAnimationEnd={(e) => {
          if (e.target === e.currentTarget) onDone()
        }}
      >
        <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax meet" aria-hidden>
          {/* white backdrop with a doorway-shaped hole, so the gallery shows through the open door */}
          <path
            d={`M-6000 -6000H8000V8000H-6000Z M${DOOR_X - DOOR_W / 2} ${BASE - DOOR_H}h${DOOR_W}v${DOOR_H}h${-DOOR_W}Z`}
            fill="#fff"
            fillRule="evenodd"
          />
          <path d={GROUND_PATH} fill="#fff" stroke="#141414" strokeWidth="3" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          {/* door: light interior, black panel that swings open */}
          <g>
            <path
              d={`M${DOOR_X - DOOR_W / 2 - 5} ${BASE}V${BASE - DOOR_H - 5}H${DOOR_X + DOOR_W / 2 + 5}V${BASE}h-5V${BASE - DOOR_H}h${-DOOR_W}V${BASE}Z`}
              fill="#141414"
            />
            <rect className="welcome-door" x={DOOR_X - DOOR_W / 2} y={BASE - DOOR_H} width={DOOR_W} height={DOOR_H} fill="#141414" />
            <circle cx={DOOR_X + DOOR_W / 2 - 14} cy={BASE - DOOR_H / 2} r="3" fill="#fff" className="welcome-knob" style={{ opacity: open ? 0 : 1, transition: 'opacity .3s' }} />
          </g>
          <g className="welcome-fig" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
            <line ref={leash} strokeWidth="2" opacity="0" />
            <g ref={dog}>
              <line x1="-26" y1="-34" x2="20" y2="-34" />
              <circle cx="30" cy="-42" r="9" />
              <path d="M26 -50L24 -58" />
              <line ref={tail} />
              {[0, 1, 2, 3].map((i) => (
                <line key={i} ref={(el) => { dogLegs.current[i] = el }} />
              ))}
            </g>
            <g ref={man}>
              <circle cx="0" cy="-106" r="13" />
              <line x1="0" y1="-92" x2="0" y2="-56" />
              {line('armL')}
              {line('armR')}
              {line('legL')}
              {line('legR')}
            </g>
          </g>
        </svg>
      </div>
      <div className="welcome-title">
        <h1>Chitraksha&apos;s Portfolio</h1>
        <button className="welcome-enter" onClick={onEnter} disabled={phase !== 'outside'}>
          Enter
        </button>
      </div>
    </div>
  )
}
