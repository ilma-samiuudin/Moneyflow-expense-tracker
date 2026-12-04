import { useCallback, useEffect, useRef } from "react"
import gsap from "gsap"

const HOVER_INTENT_MS = 80
const DEFAULT_MAX_TILT = 0.45
const SETTLE_SECONDS = 0.32

function supportsPointerDepth() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false
  if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) return true
  // Some desktop environments report coarse pointers; only opt in when no touch exists.
  return navigator.maxTouchPoints === 0 && window.innerWidth >= 768
}

/**
 * Inspection depth: a panel turns dimensional only while the pointer is genuinely on it.
 * Adds a small tilt, an edge light that follows the pointer, and a subtle lift.
 * Disabled for touch input and reduced-motion users.
 *
 * Text clarity matters more than the effect: the 3D transform layer is created on
 * pointer enter and fully torn down once the panel settles, so a resting panel stays
 * flat and uncomposited and its glyphs keep subpixel antialiasing.
 * Focusing a field settles the surface flat so typing never happens on a tilted plane.
 *
 * Returns a callback ref, so panels that mount after data loads still get wired up.
 */
export function useInspectDepth<T extends HTMLElement>(maxTilt = DEFAULT_MAX_TILT) {
  const teardown = useRef<(() => void) | null>(null)

  const attach = useCallback(
    (element: T | null) => {
      teardown.current?.()
      teardown.current = null
      if (!element || !supportsPointerDepth()) return

      let engaged = false
      let intentTimer: number | undefined
      let rotateX: ((value: number) => void) | null = null
      let rotateY: ((value: number) => void) | null = null
      let lift: ((value: number) => void) | null = null

      const clearIntent = () => {
        if (intentTimer !== undefined) window.clearTimeout(intentTimer)
        intentTimer = undefined
      }

      const resetSurface = () => {
        gsap.set(element, { clearProps: "transform,transformStyle,transformPerspective" })
        element.style.removeProperty("will-change")
        element.style.removeProperty("--mx")
        element.style.removeProperty("--my")
        rotateX = null
        rotateY = null
        lift = null
      }

      const engage = () => {
        if (engaged) return
        engaged = true
        gsap.killTweensOf(element)
        element.style.willChange = "transform"
        gsap.set(element, { transformPerspective: 1100, transformStyle: "preserve-3d" })
        rotateX = gsap.quickTo(element, "rotationX", { duration: 0.4, ease: "power2.out" })
        rotateY = gsap.quickTo(element, "rotationY", { duration: 0.4, ease: "power2.out" })
        lift = gsap.quickTo(element, "y", { duration: 0.28, ease: "power2.out" })
      }

      const release = () => {
        clearIntent()
        delete element.dataset.inspecting
        if (!engaged) {
          resetSurface()
          return
        }
        engaged = false
        gsap.to(element, {
          rotationX: 0,
          rotationY: 0,
          y: 0,
          duration: SETTLE_SECONDS,
          ease: "power2.out",
          overwrite: "auto",
          onComplete: resetSurface,
        })
      }

      const handleEnter = (event: PointerEvent) => {
        if (event.pointerType !== "mouse") return
        engage()
        clearIntent()
        intentTimer = window.setTimeout(() => {
          element.dataset.inspecting = "true"
        }, HOVER_INTENT_MS)
        lift?.(-2)
      }

      const handleMove = (event: PointerEvent) => {
        if (event.pointerType !== "mouse" || !engaged) return
        const rect = element.getBoundingClientRect()
        if (!rect.width || !rect.height) return
        const x = (event.clientX - rect.left) / rect.width
        const y = (event.clientY - rect.top) / rect.height
        rotateX?.(-(y - 0.5) * maxTilt * 2)
        rotateY?.((x - 0.5) * maxTilt * 2)
        element.style.setProperty("--mx", `${(x * 100).toFixed(2)}%`)
        element.style.setProperty("--my", `${(y * 100).toFixed(2)}%`)
      }

      const handleLeave = () => release()
      const settle = () => release()

      element.addEventListener("pointerenter", handleEnter)
      element.addEventListener("pointermove", handleMove)
      element.addEventListener("pointerleave", handleLeave)
      element.addEventListener("focusin", settle)

      teardown.current = () => {
        clearIntent()
        element.removeEventListener("pointerenter", handleEnter)
        element.removeEventListener("pointermove", handleMove)
        element.removeEventListener("pointerleave", handleLeave)
        element.removeEventListener("focusin", settle)
        gsap.killTweensOf(element)
        engaged = false
        resetSurface()
        delete element.dataset.inspecting
      }
    },
    [maxTilt],
  )

  useEffect(() => () => {
    teardown.current?.()
    teardown.current = null
  }, [])

  return attach
}
