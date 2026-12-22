import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { createRapierPlayer, type RapierPlayer } from './rapierPlayer'
import { buyHouseholdItem, HOUSEHOLD_CATALOG, INITIAL_HOUSEHOLD, type HouseholdSave } from './householdSystem'
import VehiclePanel from './VehiclePanel'

function getBabyOutfitPalette(): { main: string; accent: string; detail: string } {
  try {
    const save = JSON.parse(localStorage.getItem('family-life-household-v1') || '{}')
    const outfit = save.equipped?.babyOutfit
    const palettes: Record<string, { main: string; accent: string; detail: string }> = {
      'clothes-baby-floral': { main: '#d98eaa', accent: '#fff0f4', detail: '#a94e79' },
      'clothes-baby-yellow': { main: '#e8c65d', accent: '#fff1bd', detail: '#b27a35' },
      'clothes-baby-blue': { main: '#79b9d5', accent: '#e8f7ff', detail: '#477eaa' },
      'clothes-baby-mint': { main: '#83c5a8', accent: '#eaffef', detail: '#438c70' },
      'clothes-baby-lilac': { main: '#ad9bd8', accent: '#f4efff', detail: '#7561a8' }
    }
    if (outfit && palettes[outfit]) return palettes[outfit]
  } catch { /* Use the default outfit when no save is available. */ }
  return { main: '#d98eaa', accent: '#fff0f4', detail: '#a94e79' }
}

type HospitalSceneProps = { babyName: string; onExit: () => void; onGoHome: () => void }

