import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { createRapierPlayer, type RapierPlayer } from './rapierPlayer'

type MetroSceneProps = { babyName: string; onRecovery: () => void }

const STAGE_AUDIO_TIMES = [0, 7.12, 15.78, 21.42, 28.30, 33.44, 47.54, 61.30, 62.94]

const EXPERIENCE = [
  { title: 'HOT', lines: ['127 BPM','128 BPM','129 BPM','130 BPM','131 BPM','132 BPM','133 BPM','134 BPM','135 BPM','136 BPM','137 BPM','138 BPM','139 BPM','140 BPM'] },
  { title: 'LEGS', lines: ['118 mmHg','114 mmHg','110 mmHg','106 mmHg','102 mmHg','98 mmHg','94 mmHg','90 mmHg','86 mmHg','82 mmHg'] },
  { title: 'GREY', lines: ['First you lose colour','Then the edges'] },
  { title: 'SILENCE', lines: ['Then the sound.','And then your legs.'] },
  { title: 'FALL', lines: ['The last wobble','The vision fades','Falling'] },
  { title: '12 SEC', lines: ["You're out for about 12 seconds",'30%','6 in 10 people','See or hear things','50%','9 in 10','Twitch',"That's normal",'So what wakes you up?','12%'] },
  { title: 'FLOOR', lines: ['The fall does','Lying down, blood reaches your brain','66 mmHg','122 mmHg','PULSE 124 BPM'] },
  { title: 'FINAL', lines: ['Have you ever fainted?'] }
]

