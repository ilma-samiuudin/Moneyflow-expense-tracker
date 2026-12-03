import type { CSSProperties } from "react"
import { cn } from "@/lib/utils"

/**
 * The net-balance figure: a struck bearing seal lying tilted on the card, built
 * like an astrolabe face or an engraved coin die.
 *
 * What the object says without words:
 *   gauge arc + needle  — the period's savings rate, parked at its bearing
 *   milled rim          — turned edge of a struck coin, catching light as it turns
 *   guilloché engraving — banknote intaglio rosette, counter-rotating very slowly
 *
 * Pure SVG, transform-only animation: no canvas and no render loop, so the
 * summary strip stays cheap to paint. It is decorative and therefore hidden
 * from assistive tech — the same figures sit in the text beside it.
 */

const CENTER = 50
const ARC_RADIUS = 37
const ARC_START = -122
const ARC_END = 122
const ARC_SWEEP = ARC_END - ARC_START
const ARC_LENGTH = (ARC_RADIUS * Math.PI * ARC_SWEEP) / 180

function polar(radius: number, degrees: number) {
  const radians = (degrees * Math.PI) / 180
  return {
    x: CENTER + radius * Math.sin(radians),
    y: CENTER - radius * Math.cos(radians),
  }
}

const ARC_PATH = (() => {
  const start = polar(ARC_RADIUS, ARC_START)
  const end = polar(ARC_RADIUS, ARC_END)
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${ARC_RADIUS} ${ARC_RADIUS} 0 1 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`
})()

/** Turned edge of the coin. */
const MILLED_EDGE = Array.from({ length: 84 }, (_, index) => {
  const angle = index * (360 / 84)
  return { inner: polar(45.9, angle), outer: polar(48.3, angle) }
})

/** Four facets of the milled edge that catch the light as the coin turns. */
const RIM_CATCHERS = Array.from({ length: 4 }, (_, index) => {
  const angle = index * 90 + 18
  return { inner: polar(46, angle), outer: polar(48.4, angle) }
})

const GAUGE_TICKS = Array.from({ length: 21 }, (_, index) => {
  const angle = ARC_START + (index / 20) * ARC_SWEEP
  const major = index % 5 === 0
  return { angle, major, inner: polar(major ? 32.2 : 33.9, angle), outer: polar(36, angle) }
})

const ENGRAVING_OUTER = Array.from({ length: 18 }, (_, index) => index * 10)
const ENGRAVING_INNER = Array.from({ length: 12 }, (_, index) => index * 15 + 7)

export function BalanceSeal({
  savingsRate,
  positive = true,
  className,
}: {
  savingsRate: number
  positive?: boolean
  className?: string
}) {
  const rate = Number.isFinite(savingsRate) ? Math.min(Math.max(savingsRate, 0), 100) : 0
  const bearing = ARC_START + (rate / 100) * ARC_SWEEP
  const arcOffset = ARC_LENGTH * (1 - rate / 100)

  const style = {
    "--seal-bearing": `${bearing.toFixed(2)}deg`,
    "--seal-arc-len": ARC_LENGTH.toFixed(2),
    "--seal-arc-offset": arcOffset.toFixed(2),
  } as CSSProperties

  return (
    <div className={cn("balance-seal", !positive && "is-deficit", className)} style={style} aria-hidden="true">
      <div className="balance-seal-scene">
        <span className="balance-seal-plinth" />
        <svg viewBox="0 0 100 100" className="balance-seal-disc" role="presentation" focusable="false">
          <defs>
            <radialGradient id="seal-face" cx="35%" cy="26%" r="80%">
              <stop offset="0%" stopColor="var(--card)" />
              <stop offset="56%" stopColor="var(--card)" />
              <stop offset="86%" stopColor="var(--card)" />
              <stop offset="100%" stopColor="var(--surface-2)" />
            </radialGradient>
            <radialGradient id="seal-hub" cx="34%" cy="28%" r="76%">
              <stop offset="0%" stopColor="var(--card)" />
              <stop offset="100%" stopColor="var(--surface-2)" />
            </radialGradient>
            <linearGradient id="seal-rim" x1="6%" y1="2%" x2="94%" y2="98%">
              <stop offset="0%" stopColor="var(--mint)" />
              <stop offset="26%" stopColor="var(--primary)" />
              <stop offset="58%" stopColor="var(--mint)" />
              <stop offset="82%" stopColor="var(--primary)" />
              <stop offset="100%" stopColor="var(--mint)" />
            </linearGradient>
            <linearGradient id="seal-glint" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="white" stopOpacity="0" />
              <stop offset="48%" stopColor="white" stopOpacity="0.95" />
              <stop offset="100%" stopColor="white" stopOpacity="0" />
            </linearGradient>
            <radialGradient id="seal-sheen" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="white" stopOpacity="0.85" />
              <stop offset="100%" stopColor="white" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* struck thickness: a dark edge peeking out under the face */}
          <circle cx="51.3" cy="51.6" r="48.4" fill="var(--primary)" opacity="0.34" />
          <circle cx="50.5" cy="50.8" r="48.4" fill="var(--primary)" opacity="0.28" />

          {/* rim */}
          <circle cx="50" cy="50" r="48.4" fill="none" stroke="url(#seal-rim)" strokeWidth="2.4" />
          <circle cx="50" cy="50" r="49.4" fill="none" stroke="var(--primary)" strokeWidth="0.5" opacity="0.45" />

          {/* milled edge */}
          <g stroke="var(--primary)" strokeWidth="0.5" opacity="0.42">
            {MILLED_EDGE.map((line, index) => (
              <line
                key={index}
                x1={line.inner.x.toFixed(2)}
                y1={line.inner.y.toFixed(2)}
                x2={line.outer.x.toFixed(2)}
                y2={line.outer.y.toFixed(2)}
              />
            ))}
          </g>

          {/* face */}
          <circle cx="50" cy="50" r="44.9" fill="url(#seal-face)" />
          <circle cx="50" cy="50" r="44.9" fill="none" stroke="var(--primary)" strokeWidth="0.55" opacity="0.42" />
          <circle cx="50" cy="50" r="43.4" fill="none" stroke="var(--card)" strokeWidth="0.7" opacity="0.9" />

          {/* banknote intaglio rosette */}
          <g className="seal-engrave seal-engrave-a" stroke="var(--mint)" strokeWidth="0.36" opacity="0.62">
            {ENGRAVING_OUTER.map((angle) => (
              <ellipse key={angle} cx="50" cy="50" rx="26" ry="9.2" fill="none" transform={`rotate(${angle} 50 50)`} />
            ))}
          </g>
          <g className="seal-engrave seal-engrave-b" stroke="var(--primary)" strokeWidth="0.34" opacity="0.4">
            {ENGRAVING_INNER.map((angle) => (
              <ellipse key={angle} cx="50" cy="50" rx="17" ry="6" fill="none" transform={`rotate(${angle} 50 50)`} />
            ))}
          </g>
          <circle cx="50" cy="50" r="27.4" fill="none" stroke="var(--primary)" strokeWidth="0.4" opacity="0.3" />

          {/* polished-metal sheen on the upper-left of the face */}
          <ellipse cx="37" cy="30" rx="16" ry="10.5" fill="url(#seal-sheen)" opacity="0.5" />

          {/* gauge */}
          <path d={ARC_PATH} fill="none" stroke="var(--primary)" strokeWidth="1.7" strokeLinecap="round" opacity="0.16" />
          <g stroke="var(--mint)" strokeWidth="0.6" opacity="0.9">
            {GAUGE_TICKS.map((tick) => (
              <line
                key={tick.angle}
                x1={tick.inner.x.toFixed(2)}
                y1={tick.inner.y.toFixed(2)}
                x2={tick.outer.x.toFixed(2)}
                y2={tick.outer.y.toFixed(2)}
                stroke={tick.major ? "var(--primary)" : "var(--mint)"}
                strokeWidth={tick.major ? 1.05 : 0.55}
                opacity={tick.major ? 0.9 : 0.7}
              />
            ))}
          </g>
          <path
            key={`halo-${Math.round(bearing)}`}
            className="seal-arc-halo"
            d={ARC_PATH}
            fill="none"
            strokeWidth="6.5"
            strokeLinecap="round"
          />
          <path
            key={`arc-${Math.round(bearing)}`}
            className="seal-arc"
            d={ARC_PATH}
            fill="none"
            strokeWidth="3.1"
            strokeLinecap="round"
          />

          {/* bead riding the gauge at the current bearing */}
          <g key={`bead-${Math.round(bearing)}`} className="seal-bead">
            <circle className="seal-bead-glow" cx="50" cy="13" r="4.4" fill="var(--seal-accent, var(--primary))" opacity="0.22" />
            <circle cx="50" cy="13" r="2.7" fill="var(--seal-accent, var(--primary))" />
            <circle cx="50" cy="13" r="1.05" fill="var(--card)" opacity="0.9" />
          </g>

          {/* needle at the savings-rate bearing */}
          <g key={`needle-${Math.round(bearing)}`} className="seal-needle">
            <path d="M48.55 48.4 L50 16.6 L51.45 48.4 Z" fill="var(--seal-accent, var(--primary))" />
            <path d="M49.95 18.4 L50 41 L50.05 18.4 Z" stroke="var(--card)" strokeWidth="0.45" opacity="0.6" />
            <circle cx="50" cy="53.6" r="2.5" fill="var(--seal-accent, var(--primary))" opacity="0.5" />
          </g>

          {/* hub */}
          <circle cx="50" cy="50" r="3.9" fill="url(#seal-hub)" stroke="var(--seal-accent, var(--primary))" strokeWidth="1" />
          <circle cx="50" cy="50" r="1.3" fill="var(--seal-accent, var(--primary))" />
          <circle cx="48.9" cy="48.8" r="0.75" fill="var(--card)" opacity="0.85" />

          {/* light travelling the rim */}
          <g className="seal-glint">
            <path
              d="M 7.6 17.3 A 48.4 48.4 0 0 1 92.4 17.3"
              fill="none"
              stroke="url(#seal-glint)"
              strokeWidth="2.6"
              strokeLinecap="round"
              opacity="0.6"
            />
          </g>

          {/* facets of the milled edge catching the turn */}
          <g className="seal-rim-light" stroke="var(--card)" strokeWidth="0.85" strokeLinecap="round" opacity="0.85">
            {RIM_CATCHERS.map((line, index) => (
              <line
                key={index}
                x1={line.inner.x.toFixed(2)}
                y1={line.inner.y.toFixed(2)}
                x2={line.outer.x.toFixed(2)}
                y2={line.outer.y.toFixed(2)}
              />
            ))}
          </g>
        </svg>
      </div>
    </div>
  )
}