export default function HospitalScene({ babyName, onExit, onGoHome }: HospitalSceneProps) {
  const mountRef = useRef<HTMLDivElement>(null)
  const [message, setMessage] = useState('Estás en la habitación del hospital. Tu familia está contigo.')
  const [showBirthMoment, setShowBirthMoment] = useState(true)
  useEffect(() => {
    const timer = window.setTimeout(() => setShowBirthMoment(false), 5600)
    return () => window.clearTimeout(timer)
  }, [])
  const [stick, setStick] = useState({ x: 0, y: 0 })
  const [needs, setNeeds] = useState({ calm: 82, sleep: 94, comfort: 88, hunger: 76 })
  const needsRef = useRef(needs)
  useEffect(() => { needsRef.current = needs }, [needs])
  const babyMood = needs.calm < 55 ? 'Necesita tranquilidad' : needs.comfort < 55 ? 'Necesita comodidad' : needs.sleep < 55 ? 'Tiene sueño' : 'Está tranquila'
  const [clockMinutes, setClockMinutes] = useState(9 * 60 + 15)
  const [dayNumber, setDayNumber] = useState(1)
  const [shopOpen, setShopOpen] = useState(false)
  const [vehicleOpen, setVehicleOpen] = useState(false)
  const [shopCategory, setShopCategory] = useState<'food' | 'kitchen' | 'furniture' | 'care'>('food')
  const [household, setHousehold] = useState<HouseholdSave>(() => {
    try { const saved = localStorage.getItem('family-life-household-v1'); return saved ? { ...INITIAL_HOUSEHOLD, ...JSON.parse(saved), shoppingBag: JSON.parse(saved).shoppingBag ?? {} } : INITIAL_HOUSEHOLD } catch { return INITIAL_HOUSEHOLD }
  })
  useEffect(() => { localStorage.setItem('family-life-household-v1', JSON.stringify(household)); window.dispatchEvent(new CustomEvent('family-life-shopping-bag', { detail: { count: Object.values(household.shoppingBag ?? {}).reduce((sum, value) => sum + value, 0) } })) }, [household])
  const purchaseVehicleOrFuel = (_id: string, price: number) => {
    if (household.money < price) { setMessage('No alcanza el dinero familiar.'); return }
    setHousehold(previous => ({ ...previous, money: previous.money - price }))
  }
  const loadBagsIntoTrunk = (contents: Record<string, number>) => {
    setHousehold(previous => {
      const shoppingBag = { ...(previous.shoppingBag ?? {}) }
      for (const [id, quantity] of Object.entries(contents)) {
        shoppingBag[id] = Math.max(0, (shoppingBag[id] ?? 0) - quantity)
        if (!shoppingBag[id]) delete shoppingBag[id]
      }
      return { ...previous, shoppingBag, vehicleTrunk: { ...(previous.vehicleTrunk ?? {}), ...contents } }
    })
    setMessage('Las bolsas están guardadas en el maletero. ¡Ahora puedes conducir!')
  }
  const unloadBagsAtHome = (contents: Record<string, number>) => {
    setHousehold(previous => {
      const inventory = { ...previous.inventory }
      for (const [id, quantity] of Object.entries(contents)) inventory[id] = (inventory[id] ?? 0) + quantity
      return { ...previous, inventory, vehicleTrunk: {} }
    })
    setMessage('Compras descargadas en casa y guardadas en la despensa.')
  }
  const purchaseItem = (itemId: string) => {
    const result = buyHouseholdItem(household, itemId)
    if (!result.ok) {
      setMessage(result.reason === 'money' ? 'No alcanza el dinero familiar para esta compra.' : 'Este objeto ya está comprado.')
      return
    }
    setHousehold(result.save)
    const item = HOUSEHOLD_CATALOG.find(entry => entry.id === itemId)
    setMessage(item?.category === 'food' ? `Compraste ${item?.name}. Lo llevas en la bolsa; todavía no está en la despensa.` : `Compraste ${item?.name}. Quedó registrado entre los objetos de la familia.`)
  }

  useEffect(() => {
    const clock = window.setInterval(() => {
      setClockMinutes(previous => {
        const next = previous + 1
        if (next >= 24 * 60) {
          setDayNumber(day => day + 1)
          return 0
        }
        return next
      })
    }, 2000)
    return () => window.clearInterval(clock)
  }, [])
  const joystickRef = useRef<HTMLDivElement>(null)
  const joystickPointer = useRef<number | null>(null)

  const updateJoystick = (event: React.PointerEvent<HTMLDivElement>) => {
    if (joystickPointer.current !== event.pointerId || !joystickRef.current) return
    const rect = joystickRef.current.getBoundingClientRect()
    const radius = rect.width * 0.34
    const dx = event.clientX - (rect.left + rect.width / 2)
    const dy = event.clientY - (rect.top + rect.height / 2)
    const distance = Math.hypot(dx, dy)
    const scale = distance > radius ? radius / distance : 1
    const x = dx * scale
    const y = dy * scale
    setStick({ x, y })
    window.dispatchEvent(new CustomEvent('family-life-move', {
      detail: { forward: -y / radius, sideways: x / radius }
    }))
  }

  const endJoystick = (event: React.PointerEvent<HTMLDivElement>) => {
    if (joystickPointer.current !== event.pointerId) return
    joystickPointer.current = null
    setStick({ x: 0, y: 0 })
    window.dispatchEvent(new CustomEvent('family-life-move', { detail: { forward: 0, sideways: 0 } }))
  }

  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return

    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#b9cbd0')
    scene.fog = new THREE.Fog('#b9cbd0', 9, 24)

    const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 60)
    camera.position.set(-2.45, 1.04, 0.98)
    camera.rotation.order = 'YXZ'
    scene.add(camera)

    const carriedBag = new THREE.Group()
    const bagMaterial = new THREE.MeshStandardMaterial({ color: '#c99a63', roughness: 1 })
    const bagBody = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.38, 0.24), bagMaterial)
    bagBody.position.y = -0.02
    carriedBag.add(bagBody)
    const bagHandleMaterial = new THREE.MeshStandardMaterial({ color: '#79583e', roughness: 1 })
    const bagHandle = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.012, 5, 12, Math.PI), bagHandleMaterial)
    bagHandle.position.set(0, 0.19, 0)
    bagHandle.rotation.z = Math.PI
    carriedBag.add(bagHandle)
    carriedBag.position.set(0.48, -0.43, -0.82)
    carriedBag.rotation.z = -0.12
    try { const initialSave = JSON.parse(localStorage.getItem('family-life-household-v1') || '{}'); const initialCount = Object.values(initialSave.shoppingBag ?? {}).reduce((sum: number, value: unknown) => sum + Number(value || 0), 0); carriedBag.visible = initialCount > 0; carriedBag.scale.setScalar(Math.min(1.25, 0.82 + initialCount * 0.035)) } catch { carriedBag.visible = false }
    camera.add(carriedBag)
    const onShoppingBagChange = (event: Event) => {
      const count = (event as CustomEvent<{ count: number }>).detail?.count ?? 0
      carriedBag.visible = count > 0
      carriedBag.scale.setScalar(Math.min(1.25, 0.82 + count * 0.035))
    }
    window.addEventListener('family-life-shopping-bag', onShoppingBagChange)

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'low-power' })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35))
    renderer.shadowMap.enabled = false
    renderer.outputColorSpace = THREE.SRGBColorSpace
    mount.appendChild(renderer.domElement)

    scene.add(new THREE.HemisphereLight(0xe8f5ff, 0x6d7b78, 2.0))
    const softLight = new THREE.DirectionalLight(0xffe5c4, 1.25)
    softLight.position.set(-3, 6, 4)
    scene.add(softLight)

    const mat = (color: string, roughness = 0.85) => new THREE.MeshStandardMaterial({ color, roughness })
    const floorMat = mat('#c5bcae')
    const wallMat = mat('#e6eee9')
    const blueMat = mat('#9bbdc6')
    const woodMat = mat('#b88f70')
    const whiteMat = mat('#f7f6ef')
    const darkMat = mat('#46515a')

    function block(w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material)
      mesh.position.set(x, y, z)
      scene.add(mesh)
      return mesh
    }

    block(12, 0.18, 12, floorMat, 0, -0.1, 0)
    // Habitación cerrada con muros completos y cielo raso.
    block(12, 5, 0.18, wallMat, 0, 2.4, -3)
    block(0.18, 5, 12, wallMat, -6, 2.4, 0)
    block(0.18, 5, 12, wallMat, 6, 2.4, 0)
    block(12, 5, 0.18, wallMat, 0, 2.4, 6)
    block(11.8, 0.16, 11.8, mat('#f2f1e9'), 0, 4.92, 0)

    // Ventana amplia y luz suave de mañana.
    block(2.7, 1.8, 0.12, mat('#8bb7c8'), -2.2, 2.65, -2.88)
    block(2.85, 0.12, 0.18, whiteMat, -2.2, 3.58, -2.78)
    block(2.85, 0.12, 0.18, whiteMat, -2.2, 1.72, -2.78)
    block(0.12, 1.9, 0.18, whiteMat, -3.62, 2.65, -2.78)
    block(0.12, 1.9, 0.18, whiteMat, -0.78, 2.65, -2.78)
    block(0.08, 1.8, 0.2, whiteMat, -2.2, 2.65, -2.72)

    // Cama de hospital a la izquierda.
    block(2.35, 0.22, 3.1, whiteMat, -2.2, 0.75, 0.2)
    block(2.5, 0.12, 3.25, blueMat, -2.2, 0.58, 0.2)
    block(2.45, 0.18, 0.18, whiteMat, -2.2, 0.92, 1.75)
    block(0.12, 0.65, 3.2, darkMat, -3.45, 0.55, 0.2)
    block(0.12, 0.65, 3.2, darkMat, -0.95, 0.55, 0.2)
    block(0.15, 0.15, 3.25, darkMat, -3.45, 0.25, 0.2)
    block(0.15, 0.15, 3.25, darkMat, -0.95, 0.25, 0.2)

    // Mesita y monitor simplificados.
    block(0.9, 0.75, 0.7, woodMat, -4.5, 0.38, -1.1)
    block(0.65, 0.45, 0.08, darkMat, -4.5, 1.02, -1.42)
    block(0.52, 0.3, 0.04, mat('#a9d7cf'), -4.5, 1.04, -1.36)

    // Cuna junto a la ventana con la bebé arropada de forma tranquila y no gráfica.
    block(1.55, 0.12, 1.25, woodMat, 2.15, 0.72, -1.0)
    block(1.62, 0.75, 0.1, whiteMat, 2.15, 1.05, -1.62)
    block(1.62, 0.75, 0.1, whiteMat, 2.15, 1.05, -0.38)
    block(0.1, 0.75, 1.25, whiteMat, 1.37, 1.05, -1.0)
    block(0.1, 0.75, 1.25, whiteMat, 2.93, 1.05, -1.0)
    block(1.12, 0.18, 0.82, mat('#f3eee5'), 2.15, 0.88, -1.0)
    // Bebé acostada en la cuna: cabeza, carita y cuerpo envuelto con proporciones naturales.
    const babyGroup = new THREE.Group()
    // La mamá comienza sosteniendo a su bebé; el modelo queda unido a la cámara y acompaña cada movimiento.
    babyGroup.position.set(0.12, -0.38, -0.82)
    babyGroup.scale.setScalar(0.82)
    scene.add(babyGroup)
    babyGroup.position.copy(camera.position)
    babyGroup.quaternion.copy(camera.quaternion)
    // Brazos de mamá visibles en primer plano para que la bebé se vea realmente acunada.
    const motherArms = new THREE.Group()
    camera.add(motherArms)
    const motherSleeveMat = mat('#d98eaa')
    const motherSkinMat = mat('#e8b99f')
    for (const side of [-1, 1]) {
      const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.078, 0.38, 4, 9), motherSleeveMat)
      forearm.position.set(side * 0.29, -0.49, -0.72)
      forearm.rotation.z = side * -0.72
      forearm.rotation.x = -0.18
      motherArms.add(forearm)
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), motherSkinMat)
      hand.scale.set(1.05, 0.72, 1.18)
      hand.position.set(side * 0.12, -0.62, -0.94)
      motherArms.add(hand)
    }
    motherArms.renderOrder = 5
    const babyCarryRay = new THREE.Raycaster()
    const babyCarryOrigin = new THREE.Vector3()
    const babyCarryDirection = new THREE.Vector3()
    const babyCarryRight = new THREE.Vector3()
    const babyCarryTarget = new THREE.Vector3()
    const skinMat = mat('#f1c7ad')
    const babyHead = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 12), skinMat)
    babyHead.position.set(0, 0.13, -0.27)
    babyGroup.add(babyHead)
    const babyBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.145, 0.30, 4, 10), skinMat)
    babyBody.rotation.x = Math.PI / 2
    babyBody.position.set(0, 0.075, 0.035)
    babyGroup.add(babyBody)
    // Enterito unido al bebé: mangas, cuello y botones siguen el mismo grupo.
    const babyPalette = getBabyOutfitPalette()
    const outfitMat = mat(babyPalette.main)
    const babyOutfit = new THREE.Mesh(new THREE.CapsuleGeometry(0.158, 0.30, 4, 10), outfitMat)
    babyOutfit.rotation.x = Math.PI / 2
    babyOutfit.position.set(0, 0.112, 0.035)
    babyGroup.add(babyOutfit)
    const outfitAccentMat = mat(babyPalette.accent)
    const outfitDetailMat = mat(babyPalette.detail)
    const collar = new THREE.Mesh(new THREE.SphereGeometry(0.075, 9, 7), outfitAccentMat)
    collar.scale.set(1.35, 0.34, 0.72)
    collar.position.set(0, 0.225, -0.105)
    babyGroup.add(collar)
    for (const side of [-1, 1]) {
      const cuff = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 6), outfitAccentMat)
      cuff.scale.set(1, 0.85, 1.2)
      cuff.position.set(side * 0.17, 0.105, 0.025)
      babyGroup.add(cuff)
    }
    for (const z of [-0.005, 0.075, 0.155]) {
      const button = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 5), outfitDetailMat)
      button.position.set(0, 0.252, z)
      babyGroup.add(button)
    }
    const babyArmMat = mat('#edc0a7')
    const babyArmPivots: THREE.Group[] = []
    const babyLegPivots: THREE.Group[] = []
    for (const side of [-1, 1]) {
      const armPivot = new THREE.Group()
      armPivot.position.set(side * 0.13, 0.08, -0.015)
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.12, 3, 7), babyArmMat)
      arm.position.set(side * 0.055, 0, -0.025)
      arm.rotation.z = side * Math.PI / 2
      armPivot.add(arm)
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), babyArmMat)
      hand.position.set(side * 0.12, 0, -0.025)
      armPivot.add(hand)
      babyGroup.add(armPivot)
      babyArmPivots.push(armPivot)

      const legPivot = new THREE.Group()
      legPivot.position.set(side * 0.075, 0.045, 0.19)
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.13, 3, 7), babyArmMat)
      leg.position.set(0, 0, 0.065)
      leg.rotation.x = Math.PI / 2
      legPivot.add(leg)
      babyGroup.add(legPivot)
      babyLegPivots.push(legPivot)
    }
    const eyeMat = mat('#59453e')
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 5), eyeMat)
      eye.position.set(side * 0.055, 0.265, -0.315)
      babyGroup.add(eye)
    }
    const blanket = new THREE.Mesh(new THREE.SphereGeometry(0.205, 12, 10), mat('#a8cbd1'))
    blanket.scale.set(1.0, 0.42, 1.45)
    blanket.position.set(0, 0.19, 0.16)
    babyGroup.add(blanket)

    // Papá: modelo low-poly completo y proporcionado, coherente con el personaje de casa.
    const dadGroup = new THREE.Group()
    dadGroup.position.set(-0.35, 0, -0.15)
    scene.add(dadGroup)
    const dadClothes = mat('#527f91')
    const dadPants = mat('#3e4d59')
    const dadSkin = mat('#dba78b')
    const dadShoe = mat('#303b43')
    const dadTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.27, 0.52, 4, 9), dadClothes)
    dadTorso.position.set(0, 1.02, 0)
    dadGroup.add(dadTorso)
    const dadNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.085,0.095,0.16,8),dadSkin)
    dadNeck.position.set(0,1.39,0); dadGroup.add(dadNeck)
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.225, 14, 12), dadSkin)
    head.position.set(0, 1.62, 0)
    dadGroup.add(head)
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.232, 14, 9, 0, Math.PI * 2, 0, Math.PI * 0.55), darkMat)
    hair.position.set(0, 1.70, 0)
    dadGroup.add(hair)
    for (const side of [-1,1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.052,8,7),dadSkin)
      ear.position.set(side*0.215,1.61,0); dadGroup.add(ear)
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018,8,6),mat('#3d3432'))
      eye.position.set(side*0.075,1.65,-0.194); dadGroup.add(eye)
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.075,0.36,3,7),dadClothes)
      arm.position.set(side*0.31,0.99,-0.015); arm.rotation.z=side*-0.12; dadGroup.add(arm)
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.075,8,7),dadSkin)
      hand.position.set(side*0.34,0.72,-0.035); dadGroup.add(hand)
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.105,0.38,3,7),dadPants)
      leg.position.set(side*0.14,0.39,0.015); dadGroup.add(leg)
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.19,0.12,0.30),dadShoe)
      shoe.position.set(side*0.14,0.10,-0.055); dadGroup.add(shoe)
    }
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.045,0.009,5,12,Math.PI),mat('#9e6257'))
    smile.position.set(0,1.555,-0.205); smile.rotation.z=Math.PI; dadGroup.add(smile)

    // Decoración cálida.
    block(1.1, 0.55, 0.08, mat('#f2d7a6'), 0.5, 3.2, -2.82)
    block(0.75, 0.12, 0.08, mat('#d4a77f'), 0.5, 2.88, -2.8)
    block(0.8, 0.8, 0.8, mat('#91a98c'), 4.8, 0.4, 2.8)
    const plantStem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.7, 6), mat('#64876c'))
    plantStem.position.set(4.8, 1.12, 2.8)
    scene.add(plantStem)
    const leaves = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), mat('#6f9b77'))
    leaves.scale.set(1.3, 0.8, 1.0)
    leaves.position.set(4.8, 1.55, 2.8)
    scene.add(leaves)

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

    let yaw = -0.82
    let pitch = 0.12
    let lyingInBed = true
    let babyHeld = true
    let dadGreeting = false
    let babyCareUntil = 0
    const babyPosition = new THREE.Vector3(-1.55, 1.13, 0.12)
    const dadPosition = new THREE.Vector3(-0.35, 1.63, -0.15)
    const onBabyCare = () => {
      if (!babyHeld && camera.position.distanceTo(babyPosition) > 2.7) {
        setMessage('Acércate a la cuna para revisar a tu bebé.')
        return
      }
      babyCareUntil = performance.now() + 3500
      const current = needsRef.current
      const lowest = Math.min(current.calm, current.sleep, current.comfort, current.hunger)
      if (lowest === current.hunger) {
        setNeeds(previous => ({ ...previous, hunger: Math.min(100, previous.hunger + 24) }))
        setMessage('La bebé recibe su toma de leche y queda más satisfecha.')
      } else if (lowest === current.calm) {
        setNeeds(previous => ({ ...previous, calm: Math.min(100, previous.calm + 22), comfort: Math.min(100, previous.comfort + 5) }))
        setMessage('La bebé responde a tu voz y se tranquiliza poco a poco.')
      } else if (lowest === current.comfort) {
        setNeeds(previous => ({ ...previous, comfort: Math.min(100, previous.comfort + 20), calm: Math.min(100, previous.calm + 7) }))
        setMessage('Acomodas suavemente la mantita. La bebé parece más cómoda.')
      } else {
        setNeeds(previous => ({ ...previous, sleep: Math.min(100, previous.sleep + 18), calm: Math.min(100, previous.calm + 5) }))
        setMessage('Le das un momento de calma para que pueda seguir descansando.')
      }
    }
    const onDadTalk = () => {
      if (camera.position.distanceTo(dadPosition) > 3.2) {
        setMessage('Acércate a papá para conversar.')
        return
      }
      dadGreeting = true
      setMessage('Papá: «Lo estamos haciendo juntos. Nuestra pequeña está muy bien acompañada».')
    }
    const onFeedBaby = () => {
      if (!babyHeld && camera.position.distanceTo(babyPosition) > 2.7) {
        setMessage('Acércate a la cuna para darle su toma.')
        return
      }
      setNeeds(previous => ({ ...previous, hunger: Math.min(100, previous.hunger + 28), calm: Math.min(100, previous.calm + 4) }))
      babyCareUntil = performance.now() + 2500
      setMessage('Le das su toma de leche. La bebé queda satisfecha y tranquila.')
    }
    const onGetOutOfBed = () => {
      if (!lyingInBed) return
      lyingInBed = false
      babyHeld = true
      physicsPlayer?.teleport(-0.55, 1.62, 1.95)
      camera.rotation.z = 0
      setMessage('Te has levantado de la cama. Puedes moverte por la habitación.')
    }
    window.addEventListener('family-life-get-out-of-bed', onGetOutOfBed)
    window.addEventListener('family-life-care-baby', onBabyCare)
    window.addEventListener('family-life-feed-baby', onFeedBaby)
    window.addEventListener('family-life-talk-dad', onDadTalk)
    let joystickForward = 0
    let joystickSideways = 0
    const movementKeys = new Set<string>()
    let physicsPlayer: RapierPlayer | null = null
    const movePlayer = (delta: number) => {
      let forward = joystickForward + (movementKeys.has('w') || movementKeys.has('arrowup') ? 1 : 0) - (movementKeys.has('s') || movementKeys.has('arrowdown') ? 1 : 0)
      let sideways = joystickSideways + (movementKeys.has('d') || movementKeys.has('arrowright') ? 1 : 0) - (movementKeys.has('a') || movementKeys.has('arrowleft') ? 1 : 0)
      const length = Math.hypot(forward, sideways)
      if (length > 1) { forward /= length; sideways /= length }
      const distance = 2.0 * delta
      physicsPlayer?.move((-Math.sin(yaw) * forward + Math.cos(yaw) * sideways) * distance, (-Math.cos(yaw) * forward - Math.sin(yaw) * sideways) * distance)
    }
    const onMoveRequest = (event: Event) => {
      const detail = (event as CustomEvent<{ forward: number; sideways: number }>).detail
      if (detail) { joystickForward = detail.forward; joystickSideways = detail.sideways }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase()
      if (['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(key)) { movementKeys.add(key); event.preventDefault() }
    }
    const onKeyUp = (event: KeyboardEvent) => movementKeys.delete(event.key.toLowerCase())
    window.addEventListener('family-life-move', onMoveRequest)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    let dragging = false
    let lastX = 0
    let lastY = 0
    const onPointerDown = (event: PointerEvent) => {
      dragging = true
      lastX = event.clientX
      lastY = event.clientY
      renderer.domElement.setPointerCapture(event.pointerId)
    }
    const onPointerMove = (event: PointerEvent) => {
      if (!dragging) return
      yaw -= (event.clientX - lastX) * 0.003
      pitch = THREE.MathUtils.clamp(pitch - (event.clientY - lastY) * 0.003, -0.65, 0.65)
      lastX = event.clientX
      lastY = event.clientY
    }
    const onPointerUp = () => { dragging = false }
    renderer.domElement.addEventListener('pointerdown', onPointerDown)
    renderer.domElement.addEventListener('pointermove', onPointerMove)
    renderer.domElement.addEventListener('pointerup', onPointerUp)
    renderer.domElement.addEventListener('pointercancel', onPointerUp)

    void createRapierPlayer(scene,camera,{minX:-5.2,maxX:5.2,minZ:-2.45,maxZ:5.2},{ignoreSpawnOverlapRadius:0}).then(player=>{
      if(active) physicsPlayer=player
      else player.dispose()
    }).catch(error=>console.error('Rapier initialization failed:',error))
    let frame = 0
    let active = true
    let lastNeedsTick = 0
    const movementClock = new THREE.Clock()
    const animate = () => {
      if (!active) return
      frame = requestAnimationFrame(animate)
      if (!lyingInBed) movePlayer(Math.min(movementClock.getDelta(), 0.05))
      camera.rotation.y = yaw
      camera.rotation.x = pitch
      camera.rotation.z = 0
      const elapsed = performance.now() * 0.001
      if (elapsed - lastNeedsTick >= 12) {
        lastNeedsTick = elapsed
        setNeeds(previous => ({
          calm: Math.max(35, previous.calm - 1),
          sleep: Math.max(40, previous.sleep - 0.6),
          comfort: Math.max(35, previous.comfort - 0.7),
          hunger: Math.max(20, previous.hunger - 1.1)
        }))
      }
      if (babyHeld) {
        camera.updateMatrixWorld(true)
        camera.getWorldPosition(babyCarryOrigin)
        camera.getWorldDirection(babyCarryDirection)
        babyCarryRight.setFromMatrixColumn(camera.matrixWorld, 0)
        babyCarryTarget.copy(babyCarryOrigin)
          .addScaledVector(babyCarryDirection, 0.82)
          .addScaledVector(babyCarryRight, 0.22)
          .add(new THREE.Vector3(0, -0.24, 0))
        babyCarryDirection.copy(babyCarryTarget).sub(babyCarryOrigin)
        const carryDistance = babyCarryDirection.length()
        babyCarryDirection.normalize()
        babyCarryRay.set(babyCarryOrigin, babyCarryDirection)
        babyCarryRay.far = carryDistance
        const obstacles = scene.children.filter(object => object !== babyGroup && object !== camera)
        const obstruction = babyCarryRay.intersectObjects(obstacles, true).find((hit: THREE.Intersection) => hit.distance > 0.22 && hit.distance < carryDistance)
        const safeDistance = obstruction ? Math.max(0.34, obstruction.distance - 0.34) : carryDistance
        babyGroup.position.copy(babyCarryOrigin).addScaledVector(babyCarryDirection, safeDistance)
        babyGroup.quaternion.copy(camera.quaternion)
      }
      blanket.position.y = 0.19 + Math.sin(elapsed * 1.7) * 0.012
      // Rutina local de papá: cambia suavemente su posición y mira a la bebé.
      dadGroup.position.x = -0.35 + Math.sin(elapsed * 0.32) * 0.08
      dadGroup.position.z = -0.15 + Math.sin(elapsed * 0.22) * 0.05
      dadTorso.rotation.y = Math.sin(elapsed * 0.5) * 0.06
      head.rotation.z = dadGreeting ? Math.sin(elapsed * 3.2) * 0.08 : Math.sin(elapsed * 0.7) * 0.025
      head.rotation.y = Math.sin(elapsed * 0.32 + 0.8) * 0.12
      hair.rotation.y = head.rotation.y
      const babyBeingComforted = performance.now() < babyCareUntil
      const babyMotion = babyBeingComforted ? 1.7 : 1
      babyArmPivots.forEach((pivot, side) => {
        pivot.rotation.z = Math.sin(elapsed * 2.35 + side * Math.PI) * 0.11 * babyMotion
        pivot.rotation.x = Math.sin(elapsed * 1.8 + side) * 0.045 * babyMotion
      })
      babyLegPivots.forEach((pivot, side) => {
        pivot.rotation.x = Math.sin(elapsed * 2.7 + side * Math.PI) * 0.12 * babyMotion
      })
      babyBody.scale.y = 0.6 + Math.sin(elapsed * 2.2) * (babyBeingComforted ? 0.04 : 0.025)
      blanket.rotation.z = Math.sin(elapsed * 2.2) * (babyBeingComforted ? 0.045 : 0.025)
      renderer.render(scene, camera)
    }
    animate()

    return () => {
      active = false
      cancelAnimationFrame(frame)
      physicsPlayer?.dispose()
      physicsPlayer = null
      observer.disconnect()
      window.removeEventListener('family-life-shopping-bag', onShoppingBagChange)
      window.removeEventListener('family-life-move', onMoveRequest)
      window.removeEventListener('family-life-get-out-of-bed', onGetOutOfBed)
      window.removeEventListener('family-life-care-baby', onBabyCare)
      window.removeEventListener('family-life-feed-baby', onFeedBaby)
      window.removeEventListener('family-life-talk-dad', onDadTalk)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      renderer.domElement.removeEventListener('pointerdown', onPointerDown)
      renderer.domElement.removeEventListener('pointermove', onPointerMove)
      renderer.domElement.removeEventListener('pointerup', onPointerUp)
      renderer.domElement.removeEventListener('pointercancel', onPointerUp)
      scene.traverse(object => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose()
          const materials = Array.isArray(object.material) ? object.material : [object.material]
          materials.forEach(material => material.dispose())
        }
      })
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [])

  return (
    <main className="hospital-game">
      <div className="hospital-view" ref={mountRef} />
      {showBirthMoment && <section role="status" style={{position:'absolute',left:'50%',top:'18%',transform:'translateX(-50%)',width:'min(88vw,520px)',padding:'18px',borderRadius:18,textAlign:'center',background:'rgba(255,250,246,.94)',color:'#293947',zIndex:18,boxShadow:'0 12px 32px rgba(0,0,0,.18)'}}>
        <small style={{letterSpacing:2,fontWeight:800}}>FAMILY-LIFE · NACIMIENTO</small>
        <h1 style={{margin:'8px 0',fontSize:'clamp(26px,6vw,38px)'}}>¡Bienvenida al mundo!</h1>
        <p style={{margin:0,lineHeight:1.45}}>Tu pequeña ya está aquí. Mamá y papá están contigo.</p>
      </section>}
      <header className="game-hud">
        <button className="hud-back" onClick={onExit}>← Menú</button>
        <div><strong>NACIMIENTO · HOSPITAL</strong><span>👶 {babyName || 'Tu bebé'} · Un nuevo comienzo</span></div>
        <button className="hud-back" onClick={onGoHome}>🚪 Salir hacia casa</button>
        {<button className="hud-back" onClick={() => window.dispatchEvent(new Event('family-life-get-out-of-bed'))}>🛏️ Levantarse</button>}
        <span className="hud-time">{String(Math.floor(clockMinutes / 60)).padStart(2, '0')}:{String(clockMinutes % 60).padStart(2, '0')}<small> · DÍA {dayNumber}</small></span>
      </header>
      <div className="game-message">{message}</div>
      <button className="shop-open-button" onClick={() => setShopOpen(true)}>🛒 Tienda familiar</button>
      <button className="vehicle-open-button" onClick={() => setVehicleOpen(true)}>🚗 Autos</button>
      {vehicleOpen && <VehiclePanel money={household.money} onPurchase={purchaseVehicleOrFuel} shoppingBag={household.shoppingBag ?? {}} onLoadBags={loadBagsIntoTrunk} onUnloadBags={unloadBagsAtHome} onClose={() => setVehicleOpen(false)} />}
      {shopOpen && (
        <section className="family-shop" role="dialog" aria-modal="true" aria-label="Tienda familiar">
          <header className="family-shop-header"><div><strong>TIENDA FAMILIAR</strong><span>Compra alimentos y objetos para la casa</span></div><button onClick={() => setShopOpen(false)} aria-label="Cerrar tienda">×</button></header>
          <div className="family-wallet">Dinero familiar <strong>$ {household.money.toLocaleString('es-CL')}</strong></div>
          <div className="shopping-bag-status">🛍️ Bolsas que llevas: <strong>{Object.values(household.shoppingBag ?? {}).reduce((sum, value) => sum + value, 0)} productos</strong><span>Las compras viajan contigo; solo se guardan en la despensa al llegar a casa.</span></div>
          <nav className="shop-categories">
            {(['food','kitchen','furniture','care'] as const).map(category => <button key={category} className={shopCategory === category ? 'selected' : ''} onClick={() => setShopCategory(category)}>{({food:'Alimentos',kitchen:'Cocina',furniture:'Muebles',care:'Cuidado'})[category]}</button>)}
          </nav>
          <div className="shop-items">
            {HOUSEHOLD_CATALOG.filter(item => item.category === shopCategory).map(item => {
              const owned = item.category !== 'food' && household.owned.includes(item.id)
              const quantity = item.category === 'food' ? household.shoppingBag?.[item.id] ?? 0 : 0
              return <article className="shop-item" key={item.id}><div><strong>{item.name}</strong><span>{item.unit}{item.category === 'food' ? ` · En tus bolsas: ${quantity}` : ''}</span><b>$ {item.price.toLocaleString('es-CL')}</b></div><button disabled={owned || household.money < item.price} onClick={() => purchaseItem(item.id)}>{owned ? 'Comprado' : household.money < item.price ? 'Falta dinero' : 'Comprar'}</button></article>
            })}
          </div>
          <p className="shop-note">Los alimentos comprados van a tus bolsas y no se pueden cocinar todavía. Al llegar a casa tendrás que descargarlos en la despensa. Los muebles y utensilios se registran como compras de la familia.</p>
        </section>
      )}
      <div className="baby-needs" aria-label="Estado de la bebé">
        <span className="baby-mood">{babyMood}</span>
        <span>Tranquilidad <b>{needs.calm}%</b><i><em style={{ width: `${needs.calm}%` }} /></i></span>
        <span>Descanso <b>{needs.sleep}%</b><i><em style={{ width: `${needs.sleep}%` }} /></i></span>
        <span>Comodidad <b>{needs.comfort}%</b><i><em style={{ width: `${needs.comfort}%` }} /></i></span>
        <span>Alimentación <b>{needs.hunger}%</b><i><em style={{ width: `${needs.hunger}%` }} /></i></span>
      </div>
      <div
        className="movement-joystick"
        ref={joystickRef}
        aria-label="Joystick de movimiento"
        onPointerDown={event => {
          joystickPointer.current = event.pointerId
          event.currentTarget.setPointerCapture(event.pointerId)
          updateJoystick(event)
        }}
        onPointerMove={updateJoystick}
        onPointerUp={endJoystick}
        onPointerCancel={endJoystick}
      >
        <div className="joystick-thumb" style={{ transform: `translate(calc(-50% + ${stick.x}px), calc(-50% + ${stick.y}px))` }} />
      </div>
      <div className="hospital-actions">
        <button onClick={() => window.dispatchEvent(new Event('family-life-care-baby'))}>Cuidar a la bebé</button>
        <button onClick={() => window.dispatchEvent(new Event('family-life-feed-baby'))}>Dar leche</button>
        <button onClick={() => window.dispatchEvent(new Event('family-life-talk-dad'))}>Hablar con papá</button>
      </div>
      <div className="look-hint">Desliza para mirar · Usa el joystick para moverte</div>
    </main>
  )
}
