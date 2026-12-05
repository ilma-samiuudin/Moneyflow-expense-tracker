import { useEffect, useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { ArrowUp } from "lucide-react"

const RADIUS = 20
const CIRCUMFERENCE = 2 * Math.PI * RADIUS
const VISIBLE_AFTER = 160

/**
 * Returns to the top of a long page. Appears once the reader has scrolled past
 * the first screen, and its ring shows how far through the page they are, so
 * the control also answers "how much is left".
 */
export function ScrollToTop() {
  const [visible, setVisible] = useState(false)
  const [progress, setProgress] = useState(0)
  const reduce = useReducedMotion()

  useEffect(() => {
    let frame = 0
    const scrollElement = document.scrollingElement ?? document.documentElement

    const read = () => {
      frame = 0
      const scrollable = scrollElement.scrollHeight - window.innerHeight
      const offset = scrollElement.scrollTop
      setVisible(offset > VISIBLE_AFTER)
      setProgress(scrollable > 0 ? Math.min(1, Math.max(0, offset / scrollable)) : 0)
    }

    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(read)
    }

    read()
    window.addEventListener("scroll", schedule, { passive: true })
    window.addEventListener("resize", schedule)
    const observer = new ResizeObserver(schedule)
    observer.observe(document.body)

    return () => {
      if (frame) window.cancelAnimationFrame(frame)
      window.removeEventListener("scroll", schedule)
      window.removeEventListener("resize", schedule)
      observer.disconnect()
    }
  }, [])

  const backToTop = () => {
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" })
  }

  return (
    <AnimatePresence>
      {visible ? (
        <motion.button
          type="button"
          className="scroll-top"
          onClick={backToTop}
          aria-label="Back to top"
          initial={reduce ? false : { opacity: 0, y: 10, scale: 0.92 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.92 }}
          transition={{ duration: 0.22, ease: "easeOut" }}
        >
          <svg className="scroll-top-ring" viewBox="0 0 44 44" aria-hidden="true" focusable="false">
            <circle cx="22" cy="22" r={RADIUS} className="scroll-top-track" />
            <circle
              cx="22"
              cy="22"
              r={RADIUS}
              className="scroll-top-meter"
              strokeDasharray={CIRCUMFERENCE.toFixed(2)}
              strokeDashoffset={(CIRCUMFERENCE * (1 - progress)).toFixed(2)}
            />
          </svg>
          <ArrowUp className="relative size-[17px]" strokeWidth={2.2} aria-hidden="true" />
        </motion.button>
      ) : null}
    </AnimatePresence>
  )
}
