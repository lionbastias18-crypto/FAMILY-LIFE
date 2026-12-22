import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import * as THREE from 'three'
import { createRapierPlayer, type RapierPlayer } from './rapierPlayer'

export type FamilyMilestone = 'gender-reveal' | 'naming' | 'first-night' | 'first-birthday'

type Props = {
  milestone: FamilyMilestone
  babyName: string
  onContinue: () => void
  onNameConfirmed: (name: string) => void
}

const DETAILS: Record<FamilyMilestone, { title: string; subtitle: string; button: string }> = {
  'gender-reveal': {
    title: '¡Es una niña!',
    subtitle: 'La familia descubre que recibirá a una pequeña integrante.',
    button: 'Continuar al nacimiento'
  },
  naming: {
    title: '¿Cómo se llamará?',
    subtitle: 'Ahora que ya nació, elijan juntos el nombre de la bebé.',
    button: 'Confirmar nombre'
  },
  'first-night': {
    title: 'La primera noche en casa',
    subtitle: 'La bebé descansa en su cuna. Mamá y papá la acompañan.',
    button: 'Comenzar la vida en casa'
  },
  'first-birthday': {
    title: '¡Su primer cumpleaños!',
    subtitle: 'Un año de pequeños descubrimientos y recuerdos en familia.',
    button: 'Volver a casa'
  }
}

