import { Suspense, useEffect, useRef, useState, type RefObject } from "react"
import { Canvas, useFrame, useThree } from "@react-three/fiber"
import { Environment, Lightformer } from "@react-three/drei"
import type { Group } from "three"

type Pointer = RefObject<{ x: number; y: number }>

/**
 * Glass orb — renders only when needed: frameloop stays "demand", so the GPU idles
 * until the pointer asks for a new frame. No idle rotation, no scroll loop.
 */
function GlassShape({ pointer }: { pointer: Pointer }) {
  const mesh = useRef<Group>(null)

  useFrame(() => {
    if (!mesh.current) return
    mesh.current.rotation.y = pointer.current.x * 0.32
    mesh.current.rotation.x = -pointer.current.y * 0.22
  })

  return (
    <group ref={mesh} scale={1.02}>
      {/* emerald core seen through the glass */}
      <mesh scale={0.86} position={[-0.1, -0.16, 0.05]}>
        <sphereGeometry args={[1, 48, 48]} />
        <meshBasicMaterial color="#143109" />
      </mesh>

      {/* dark navy glass shell with a gloss highlight */}
      <mesh>
        <sphereGeometry args={[1, 64, 64]} />
        <meshPhysicalMaterial
          color="#0B0D0A"
          roughness={0.06}
          metalness={0.4}
          clearcoat={1}
          clearcoatRoughness={0.04}
          transparent
          opacity={0.56}
          envMapIntensity={1.5}
        />
      </mesh>
    </group>
  )
}

function PointerDriver({ pointer }: { pointer: Pointer }) {
  const invalidate = useThree((state) => state.invalidate)

  useEffect(() => {
    const handleMove = (event: PointerEvent) => {
      pointer.current.x = (event.clientX / window.innerWidth) * 2 - 1
      pointer.current.y = (event.clientY / window.innerHeight) * 2 - 1
      invalidate()
    }

    const handleLeave = () => {
      pointer.current.x = 0
      pointer.current.y = 0
      invalidate()
    }

    window.addEventListener("pointermove", handleMove, { passive: true })
    window.addEventListener("pointerleave", handleLeave)

    return () => {
      window.removeEventListener("pointermove", handleMove)
      window.removeEventListener("pointerleave", handleLeave)
    }
  }, [invalidate, pointer])

  return null
}

export function GlassOrb({ className }: { className?: string }) {
  const [reduceMotion, setReduceMotion] = useState(false)
  const [mobile, setMobile] = useState(false)
  const pointer = useRef({ x: 0, y: 0 })

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)")
    const small = window.matchMedia("(max-width: 640px)")
    const update = () => {
      setReduceMotion(motion.matches)
      setMobile(small.matches)
    }
    update()
    motion.addEventListener("change", update)
    small.addEventListener("change", update)
    return () => {
      motion.removeEventListener("change", update)
      small.removeEventListener("change", update)
    }
  }, [])

  return (
    <div className={className} aria-hidden="true">
      <Canvas
        dpr={mobile ? 1 : [1, 1.5]}
        frameloop="demand"
        camera={{ position: [0, 0, 3.2], fov: 36 }}
        gl={{ antialias: true, alpha: true }}
      >
        <ambientLight intensity={0.25} />
        <directionalLight position={[3, 4, 5]} intensity={2.6} />
        <pointLight position={[-2.6, 1.6, 2.6]} intensity={6} color="#FFFFFF" distance={9} />
        <pointLight position={[-3.2, -1.4, 2.4]} intensity={2.2} color="#C8765A" />
        <pointLight position={[2.4, -2.4, -2]} intensity={1.6} color="#AAAE7F" />

        {!reduceMotion && <PointerDriver pointer={pointer} />}

        <Suspense fallback={null}>
          {/* Local light probes: no network HDR, same glass reflections. */}
          <Environment resolution={64}>
            <Lightformer form="circle" intensity={1.6} position={[0, 2.4, 2.6]} scale={[3, 3, 1]} color="#F7F8F4" />
            <Lightformer form="circle" intensity={0.9} position={[-2.6, -1.2, 1.8]} scale={[2.4, 2.4, 1]} color="#C8765A" />
            <Lightformer form="circle" intensity={0.7} position={[2.4, -1.8, -1.4]} scale={[2.2, 2.2, 1]} color="#AAAE7F" />
          </Environment>
          <GlassShape pointer={pointer} />
        </Suspense>
      </Canvas>
    </div>
  )
}
