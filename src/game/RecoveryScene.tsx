import { useEffect, useRef } from 'react'
import * as THREE from 'three'

type RecoverySceneProps = { babyName: string; onBackHome: () => void }

export default function RecoveryScene({ babyName, onBackHome }: RecoverySceneProps) {
  const mountRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return
    let active = true
    let frame = 0
    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#d9e4e7')
    scene.fog = new THREE.Fog('#d9e4e7', 14, 32)
    const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 80)
    camera.position.set(0, 4.2, 10.8)
    camera.lookAt(0, 1.1, 0)
    const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'low-power' })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.2))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    mount.appendChild(renderer.domElement)

    const mat = (color: string, roughness = 0.9) => new THREE.MeshStandardMaterial({ color, roughness })
    const floor = mat('#c7d1ce')
    const wall = mat('#e8efed')
    const white = mat('#f8f7f0')
    const blue = mat('#9dbbc8')
    const pink = mat('#d99ab1')
    const skin = mat('#edc1a7')
    const dark = mat('#344653')
    const wood = mat('#b89576')
    const block = (parent: THREE.Object3D, w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material)
      mesh.position.set(x, y, z)
      parent.add(mesh)
      return mesh
    }
    block(scene, 18, .2, 16, floor, 0, -.12, 0)
    block(scene, 18, 6, .2, wall, 0, 2.9, -5)
    block(scene, .2, 6, 16, wall, -9, 2.9, 0)
    block(scene, .2, 6, 16, wall, 9, 2.9, 0)
    block(scene, 18, .2, 16, mat('#f0f1eb'), 0, 5.9, 0)
    // Window and calm daylight.
    block(scene, 3.1, 2.1, .08, mat('#8eb8c8'), -5.3, 3.25, -4.86)
    block(scene, 3.25, .12, .12, white, -5.3, 4.35, -4.8)
    block(scene, 3.25, .12, .12, white, -5.3, 2.15, -4.8)
    block(scene, .12, 2.2, .12, white, -6.9, 3.25, -4.8)
    block(scene, .12, 2.2, .12, white, -3.7, 3.25, -4.8)

    // Hospital bed: mother is visibly lying flat on the mattress.
    const bed = new THREE.Group()
    bed.position.set(-1.6, 0, .4)
    scene.add(bed)
    block(bed, 3.9, .28, 2.05, dark, 0, .72, 0)
    block(bed, 3.65, .18, 1.9, white, 0, .94, 0)
    block(bed, .16, 1.15, 2.1, white, -1.95, .95, 0)
    block(bed, .16, 1.15, 2.1, white, 1.95, .95, 0)
    for (const x of [-1.55, 1.55]) for (const z of [-.72, .72]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(.055, .07, .72, 8), dark)
      leg.position.set(x, .35, z); bed.add(leg)
    }
    // El protagonista es la bebé/niña: ella descansa horizontalmente en la camilla.
    // No se coloca una segunda mamá en la cama.
    const patient = new THREE.Group()
    patient.position.set(-.15, 1.12, 0)
    patient.scale.setScalar(.82)
    bed.add(patient)
    const patientBody = new THREE.Mesh(new THREE.CapsuleGeometry(.22, .62, 4, 9), pink)
    patientBody.rotation.z = Math.PI / 2
    patientBody.position.set(.12, .02, 0)
    patient.add(patientBody)
    const patientHead = new THREE.Mesh(new THREE.SphereGeometry(.24, 14, 12), skin)
    patientHead.position.set(-.48, .1, 0)
    patient.add(patientHead)
    const patientHair = new THREE.Mesh(new THREE.SphereGeometry(.245, 12, 8, 0, Math.PI * 2, 0, Math.PI * .52), dark)
    patientHair.position.set(-.52, .18, 0)
    patient.add(patientHair)
    const patientBlanket = new THREE.Mesh(new THREE.BoxGeometry(.82, .14, .72), blue)
    patientBlanket.position.set(.35, .18, 0)
    patient.add(patientBlanket)
    // Almohada bajo la cabeza del protagonista.
    block(bed, .62, .16, .72, white, -.72, 1.08, 0)

    // Newborn in a small bassinet directly beside the bed.
    const crib = new THREE.Group()
    crib.position.set(2.9, 0, -.35)
    scene.add(crib)
    block(crib, 1.65, .14, 1.2, wood, 0, .82, 0)
    block(crib, 1.72, .65, .1, white, 0, 1.18, -.58)
    block(crib, 1.72, .65, .1, white, 0, 1.18, .58)
    block(crib, .1, .65, 1.1, white, -.82, 1.18, 0)
    block(crib, .1, .65, 1.1, white, .82, 1.18, 0)
    block(crib, 1.25, .12, .82, mat('#f7f0e8'), 0, .96, 0)
    const baby = new THREE.Group()
    baby.position.set(0, 1.12, 0)
    crib.add(baby)
    const babyBody = new THREE.Mesh(new THREE.CapsuleGeometry(.13, .3, 4, 9), pink)
    babyBody.rotation.z = Math.PI / 2
    babyBody.position.set(.1, .04, 0)
    baby.add(babyBody)
    const babyHead = new THREE.Mesh(new THREE.SphereGeometry(.16, 12, 10), skin)
    babyHead.position.set(-.2, .1, 0)
    baby.add(babyHead)
    const babyBlanket = new THREE.Mesh(new THREE.BoxGeometry(.72, .12, .52), mat('#e7d9ed'))
    babyBlanket.position.set(.2, .13, 0)
    baby.add(babyBlanket)
    for (const x of [-.5, .5]) {
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, .65, 8), wood)
      foot.position.set(x, .35, 0); crib.add(foot)
    }

    // Father sitting beside the bed, keeping watch over mother and newborn.
    const dad = new THREE.Group()
    dad.position.set(-4.1, 0, 2.1)
    scene.add(dad)
    block(dad, .9, .18, .9, wood, 0, .65, 0)
    block(dad, .85, .9, .14, wood, 0, 1.1, .38)
    const dadTorso = new THREE.Mesh(new THREE.CapsuleGeometry(.25, .45, 4, 9), mat('#527f91'))
    dadTorso.position.set(0, 1.35, -.02)
    dad.add(dadTorso)
    const dadHead = new THREE.Mesh(new THREE.SphereGeometry(.22, 12, 10), skin)
    dadHead.position.set(0, 1.82, -.02)
    dad.add(dadHead)
    const dadHair = new THREE.Mesh(new THREE.SphereGeometry(.23, 12, 8, 0, Math.PI * 2, 0, Math.PI * .55), dark)
    dadHair.position.set(0, 1.9, -.02)
    dad.add(dadHair)
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(.09, .42, 3, 8), dark)
      leg.position.set(side * .16, .36, -.22)
      leg.rotation.x = -.9
      dad.add(leg)
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(.07, .34, 3, 8), mat('#527f91'))
      arm.position.set(side * .29, 1.15, .04)
      arm.rotation.z = side * -.35
      dad.add(arm)
    }

    // Bedside monitor and a quiet, steady indicator.
    block(scene, .72, .9, .55, dark, 4.8, 1.2, -1.6)
    block(scene, .58, .42, .04, mat('#b8e4d6'), 4.8, 1.42, -1.29)
    const monitorDot = new THREE.Mesh(new THREE.SphereGeometry(.045, 8, 8), mat('#8de0b2'))
    monitorDot.position.set(4.8, 1.42, -1.24)
    scene.add(monitorDot)
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, 2.1, 8), white)
    pole.position.set(5.5, 1.05, -.4); scene.add(pole)
    const bag = new THREE.Mesh(new THREE.SphereGeometry(.22, 10, 8), mat('#d8e8ee'))
    bag.scale.set(.75, 1.3, .65); bag.position.set(5.5, 2.15, -.4); scene.add(bag)

    scene.add(new THREE.HemisphereLight(0xe8f5ff, 0x718078, 1.75))
    const ceiling = new THREE.PointLight(0xffedcf, 1.6, 20)
    ceiling.position.set(0, 5.1, 1); scene.add(ceiling)
    const daylight = new THREE.DirectionalLight(0xe5f2ff, .8)
    daylight.position.set(-4, 5, 4); scene.add(daylight)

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
    const clock = new THREE.Clock()
    const animate = () => {
      if (!active) return
      frame = requestAnimationFrame(animate)
      const t = clock.getElapsedTime()
      baby.position.y = 1.12 + Math.sin(t * 1.4) * .018
      renderer.render(scene, camera)
    }
    animate()
    return () => {
      active = false
      cancelAnimationFrame(frame)
      observer.disconnect()
      scene.traverse(object => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose()
          const materials = Array.isArray(object.material) ? object.material : [object.material]
          materials.forEach(material => material.dispose())
        }
      })
      renderer.dispose()
      if (renderer.domElement.parentElement === mount) mount.removeChild(renderer.domElement)
    }
  }, [])

  return (
    <main className="hospital-game recovery-game">
      <div className="hospital-view recovery-view" ref={mountRef} />
      <header className="game-hud recovery-hud">
        <button className="hud-back" onClick={onBackHome}>← Casa</button>
        <div><strong>HOSPITAL</strong><span>Recuperación · FAMILY LIFE</span></div>
      </header>
      <section className="recovery-message">
        <span>FAMILY LIFE · RECUPERACIÓN</span>
        <h2>Todo está bien.</h2>
        <p>Tú estás descansando en la camilla. Mamá y papá están contigo.</p>
      </section>
    </main>
  )
}