export default function StoryMilestoneScene({ milestone, babyName, onContinue, onNameConfirmed }: Props) {
  const mountRef = useRef<HTMLDivElement>(null)
  const joystickRef = useRef<HTMLDivElement>(null)
  const pointerRef = useRef<number | null>(null)
  const [stick, setStick] = useState({ x: 0, y: 0 })
  const [nameDraft, setNameDraft] = useState(babyName)
  const [physicsReady, setPhysicsReady] = useState(false)
  const detail = DETAILS[milestone]

  useEffect(() => setNameDraft(babyName), [babyName])

  useEffect(() => {
    setPhysicsReady(false)
    const mount = mountRef.current
    if (!mount) return
    let active = true
    let frame = 0
    let yaw = 0
    let pitch = -0.04
    let dragging = false
    let lastX = 0
    let lastY = 0
    let forward = 0
    let sideways = 0
    const keys = new Set<string>()

    const scene = new THREE.Scene()
    const palette = milestone === 'gender-reveal'
      ? { bg: '#dcebf0', wall: '#fff4f5', accent: '#d98eaa', secondary: '#a8cbd1' }
      : milestone === 'first-night'
        ? { bg: '#17243b', wall: '#34435b', accent: '#e6bd78', secondary: '#8ca7c4' }
        : milestone === 'first-birthday'
          ? { bg: '#e8dff1', wall: '#fff8ee', accent: '#e8a5bc', secondary: '#9bc9bb' }
          : { bg: '#dce8ed', wall: '#f5f1ec', accent: '#d98eaa', secondary: '#9ab8c8' }
    scene.background = new THREE.Color(palette.bg)
    scene.fog = new THREE.Fog(palette.bg, 12, 27)

    const camera = new THREE.PerspectiveCamera(68, 1, 0.1, 60)
    camera.position.set(0, 1.62, 3.5)
    camera.rotation.order = 'YXZ'
    scene.add(camera)

    const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'low-power' })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.2))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.shadowMap.enabled = false
    mount.appendChild(renderer.domElement)

    const material = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.9 })
    const addBox = (parent: THREE.Object3D, w: number, h: number, d: number, color: string, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material(color))
      mesh.position.set(x, y, z)
      parent.add(mesh)
      return mesh
    }
    const addSphere = (parent: THREE.Object3D, radius: number, color: string, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 10, 8), material(color))
      mesh.position.set(x, y, z)
      parent.add(mesh)
      return mesh
    }

    addBox(scene, 10, 0.2, 10, '#b9b9b0', 0, -0.12, 0)
    addBox(scene, 10, 3.2, 0.2, palette.wall, 0, 1.5, -5)
    addBox(scene, 0.2, 3.2, 10, palette.wall, -5, 1.5, 0)
    addBox(scene, 0.2, 3.2, 10, palette.wall, 5, 1.5, 0)
    addBox(scene, 10, 3.2, 0.2, palette.wall, 0, 1.5, 5)
    addBox(scene, 10, 0.16, 10, '#f2eee8', 0, 3.15, 0)

    // Family keeps a shared, lightweight low-poly style across the milestone scenes.
    const mother = new THREE.Group()
    mother.position.set(-1.45, 0, -0.65)
    scene.add(mother)
    addBox(mother, 0.48, 0.72, 0.3, '#bd8eaa', 0, 1.05, 0)
    addSphere(mother, 0.24, '#e9c2aa', 0, 1.62, 0)
    addSphere(mother, 0.25, '#4d3b3a', 0, 1.76, 0.02)
    const father = new THREE.Group()
    father.position.set(1.45, 0, -0.65)
    scene.add(father)
    addBox(father, 0.5, 0.75, 0.32, '#547d91', 0, 1.06, 0)
    addSphere(father, 0.24, '#e9c2aa', 0, 1.65, 0)
    addSphere(father, 0.25, '#493c37', 0, 1.79, 0.02)

    const crib = new THREE.Group()
    crib.position.set(0, 0, -1.8)
    scene.add(crib)
    addBox(crib, 1.75, 0.16, 1.05, '#b99578', 0, 0.78, 0)
    addBox(crib, 1.75, 0.58, 0.1, '#f4eee7', 0, 1.1, -0.48)
    addBox(crib, 1.75, 0.58, 0.1, '#f4eee7', 0, 1.1, 0.48)
    addBox(crib, 0.1, 0.58, 0.95, '#f4eee7', -0.82, 1.1, 0)
    addBox(crib, 0.1, 0.58, 0.95, '#f4eee7', 0.82, 1.1, 0)
    addBox(crib, 1.35, 0.1, 0.75, '#fff0f4', 0, 0.93, 0)
    addSphere(crib, 0.19, '#e9c2aa', 0, 1.17, -0.12)
    addBox(crib, 0.48, 0.2, 0.38, palette.accent, 0, 1.02, 0.16)

    const decorations: THREE.Mesh[] = []
    if (milestone === 'gender-reveal') {
      addBox(scene, 1.9, 1.35, 0.16, '#fff8f5', 0, 1.2, -3.7)
      addBox(scene, 1.55, 0.1, 0.08, palette.accent, 0, 1.95, -3.59)
      for (let i = 0; i < 10; i++) {
        const balloon = addSphere(scene, 0.22, i % 2 ? '#e9b4c7' : '#a9cbd4', -3.5 + (i % 5) * 1.7, 1.5 + Math.floor(i / 5) * 0.9, -2.8)
        decorations.push(balloon)
      }
    } else if (milestone === 'first-night') {
      addBox(scene, 1.2, 0.08, 0.08, '#e6bd78', 0, 2.55, -4.7)
      for (let i = 0; i < 18; i++) addSphere(scene, 0.025, '#fff0c6', -4 + (i * 1.37) % 8, 1.8 + (i % 4) * 0.42, -4.75)
      addBox(scene, 0.55, 0.08, 0.42, '#e6bd78', 2.2, 0.8, -1.4)
    } else if (milestone === 'first-birthday') {
      addBox(scene, 1.15, 0.82, 0.12, '#fff7ec', 0, 1.25, -3.7)
      for (let i = 0; i < 12; i++) {
        const balloon = addSphere(scene, 0.2, ['#e8a5bc', '#9bc9bb', '#eacb83'][i % 3], -3.5 + (i % 6) * 1.4, 1.65 + Math.floor(i / 6) * 0.85, -2.9)
        decorations.push(balloon)
      }
      addBox(scene, 0.9, 0.42, 0.9, '#e8a5bc', 0, 0.25, -0.25)
      addBox(scene, 0.72, 0.18, 0.72, '#fff0c8', 0, 0.55, -0.25)
      addSphere(scene, 0.08, '#f3d77b', 0, 0.72, -0.25)
    }

    scene.add(new THREE.HemisphereLight(0xf0f7ff, 0x718078, milestone === 'first-night' ? 0.8 : 1.7))
    const keyLight = new THREE.DirectionalLight(milestone === 'first-night' ? 0xffdca0 : 0xffe8d1, milestone === 'first-night' ? 0.65 : 1.1)
    keyLight.position.set(-3, 6, 4)
    scene.add(keyLight)

    const resize = () => {
      const width = Math.max(1, mount.clientWidth)
      const height = Math.max(1, mount.clientHeight)
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      renderer.setSize(width, height, false)
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(mount)

    let physicsPlayer: RapierPlayer | null = null
    void createRapierPlayer(scene, camera, { minX: -4.25, maxX: 4.25, minZ: -4.25, maxZ: 4.25 }, { ignoreSpawnOverlapRadius: 0.9 })
      .then(player => {
        if (active) {
          physicsPlayer = player
          setPhysicsReady(true)
        } else player.dispose()
      })
      .catch(error => console.error('Rapier milestone initialization failed:', error))

    const onDown = (event: PointerEvent) => {
      dragging = true
      lastX = event.clientX
      lastY = event.clientY
      renderer.domElement.setPointerCapture(event.pointerId)
    }
    const onMove = (event: PointerEvent) => {
      if (!dragging) return
      yaw -= (event.clientX - lastX) * 0.003
      pitch = THREE.MathUtils.clamp(pitch - (event.clientY - lastY) * 0.003, -0.55, 0.55)
      lastX = event.clientX
      lastY = event.clientY
    }
    const onUp = () => { dragging = false }
    renderer.domElement.addEventListener('pointerdown', onDown)
    renderer.domElement.addEventListener('pointermove', onMove)
    renderer.domElement.addEventListener('pointerup', onUp)
    renderer.domElement.addEventListener('pointercancel', onUp)

    const onKeysDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase()
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
        keys.add(key)
        event.preventDefault()
      }
    }
    const onKeysUp = (event: KeyboardEvent) => keys.delete(event.key.toLowerCase())
    window.addEventListener('keydown', onKeysDown)
    window.addEventListener('keyup', onKeysUp)
    const onJoystick = (event: Event) => {
      const detail = (event as CustomEvent<{ forward: number; sideways: number }>).detail
      if (detail) { forward = detail.forward; sideways = detail.sideways }
    }
    window.addEventListener('family-life-move', onJoystick)

    const clock = new THREE.Clock()
    const animate = () => {
      if (!active) return
      frame = requestAnimationFrame(animate)
      const delta = Math.min(clock.getDelta(), 0.05)
      const f = forward + (keys.has('w') || keys.has('arrowup') ? 1 : 0) - (keys.has('s') || keys.has('arrowdown') ? 1 : 0)
      const s = sideways + (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0)
      const length = Math.hypot(f, s)
      const normF = length > 1 ? f / length : f
      const normS = length > 1 ? s / length : s
      physicsPlayer?.move((-Math.sin(yaw) * normF + Math.cos(yaw) * normS) * 1.8 * delta, (-Math.cos(yaw) * normF - Math.sin(yaw) * normS) * 1.8 * delta)
      camera.rotation.y = yaw
      camera.rotation.x = pitch
      const time = performance.now() * 0.001
      decorations.forEach((item, index) => {
        item.position.y += Math.sin(time * 1.4 + index) * 0.0008
        item.rotation.z = Math.sin(time + index) * 0.025
      })
      renderer.render(scene, camera)
    }
    animate()

    return () => {
      active = false
      cancelAnimationFrame(frame)
      observer.disconnect()
      physicsPlayer?.dispose()
      window.removeEventListener('keydown', onKeysDown)
      window.removeEventListener('keyup', onKeysUp)
      window.removeEventListener('family-life-move', onJoystick)
      renderer.domElement.removeEventListener('pointerdown', onDown)
      renderer.domElement.removeEventListener('pointermove', onMove)
      renderer.domElement.removeEventListener('pointerup', onUp)
      renderer.domElement.removeEventListener('pointercancel', onUp)
      scene.traverse(object => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose()
          const materials = Array.isArray(object.material) ? object.material : [object.material]
          materials.forEach(entry => entry.dispose())
        }
      })
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [milestone])

  const updateJoystick = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerRef.current !== event.pointerId || !joystickRef.current) return
    const rect = joystickRef.current.getBoundingClientRect()
    const radius = rect.width * 0.34
    const dx = event.clientX - (rect.left + rect.width / 2)
    const dy = event.clientY - (rect.top + rect.height / 2)
    const distance = Math.hypot(dx, dy)
    const scale = distance > radius ? radius / distance : 1
    const x = dx * scale
    const y = dy * scale
    setStick({ x, y })
    window.dispatchEvent(new CustomEvent('family-life-move', { detail: { forward: -y / radius, sideways: x / radius } }))
  }
  const endJoystick = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerRef.current !== event.pointerId) return
    pointerRef.current = null
    setStick({ x: 0, y: 0 })
    window.dispatchEvent(new CustomEvent('family-life-move', { detail: { forward: 0, sideways: 0 } }))
  }
  const confirm = () => {
    if (milestone === 'naming') {
      const clean = nameDraft.trim().slice(0, 18)
      if (clean) onNameConfirmed(clean)
      return
    }
    onContinue()
  }

  return (
    <main className="hospital-game" style={{ background: '#17243b' }}>
      <div className="hospital-view" ref={mountRef} />
      <header className="game-hud">
        <div><strong>FAMILY LIFE</strong><span>{detail.title}</span></div>
        <span className="hud-time">{physicsReady ? 'FÍSICAS RAPIER ACTIVAS' : 'CARGANDO FÍSICAS…'}</span>
      </header>
      <section style={{ position: 'absolute', left: '50%', top: '16%', transform: 'translateX(-50%)', width: 'min(88vw, 520px)', padding: '16px 18px', borderRadius: 18, textAlign: 'center', color: '#273747', background: 'rgba(255,250,246,.93)', zIndex: 10, boxShadow: '0 12px 32px rgba(0,0,0,.2)' }}>
        <small style={{ letterSpacing: 2, fontWeight: 800 }}>FAMILY-LIFE · MOMENTO ESPECIAL</small>
        <h1 style={{ margin: '8px 0', fontSize: 'clamp(25px, 6vw, 38px)' }}>{detail.title}</h1>
        <p style={{ margin: '0 0 12px', lineHeight: 1.45 }}>{detail.subtitle}</p>
        {milestone === 'naming' && <input value={nameDraft} onChange={event => setNameDraft(event.target.value)} maxLength={18} placeholder="Nombre de la bebé" aria-label="Nombre de la bebé" style={{ width: '100%', boxSizing: 'border-box', padding: 12, borderRadius: 10, border: '1px solid #c5cbd0', fontSize: 16, marginBottom: 10 }} />}
        {milestone === 'gender-reveal' && <p style={{ fontSize: 24, fontWeight: 900, color: '#b85d83', margin: '8px 0 14px' }}>👧 ¡Una niña!</p>}
        {milestone === 'first-night' && <p style={{ fontWeight: 700, color: '#56677b' }}>Buenas noches, {babyName || 'pequeña'}.</p>}
        {milestone === 'first-birthday' && <p style={{ fontWeight: 700, color: '#a65c78' }}>¡Feliz primer añito, {babyName || 'pequeña'}!</p>}
        <button className="primary-button" onClick={confirm} disabled={(milestone === 'naming' && !nameDraft.trim()) || !physicsReady} style={{ width: '100%' }}>{detail.button}</button>
      </section>
      <div className="movement-joystick" ref={joystickRef} aria-label="Joystick de movimiento" onPointerDown={event => { pointerRef.current = event.pointerId; event.currentTarget.setPointerCapture(event.pointerId); updateJoystick(event) }} onPointerMove={updateJoystick} onPointerUp={endJoystick} onPointerCancel={endJoystick}>
        <div className="joystick-thumb" style={{ transform: `translate(calc(-50% + ${stick.x}px), calc(-50% + ${stick.y}px))` }} />
      </div>
      <div className="look-hint">Rapier 3D · Desliza para mirar · Joystick para moverte</div>
    </main>
  )
}