export default function MetroScene({ babyName, onRecovery }: MetroSceneProps) {
  const mountRef = useRef<HTMLDivElement>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const beepContextRef = useRef<AudioContext | null>(null)
  const moveRef = useRef({ x: 0, y: 0 })
  const cinematicStageRef = useRef(0)
  const cinematicActiveRef = useRef(false)
  const cinematicStageStartedRef = useRef(0)
  const lookRef = useRef({ yaw: 0, pitch: 0, pointer: -1, lastX: 0, lastY: 0 })
  const [experienceOpen, setExperienceOpen] = useState(false)
  const [canStartExperience, setCanStartExperience] = useState(false)
  const onRecoveryRef = useRef(onRecovery)
  onRecoveryRef.current = onRecovery
  const [experienceIndex, setExperienceIndex] = useState(0)
  const [cinematicCaption, setCinematicCaption] = useState('')
  const [countdown, setCountdown] = useState(30)

  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return
    let active = true
    let frame = 0
    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#111c2b')
    scene.fog = new THREE.Fog('#111c2b', 18, 62)
    const camera = new THREE.PerspectiveCamera(72, 1, 0.1, 100)
    camera.position.set(0, 1.68, 8)
    const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'low-power' })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.15))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.shadowMap.enabled = false
    mount.appendChild(renderer.domElement)

    scene.add(new THREE.HemisphereLight(0xb9d7ee, 0x252a35, 1.65))
    const ceilingLight = new THREE.PointLight(0xffe6bd, 1.35, 24)
    ceilingLight.position.set(0, 5.2, 1)
    scene.add(ceilingLight)
    const fillLight = new THREE.PointLight(0x83b8db, 0.8, 30)
    fillLight.position.set(-9, 3.4, -2)
    scene.add(fillLight)

    const mat = (color: string, roughness = 0.82, metalness = 0) =>
      new THREE.MeshStandardMaterial({ color, roughness, metalness })
    const floorMat = mat('#343d49')
    const wallMat = mat('#4b5664')
    const ceilingMat = mat('#202a38')
    const trimMat = mat('#d4d8d9')
    const darkMat = mat('#151c27')
    const yellowMat = mat('#e8bd52')
    const glassMat = new THREE.MeshStandardMaterial({ color: '#8fb8c9', roughness: 0.28, metalness: 0.12 })
    const trainMat = mat('#d9e0e2', 0.48, 0.18)
    const redMat = mat('#a84c48', 0.52, 0.12)
    const seatMat = mat('#496d7b')
    const box = (parent: THREE.Object3D, w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material)
      mesh.position.set(x, y, z)
      parent.add(mesh)
      return mesh
    }

    // Station shell: one compact, reusable low-poly environment.
    box(scene, 48, 0.35, 28, floorMat, 0, -0.2, 0)
    box(scene, 48, 0.4, 28, ceilingMat, 0, 6.2, 0)
    box(scene, 48, 5.8, 0.45, wallMat, 0, 2.7, -13.8)
    box(scene, 48, 5.8, 0.45, wallMat, 0, 2.7, 13.8)
    box(scene, 0.45, 5.8, 28, wallMat, -24, 2.7, 0)
    box(scene, 0.45, 5.8, 28, wallMat, 24, 2.7, 0)
    box(scene, 48, 0.16, 0.55, yellowMat, 0, 0.03, -1.55)
    box(scene, 48, 0.12, 0.22, trimMat, 0, 0.08, -1.95)

    // Track bed, rails and sleepers.
    box(scene, 48, 0.25, 5.1, darkMat, 0, -0.04, -5.6)
    for (let x = -22; x <= 22; x += 1.5) box(scene, 0.18, 0.12, 4.3, mat('#6a7074'), x, 0.1, -5.6)
    box(scene, 48, 0.18, 0.18, mat('#9da5aa', 0.35, 0.65), 0, 0.2, -7.0)
    box(scene, 48, 0.18, 0.18, mat('#9da5aa', 0.35, 0.65), 0, 0.2, -4.2)

    // Pillars, wall lights, signs and benches.
    for (let x = -20; x <= 20; x += 8) {
      box(scene, 0.7, 5.6, 0.7, trimMat, x, 2.75, 3.2)
      box(scene, 1.15, 0.16, 0.9, darkMat, x, 5.55, 3.2)
      const lamp = new THREE.PointLight(0xffdfad, 0.72, 13)
      lamp.position.set(x, 5.45, 0.2)
      scene.add(lamp)
      box(scene, 3.2, 0.16, 0.52, darkMat, x, 1.0, 5.4)
      box(scene, 3.2, 0.72, 0.18, seatMat, x, 1.42, 5.62)
      for (let leg = -1; leg <= 1; leg += 2) box(scene, 0.12, 0.9, 0.12, darkMat, x + leg * 1.2, 0.5, 5.4)
    }
    box(scene, 7.4, 0.5, 0.22, darkMat, 0, 4.65, 13.45)
    box(scene, 7.1, 0.12, 0.12, yellowMat, 0, 4.35, 13.3)
    box(scene, 4.2, 1.25, 0.6, darkMat, -17, 0.7, 10.7)
    box(scene, 3.7, 0.12, 0.7, trimMat, -17, 1.38, 10.7)
    box(scene, 4.2, 1.25, 0.6, darkMat, 17, 0.7, 10.7)
    box(scene, 3.7, 0.12, 0.7, trimMat, 17, 1.38, 10.7)

    // Train model with windows, doors and simple interior details.
    const train = new THREE.Group()
    scene.add(train)
    // Carrocería hueca: interior transitable, no un bloque sólido.
    box(train, 19, 0.22, 2.62, trainMat, 0, 0.18, -5.6)
    box(train, 19, 0.22, 2.62, trainMat, 0, 3.72, -5.6)
    box(train, 19, 3.35, 0.18, trainMat, 0, 1.95, -6.82)
    // Mamparo frontal real: la pantalla queda fijada a una superficie y no flotando.
    box(train, 0.18, 3.35, 2.62, trainMat, 9.5, 1.95, -5.6)
    box(train, 7.2, 3.35, 0.18, trainMat, -5.9, 1.95, -4.30)
    box(train, 7.2, 3.35, 0.18, trainMat, 5.9, 1.95, -4.30)
    box(train, 19.05, 0.48, 2.7, redMat, 0, 0.82, -5.6)
    box(train, 18.8, 0.12, 2.72, trimMat, 0, 3.52, -5.6)
    for (let x = -8.1; x <= 8.1; x += 2.7) {
      box(train, 1.85, 1.12, 0.055, glassMat, x, 2.42, -4.255)
      box(train, 0.12, 1.35, 0.08, darkMat, x - 1.0, 2.42, -4.2)
    }
    const doorLeft = box(train, 0.92, 2.35, 0.08, trainMat, -0.49, 1.95, -4.2)
    const doorRight = box(train, 0.92, 2.35, 0.08, trainMat, 0.49, 1.95, -4.2)
    doorLeft.userData.noCollision = true
    doorRight.userData.noCollision = true
    box(train, 0.1, 2.4, 0.1, darkMat, 0, 1.95, -4.17)
    for (let x = -7.2; x <= 7.2; x += 2.4) {
      box(train, 0.16, 0.75, 0.16, darkMat, x, 0.25, -5.6)
    }
    // Protagonista bebé: el mismo personaje que luego aparece descansando en la camilla.
    // Proporciones pequeñas y ropa de bebé; no crear una segunda mamá en el andén.
    const passenger = new THREE.Group()
    passenger.visible = false // El POV es la protagonista; evita duplicar a la bebé en el andén.
    passenger.position.set(0, 0.72, 2.25)
    scene.add(passenger)
    const babyBodyMat = mat('#d98eaa')
    const babySkinMat = mat('#edc1a7')
    const passengerTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.42, 4, 9), babyBodyMat)
    passengerTorso.position.y = 0.02
    passenger.add(passengerTorso)
    const passengerHead = new THREE.Mesh(new THREE.SphereGeometry(0.27, 14, 12), babySkinMat)
    passengerHead.position.set(0, 0.48, 0)
    passenger.add(passengerHead)
    const babyHairTuft = new THREE.Mesh(new THREE.SphereGeometry(0.105, 9, 7), mat('#493b3b'))
    babyHairTuft.scale.set(1.2, 0.55, 0.8)
    babyHairTuft.position.set(0, 0.7, -0.04)
    passenger.add(babyHairTuft)
    const passengerLegs = new THREE.Group()
    passengerLegs.position.set(0, -0.2, 0)
    passenger.add(passengerLegs)
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.25, 3, 7), mat('#e7dce2'))
      leg.position.set(side * 0.1, -0.2, 0)
      passengerLegs.add(leg)
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.24, 3, 7), babyBodyMat)
      arm.position.set(side * 0.23, 0.02, 0)
      arm.rotation.z = side * -0.28
      passenger.add(arm)
    }
    const passengerPivot = passenger

    // Interior mejorado: pasamanos, barras de sujeción y luminarias lineales de bajo coste.
    const railMat = mat('#aeb9bd',0.34,0.72)
    for (const x of [-7.8,-5.2,-2.6,0,2.6,5.2,7.8]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035,0.045,2.35,7),railMat)
      pole.position.set(x,2.0,-5.55)
      train.add(pole)
      const grip = new THREE.Mesh(new THREE.TorusGeometry(0.13,0.025,5,10),yellowMat)
      grip.position.set(x,3.02,-5.55)
      train.add(grip)
    }
    for (const x of [-6,0,6]) {
      const lampPanel = box(train,2.25,0.055,0.32,trimMat,x,3.56,-5.55)
      lampPanel.userData.noCollision = true
      const interiorLamp = new THREE.PointLight(0xd9f1ff,0.42,5)
      interiorLamp.position.set(x,3.25,-5.55)
      train.add(interiorLamp)
    }
    // Molduras de ventanas y franjas de seguridad junto a las puertas.
    for (let x=-8.1;x<=8.1;x+=2.7) {
      box(train,1.94,0.075,0.07,trimMat,x,3.02,-4.2)
      box(train,1.94,0.075,0.07,trimMat,x,1.82,-4.2)
    }
    box(train,0.08,2.42,0.08,yellowMat,-1.02,1.95,-4.18)
    box(train,0.08,2.42,0.08,yellowMat,1.02,1.95,-4.18)

    // Pantalla informativa 3D dentro del vagón (CanvasTexture, no overlay HTML).
    const displayCanvas = document.createElement('canvas')
    displayCanvas.width = 1024
    displayCanvas.height = 512
    const displayContext = displayCanvas.getContext('2d')!
    const displayTexture = new THREE.CanvasTexture(displayCanvas)
    displayTexture.colorSpace = THREE.SRGBColorSpace
    const displayMaterial = new THREE.MeshBasicMaterial({ map: displayTexture })
    const display = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.8), displayMaterial)
    // Panel montado sobre el mamparo frontal x=9.5 y orientado hacia el interior.
    display.position.set(3.6, 2.65, -5.6)
    display.rotation.y = -Math.PI / 2
    train.add(display)
    // Escena vascular: el tren se transforma en un túnel orgánico durante LEGS.
    const vesselWorld = new THREE.Group()
    vesselWorld.position.set(0, 1.2, -5.25)
    scene.add(vesselWorld)
    const vesselShell = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 4.8, 34, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0x6f101b, side: THREE.BackSide, transparent: true, opacity: 0.76 }))
    vesselShell.rotation.x = Math.PI / 2
    vesselShell.position.z = -12
    vesselWorld.add(vesselShell)
    const vesselCells: THREE.Mesh[] = []
    const vesselCellMat = [0xb51f32, 0xe13b49, 0x851526].map(color => new THREE.MeshStandardMaterial({ color, roughness: 0.45, emissive: color, emissiveIntensity: 0.18 }))
    for (let i = 0; i < 42; i++) {
      const cell = new THREE.Mesh(new THREE.SphereGeometry(0.2 + (i % 4) * 0.035, 10, 8), vesselCellMat[i % vesselCellMat.length])
      cell.scale.set(1.55, 0.62, 1)
      cell.position.set(Math.sin(i * 2.1) * 3.5, Math.cos(i * 1.3) * 2.8, -1 - ((i * 7) % 30))
      vesselWorld.add(cell)
      vesselCells.push(cell)
    }
    vesselWorld.visible = false

    // Túnel abstracto violeta/celeste para la sección YOU ARE OUT.
    const neonTunnel = new THREE.Group()
    neonTunnel.position.set(0, 1.1, -5.25)
    scene.add(neonTunnel)
    const neonMaterials = [0x9a5cff, 0x54dfff, 0xff72d2, 0x7d8bff].map(color => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.72 }))
    for (let i = 0; i < 12; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.5 + (i % 3) * 0.22, 0.045, 6, 36), neonMaterials[i % neonMaterials.length])
      ring.position.z = -i * 2.7
      ring.scale.set(1 + Math.sin(i) * 0.12, 1 + Math.cos(i) * 0.12, 1)
      neonTunnel.add(ring)
    }
    const tunnelLights = [0x9a5cff, 0x54dfff, 0xff72d2].map((color, i) => {
      const light = new THREE.PointLight(color, 2.1, 15)
      light.position.set((i - 1) * 2.1, (i % 2 ? 1.8 : -1.6), -7 - i * 7)
      neonTunnel.add(light)
      return light
    })
    neonTunnel.visible = false

    const bloodCells = new THREE.Group()
    train.add(bloodCells)
    const bloodCellMaterials = ['#c92338', '#9a5cff', '#56dfff', '#64f09a'].map(color => new THREE.MeshStandardMaterial({ color, roughness: .48, emissive: color, emissiveIntensity: .18 }))
    const bloodCellMeshes: THREE.Mesh[] = []
    for (let i = 0; i < 22; i++) {
      const cell = new THREE.Mesh(new THREE.SphereGeometry(.13, 10, 8), bloodCellMaterials[i % bloodCellMaterials.length])
      cell.scale.set(1.55, .72, 1)
      cell.position.set(Math.sin(i * 2.4) * 7.8, .7 + (i % 5) * .55, -4.8 - ((i * 7) % 18) * .1)
      bloodCells.add(cell)
      bloodCellMeshes.push(cell)
    }
    bloodCells.visible = false
    const colorLights = [
      new THREE.PointLight(0x9a5cff, 1.8, 13),
      new THREE.PointLight(0x56dfff, 1.8, 13),
      new THREE.PointLight(0x64f09a, 1.8, 13)
    ]
    colorLights[0].position.set(-5, 2.5, -5.5)
    colorLights[1].position.set(0, 2.5, -5.5)
    colorLights[2].position.set(5, 2.5, -5.5)
    colorLights.forEach(light => train.add(light))
    const drawDisplay = (stage: number, line: number, bpm: number, pressure: number, progress: number) => {
      displayContext.fillStyle = '#071522'
      displayContext.fillRect(0, 0, 1024, 512)
      displayContext.strokeStyle = '#54c9e8'
      displayContext.lineWidth = 10
      displayContext.strokeRect(12, 12, 1000, 488)
      displayContext.fillStyle = '#8de8ff'
      displayContext.font = 'bold 38px Arial'
      displayContext.fillText('FAMILY LIFE  ·  ' + (EXPERIENCE[stage]?.title ?? '12 SEC'), 48, 76)
      displayContext.fillStyle = '#ffffff'
      displayContext.textAlign = 'center'
      displayContext.font = 'bold 58px Arial'
      displayContext.fillText(EXPERIENCE[stage]?.lines[line] ?? '', 512, 215, 900)
      displayContext.textAlign = 'left'
      displayContext.fillStyle = '#ff6474'
      displayContext.font = 'bold 58px Arial'
      displayContext.fillText(bpm + ' BPM', 64, 345)
      displayContext.fillStyle = '#72e5b2'
      displayContext.fillText(pressure + ' mmHg', 570, 345)
      if (stage === 0) {
        displayContext.fillStyle = '#ffffff'
        displayContext.font = 'bold 34px Arial'
        displayContext.fillText('YOU WILL FAINT IN ' + Math.max(0, 30 - Math.floor(audioRef.current?.currentTime ?? 0)) + ' SECONDS', 48, 130)
      }
      if (stage === 5 || stage === 6) {
        const colorProgress = stage === 5 ? THREE.MathUtils.clamp((progress - 0.08) / 0.84, 0, 1) : THREE.MathUtils.clamp(progress, 0, 1)
        const percent = Math.round((stage === 5 ? 30 : 0) + (stage === 5 ? 70 : 100) * colorProgress)
        displayContext.fillStyle = '#243746'
        displayContext.fillRect(64, 390, 896, 22)
        const gradient = displayContext.createLinearGradient(64, 0, 960, 0)
        gradient.addColorStop(0, '#9a5cff')
        gradient.addColorStop(0.5, '#56dfff')
        gradient.addColorStop(1, '#64f09a')
        displayContext.fillStyle = gradient
        displayContext.fillRect(64, 390, 896 * colorProgress, 22)
        displayContext.fillStyle = '#ffffff'
        displayContext.font = 'bold 30px Arial'
        displayContext.fillText('COLOR ' + percent + '%', 64, 452)
      } else {
        displayContext.fillStyle = '#9bb8c8'
        displayContext.font = '28px Arial'
        displayContext.fillText('SIMULACIÓN NARRATIVA', 48, 450)
      }
      displayTexture.needsUpdate = true
    }
    const headlight = new THREE.PointLight(0xffe5b7, 0.8, 9)
    headlight.position.set(9.3, 2.1, -4.2)
    train.add(headlight)
    const frontMarker = new THREE.Mesh(new THREE.BoxGeometry(0.12,0.24,0.48),new THREE.MeshBasicMaterial({color:'#dff7ff'}))
    frontMarker.position.set(9.36,1.25,-4.55)
    train.add(frontMarker)
    const rearMarker = new THREE.Mesh(new THREE.BoxGeometry(0.12,0.24,0.48),new THREE.MeshBasicMaterial({color:'#ff6c68'}))
    rearMarker.position.set(-9.36,1.25,-4.55)
    train.add(rearMarker)
    train.position.x = -25
    let screenDrawAt = 0
    let physicsPlayer: RapierPlayer | null = null
    let physicsStarting = false
    let displayedBpm = 127
    let displayedPressure = 118
    let trainStopped = false
    let trainArrival = 0
    let boardingStarted = false
    let screenShown = false
    let boardingStart = 0
    let boardingFrom: THREE.Vector3 | null = null
    const boardingTo = new THREE.Vector3(0, 1.68, -5.25)
    const trainForwardYaw = -Math.PI / 2

    const clock = new THREE.Clock()
    let lastTrainMove = 0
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

    const keyDown = (event: KeyboardEvent) => {
      if (event.key === 'w' || event.key === 'ArrowUp') moveRef.current.y = 1
      if (event.key === 's' || event.key === 'ArrowDown') moveRef.current.y = -1
      if (event.key === 'a' || event.key === 'ArrowLeft') moveRef.current.x = -1
      if (event.key === 'd' || event.key === 'ArrowRight') moveRef.current.x = 1
    }
    const keyUp = (event: KeyboardEvent) => {
      if (['w','s','ArrowUp','ArrowDown'].includes(event.key)) moveRef.current.y = 0
      if (['a','d','ArrowLeft','ArrowRight'].includes(event.key)) moveRef.current.x = 0
    }
    window.addEventListener('keydown', keyDown)
    window.addEventListener('keyup', keyUp)

    const animate = () => {
      if (!active) return
      frame = requestAnimationFrame(animate)
      const delta = Math.min(clock.getDelta(), 0.04)
      const t = clock.elapsedTime
      if (cinematicActiveRef.current) {
        const stage = cinematicStageRef.current
        const audioTime = audioRef.current?.currentTime ?? 0
        const stageProgress = THREE.MathUtils.clamp((audioTime - STAGE_AUDIO_TIMES[stage]) / Math.max(0.01, STAGE_AUDIO_TIMES[stage + 1] - STAGE_AUDIO_TIMES[stage]), 0, 1)
        if (stage === 0) displayedBpm = 127 + Math.min(13, Math.floor(stageProgress * 14))
        if (stage >= 4) displayedBpm = 124
        if (stage === 1) displayedPressure = 118 - Math.min(36, Math.floor(stageProgress * 37))
        if (stage === 6) displayedPressure = Math.round(66 + 56 * stageProgress)
        const audio = audioRef.current
        if (audio) {
          if (stage <= 1) audio.volume = 1
          else if (stage === 2) audio.volume = 1 - 0.65 * stageProgress
          else if (stage === 3) audio.volume = 0.35 - 0.25 * stageProgress
          else if (stage === 4 || stage === 5) audio.volume = 0.1
          else if (stage === 6) audio.volume = 0.1 + 0.9 * stageProgress
          else audio.volume = 1
        }
        if (t - screenDrawAt > 0.12) {
          drawDisplay(stage, Math.min(EXPERIENCE[stage].lines.length - 1, Math.floor(stageProgress * EXPERIENCE[stage].lines.length)), displayedBpm, displayedPressure, stageProgress)
          screenDrawAt = t
        }
      }
      if (!trainStopped) {
        train.position.x = Math.min(0, train.position.x + delta * 4.2)
        if (train.position.x >= 0) {
          trainStopped = true
          trainArrival = t
          if (!physicsStarting) {
            physicsStarting = true
            void createRapierPlayer(scene, camera, { minX: -21.5, maxX: 21.5, minZ: -11.5, maxZ: 11.5 }, { ignoreSpawnOverlapRadius: 1.1 })
              .then(player => { if (active) physicsPlayer = player; else player.dispose() })
              .catch(error => console.error('Metro physics initialization failed:', error))
          }
        }
      } else {
        const elapsed = t - trainArrival
        const opening = elapsed > 2.5 && elapsed < 5.5
        const closing = elapsed > 12 && elapsed < 14.8
        const target = opening ? 0.58 : 0
        const speed = 1.6 * delta
        doorLeft.position.x = THREE.MathUtils.damp(doorLeft.position.x, -0.49 - target, speed, delta)
        doorRight.position.x = THREE.MathUtils.damp(doorRight.position.x, 0.49 + target, speed, delta)
        if (elapsed > 5.5 && !boardingStarted) {
          boardingStarted = true
          boardingStart = t
          boardingFrom = camera.position.clone()
        }
        if (boardingStarted && !screenShown && boardingFrom) {
          const progress = THREE.MathUtils.clamp((t - boardingStart) / 2.8, 0, 1)
          const eased = progress * progress * (3 - 2 * progress)
          camera.position.lerpVectors(boardingFrom, boardingTo, eased)
          // Entrada automática corriendo por las puertas del vagón.
          camera.position.y += Math.sin(progress * Math.PI * 22) * 0.055 * (1 - progress)
          camera.position.x += Math.sin(progress * Math.PI * 10) * 0.035 * (1 - progress)
          lookRef.current.yaw = trainForwardYaw
          lookRef.current.pitch = 0
          physicsPlayer?.teleport(camera.position.x, camera.position.y, camera.position.z)
          if (progress >= 1) {
            screenShown = true
            if (babyName.trim()) setCanStartExperience(true)
          }
        }
        if (closing && train.position.x === 0) lastTrainMove = t
        if (t - lastTrainMove > 15 && t - trainArrival > 15 && !boardingStarted) {
          train.position.x = -25
          doorLeft.position.x = -0.49
          doorRight.position.x = 0.49
          trainStopped = false
          trainArrival = 0
          lastTrainMove = t
          boardingStarted = false
          screenShown = false
          boardingFrom = null
        }
      }

      const yaw = lookRef.current.yaw
      const forward = moveRef.current.y
      const sideways = moveRef.current.x
      const direction = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw))
      const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw))
      const moveX = (direction.x * forward + right.x * sideways) * delta * 3.2
      const moveZ = (direction.z * forward + right.z * sideways) * delta * 3.2
      if (physicsPlayer && !cinematicActiveRef.current) physicsPlayer.move(moveX, moveZ)
      else if (!physicsPlayer) {
        camera.position.x = THREE.MathUtils.clamp(camera.position.x + moveX, -21.5, 21.5)
        camera.position.z = THREE.MathUtils.clamp(camera.position.z + moveZ, -11.5, 11.5)
      }
      camera.position.y = 1.68
      camera.rotation.order = 'YXZ'
      camera.rotation.y = yaw
      camera.rotation.x = lookRef.current.pitch
      if (cinematicActiveRef.current) {
        const phase = cinematicStageRef.current
        const phaseAudioTime = audioRef.current?.currentTime ?? 0
        const phaseProgress = THREE.MathUtils.clamp((phaseAudioTime - STAGE_AUDIO_TIMES[phase]) / Math.max(0.01, STAGE_AUDIO_TIMES[phase + 1] - STAGE_AUDIO_TIMES[phase]), 0, 1)
        if (phase <= 1) {
          passengerPivot.position.y = 0.96
          passengerPivot.rotation.z = Math.sin(t * (phase === 0 ? 2.2 : 4.2)) * (phase === 0 ? 0.025 : 0.07)
        } else if (phase === 2 || phase === 3) {
          passengerPivot.position.y = THREE.MathUtils.lerp(0.96, 0.76, phaseProgress)
          passengerPivot.rotation.z = Math.sin(t * 7) * 0.1
        } else {
          passengerPivot.position.y = THREE.MathUtils.lerp(0.76, 0.36, phase === 4 ? phaseProgress : 1)
          passengerPivot.rotation.z = THREE.MathUtils.lerp(0, Math.PI / 2, phase === 4 ? phaseProgress : 1)
        }
        const elapsed = (audioRef.current?.currentTime ?? 0) - STAGE_AUDIO_TIMES[phase]
        const progress = THREE.MathUtils.clamp(elapsed / Math.max(0.01, STAGE_AUDIO_TIMES[phase + 1] - STAGE_AUDIO_TIMES[phase]), 0, 1)
        if (phase === 0) {
          camera.position.y = 1.68 + Math.sin(t * 9) * 0.045
          camera.rotation.z = Math.sin(t * 7.5) * 0.018
          renderer.domElement.style.filter = 'blur(1.2px) saturate(1.25)'
        } else if (phase === 1) {
          camera.position.y = 1.62 - progress * 0.12
          camera.rotation.z = Math.sin(t * 5) * 0.012
          renderer.domElement.style.filter = 'blur(0.4px) saturate(1.35) contrast(1.08)'
        } else if (phase === 2) {
          camera.position.y = 1.48
          renderer.domElement.style.filter = 'grayscale(' + progress + ') brightness(' + (1 - progress * 0.22) + ')'
        } else if (phase === 3) {
          camera.position.y = 1.48
          renderer.domElement.style.filter = 'grayscale(1) brightness(0.72)'
        }
        if (phase === 4) {
          camera.position.y = THREE.MathUtils.lerp(1.48, 0.68, progress)
          camera.rotation.x = THREE.MathUtils.lerp(0, -0.32, progress)
          camera.rotation.z = THREE.MathUtils.lerp(0, 0.16, progress)
          renderer.domElement.style.filter = 'grayscale(1) blur(' + (progress * 1.4) + 'px) brightness(' + (1 - progress * 0.35) + ')'
        }
        if (phase === 5) {
          camera.position.y = 1.1 + Math.sin(t * 1.4) * 0.08
          const turnWindow = THREE.MathUtils.smoothstep(progress, 0.46, 0.50) * (1 - THREE.MathUtils.smoothstep(progress, 0.60, 0.64))
          camera.rotation.y = yaw + turnWindow * Math.PI * 2
          camera.rotation.x = -0.12
          camera.rotation.z = 0
          const blackout = THREE.MathUtils.smoothstep(progress, 0.91, 0.99)
          renderer.domElement.style.filter = 'grayscale(' + (1 - THREE.MathUtils.clamp((progress - 0.08) / 0.84, 0, 1)) + ') brightness(' + (1 - blackout) + ')'
        }
        if (phase === 6) {
          camera.position.y = THREE.MathUtils.lerp(0.68, 1.15, progress)
          camera.rotation.y = yaw
          camera.rotation.x = THREE.MathUtils.lerp(-0.12, 0, progress)
          camera.rotation.z = 0
          renderer.domElement.style.filter = 'grayscale(' + (1 - progress) + ') brightness(' + (0.72 + progress * 0.28) + ')'
        }
        if (phase === 7) {
          camera.position.y = 1.15
          camera.rotation.y = yaw
          camera.rotation.x = 0
          renderer.domElement.style.filter = 'none'
        }
      } else {
        camera.rotation.z = 0
        renderer.domElement.style.filter = 'none'
      }
      const activeStage = cinematicStageRef.current
      train.visible = !(cinematicActiveRef.current && activeStage === 1)
      if (!cinematicActiveRef.current || activeStage !== 5) scene.background.set('#111c2b')
      vesselWorld.visible = cinematicActiveRef.current && activeStage === 1
      neonTunnel.visible = cinematicActiveRef.current && activeStage === 5
      vesselCells.forEach((cell, index) => {
        cell.position.z += delta * (activeStage === 1 ? 2.2 : 0)
        if (cell.position.z > 2) cell.position.z = -30
        cell.position.x += Math.sin(t * 1.2 + index) * delta * 0.12
        cell.rotation.z += delta * 0.35
      })
      neonTunnel.rotation.z = cinematicActiveRef.current && activeStage === 5 ? Math.sin(t * 0.55) * 0.08 : 0
      neonTunnel.children.forEach((object, index) => { if (object instanceof THREE.Mesh) object.rotation.z += delta * (index % 2 ? 0.18 : -0.14) })
      bloodCells.visible = cinematicActiveRef.current && activeStage === 5
      if (bloodCells.visible) bloodCellMeshes.forEach((cell, index) => { cell.position.x = Math.sin(t * .65 + index * 1.7) * (2.4 + index % 5); cell.position.y = .65 + (index % 5) * .48 + Math.sin(t * 1.3 + index) * .16; cell.rotation.z += delta * .5 })
      if (cinematicActiveRef.current && cinematicStageRef.current === 5) {
        const glow = (Math.sin(t * 2.1) + 1) * 0.5
        scene.background = new THREE.Color().setRGB(0.08 + glow * 0.12, 0.12 + glow * 0.18, 0.22 + glow * 0.2)
      }
      renderer.render(scene, camera)
    }
    animate()

    const onPointerDown = (event: PointerEvent) => {
      if ((event.target as HTMLElement).closest('button, .metro-joystick')) return
      lookRef.current.pointer = event.pointerId
      lookRef.current.lastX = event.clientX
      lookRef.current.lastY = event.clientY
      mount.setPointerCapture?.(event.pointerId)
    }
    const onPointerMove = (event: PointerEvent) => {
      if (lookRef.current.pointer !== event.pointerId) return
      const dx = event.clientX - lookRef.current.lastX
      const dy = event.clientY - lookRef.current.lastY
      lookRef.current.lastX = event.clientX
      lookRef.current.lastY = event.clientY
      lookRef.current.yaw -= dx * 0.004
      lookRef.current.pitch = THREE.MathUtils.clamp(lookRef.current.pitch - dy * 0.003, -0.85, 0.85)
    }
    const onPointerUp = (event: PointerEvent) => {
      if (lookRef.current.pointer === event.pointerId) lookRef.current.pointer = -1
    }
    mount.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)

    return () => {
      active = false
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('keydown', keyDown)
      window.removeEventListener('keyup', keyUp)
      mount.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      scene.traverse(object => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose()
          const materials = Array.isArray(object.material) ? object.material : [object.material]
          materials.forEach(material => material.dispose())
        }
      })
      audioRef.current?.pause()
      audioRef.current = null
      if (beepContextRef.current) {
        void beepContextRef.current.close()
        beepContextRef.current = null
      }
      physicsPlayer?.dispose()
      displayTexture.dispose()
      displayMaterial.dispose()
      bloodCellMaterials.forEach(material => material.dispose())
      renderer.dispose()
      if (renderer.domElement.parentElement === mount) mount.removeChild(renderer.domElement)
    }
  }, [])

  useEffect(() => {
    cinematicActiveRef.current = experienceOpen
    cinematicStageRef.current = experienceIndex
    cinematicStageStartedRef.current = performance.now()
  }, [experienceOpen, experienceIndex])

  // Pitido breve y suave al entrar en SILENCE, sincronizado con la narración.
  useEffect(() => {
    const context = beepContextRef.current
    if (!experienceOpen || experienceIndex !== 3 || !context) return
    if (context.state === 'suspended') void context.resume()
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    oscillator.type = 'sine'
    oscillator.frequency.value = 880
    gain.gain.setValueAtTime(0.0001, context.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.075, context.currentTime + 0.08)
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 1.35)
    oscillator.connect(gain)
    gain.connect(context.destination)
    oscillator.start()
    oscillator.stop(context.currentTime + 1.4)
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect() }
  }, [experienceOpen, experienceIndex])

  // El audio original es el único reloj de la cinemática. Los cortes usan
  // las entradas reales de la narración para que texto, cámara y efectos no se desfasen.
  useEffect(() => {
    if (!experienceOpen) return
    const audio = audioRef.current
    if (!audio) return
    const boundaries = [0, 7.12, 15.78, 21.42, 28.30, 33.44, 47.54, 61.30]
    const cues: Array<[number, string]> = [
      [0, 'YOU WILL FAINT IN 30 SECONDS'], [3.1, "YOU'RE STANDING. IT'S HOT"],
      [7.12, 'YOUR BLOOD SINKS INTO YOUR LEGS'], [12.1, 'YOUR BODY SHOULD PUSH IT BACK UP'],
      [15.78, 'INSTEAD, IT HITS THE BRAKES'], [21.42, 'THEN THE EDGES'], [25.0, 'THEN THE SOUND'],
      [28.3, 'AND THEN YOUR LEGS'], [33.44, 'YOU ARE OUT'], [37.0, '6 IN 10 PEOPLE SEE OR HEAR THINGS'],
      [41.0, "9 IN 10 TWITCH. THAT'S NORMAL"], [45.0, 'SO WHAT WAKES YOU UP?'],
      [47.54, 'THE FALL DOES'], [52.0, 'LYING DOWN, BLOOD REACHES YOUR BRAIN'],
      [57.0, '1 IN 3 PEOPLE FAINT AT LEAST ONCE'], [61.3, 'HAVE YOU EVER FAINTED?']
    ]
    const syncStage = () => {
      const time = audio.currentTime
      const cue = [...cues].reverse().find(([at]) => time >= at)?.[1] ?? ''
      setCinematicCaption(current => current === cue ? current : cue)
      setCountdown(Math.max(0, 30 - Math.floor(time)))
      let next = 0
      for (let i = boundaries.length - 1; i >= 0; i--) {
        if (time >= boundaries[i]) { next = i; break }
      }
      setExperienceIndex(current => current === next ? current : next)
    }
    const interval = window.setInterval(syncStage, 40)
    const finish = () => {
      window.clearInterval(interval)
      setExperienceOpen(false)
      onRecoveryRef.current()
    }
    audio.addEventListener('ended', finish, { once: true })
    syncStage()
    return () => {
      window.clearInterval(interval)
      audio.removeEventListener('ended', finish)
    }
  }, [experienceOpen])


  const startExperience = () => {
    const audio = new Audio('/audio/This%20is%20what%20happens%20right%20before%20you%20faint%20%23medicalfacts%20%23science%20%23fainting.mp3')
    audio.preload = 'auto'
    audio.volume = 1
    audioRef.current = audio
    if (typeof window.AudioContext !== 'undefined') {
      if (!beepContextRef.current || beepContextRef.current.state === 'closed') beepContextRef.current = new window.AudioContext()
      if (beepContextRef.current.state === 'suspended') void beepContextRef.current.resume()
    }
    void audio.play().catch(error => { console.error('Metro narration playback failed:', error); setExperienceOpen(false) })
    setCanStartExperience(false)
    setExperienceIndex(0)
    setCinematicCaption('YOU WILL FAINT IN 30 SECONDS')
    setCountdown(30)
    setExperienceOpen(true)
  }

  return (
    <main aria-label={"Metro FAMILY LIFE · " + babyName} className={"hospital-game metro-game " + (experienceOpen ? "metro-stage-" + experienceIndex : "metro-stage-idle")}>
      <div className="hospital-view metro-view" ref={mountRef} />
      <header className="game-hud metro-hud">
        <div><strong>METRO</strong><span>Estación central · FAMILY LIFE</span></div>
      </header>
      <div className="metro-sign">LÍNEA FAMILIAR <span>·</span> ANDÉN 01</div>
      {canStartExperience && !experienceOpen && <button className="metro-start-experience" onClick={startExperience}>EXPERIENCIA</button>}
      {experienceOpen && <>
        <div className="metro-auto-label">SECUENCIA AUTOMÁTICA · {experienceIndex + 1} / {EXPERIENCE.length}</div>
        <div aria-live="polite" style={{ position: 'absolute', zIndex: 8, left: '5%', right: '5%', bottom: '12%', textAlign: 'center', pointerEvents: 'none', color: '#fff', fontWeight: 900, fontSize: 'clamp(17px, 4.2vw, 30px)', lineHeight: 1.12, letterSpacing: '0.035em', textShadow: '0 2px 5px #000, 0 0 14px #000', padding: '8px 12px' }}>{cinematicCaption}</div>
        {experienceIndex === 0 && <div style={{ position: 'absolute', zIndex: 7, top: '18%', right: '6%', color: '#fff', fontWeight: 900, fontSize: 'clamp(16px, 3vw, 24px)', textShadow: '0 2px 6px #000', pointerEvents: 'none' }}>{countdown}s · {127 + Math.min(13, Math.floor((30 - countdown) * 13 / 7))} BPM</div>}
      </>}
    </main>
  )
}
