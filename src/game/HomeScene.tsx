import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { createRapierPlayer, type RapierPlayer } from './rapierPlayer'
import { advanceGameMinutes, advanceToNextMorning, formatGameDate, formatGameTime, GAME_MINUTES_PER_REAL_SECOND, getDaughterAgeStage, readGameCalendar, saveGameCalendar, type GameCalendar } from './gameCalendar'
import { INITIAL_HOUSEHOLD, HOUSEHOLD_CATALOG, unloadShoppingBag, type HouseholdSave } from './householdSystem'
import { createFamilyBrain, updateFamilyBrain } from './familyAI'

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

type HomeSceneProps = { babyName: string; onBackToHospital: () => void; onGoMarket: () => void; onGoDistrict: () => void }

function readHousehold(): HouseholdSave {
  try {
    const raw = localStorage.getItem('family-life-household-v1')
    if (!raw) return INITIAL_HOUSEHOLD
    const parsed = JSON.parse(raw)
    return { ...INITIAL_HOUSEHOLD, ...parsed, inventory: parsed.inventory ?? {}, shoppingBag: parsed.shoppingBag ?? {}, vehicleTrunk: parsed.vehicleTrunk ?? {}, owned: parsed.owned ?? [] }
  } catch { return INITIAL_HOUSEHOLD }
}

export default function HomeScene({ babyName, onBackToHospital, onGoMarket, onGoDistrict }: HomeSceneProps) {
  const mountRef = useRef<HTMLDivElement>(null)
  const joystickRef = useRef<HTMLDivElement>(null)
  const joystickPointer = useRef<number | null>(null)
  const [stick, setStick] = useState({ x: 0, y: 0 })
  const [household, setHousehold] = useState<HouseholdSave>(readHousehold)
  const [message, setMessage] = useState('¡Bienvenida a casa! Explora las habitaciones con el joystick.')
  const [gameCalendar, setGameCalendar] = useState<GameCalendar>(readGameCalendar)
  const calendarRef = useRef(gameCalendar)
  const announcedBirthdayRef = useRef<number | null>(null)
  useEffect(() => {
    calendarRef.current = gameCalendar
    if (gameCalendar.minuteOfDay % 5 === 0) saveGameCalendar(gameCalendar)
  }, [gameCalendar])
  useEffect(() => () => saveGameCalendar(calendarRef.current), [])
  useEffect(() => {
    const timer = window.setInterval(() => setGameCalendar(current => advanceGameMinutes(current, GAME_MINUTES_PER_REAL_SECOND)), 1000)
    return () => window.clearInterval(timer)
  }, [])
  useEffect(() => {
    const birthdayAge = gameCalendar.pendingBirthdayAge
    if (birthdayAge !== null && announcedBirthdayRef.current !== birthdayAge) {
      announcedBirthdayRef.current = birthdayAge
      setMessage(`🎂 ¡Hoy ${babyName} cumple ${birthdayAge} ${birthdayAge === 1 ? 'año' : 'años'}! Puedes iniciar su celebración.`)
    }
  }, [gameCalendar.pendingBirthdayAge, babyName])
  const [pantryOpen, setPantryOpen] = useState(false)
  const [foodChoice, setFoodChoice] = useState('banana')
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [petCare, setPetCare] = useState(() => { try { return JSON.parse(localStorage.getItem('family-life-pet-care-v1') || '{"food":6,"dogMood":78,"catMood":74,"grandmaVisits":0}') as {food:number;dogMood:number;catMood:number;grandmaVisits:number} } catch { return {food:6,dogMood:78,catMood:74,grandmaVisits:0} } })
  const [familyPanel, setFamilyPanel] = useState(true)
  const [mobilePanel, setMobilePanel] = useState<'inventory'|'family'|'eat'|'baby'|'kitchen'|'posture'|'work'|null>(null)
  type DaughterNeeds = { hunger:number; happiness:number; energy:number; thirst:number; hygiene:number; preparedBottle:boolean; mealsPrepared:number }
  const [babyCare, setBabyCare] = useState<DaughterNeeds>(() => { const defaults:DaughterNeeds={hunger:58,happiness:76,energy:82,thirst:90,hygiene:90,preparedBottle:false,mealsPrepared:0}; try { return { ...defaults, ...(JSON.parse(localStorage.getItem('family-life-baby-care-v1') || '{}')) } } catch { return defaults } })
  const [tableMealServed, setTableMealServed] = useState(false)
  const [bathing, setBathing] = useState(false)
  const [playerPerspective, setPlayerPerspective] = useState<'mother'|'daughter'>('mother')
  const [cameraMode, setCameraMode] = useState<'first'|'third-back'|'third-front'>('first')
  type MomJob = 'cashier' | 'teacher' | 'designer'
  const momJobs: Record<MomJob, { name: string; salary: number }> = {
    cashier: { name: 'Cajera de supermercado', salary: 18000 },
    teacher: { name: 'Profesora de jardín infantil', salary: 24000 },
    designer: { name: 'Diseñadora desde casa', salary: 30000 }
  }
  const [momJob, setMomJob] = useState<MomJob>(() => {
    try { const saved = localStorage.getItem('family-life-mom-job-v1'); return saved && saved in momJobs ? saved as MomJob : 'cashier' } catch { return 'cashier' }
  })
  const [workMinutesRemaining, setWorkMinutesRemaining] = useState(() => {
    try { return Math.max(0, Number(localStorage.getItem('family-life-work-minutes-v1')) || 0) } catch { return 0 }
  })
  const workPaidRef = useRef(false)
  useEffect(() => { localStorage.setItem('family-life-mom-job-v1', momJob) }, [momJob])
  useEffect(() => { localStorage.setItem('family-life-work-minutes-v1', String(workMinutesRemaining)) }, [workMinutesRemaining])
  useEffect(() => {
    if (workMinutesRemaining <= 0) { workPaidRef.current = false; return }
    const timer = window.setInterval(() => {
      setWorkMinutesRemaining(current => {
        const next = Math.max(0, current - GAME_MINUTES_PER_REAL_SECOND)
        if (next === 0 && !workPaidRef.current) {
          workPaidRef.current = true
          const salary = momJobs[momJob].salary
          setHousehold(value => ({ ...value, money: value.money + salary }))
          setMessage('💼 ¡Turno terminado! Mamá recibió 
        }
        return next
      })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [workMinutesRemaining > 0, momJob])
  const [kitchenAction, setKitchenAction] = useState<'idle'|'bottle'|'meal'>('idle')
  const [mealChoice, setMealChoice] = useState<'chickenRice'|'vegetableSoup'>('chickenRice')
  const kitchenLock = useRef(false)
  const kitchenActionRef = useRef<'idle'|'bottle'|'meal'>('idle')
  useEffect(() => { const timer=window.setInterval(()=>setBabyCare(v=>({...v,hunger:Math.max(0,v.hunger-1),happiness:Math.max(0,v.happiness-1),energy:Math.max(0,v.energy-1),thirst:Math.max(0,v.thirst-1),hygiene:Math.max(0,v.hygiene-1)})),120000); return ()=>window.clearInterval(timer) }, [])

  const soundEnabledRef = useRef(true)
  useEffect(() => { soundEnabledRef.current = soundEnabled }, [soundEnabled])
  const appleEatingAudioRef = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    return () => {
      const audio = appleEatingAudioRef.current
      if (audio) {
        audio.pause()
        audio.currentTime = 0
        appleEatingAudioRef.current = null
      }
    }
  }, [])
  useEffect(() => { localStorage.setItem('family-life-pet-care-v1', JSON.stringify(petCare)) }, [petCare])
  useEffect(() => { localStorage.setItem('family-life-baby-care-v1', JSON.stringify(babyCare)) }, [babyCare])
  useEffect(() => { localStorage.removeItem('family-life-house-layout-v1'); localStorage.removeItem('family-life-house-additions-v1') }, [])
  const babySound = (kind:'coo'|'giggle'|'cry'|'feed'|'lullaby') => {
    if (!soundEnabledRef.current) return
    const notes:Record<string,number[]> = {coo:[540,680],giggle:[720,880,760],cry:[430,390,450],feed:[520,650],lullaby:[440,392,349]}
    ;(notes[kind] ?? [520]).forEach((frequency,index)=>window.setTimeout(()=>playHomeSound(frequency),index*115))
  }
  const sootheBaby = () => { setBabyCare(v=>({...v,happiness:Math.min(100,v.happiness+14),energy:Math.max(0,v.energy-2)})); setMessage(`Le hablas suavemente a ${babyName}. ¡Se siente acompañada!`); babySound('coo') }
  const playWithBaby = () => { setBabyCare(v=>({...v,happiness:Math.min(100,v.happiness+18),energy:Math.max(0,v.energy-7)})); setMessage(`Juegas un ratito con ${babyName}. ¡Qué alegría!`); babySound('giggle') }
  const settleBabyToSleep = () => { setBabyCare(v=>({...v,energy:Math.min(100,v.energy+28),happiness:Math.min(100,v.happiness+3)})); setMessage(`Acompañas a ${babyName} mientras descansa.`); babySound('lullaby') }
  const giveWater = () => { setBabyCare(v=>({...v,thirst:Math.min(100,v.thirst+30),happiness:Math.min(100,v.happiness+3)})); setMessage(`💧 ${babyName} tomó agua y ahora tiene menos sed.`); playHomeSound(620) }
  const batheDaughter = () => { if(bathing)return; setMessage('🛁 Acércate a la bañera para comenzar el baño de '+babyName+'.'); window.dispatchEvent(new Event('family-life-start-bath')) }
  useEffect(()=>{const started=()=>{setBathing(true);setMessage(`🛁 Preparando el baño de ${babyName}…`);playHomeSound(580);window.setTimeout(()=>{setBabyCare(v=>({...v,hygiene:100,happiness:Math.min(100,v.happiness+8),energy:Math.max(0,v.energy-3)}));setBathing(false);setMessage(`🫧 ¡Baño terminado! ${babyName} quedó limpia y cómoda.`);playHomeSound(720)},6500)};const denied=()=>setMessage('Acércate a la bañera del baño para poder bañar a '+babyName+'.');window.addEventListener('family-life-bath-started',started);window.addEventListener('family-life-bath-denied',denied);return()=>{window.removeEventListener('family-life-bath-started',started);window.removeEventListener('family-life-bath-denied',denied)}},[babyName,bathing])
  const restDaughter = () => { setBabyCare(v=>({...v,energy:Math.min(100,v.energy+35)})); setMessage(`🌙 ${babyName} descansó un rato y recuperó energía.`); babySound('lullaby') }
  const startKitchenAction = (kind:'bottle'|'meal') => {
    if(kitchenLock.current) return
    if(kind==='bottle'){
      if(!household.owned.includes('bottle')){setMessage('Necesitas comprar una mamadera en el supermercado.');return}
      if((household.inventory.milk??0)<1){setMessage('No queda leche en la despensa. Compra leche para preparar la mamadera.');return}
      setHousehold(v=>({...v,inventory:{...v.inventory,milk:Math.max(0,(v.inventory.milk??0)-1)}}))
      setMessage('🍼 Preparando la mamadera…')
    } else {
      if(!household.owned.includes('pot')){setMessage('Necesitas una olla para preparar esta comida.');return}
      const ingredients=mealChoice==='chickenRice'?['chicken','rice']:['potato','carrot']
      if(ingredients.some(id=>(household.inventory[id]??0)<1)){setMessage('Faltan ingredientes en la despensa para esa receta.');return}
      setHousehold(v=>({...v,inventory:{...v.inventory,...Object.fromEntries(ingredients.map(id=>[id,Math.max(0,(v.inventory[id]??0)-1)]))}}))
      setMessage('🍲 Preparando comida…')
    }
    kitchenLock.current=true
    setKitchenAction(kind)
    kitchenActionRef.current=kind
    babySound(kind==='bottle'?'coo':'feed')
    window.setTimeout(()=>{
      kitchenLock.current=false
      setKitchenAction('idle')
      kitchenActionRef.current='idle'
      if(kind==='bottle'){
        setBabyCare(v=>({...v,preparedBottle:true}))
        setMessage('🍼 ¡Mamadera lista! Ya puedes alimentar a '+babyName+'.')
        playHomeSound(720)
      } else {
        setBabyCare(v=>({...v,mealsPrepared:v.mealsPrepared+1}))
        setMessage('🍲 ¡Comida preparada! Quedó una porción lista para servir.')
        playHomeSound(610)
      }
    },2600)
  }
  const feedBaby = () => {
    if(!babyCare.preparedBottle){setMessage('Primero prepara una mamadera en la cocina.');babySound('cry');return}
    setBabyCare(v=>({...v,preparedBottle:false,hunger:Math.min(100,v.hunger+35),happiness:Math.min(100,v.happiness+8)}))
    setMessage(`🍼 ${babyName} tomó su mamadera. ¡Ahora está más tranquila!`)
    babySound('feed')
  }
  const serveMeal = () => {
    if(tableMealServed){setMessage('Ya hay una porción servida en la mesa. Pulsa «Comer» para consumirla.');return}
    if(babyCare.mealsPrepared<1){setMessage('Primero prepara una comida en la cocina.');return}
    setTableMealServed(true)
    setMessage('🍽️ Colocaste la comida en la mesa. ¡Ya pueden comer!')
    playHomeSound(640)
  }
  const eatTableMeal = () => {
    if(!tableMealServed){setMessage('Primero sirve una comida en la mesa.');return}
    setTableMealServed(false)
    setBabyCare(v=>({...v,mealsPrepared:Math.max(0,v.mealsPrepared-1),hunger:Math.min(100,v.hunger+24),happiness:Math.min(100,v.happiness+8)}))
    setMessage('😋 ¡Comida terminada! La familia disfrutó su plato.')
    playHomeSound(720)
  }
  useEffect(()=>{window.dispatchEvent(new CustomEvent('family-life-table-meal',{detail:{served:tableMealServed}}))},[tableMealServed])
  const requestFamilyInteraction = (action:'carry'|'milk'|'play-mom'|'play-dad') => window.dispatchEvent(new CustomEvent('family-life-family-interaction',{detail:{action}}))
  const toggleCameraMode = () => {
    const next = cameraMode === 'first' ? 'third-back' : cameraMode === 'third-back' ? 'third-front' : 'first'
    setCameraMode(next)
    window.dispatchEvent(new CustomEvent('family-life-camera-mode', { detail: { mode: next } }))
  }

  const togglePerspective = () => {
    const next = playerPerspective === 'mother' ? 'daughter' : 'mother'
    setPlayerPerspective(next)
    if(next==='daughter'){setCameraMode('first');window.dispatchEvent(new CustomEvent('family-life-camera-mode',{detail:{mode:'first'}}))}
    window.dispatchEvent(new CustomEvent('family-life-perspective',{detail:{perspective:next}}))
  }

  const feedPets = () => { if (petCare.food <= 0) { setMessage('Se acabaron las croquetas. Recuerda comprar más.'); return } setPetCare(v=>({...v,food:v.food-1,dogMood:Math.min(100,v.dogMood+12),catMood:Math.min(100,v.catMood+12)})); setMessage('🐶🐱 ¡Las mascotas comieron! Su ánimo mejoró.'); playHomeSound(680) }
  const petDogAction = () => { setPetCare(v=>({...v,dogMood:Math.min(100,v.dogMood+10)})); window.dispatchEvent(new Event('family-life-pet-pat')); setMessage('Acariciaste al perrito. ¡Está muy contento!') }
  const petCatAction = () => { setPetCare(v=>({...v,catMood:Math.min(100,v.catMood+10)})); setMessage('🐱 La gatita ronronea cuando la acaricias.'); playHomeSound(760) }
  const grandmaVisit = () => { setPetCare(v=>({...v,grandmaVisits:v.grandmaVisits+1})); const lines=['👵 Abuelita: ¡Qué alegría verlos! ¿Cómo está mi nietecita?','👵 Abuelita: Preparé algo rico para cuando tengan hambre.','👵 Abuelita: ¡Las mascotas están preciosas! Hay que cuidarlas mucho.']; setMessage(lines[petCare.grandmaVisits%3]); playHomeSound(510) }
  const bagCount = Object.values(household.shoppingBag ?? {}).reduce((sum, value) => sum + value, 0)
  const pantryCount = Object.values(household.inventory ?? {}).reduce((sum, value) => sum + value, 0)
  const availableFoods = HOUSEHOLD_CATALOG.filter(item => item.category === 'food' && (household.inventory[item.id] ?? 0) > 0)
  const playHomeSound = (frequency = 520) => {
    if (!soundEnabledRef.current || typeof window === 'undefined') return
    try {
      const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!AudioContextClass) return
      const context = new AudioContextClass()
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      oscillator.type = 'sine'; oscillator.frequency.value = frequency
      gain.gain.setValueAtTime(0.0001, context.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.08, context.currentTime + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.16)
      oscillator.connect(gain); gain.connect(context.destination)
      oscillator.start(); oscillator.stop(context.currentTime + 0.17)
      oscillator.onended = () => void context.close()
    } catch { /* Audio is optional when the browser blocks playback. */ }
  }
  const [isEating, setIsEating] = useState(false)
  const eatingRef = useRef(false)
  const eatFood = () => {
    if(eatingRef.current) return
    const selectedFood = foodChoice
    const quantity = household.inventory[selectedFood] ?? 0
    if(quantity <= 0) { setMessage('No queda ese alimento en la despensa.'); return }

    eatingRef.current = true
    setIsEating(true)
    setMessage(selectedFood === 'apple' ? '🍎 ¡Ñam! Comiendo manzana…' : 'Preparando un bocado…')

    const isApple = selectedFood === 'apple'
    let appleAudio: HTMLAudioElement | null = null
    if (isApple && soundEnabledRef.current) {
      try {
        appleAudio = new Audio('/audio/ElevenLabs_audio_sandbox_2026-12-10T23_40_10.wav')
        appleAudio.loop = true
        appleAudio.volume = 0.72
        appleAudio.playbackRate = 1.15
        appleEatingAudioRef.current = appleAudio
        void appleAudio.play().catch(() => {
          // El navegador puede bloquear el audio; la comida sigue funcionando.
        })
      } catch {
        appleAudio = null
      }
    } else {
      playHomeSound(560)
    }

    const eatingDuration = isApple ? 3200 : 1450
    window.setTimeout(() => {
      if (appleAudio) {
        appleAudio.pause()
        appleAudio.currentTime = 0
        if (appleEatingAudioRef.current === appleAudio) appleEatingAudioRef.current = null
      }
      setHousehold(current => ({
        ...current,
        inventory: {
          ...current.inventory,
          [selectedFood]: Math.max(0, (current.inventory[selectedFood] ?? 0) - 1)
        }
      }))
      const food = HOUSEHOLD_CATALOG.find(item => item.id === selectedFood)
      setMessage(`¡Ñam! Has comido ${food?.name.toLowerCase() ?? 'un alimento'}.`)
      if (!isApple) playHomeSound(720)
      window.dispatchEvent(new CustomEvent('family-life-food-consumed', { detail: { food: selectedFood } }))
      setBabyCare(v=>({...v,happiness:Math.min(100,v.happiness+1)}))
      eatingRef.current = false
      setIsEating(false)
    }, eatingDuration)
  }


  useEffect(() => {
    localStorage.setItem('family-life-household-v1', JSON.stringify(household))
    window.dispatchEvent(new CustomEvent('family-life-shopping-bag', { detail: { count: bagCount } }))
  }, [household, bagCount])

  const unloadGroceries = () => {
    if (!bagCount) {
      setMessage('No llevas compras en la bolsa. Puedes visitar la tienda cuando esté conectada.')
      return
    }
    const next = unloadShoppingBag(household)
    setHousehold(next)
    setMessage('¡Compras guardadas! Los alimentos ya están en la despensa de la casa.')
    setPantryOpen(true)
    window.dispatchEvent(new CustomEvent('family-life-home-pantry-update', { detail: next.inventory }))
  }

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
    window.dispatchEvent(new CustomEvent('family-life-move', { detail: { forward: -y / radius, sideways: x / radius } }))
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
    scene.background = new THREE.Color('#b9d0d1')
    scene.fog = new THREE.Fog('#b9d0d1', 16, 38)
    const camera = new THREE.PerspectiveCamera(72, 1, 0.1, 70)
    const viewCamera = new THREE.PerspectiveCamera(72, 1, 0.1, 70)
    camera.position.set(0, 1.62, 5.5)
    camera.rotation.order = 'YXZ'
    const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'low-power' })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.2))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.shadowMap.enabled = false
    mount.appendChild(renderer.domElement)

    scene.add(new THREE.HemisphereLight(0xe9f5ff, 0x82796c, 2.1))
    const sun = new THREE.DirectionalLight(0xffe5c3, 1.35)
    sun.position.set(-5, 10, 6)
    scene.add(sun)

    const material = (color: string, roughness = 0.88) => new THREE.MeshStandardMaterial({ color, roughness })
    const floor = material('#c8b99f')
    const wall = material('#f0e8d8')
    const trim = material('#fff8e9')
    const wood = material('#a97550')
    const lightWood = material('#d4ad7e')
    const teal = material('#83aeb0')
    const cream = material('#eee4d1')
    const dark = material('#43515b')
    const green = material('#789879')
    const glass = new THREE.MeshStandardMaterial({ color: '#9bc8d5', roughness: 0.35, metalness: 0.05 })

    const box = (parent: THREE.Object3D, w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
      mesh.position.set(x, y, z)
      parent.add(mesh)
      return mesh
    }
    const group = (x = 0, y = 0, z = 0) => {
      const g = new THREE.Group()
      g.position.set(x, y, z)
      scene.add(g)
      return g
    }
    const sphere = (parent: THREE.Object3D, radius: number, mat: THREE.Material, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 10, 8), mat)
      mesh.position.set(x, y, z)
      mesh.scale.set(sx, sy, sz)
      parent.add(mesh)
      return mesh
    }

    // Casa abierta de una planta: cada zona se distingue por sus muebles y alfombras.
    box(scene, 22, 0.2, 14, floor, 2, -0.12, 0)
    // Paredes ordenadas: exteriores altas y divisiones interiores de altura media uniforme.
    const outerH=4.25, innerH=3.2, innerY=innerH/2
    box(scene,22,outerH,0.22,wall,2,outerH/2,-7)
    box(scene,22,outerH,0.22,wall,2,outerH/2,7)
    box(scene,0.22,outerH,14,wall,-9,outerH/2,0)
    box(scene,0.22,outerH,14,wall,13,outerH/2,0)
    // Sala/cocina: tabique con paso central de 1.25 m.
    box(scene,0.16,innerH,2.3,wall,-1.4,innerY,-5.75)
    box(scene,0.16,innerH,0.6,wall,-1.4,innerY,-3.1)
    // Cocina/comedor: entrada ancha y alineada con el pasillo.
    box(scene,1.9,innerH,0.16,wall,-7.95,innerY,-2.55)
    box(scene,0.9,innerH,0.16,wall,-5.35,innerY,-2.55)
    // Dormitorios: tabique completo de lado a lado, dejando solo el hueco de la puerta.
    box(scene,0.16,innerH,2.3,wall,2.1,innerY,3.05)
    box(scene,0.16,innerH,1.6,wall,2.1,innerY,6.2)
    // Pared transversal del dormitorio, con hueco exacto para la puerta.
    box(scene,3.5,innerH,0.16,wall,3.85,innerY,1.9)
    box(scene,2.2,innerH,0.16,wall,7.9,innerY,1.9)
    // Cielo interior un poco más alto que los tabiques.
    box(scene,21.7,0.16,13.7,material('#eee9df'),2,4.32,0)
    // Puertas orientadas en el mismo eje que el tabique donde están instaladas.
    const houseDoors:{hinge:THREE.Group;axis:'z'|'x';x:number;z:number}[]=[]
    const addDoor=(x:number,z:number,axis:'z'|'x')=>{
      const frame=new THREE.Group();frame.position.set(x,0,z);scene.add(frame)
      const span=1.18,thick=0.12,height=2.72
      const postMat=trim,doorMat=material('#a97550')
      if(axis==='z'){
        box(frame,thick,height,thick,postMat,0,height/2,-span/2)
        box(frame,thick,height,thick,postMat,0,height/2,span/2)
        box(frame,thick,thick,span+thick,postMat,0,height,0)
      }else{
        box(frame,thick,height,thick,postMat,-span/2,height/2,0)
        box(frame,thick,height,thick,postMat,span/2,height/2,0)
        box(frame,span+thick,thick,thick,postMat,0,height,0)
      }
      const hinge=new THREE.Group()
      if(axis==='z'){
        hinge.position.set(0,0,-span/2)
        const leaf=box(hinge,0.07,height-0.08,span-0.08,doorMat,0,(height-0.08)/2,span/2)
        leaf.userData.noCollision=true
        box(leaf,0.025,0.1,0.035,trim,0.05,1.25,span*0.36)
      }else{
        hinge.position.set(-span/2,0,0)
        const leaf=box(hinge,span-0.08,height-0.08,0.07,doorMat,span/2,(height-0.08)/2,0)
        leaf.userData.noCollision=true
        box(leaf,0.035,0.1,0.025,trim,span*0.36,1.25,-0.05)
      }
      frame.add(hinge);houseDoors.push({hinge,axis,x,z})
    }
    addDoor(-1.4,-4.0,'z')
    addDoor(-3.95,-3.05,'x')
    addDoor(2.1,4.8,'z')
    addDoor(6.2,1.9,'x')

        // Ventanas y marcos.
    for (const [x, z, rot] of [[-5,-6.86,0],[4,-6.86,0],[-8.86,1,Math.PI/2],[12.86,-3,Math.PI/2]] as number[][]) {
      const vertical = Math.abs(rot) > 0.1
      const pane = box(scene, vertical ? 0.12 : 2.0, 1.35, vertical ? 1.8 : 0.12, glass, x, 2.65, z)
      pane.rotation.y = rot
      const frameMat = trim
      if (!vertical) {
        box(scene, 2.12, 0.09, 0.18, frameMat, x, 3.36, z + 0.04)
        box(scene, 2.12, 0.09, 0.18, frameMat, x, 1.94, z + 0.04)
        box(scene, 0.09, 1.5, 0.18, frameMat, x - 1.05, 2.65, z + 0.04)
        box(scene, 0.09, 1.5, 0.18, frameMat, x + 1.05, 2.65, z + 0.04)
      }
    }

    // SALA: alfombra, sofá, mesa de centro, televisor y plantas.
    box(scene, 5.8, 0.035, 4.2, material('#d9c4a2'), -5.2, 0.015, -0.65)
    const sofa = group(-5.3, 0, 0.25)
    sofa.rotation.y = Math.PI
    box(sofa, 3.2, 0.55, 1.0, teal, 0, 0.55, 0)
    box(sofa, 3.35, 1.0, 0.28, teal, 0, 0.95, -0.42)
    for (const x of [-1.42, 1.42]) box(sofa, 0.35, 0.82, 1.05, teal, x, 0.78, 0)
    for (const x of [-0.85, 0, 0.85]) box(sofa, 0.58, 0.42, 0.12, cream, x, 0.95, -0.22)
    // Banco bajo de madera junto a la sala, con asiento y cuatro patas.
    const livingBench = group(-5.3,0,2.35)
    box(livingBench,1.9,0.16,0.58,lightWood,0,0.56,0)
    for(const x of [-0.78,0.78]) for(const z of [-0.2,0.2]) box(livingBench,0.11,0.52,0.11,wood,x,0.27,z)
    const coffee = group(-5.1, 0, -1.25)
    box(coffee, 2.0, 0.13, 0.95, lightWood, 0, 0.55, 0)
    for (const x of [-0.82,0.82]) for (const z of [-0.34,0.34]) box(coffee, 0.09, 0.55, 0.09, wood, x, 0.27, z)
    // Televisor montado en la pared divisoria, justo frente al sofá.
    box(scene, 2.55, 1.42, 0.14, dark, -5.2, 1.72, -2.39)
    box(scene, 2.38, 1.25, 0.035, material('#17232c'), -5.2, 1.73, -2.29)
    box(scene, 2.45, 0.12, 0.42, wood, -5.2, 0.58, -2.12)
    for (const x of [-6.2, -4.2]) box(scene, 0.08, 0.42, 0.08, wood, x, 0.28, -2.12)
    // Decoración baja y lámpara de pie para dar escala a la sala.
    const floorLamp = group(-2.25, 0, 1.1)
    box(floorLamp, 0.38, 0.06, 0.38, dark, 0, 0.05, 0)
    box(floorLamp, 0.055, 1.55, 0.055, wood, 0, 0.82, 0)
    const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 0.38, 8), material('#f2d9a8'))
    lampShade.position.y = 1.72
    floorLamp.add(lampShade)
    // Cuadros decorativos en la pared de la sala.
    for (const [x, color] of [[-7.8, '#d98d70'], [-6.7, '#8eafaa']] as [number, string][]) {
      box(scene, 0.82, 0.92, 0.08, wood, x, 2.25, -2.43)
      box(scene, 0.68, 0.76, 0.035, material(color), x, 2.25, -2.37)
    }
    const plant = group(-8, 0, 4.8)
    box(plant, 0.62, 0.58, 0.62, wood, 0, 0.3, 0)
    const plantTop = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.2, 7), green)
    plantTop.position.y = 1.15
    plant.add(plantTop)

    // COCINA: muebles bajos, encimera, lavaplatos, cocina y refrigerador.
    for (const x of [2.8,4.2,5.6,7.0]) {
      box(scene, 1.25, 0.9, 0.72, cream, x, 0.45, -5.65)
      box(scene, 1.28, 0.12, 0.76, lightWood, x, 0.94, -5.65)
      box(scene, 1.25, 0.8, 0.42, material('#e3d9c7'), x, 2.55, -6.55)
      box(scene, 1.28, 0.08, 0.45, trim, x, 2.98, -6.55)
    }
    box(scene, 0.75, 0.13, 0.48, dark, 4.2, 1.02, -5.62)
    for (const x of [3.85,4.55]) {
      const burner = new THREE.Mesh(new THREE.CylinderGeometry(0.16,0.16,0.035,12), dark)
      burner.position.set(x,1.04,-5.62); scene.add(burner)
    }
    // Olla y mamadera visibles en la encimera; el vapor se anima durante la preparación.
    const kitchenPot = new THREE.Group()
    kitchenPot.position.set(4.2,1.08,-5.62)
    const potBody = new THREE.Mesh(new THREE.CylinderGeometry(0.28,0.24,0.22,10),material('#9ba6aa'))
    potBody.position.y=0.12; kitchenPot.add(potBody)
    const potLid = new THREE.Mesh(new THREE.CylinderGeometry(0.27,0.27,0.045,10),material('#d7dedc'))
    potLid.position.y=0.255; kitchenPot.add(potLid)
    for(const side of [-1,1]){const handle=new THREE.Mesh(new THREE.BoxGeometry(0.14,0.055,0.07),dark);handle.position.set(side*0.29,0.15,0);kitchenPot.add(handle)}
    const steamPuffs:THREE.Mesh[]=[]
    for(let i=0;i<3;i++){const puff=new THREE.Mesh(new THREE.SphereGeometry(0.055,6,5),material('#ffffff'));puff.position.set((i-1)*0.09,0.38+i*0.06,0);puff.visible=false;kitchenPot.add(puff)}
    scene.add(kitchenPot)
    const kitchenBottle = new THREE.Group()
    kitchenBottle.position.set(2.85,1.03,-5.62)
    const bottleBody = new THREE.Mesh(new THREE.CylinderGeometry(0.095,0.11,0.34,8),material('#fff7e7'))
    bottleBody.position.y=0.18;kitchenBottle.add(bottleBody)
    const bottleTop = new THREE.Mesh(new THREE.CylinderGeometry(0.075,0.075,0.07,8),material('#e7b5a9'))
    bottleTop.position.y=0.39;kitchenBottle.add(bottleTop)
    const nipple = new THREE.Mesh(new THREE.SphereGeometry(0.045,8,6),material('#f2d1bd'))
    nipple.position.y=0.45;kitchenBottle.add(nipple)
    scene.add(kitchenBottle)
    box(scene, 1.15, 2.15, 0.95, material('#d9e1dc'), 7.65, 1.08, -5.8)
    box(scene, 1.18, 0.08, 0.98, trim, 7.65, 2.18, -5.8)
    box(scene, 0.82, 0.65, 0.08, material('#b9c9c2'), 7.65, 1.55, -5.28)

    // DESPENSA física: productos sencillos aparecen en los estantes según el inventario.
    const pantryProducts = new THREE.Group()
    pantryProducts.position.set(2.7, 0, -6.12)
    scene.add(pantryProducts)
    const productColors: Record<string,string> = { milk:'#f4f0df', banana:'#e9c84e', apple:'#cf6558', pumpkin:'#df9a50', potato:'#b99b71', carrot:'#e47e45', rice:'#eee6d4', chicken:'#d9a18d' }
    const renderPantry = (inventory: Record<string,number>) => {
      while (pantryProducts.children.length) {
        const child = pantryProducts.children[0]
        pantryProducts.remove(child)
        if (child instanceof THREE.Mesh) { child.geometry.dispose(); const m = child.material; (Array.isArray(m) ? m : [m]).forEach(item => item.dispose()) }
      }
      let index = 0
      for (const [id, quantity] of Object.entries(inventory)) {
        const color = productColors[id] ?? '#a8b5a2'
        for (let i = 0; i < Math.min(quantity, 5); i++) {
          const col = index % 5
          const row = Math.floor(index / 5)
          const shape = id === 'banana' || id === 'apple' ? new THREE.SphereGeometry(0.12,8,6) : new THREE.BoxGeometry(0.18,0.25,0.16)
          const item = new THREE.Mesh(shape, material(color))
          item.position.set(col * 0.25, 1.25 + row * 0.34, 0.1)
          pantryProducts.add(item)
          index++
        }
      }
    }
    renderPantry(readHousehold().inventory)

    // COMEDOR: mesa y cuatro sillas.
    const dining = group(3.9, 0, 0.15)
    box(dining, 2.6, 0.16, 1.55, lightWood, 0, 0.88, 0)
    const makeDiningChair = (x:number,z:number,back:'north'|'south'|'east'|'west') => {
      box(dining,0.64,0.13,0.64,teal,x,0.5,z)
      const backOffset = back==='north' ? -0.28 : back==='south' ? 0.28 : 0
      const sideOffset = back==='east' ? 0.28 : back==='west' ? -0.28 : 0
      const backMesh = box(dining,back==='east'||back==='west'?0.13:0.64,0.78,back==='east'||back==='west'?0.64:0.13,teal,x+sideOffset,0.88,z+backOffset)
      for (const dx of [-0.23,0.23]) for (const dz of [-0.23,0.23]) box(dining,0.08,0.48,0.08,wood,x+dx,0.24,z+dz)
      return backMesh
    }
    // Sillas colocadas fuera del perímetro de la mesa, una por cada lado.
    makeDiningChair(0,-1.25,'north')
    makeDiningChair(0,1.25,'south')
    makeDiningChair(-1.8,0,'west')
    makeDiningChair(1.8,0,'east')
    for (const x of [-0.8,0,0.8]) {
      const fruit = sphere(dining,0.13,material(x < 0 ? '#d96c55' : '#e8bd57'),x,1.08,0,1,0.8,1)
      fruit.rotation.z = x * 0.08
    }
    // Plato físico que aparece cuando se sirve una receta desde la cocina.
    const tableMeal = new THREE.Group()
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.34,0.31,0.055,16),material('#f7f0e3'))
    plate.position.y=1.02; tableMeal.add(plate)
    const mealRice = new THREE.Mesh(new THREE.SphereGeometry(0.15,8,6),material('#f0dfb0'))
    mealRice.position.set(-0.09,1.095,0); mealRice.scale.set(1.15,0.45,0.9); tableMeal.add(mealRice)
    const mealVegetable = new THREE.Mesh(new THREE.SphereGeometry(0.105,8,6),material('#79a86b'))
    mealVegetable.position.set(0.13,1.09,0.06); mealVegetable.scale.set(1.1,0.65,0.8); tableMeal.add(mealVegetable)
    const mealProtein = new THREE.Mesh(new THREE.SphereGeometry(0.105,8,6),material('#c98255'))
    mealProtein.position.set(0.02,1.1,-0.13); mealProtein.scale.set(1.2,0.55,0.9); tableMeal.add(mealProtein)
    tableMeal.position.set(0,0,0.02); tableMeal.visible=false; dining.add(tableMeal)
    tableMeal.traverse(object=>{if(object instanceof THREE.Mesh)object.userData.noCollision=true})

    // HABITACIÓN DE LA BEBÉ: cuna, móvil y cómoda.
    // Cerramiento adicional para que la cuna quede dentro de una habitación definida.
    box(scene,0.16,innerH,3.05,wall,-8.0,innerY,-4.85)
    // Tabique de la habitación: abertura centrada y ajustada al marco de la puerta.
    box(scene,3.34,innerH,0.16,wall,-6.33,innerY,-3.05)
    box(scene,1.84,innerH,0.16,wall,-2.32,innerY,-3.05)
    box(scene,0.16,innerH,1.15,wall,-1.4,innerY,-3.95)
    box(scene, 4.6, 0.035, 3.5, material('#e9d5c9'), -5.4, 0.015, -4.55)
    const crib = group(-5.3,0,-4.7)
    // Cama infantil para las etapas en que ya no duerme en la cuna.
    const daughterBed=group(-2.75,0,-5.55)
    box(daughterBed,2.5,0.24,1.22,wood,0,0.22,0)
    box(daughterBed,2.42,0.16,1.16,cream,0,0.42,0)
    box(daughterBed,0.12,0.62,1.28,lightWood,1.18,0.63,0)
    box(daughterBed,0.55,0.12,0.42,trim,0.92,0.56,0.22)
    box(daughterBed,2.5,0.08,1.28,material('#d9a8b5'),0,0.08,0)
    // Base apoyada en cuatro patas que llegan hasta el suelo.
    box(crib,1.55,0.14,1.2,wood,0,0.72,0)
    box(crib,1.48,0.12,1.12,cream,0,0.83,0)
    for (const x of [-0.77,0.77]) for (const z of [-0.57,0.57]) box(crib,0.09,0.78,0.09,wood,x,0.39,z)
    // Barandas y barrotes laterales, separados del colchón.
    for (const x of [-0.77,0.77]) box(crib,0.075,0.68,1.18,trim,x,1.18,0)
    for (let i=0;i<7;i++) {
      box(crib,0.045,0.62,0.045,trim,-0.6+i*0.2,1.16,-0.57)
      box(crib,0.045,0.62,0.045,trim,-0.6+i*0.2,1.16,0.57)
    }
    // Carrito de bebé low-poly estacionado junto a la cuna.
    const babyStroller = new THREE.Group()
    babyStroller.position.set(-3.55,0,-4.75)
    const strollerFrame = material('#647f87')
    const strollerFabric = material('#d98eaa')
    const strollerCanopy = material('#f1d7df')
    const strollerMetal = material('#aeb8ba')
    // Chasis inferior y cesta.
    box(babyStroller,0.82,0.12,0.82,strollerFrame,0,0.48,0.02)
    box(babyStroller,0.68,0.2,0.5,material('#879ca0'),0,0.57,0.04)
    // Asiento acolchado con respaldo inclinado hacia el manillar.
    const strollerSeat = box(babyStroller,0.68,0.18,0.58,strollerFabric,0,0.92,-0.12)
    strollerSeat.rotation.x=-0.18
    const strollerBack = box(babyStroller,0.68,0.72,0.14,strollerFabric,0,1.18,-0.38)
    strollerBack.rotation.x=-0.16
    box(babyStroller,0.76,0.12,0.14,strollerCanopy,0,0.94,0.22)
    // Capota arqueada y visera.
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.48,10,7,0,Math.PI*2,0,Math.PI/2),strollerCanopy)
    canopy.scale.set(0.9,0.72,0.82)
    canopy.position.set(0,1.67,-0.28)
    babyStroller.add(canopy)
    box(babyStroller,0.72,0.08,0.24,strollerCanopy,0,1.43,0.05)
    // Manillar y tubos laterales del chasis.
    for(const side of [-1,1]){
      const rail = new THREE.Mesh(new THREE.CapsuleGeometry(0.035,0.72,3,6),strollerFrame)
      rail.position.set(side*0.39,0.91,0.24)
      rail.rotation.x=-0.38
      babyStroller.add(rail)
      const handle = new THREE.Mesh(new THREE.CapsuleGeometry(0.045,0.5,3,6),strollerFrame)
      handle.position.set(side*0.39,1.17,0.62)
      handle.rotation.x=Math.PI/2
      babyStroller.add(handle)
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.19,0.19,0.09,12),strollerMetal)
      wheel.position.set(side*0.47,0.2,0.29)
      wheel.rotation.z=Math.PI/2
      babyStroller.add(wheel)
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.07,0.07,0.1,10),strollerFrame)
      hub.position.copy(wheel.position)
      hub.rotation.copy(wheel.rotation)
      babyStroller.add(hub)
      const frontWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.13,0.13,0.075,10),strollerMetal)
      frontWheel.position.set(side*0.43,0.14,-0.39)
      frontWheel.rotation.z=Math.PI/2
      babyStroller.add(frontWheel)
    }
    // Evita que el objeto decorativo altere los límites de movimiento del jugador.
    babyStroller.traverse(object=>{if(object instanceof THREE.Mesh)object.userData.noCollision=true})
    scene.add(babyStroller)
    babyStroller.visible = false // Solo se muestra cuando la bebé está colocada en el carrito.
    const strollerWheels: THREE.Mesh[] = []
    babyStroller.traverse(object=>{if(object instanceof THREE.Mesh && object.geometry instanceof THREE.CylinderGeometry) strollerWheels.push(object)})
    let strollerPushing=false
    let babyCarried=false
    let babyLocation: 'crib' | 'stroller' | 'carried' = 'crib'
    let activeCameraMode: 'first'|'third-back'|'third-front' = 'first'
    let motherAvatar: THREE.Group | null = null
    const cribBaby = new THREE.Group()
    crib.add(cribBaby)
    // Bebé recostado sobre el colchón: cabeza, torso y manta con proporciones separadas.
    sphere(cribBaby,0.19,material('#f1d7c3'),0,1.075,-0.31,0.92,0.9,0.92)
    sphere(cribBaby,0.205,material('#f1d7c3'),0,1.055,0.08,0.88,0.72,1.42)
    // Enterito del bebé: cuerpo, mangas, cuello y detalles cosidos.
    const babyPalette = getBabyOutfitPalette()
    sphere(cribBaby,0.218,material(babyPalette.main),0,1.13,0.08,0.92,0.62,1.44)
    for (const side of [-1,1]) sphere(cribBaby,0.105,material(babyPalette.main),side*0.17,1.115,0.035,1.0,0.72,1.15)
    sphere(cribBaby,0.105,material(babyPalette.accent),0,1.235,-0.105,1.15,0.38,0.62)
    for (const z of [-0.005,0.09,0.185]) sphere(cribBaby,0.018,material(babyPalette.detail),0,1.247,z,1,1,0.8)
    // Pequeños detalles decorativos visibles según el conjunto equipado.
    if (babyPalette.main === '#d98eaa') {
      for (const [x,z] of [[-0.095,0.02],[0.095,0.13],[-0.07,0.2]] as number[][]) {
        sphere(cribBaby,0.025,material(babyPalette.accent),x,1.235,z,1,0.45,1)
      }
    } else {
      box(cribBaby,0.19,0.018,0.035,material(babyPalette.accent),0,1.245,0.22)
    }
    sphere(cribBaby,0.235,material('#a8cbd1'),0,1.29,0.19,0.94,0.16,0.9)
    for (const x of [-0.065,0.065]) sphere(cribBaby,0.018,material('#46505a'),x,1.14,-0.38,1,1,0.7)
    // La misma instancia del modelo cambia de padre entre cuna, carrito y brazos.
    const setBabyLocation = (location: 'crib' | 'stroller' | 'carried') => {
      babyLocation = location
      babyCarried = location === 'carried'
      babyStroller.visible = location === 'stroller'
      const parent = location === 'crib' ? crib : location === 'stroller' ? babyStroller : activeCameraMode === 'first' || !motherAvatar ? camera : motherAvatar
      parent.add(cribBaby)
      cribBaby.visible = true
      cribBaby.rotation.set(0,0,0)
      if (location === 'crib') {
        cribBaby.position.set(0,0,0)
        cribBaby.scale.setScalar(1)
      } else if (location === 'stroller') {
        cribBaby.position.set(0,0.08,-0.04)
        cribBaby.scale.setScalar(0.72)
      } else {
        cribBaby.position.set(0.36,activeCameraMode === 'first' || !motherAvatar ? -0.55 : 0.98,activeCameraMode === 'first' || !motherAvatar ? -0.78 : -0.42)
        cribBaby.rotation.x = -0.12
        cribBaby.scale.setScalar(0.58)
      }
    }

    // Modelos 3D por etapa: la niña deja de ocupar la cuna al crecer.
    const daughterStageModels: THREE.Group[] = []
    const daughterStagePalette = [
      { skin:'#f1d7c3', hair:'#573b32', shirt:'#e6a1b8', pants:'#8aaacb' },
      { skin:'#f1d7c3', hair:'#573b32', shirt:'#e6a1b8', pants:'#8aaacb' },
      { skin:'#f1d7c3', hair:'#573b32', shirt:'#e8bd65', pants:'#7798bb' },
      { skin:'#f1d7c3', hair:'#49352e', shirt:'#82bca8', pants:'#647b9a' },
      { skin:'#f1d7c3', hair:'#49352e', shirt:'#ad9bd8', pants:'#536985' }
    ]
    const daughterAnimationRigs: { model:THREE.Group; legs:THREE.Group[]; arms:THREE.Group[]; baseX:number; baseZ:number; stage:number }[] = []
    const createDaughterStage = (stageIndex:number, height:number) => {
      const model = new THREE.Group()
      const p = daughterStagePalette[stageIndex]
      const scale = height / 1.65
      model.scale.setScalar(scale)
      const skin = material(p.skin), hairMat = material(p.hair), shirt = material(p.shirt), pants = material(p.pants)
      const legPivots:THREE.Group[]=[]
      const armPivots:THREE.Group[]=[]
      // Extremidades articuladas: cada etapa comparte el rig, pero usa ritmos y amplitudes propios.
      for (const side of [-1,1]) {
        const legPivot=new THREE.Group()
        legPivot.position.set(side*0.105,0.43,0)
        const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.075,0.25,3,6),pants)
        leg.position.y=-0.13; legPivot.add(leg)
        box(legPivot,0.13,0.07,0.22,material('#f3eee4'),0,-0.34,0.045)
        model.add(legPivot); legPivots.push(legPivot)
        const armPivot=new THREE.Group()
        armPivot.position.set(side*0.245,0.98,0.015)
        const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.055,0.25,3,6),shirt)
        arm.position.y=-0.13; arm.rotation.z=side*0.12; armPivot.add(arm)
        sphere(armPivot,0.058,skin,side*0.015,-0.28,0.02)
        model.add(armPivot); armPivots.push(armPivot)
      }
      box(model,0.34,0.43,0.2,shirt,0,0.82,0)
      sphere(model,0.205,skin,0,1.18,0.015,0.95,1.08,0.9)
      // Cabello, flequillo, orejas y ojos para que el rostro sea legible.
      sphere(model,0.214,hairMat,0,1.27,-0.025,1.02,0.72,0.96)
      sphere(model,0.12,hairMat,0,1.12,-0.13,1.45,0.9,0.55)
      for (const side of [-1,1]) {
        sphere(model,0.035,skin,side*0.2,1.17,0.005)
        sphere(model,0.018,material('#3d3432'),side*0.075,1.19,0.195,0.8,1,0.6)
      }
      // Peinado recogido visible desde atrás y de perfil.
      sphere(model,0.105,hairMat,0,1.12,-0.17,0.8,1.0,0.8)
      const baseX=-3.75,baseZ=-4.45
      model.position.set(baseX,0,baseZ)
      model.traverse(object=>{if(object instanceof THREE.Mesh)object.userData.noCollision=true})
      scene.add(model)
      model.visible=false
      daughterStageModels.push(model)
      daughterAnimationRigs.push({model,legs:legPivots,arms:armPivots,baseX,baseZ,stage:stageIndex})
      return model
    }
    createDaughterStage(1,0.86) // 1–2 años: pequeña y de cabeza proporcionalmente grande.
    createDaughterStage(2,1.08) // 3–5 años: etapa preescolar.
    createDaughterStage(3,1.34) // 6–12 años: niñez.
    createDaughterStage(4,1.58) // 13–17 años: adolescencia.
    createDaughterStage(4,1.66) // 18 años: adulta joven.
    const updateDaughterAppearance = (age:number) => {
      const modelIndex = age <= 0 ? -1 : age <= 2 ? 0 : age <= 5 ? 1 : age <= 12 ? 2 : age <= 17 ? 3 : 4
      cribBaby.visible = age <= 0
      babyStroller.visible = age <= 0 && babyLocation === 'stroller'
      daughterStageModels.forEach((model,index)=>{ model.visible = index === modelIndex })
    }
    if (calendarRef.current.daughterAge <= 0) setBabyLocation('crib')
    updateDaughterAppearance(calendarRef.current.daughterAge)
    type DaughterAction='idle'|'walk'|'run'|'sit'|'play'|'sleep'
    let daughterAction:DaughterAction='idle'
    let daughterActionStarted=0
    const onDaughterAction=(event:Event)=>{
      const requested=(event as CustomEvent<{action:DaughterAction}>).detail?.action
      if(!requested || !['idle','walk','run','sit','play','sleep'].includes(requested)) return
      if(calendarRef.current.daughterAge<=0){setMessage('Esta acción estará disponible cuando '+babyName+' crezca.');return}
      daughterAction=requested
      daughterActionStarted=performance.now()*0.001
      setMessage(requested==='walk'?babyName+' está caminando.':requested==='run'?babyName+' está corriendo.':requested==='sit'?babyName+' se sentó a descansar.':requested==='play'?babyName+' está jugando.':requested==='sleep'?babyName+' se está quedando dormida.':babyName+' está de pie.')
    }
    window.addEventListener('family-life-daughter-action',onDaughterAction)

    const eatingProp=new THREE.Group()
    const foodVisual=new THREE.Mesh(new THREE.SphereGeometry(0.13,10,8),material('#e5a64d'))
    foodVisual.scale.set(1.0,0.72,0.72);eatingProp.add(foodVisual)
    const foodLeaf=new THREE.Mesh(new THREE.SphereGeometry(0.045,6,5),material('#6c9b63'))
    foodLeaf.position.set(0.02,0.11,0);foodLeaf.scale.set(0.7,0.45,0.35);eatingProp.add(foodLeaf)
    eatingProp.position.set(0.3,-0.32,-0.72);eatingProp.visible=false;camera.add(eatingProp)

    box(scene,1.25,1.2,0.55,lightWood,-7.65,0.6,-5.9)
    box(scene,1.3,0.08,0.58,trim,-7.65,1.25,-5.9)
    for (let i=0;i<3;i++) box(scene,0.9,0.05,0.04,wood,-7.65,0.42+i*0.28,-5.6)

    // BAÑO FAMILIAR: bañera, agua, ducha, lavamanos y accesorios low-poly.
    const bathroom=group(10.8,0,-3.9)
    const tileFloor=material('#d8e6e5'), tileWall=material('#eaf1ee'), bathWhite=material('#f5f2e9'), bathBlue=material('#78b9c9'), chrome=material('#aab9bd',0.35)
    box(bathroom,4.2,0.035,4.25,tileFloor,0,0.015,0)
    box(bathroom,4.2,2.65,0.12,tileWall,0,1.32,-2.1)
    box(bathroom,0.12,2.65,1.28,tileWall,-2.1,1.32,-1.485)
    box(bathroom,0.12,2.65,1.28,tileWall,-2.1,1.32,1.485) // Entrada libre desde el pasillo, sin invadir la cocina.
    box(bathroom,0.12,2.65,4.25,tileWall,2.1,1.32,0)
    const bathTub=new THREE.Group();bathroom.add(bathTub)
    box(bathTub,2.15,0.38,1.22,bathWhite,0,0.35,0.2)
    box(bathTub,1.88,0.12,0.96,bathBlue,0,0.53,0.2)
    for(const x of [-1.02,1.02])box(bathTub,0.13,0.56,1.28,bathWhite,x,0.55,0.2)
    box(bathTub,2.15,0.56,0.13,bathWhite,0,0.55,-0.42)
    box(bathTub,2.15,0.56,0.13,bathWhite,0,0.55,0.82)
    box(bathroom,0.1,0.62,0.1,chrome,-1.52,0.78,-1.25)
    box(bathroom,0.52,0.08,0.08,chrome,-1.3,1.06,-1.25)
    box(bathroom,0.07,1.85,0.07,chrome,1.55,0.93,-1.42)
    const showerHead=new THREE.Mesh(new THREE.CylinderGeometry(0.18,0.23,0.08,10),chrome);showerHead.rotation.z=Math.PI/2;showerHead.position.set(1.3,1.85,-1.42);bathroom.add(showerHead)
    box(bathroom,0.95,0.12,0.62,bathWhite,-1.35,0.82,1.35)
    box(bathroom,0.12,0.75,0.12,lightWood,-1.35,0.4,1.35)
    box(bathroom,0.82,0.72,0.07,glass,-1.35,1.65,-2.02)
    box(bathroom,0.12,0.42,0.12,chrome,-1.35,1.05,1.08)
    box(bathroom,0.78,0.08,0.16,material('#d7b7a9'),1.35,1.55,-2.02)
    box(bathroom,0.72,0.12,0.34,trim,1.35,0.75,1.48)
    const bathBubbles:THREE.Mesh[]=[]
    for(let i=0;i<9;i++){const bubble=new THREE.Mesh(new THREE.SphereGeometry(0.075+(i%3)*0.018,8,6),new THREE.MeshStandardMaterial({color:'#f8ffff',transparent:true,opacity:0.82}));bubble.position.set(-0.72+(i%3)*0.7,0.66+Math.floor(i/3)*0.09,-0.05+(i%2)*0.28);bubble.visible=false;bathTub.add(bubble);bathBubbles.push(bubble)}
    bathTub.traverse(object=>{if(object instanceof THREE.Mesh)object.userData.noCollision=true})
    // DORMITORIO DE LOS PADRES.
    box(scene,4.4,0.035,3.1,material('#d5d4c4'),5.45,0.015,4.85)
    const bed = group(5.6,0,4.9)
    // Cama matrimonial más larga, con patas visibles, colchón, edredón y cabecera.
    box(bed,3.02,0.4,2.72,wood,0,0.3,0)
    for (const x of [-1.32,1.32]) for (const z of [-1.16,1.16]) box(bed,0.13,0.24,0.13,dark,x,0.12,z)
    box(bed,2.96,0.2,2.66,cream,0,0.6,0)
    box(bed,2.9,0.13,1.55,material('#9bb8b0'),0,0.75,0.48)
    box(bed,3.08,1.12,0.16,wood,0,0.94,-1.34)
    for (const x of [-0.78,0.78]) {
      box(bed,0.9,0.17,0.58,trim,x,0.76,-0.83)
      box(bed,0.94,0.06,0.62,material('#d8e4df'),x,0.86,-0.83)
    }
    // Dos mesas de noche con lámparas a ambos lados.
    for (const x of [-2.0,2.0]) {
      box(bed,0.58,0.58,0.62,lightWood,x,0.34,-0.15)
      box(bed,0.62,0.07,0.66,wood,x,0.66,-0.15)
      const bedsideLamp = group(x,0,-0.15)
      box(bedsideLamp,0.08,0.42,0.08,dark,0,0.91,0)
      const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.13,0.2,0.22,8),material('#f4dfb4'))
      shade.position.y=1.23; bedsideLamp.add(shade); bed.add(bedsideLamp)
    }
    box(scene,1.15,1.3,0.55,wood,7.65,0.65,4.0)
    box(scene,1.2,0.08,0.6,trim,7.65,1.34,4.0)
    // Alfombra suave a los pies de la cama.
    box(scene,3.7,0.035,0.72,material('#c4b6a0'),5.6,0.015,6.55)

    // Papá sentado correctamente en la silla del lado norte, mirando hacia la mesa.
    const dad = group(3.9,0,-1.2)
    dad.traverse(object=>{if(object instanceof THREE.Mesh)object.userData.noCollision=true})
    dad.rotation.y = Math.PI
    const dadBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.27,0.48,3,7),material('#6f91a0'))
    dadBody.position.set(0,0.91,0.02); dadBody.rotation.x=-0.10; dad.add(dadBody)
    const dadHead = sphere(dad,0.22,material('#dba78b'),0,1.48,-0.015)
    const hair = sphere(dad,0.225,dark,0,1.59,-0.015,1,0.52,1)
    // Ojos al frente para que la orientación de la cara sea visible.
    for (const x of [-0.075,0.075]) sphere(dad,0.025,material('#3f3430'),x,1.49,-0.205,1,1,0.55)
    sphere(dad,0.025,material('#c98570'),0,1.43,-0.22,1,0.8,0.8)
    // Brazos apoyados hacia delante sobre el borde de la mesa.
    const dadArms = new THREE.Group(); dadArms.position.y=1.12; dad.add(dadArms)
    for (const x of [-0.29,0.29]) {
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.075,0.27,3,6),material('#6f91a0'))
      arm.position.set(x,-0.12,-0.24); arm.rotation.x=-Math.PI/2; arm.rotation.z=x>0?-0.10:0.10; dadArms.add(arm)
      sphere(dadArms,0.075,material('#dba78b'),x,-0.12,-0.43,1,0.8,0.9)
    }
    // Muslos hacia la mesa; piernas inferiores bajan desde las rodillas.
    for (const x of [-0.15,0.15]) {
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.105,0.28,3,6),material('#43515b'))
      thigh.position.set(x,0.53,-0.31); thigh.rotation.x=-Math.PI/2; dad.add(thigh)
      const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.085,0.27,3,6),material('#43515b'))
      shin.position.set(x,0.29,-0.57); shin.rotation.x=0.12; dad.add(shin)
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.19,0.10,0.28),material('#343b42'))
      shoe.position.set(x,0.12,-0.62); dad.add(shoe)
    }
    dad.traverse(object=>{if(object instanceof THREE.Mesh)object.userData.noCollision=true})

    // MAMÁ: personaje autónomo gobernado por la IA local de la familia.
    const mother = group(-4.15,0,-4.65)
    mother.traverse(object=>{if(object instanceof THREE.Mesh)object.userData.noCollision=true})
    const motherBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.25,0.48,3,7),material('#d98eaa'))
    motherBody.position.set(0,0.86,0); mother.add(motherBody)
    const motherHead = sphere(mother,0.215,material('#e8b99f'),0,1.43,-0.015)
    sphere(mother,0.225,material('#49352e'),0,1.55,0.005,1.05,0.58,1)
    sphere(mother,0.11,material('#49352e'),0.16,1.34,0.08,0.85,1.2,0.9)
    for(const side of [-1,1]) {
      sphere(mother,0.018,material('#3d3432'),side*0.07,1.45,-0.205,1,1,0.6)
      const arm=new THREE.Mesh(new THREE.CapsuleGeometry(0.065,0.27,3,7),material('#d98eaa'))
      arm.position.set(side*0.29,0.91,-0.015); arm.rotation.z=side*0.18; mother.add(arm)
    }
    const motherArms = new THREE.Group(); motherArms.position.y=1.08; mother.add(motherArms)
    for(const side of [-1,1]) {
      const arm=new THREE.Mesh(new THREE.CapsuleGeometry(0.06,0.24,3,7),material('#d98eaa'))
      arm.position.set(side*0.28,-0.06,-0.04); arm.rotation.z=side*0.12; motherArms.add(arm)
      sphere(motherArms,0.06,material('#e8b99f'),side*0.29,-0.2,-0.04)
    }
    mother.traverse(object=>{if(object instanceof THREE.Mesh)object.userData.noCollision=true})
    // Avatar visual de mamá para las cámaras de tercera persona; comparte la geometría ligera.
    motherAvatar = mother.clone(true)
    motherAvatar.position.set(0,0,0)
    motherAvatar.visible = false
    motherAvatar.traverse(object=>{if(object instanceof THREE.Mesh)object.userData.noCollision=true})
    scene.add(motherAvatar)
    const familyBrain = createFamilyBrain()
    let lastFamilyLine = ''
    const familyTarget = new THREE.Vector3(-4.15,0,-4.65)
    let familyInteractionAction:'carry'|'milk'|'play-mom'|'play-dad'|null=null
    let familyInteractionUntil=0

    // ABUELITA: personaje 3D permanente de la familia, sentada junto a la sala.
    const grandma = group(-2.75,0,0.95)
    grandma.rotation.y = -Math.PI/2
    const grandmaBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.29,0.48,3,7),material('#8d69a7'))
    grandmaBody.position.set(0,0.82,0); grandma.add(grandmaBody)
    const grandmaHead = sphere(grandma,0.22,material('#e2b99e'),0,1.43,-0.02)
    sphere(grandma,0.235,material('#ded6d0'),0,1.55,0.015,1.08,0.7,1.02)
    // Moño y mechones plateados.
    sphere(grandma,0.13,material('#d7d0ca'),0.13,1.68,0.09,1,1,1)
    for(const side of [-1,1]) sphere(grandma,0.07,material('#d7d0ca'),side*0.19,1.43,0.015,1,1.2,1)
    // Gafas redondas y ojos visibles.
    for(const side of [-1,1]) {
      const lens = new THREE.Mesh(new THREE.TorusGeometry(0.075,0.012,6,14),material('#554b45'))
      lens.position.set(side*0.085,1.45,-0.205); grandma.add(lens)
      sphere(grandma,0.014,material('#443b37'),side*0.085,1.45,-0.218,1,1,0.6)
    }
    box(grandma,0.11,0.018,0.018,material('#554b45'),0,1.45,-0.205)
    // Brazos apoyados y piernas sentadas.
    for(const side of [-1,1]) {
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.075,0.3,3,6),material('#8d69a7'))
      arm.position.set(side*0.29,0.83,-0.12); arm.rotation.z=side*0.55; grandma.add(arm)
      sphere(grandma,0.07,material('#e2b99e'),side*0.39,0.66,-0.2)
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.105,0.25,3,6),material('#514d66'))
      leg.position.set(side*0.15,0.35,-0.22); leg.rotation.x=Math.PI/2; grandma.add(leg)
      box(grandma,0.2,0.1,0.28,material('#594b48'),side*0.15,0.12,-0.35)
    }
    const grandmaSmile = sphere(grandma,0.035,material('#a85f62'),0,1.365,-0.215,1.4,0.35,0.45)

    // MASCOTA: perrito low-poly con collar, orejas y cola animada.
    const petDog = group(-7.0,0,2.15)
    petDog.rotation.y = -0.45
    sphere(petDog,0.34,material('#d99a55'),0,0.43,0,1.35,0.9,1.65)
    const dogHead = new THREE.Group(); dogHead.position.set(0,0.65,-0.36); petDog.add(dogHead)
    sphere(dogHead,0.27,material('#e2ad6c'),0,0.08,-0.06,1.05,1,1)
    sphere(dogHead,0.14,material('#e9bd82'),0,-0.04,-0.27,1.05,0.72,0.72)
    sphere(dogHead,0.065,material('#342b29'),0,-0.01,-0.34,1,0.72,0.7)
    for(const side of [-1,1]) {
      const ear=sphere(dogHead,0.15,material('#b87942'),side*0.23,0.04,0.02,0.72,1.35,0.62)
      ear.rotation.z=side*0.32
      sphere(dogHead,0.025,material('#342b29'),side*0.105,0.13,-0.29,1,1,0.55)
      const leg=new THREE.Mesh(new THREE.CapsuleGeometry(0.075,0.22,3,6),material('#d99a55'))
      leg.position.set(side*0.2,0.18,-0.02); petDog.add(leg)
      const backLeg=new THREE.Mesh(new THREE.CapsuleGeometry(0.08,0.2,3,6),material('#c98a4d'))
      backLeg.position.set(side*0.2,0.17,0.27); petDog.add(backLeg)
    }
    const dogCollar = new THREE.Mesh(new THREE.TorusGeometry(0.18,0.035,6,16),material('#c84f50'))
    dogCollar.position.set(0,0.58,-0.26); dogCollar.rotation.x=Math.PI/2; petDog.add(dogCollar)
    sphere(petDog,0.055,material('#f2d16f'),0,0.51,-0.47,0.8,1,0.35)
    const dogTail = new THREE.Group(); dogTail.position.set(0,0.53,0.43); petDog.add(dogTail)
    const tailMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.065,0.22,3,6),material('#c98a4d'))
    tailMesh.position.set(0,0.13,0.12); tailMesh.rotation.x=-0.55; dogTail.add(tailMesh)
    // GATITA: segunda mascota disponible en la sala.
    const petCat = group(-7.75,0,3.05)
    petCat.rotation.y = 0.35
    sphere(petCat,0.24,material('#858b91'),0,0.31,0,1.25,0.82,1.35)
    const catHead = new THREE.Group(); catHead.position.set(0,0.55,-0.25); petCat.add(catHead)
    sphere(catHead,0.22,material('#92999e'),0,0.04,-0.03,1.05,0.95,0.95)
    for(const side of [-1,1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.09,0.22,5),material('#858b91'))
      ear.position.set(side*0.14,0.22,-0.015); ear.rotation.z=-side*0.22; catHead.add(ear)
      sphere(catHead,0.022,material('#384047'),side*0.085,0.07,-0.22,1,1,0.55)
      const paw = sphere(petCat,0.085,material('#92999e'),side*0.16,0.12,-0.16,1,0.8,1.2)
      paw.rotation.x=-0.15
    }
    sphere(catHead,0.045,material('#d28a91'),0,-0.045,-0.225,1,0.55,0.5)
    const catTail = new THREE.Group(); catTail.position.set(0,0.38,0.31); petCat.add(catTail)
    const catTailMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.045,0.3,3,6),material('#858b91'))
    catTailMesh.position.set(0,0.19,0.11); catTailMesh.rotation.x=-0.5; catTail.add(catTailMesh)
    const petMessage = () => {
      setMessage('¡Guau, guau! Tu perrito está feliz de recibir cariño. 🐶')
      playHomeSound(720)
      dogHead.rotation.y = -0.22; catHead.rotation.y = 0.18
    }
    window.addEventListener('family-life-pet-pat',petMessage)

    // Bolsa que acompaña a la cámara hasta descargarla en la despensa.
    const carriedBag = new THREE.Group()
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.32,0.36,0.22),material('#c99a63'))
    bag.position.y=-0.02; carriedBag.add(bag)
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.08,0.012,5,12,Math.PI),material('#79583e'))
    handle.position.y=0.18; handle.rotation.z=Math.PI; carriedBag.add(handle)
    carriedBag.position.set(0.46,-0.42,-0.78)
    camera.add(carriedBag); scene.add(camera)
    const onHomeSound = (event:Event) => { const name=event.type; const tones:Record<string,number>={'family-life-toggle-seat':390,'family-life-toggle-bed':330,'family-life-toggle-sleep':280,'family-life-toggle-crouch':440,'family-life-toggle-baby':580,'family-life-shopping-bag':520}; playHomeSound(tones[name] ?? 460) }
    const soundEvents=['family-life-toggle-seat','family-life-toggle-bed','family-life-toggle-sleep','family-life-toggle-crouch','family-life-toggle-baby','family-life-shopping-bag']
    soundEvents.forEach(name=>window.addEventListener(name,onHomeSound))
    const setBagCount = (count:number) => { carriedBag.visible=count>0; carriedBag.scale.setScalar(Math.min(1.25,0.82+count*0.035)) }
    setBagCount(Object.values(readHousehold().shoppingBag).reduce((sum,value)=>sum+value,0))
    const onBagChange = (event:Event) => setBagCount((event as CustomEvent<{count:number}>).detail?.count ?? 0)
    const onPantryUpdate = (event:Event) => renderPantry((event as CustomEvent<Record<string,number>>).detail ?? {})
    window.addEventListener('family-life-shopping-bag',onBagChange)
    window.addEventListener('family-life-home-pantry-update',onPantryUpdate)

    const resize = () => {
      const width=Math.max(1,mount.clientWidth), height=Math.max(1,mount.clientHeight)
      camera.aspect=width/height; camera.updateProjectionMatrix(); viewCamera.aspect=width/height; viewCamera.updateProjectionMatrix(); renderer.setSize(width,height,false)
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(mount)
    let yaw=0, pitch=0, dragging=false, lastX=0, lastY=0
    let daughterPerspective=false
    const motherReturnPosition=new THREE.Vector3(0,1.62,5.5)
    let motherReturnYaw=0, motherReturnPitch=0
    let joystickForward=0, joystickSideways=0
    let sitting: string | null = null
    let lying=false
    let sleeping=false
    let crouching=false
    const standingPosition = new THREE.Vector3(0,1.62,5.5)
    const movementKeys=new Set<string>()
    let physicsPlayer: RapierPlayer | null = null
    const teleportPlayer=(x:number,y:number,z:number)=>{
      if(physicsPlayer) physicsPlayer.teleport(x,y,z)
      else camera.position.set(x,y,z)
    }
    const onCameraModeChange=(event:Event)=>{
      const requested=(event as CustomEvent<{mode:'first'|'third-back'|'third-front'}>).detail?.mode
      if(!requested || !['first','third-back','third-front'].includes(requested)) return
      if(daughterPerspective && requested!=='first'){setMessage('La cámara de mamá está disponible al volver a su personaje.');return}
      activeCameraMode=requested
      if(motherAvatar) motherAvatar.visible=requested!=='first'
      mother.visible=requested==='first'
      if(babyLocation==='carried') setBabyLocation('carried')
      setMessage(requested==='first'?'📷 Cámara en primera persona.':requested==='third-back'?'📷 Cámara en tercera persona, detrás de mamá.':'📷 Cámara frontal: ves a mamá y al bebé de frente.')
    }
    window.addEventListener('family-life-camera-mode',onCameraModeChange)
    const onPerspectiveChange=(event:Event)=>{
      const requested=(event as CustomEvent<{perspective:'mother'|'daughter'}>).detail?.perspective
      if(requested==='daughter' && !daughterPerspective){
        activeCameraMode='first'; mother.visible=true; if(motherAvatar) motherAvatar.visible=false; if(babyLocation==='carried') setBabyLocation('carried')
        motherReturnPosition.copy(camera.position); motherReturnYaw=yaw; motherReturnPitch=pitch
        const age=calendarRef.current.daughterAge
        const eyeHeight=age===0?0.72:age<=2?0.92:age<=5?1.08:age<=12?1.28:1.5
        const spawn={x:age===0?-5.3:-4.45,z:age===0?-5.05:-4.0}
        daughterPerspective=true; sitting=null; lying=false; sleeping=false; crouching=false
        physicsPlayer?.setCrouching(false)
        teleportPlayer(spawn.x,eyeHeight,spawn.z); yaw=age===0?Math.PI:0; pitch=0
        setMessage('👧 Ahora controlas a '+babyName+'. Explora la casa desde su altura.')
      } else if(requested==='mother' && daughterPerspective){
        daughterPerspective=false
        teleportPlayer(motherReturnPosition.x,motherReturnPosition.y,motherReturnPosition.z)
        yaw=motherReturnYaw; pitch=motherReturnPitch
        setMessage('👩 Volviste a controlar a mamá.')
      }
    }
    window.addEventListener('family-life-perspective',onPerspectiveChange)
    const onTableMeal=(event:Event)=>{tableMeal.visible=Boolean((event as CustomEvent<{served:boolean}>).detail?.served)}
    const onFamilyInteraction=(event:Event)=>{
      const action=(event as CustomEvent<{action:'carry'|'milk'|'play-mom'|'play-dad'}>).detail?.action
      if(!action || !daughterPerspective){setMessage('Cambia a la perspectiva de '+babyName+' para interactuar con mamá y papá.');return}
      familyInteractionAction=action; familyInteractionUntil=performance.now()*0.001+3.8
      if(action==='play-dad') familyBrain.father='play'; else familyBrain.mother=action==='play-mom'?'play':'check-child'
      setMessage(action==='carry'?'🤱 Mamá se acerca para cargarte.':action==='milk'?'🍼 Mamá te está dando la mamadera.':action==='play-dad'?'👨 Papá viene a jugar contigo.':'💗 Mamá viene a jugar contigo.')
    }
    window.addEventListener('family-life-table-meal',onTableMeal)
    window.addEventListener('family-life-family-interaction',onFamilyInteraction)
    // Los puntos de postura quedan junto al mueble, no dentro de sus colisionadores.
    const seatSpots=[
      {label:'sillón',x:-5.3,y:1.12,z:-0.98,yaw:0},
      {label:'banco de la sala',x:-5.3,y:1.12,z:2.98,yaw:Math.PI},
      {label:'silla del comedor',x:2.2,y:1.12,z:0.02,yaw:0},
      {label:'silla del comedor',x:2.2,y:1.12,z:3.58,yaw:Math.PI},
      {label:'silla del comedor',x:-0.02,y:1.12,z:1.7,yaw:Math.PI/2},
      {label:'silla del comedor',x:4.62,y:1.12,z:1.7,yaw:-Math.PI/2}
    ]
    const onSeatToggle=()=>{
      if(lying || crouching) return
      if(sitting){
        sitting=null
        physicsPlayer?.setCrouching(false)
        teleportPlayer(standingPosition.x,standingPosition.y,standingPosition.z)
        pitch=0
        setMessage('Te levantaste. Ya puedes caminar por la casa.')
        return
      }
      const nearest=seatSpots
        .map(spot=>({...spot,distance:Math.hypot(camera.position.x-spot.x,camera.position.z-spot.z)}))
        .sort((a,b)=>a.distance-b.distance)[0]
      if(!nearest || nearest.distance>2.4){
        setMessage('Acércate a una silla o al sillón para sentarte.')
        return
      }
      standingPosition.copy(camera.position)
      physicsPlayer?.setCrouching(true)
      teleportPlayer(nearest.x,nearest.y,nearest.z)
      yaw=nearest.yaw; pitch=0; sitting=nearest.label
      setMessage(`Te sentaste en el ${nearest.label}. Pulsa Sentarse / levantarse para continuar.`)
    }
    let bathActive=false
    const onBathStart=()=>{if(bathActive)return;const distance=Math.hypot(camera.position.x-10.8,camera.position.z+3.7);if(distance>3.1){window.dispatchEvent(new Event('family-life-bath-denied'));return}bathActive=true;bathBubbles.forEach(bubble=>bubble.visible=true);window.dispatchEvent(new Event('family-life-bath-started'));window.setTimeout(()=>{bathActive=false;bathBubbles.forEach(bubble=>bubble.visible=false)},6500)}
    window.addEventListener('family-life-start-bath',onBathStart)
    const onBedToggle=()=>{
      if(sitting || crouching) return
      if(lying){
        sleeping=false
        lying=false
        physicsPlayer?.setCrouching(false)
        teleportPlayer(standingPosition.x,standingPosition.y,standingPosition.z)
        camera.rotation.z=0; pitch=0
        setMessage('Te levantaste de la cama. Ya puedes caminar.')
        return
      }
      const bedDistance=Math.hypot(camera.position.x-5.6,camera.position.z-4.9)
      if(bedDistance>3.0){
        setMessage('Acércate a la cama para acostarte.')
        return
      }
      standingPosition.copy(camera.position)
      physicsPlayer?.setCrouching(true)
      // Posición lateral junto a la cama: evita teletransportar al jugador dentro del colchón.
      teleportPlayer(3.55,1.02,4.9)
      yaw=-Math.PI/2; pitch=0.12; camera.rotation.z=0
      lying=true; sleeping=false
      setMessage('Te acostaste en la cama. Puedes dormir o levantarte.')
    }
    const onSleepToggle=()=>{
      if(!lying){
        setMessage('Primero acuéstate en la cama para poder dormir.')
        return
      }
      const startingSleep = !sleeping
      sleeping=startingSleep
      pitch=sleeping?0.32:0.12
      if (startingSleep) {
        const nextMorning = advanceToNextMorning(calendarRef.current)
        calendarRef.current = nextMorning
        setGameCalendar(nextMorning)
      }
      setMessage(sleeping?'Dormiste y amaneció. El calendario avanzó hasta las 8:00 AM.':'Despertaste. Sigues acostado; puedes levantarte.')
    }
    const onStrollerToggle=()=>{
      if(calendarRef.current.daughterAge > 0 || babyCarried){setMessage('El carrito es para la etapa de bebé.');return}
      if(!strollerPushing){
        const distance=Math.hypot(camera.position.x-babyStroller.position.x,camera.position.z-babyStroller.position.z)
        if(distance>2.8){setMessage('Acércate al carrito para empezar a empujarlo.');return}
        strollerPushing=true
        setBabyLocation('stroller')
        setMessage('Empujas el carrito de '+babyName+'. Usa el joystick para pasear por la casa.')
      }else{
        strollerPushing=false
        babyStroller.position.set(-3.55,0,-4.75)
        babyStroller.rotation.set(0,0,0)
        setBabyLocation('crib')
        setMessage('Dejaste el carrito estacionado junto a la cuna.')
      }
    }
    const onBabyToggle=()=>{
      if(strollerPushing){setMessage('Primero estaciona el carrito para cargar a '+babyName+'.');return}
      if(calendarRef.current.daughterAge > 0){
        setMessage(`${babyName} ya creció. Ahora puede caminar y jugar; ya no necesita que la cargues como bebé.`)
        return
      }
      if(!babyCarried){
        const distance=Math.hypot(camera.position.x-crib.position.x,camera.position.z-crib.position.z)
        if(distance>2.6){
          setMessage(`Acércate a la cuna de ${babyName} para cargarla.`)
          return
        }
        setBabyLocation('carried')
        setMessage(`Estás cargando a ${babyName}. La bebé está apoyada en tus brazos.`)
      } else {
        const distance=Math.hypot(camera.position.x-crib.position.x,camera.position.z-crib.position.z)
        if(distance>2.6){
          setMessage('Acércate a la cuna para dejar a la bebé en una superficie segura.')
          return
        }
        setBabyLocation('crib')
        setMessage(`Dejaste a ${babyName} en su cuna.`)
      }
    }
    const onCrouchToggle=()=>{
      if(lying || sitting) return
      crouching=!crouching
      physicsPlayer?.setCrouching(crouching)
      teleportPlayer(camera.position.x,crouching?1.08:1.62,camera.position.z)
      setMessage(crouching?'Te agachaste. Puedes acercarte a la bebé y a objetos bajos.':'Te pusiste de pie.')
    }
    const movePlayer=(delta:number)=>{
      if(sitting || lying) return
      let forward=joystickForward+(movementKeys.has('w')||movementKeys.has('arrowup')?1:0)-(movementKeys.has('s')||movementKeys.has('arrowdown')?1:0)
      let sideways=joystickSideways+(movementKeys.has('d')||movementKeys.has('arrowright')?1:0)-(movementKeys.has('a')||movementKeys.has('arrowleft')?1:0)
      const length=Math.hypot(forward,sideways)
      if(length>1){forward/=length;sideways/=length}
      const distance=2.0*delta
      physicsPlayer?.move((-Math.sin(yaw)*forward+Math.cos(yaw)*sideways)*distance,(-Math.cos(yaw)*forward-Math.sin(yaw)*sideways)*distance)
    }
    const onMove=(event:Event)=>{const d=(event as CustomEvent<{forward:number;sideways:number}>).detail;if(d){joystickForward=d.forward;joystickSideways=d.sideways}}
    const onKey=(event:KeyboardEvent)=>{
      const key=event.key.toLowerCase()
      if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(key)){movementKeys.add(key);event.preventDefault()}
    }
    const onKeyUp=(event:KeyboardEvent)=>movementKeys.delete(event.key.toLowerCase())
    const onDown=(event:PointerEvent) => {
      dragging=true; lastX=event.clientX; lastY=event.clientY; renderer.domElement.setPointerCapture(event.pointerId)
    }
    const onDrag=(event:PointerEvent) => {
      if(!dragging)return
      yaw-=(event.clientX-lastX)*0.003; pitch=THREE.MathUtils.clamp(pitch-(event.clientY-lastY)*0.003,-0.62,0.62); lastX=event.clientX; lastY=event.clientY
    }
    const onUp=()=>{dragging=false}
    window.addEventListener('family-life-move',onMove)
    window.addEventListener('family-life-toggle-seat',onSeatToggle)
    window.addEventListener('family-life-toggle-bed',onBedToggle)
    window.addEventListener('family-life-toggle-sleep',onSleepToggle)
    window.addEventListener('family-life-toggle-crouch',onCrouchToggle)
    window.addEventListener('family-life-toggle-baby',onBabyToggle)
    window.addEventListener('family-life-toggle-stroller',onStrollerToggle)
    window.addEventListener('keydown',onKey)
    window.addEventListener('keyup',onKeyUp)
    renderer.domElement.addEventListener('pointerdown',onDown)
    renderer.domElement.addEventListener('pointermove',onDrag)
    renderer.domElement.addEventListener('pointerup',onUp)
    renderer.domElement.addEventListener('pointercancel',onUp)
    void createRapierPlayer(scene,camera,{minX:-8.15,maxX:12.15,minZ:-6.15,maxZ:6.15}).then(player=>{
      if(active) {
        physicsPlayer=player
        player.setCrouching(crouching || sitting !== null || lying)
      } else player.dispose()
    }).catch(error=>console.error('Rapier initialization failed:',error))
    let active=true, frame=0
    const movementClock=new THREE.Clock()
    const animate=()=>{ if(!active)return; frame=requestAnimationFrame(animate); const delta=Math.min(movementClock.getDelta(),0.05); movePlayer(delta); const moving=Math.abs(joystickForward)+Math.abs(joystickSideways)+movementKeys.size>0; if(strollerPushing){const forwardX=-Math.sin(yaw),forwardZ=-Math.cos(yaw);babyStroller.position.set(camera.position.x+forwardX*1.28,0,camera.position.z+forwardZ*1.28);babyStroller.rotation.y=yaw; if(moving) strollerWheels.forEach(wheel=>wheel.rotation.x+=delta*2.0); babyStroller.position.y=moving?Math.abs(Math.sin(performance.now()*0.018))*0.012:0;} const t=performance.now()*0.001; if(babyLocation==='crib'){cribBaby.position.y=Math.sin(t*2.3)*0.018;cribBaby.rotation.z=Math.sin(t*1.65)*0.025;}
      if(t>=familyBrain.nextDecisionAt){
        const needs=(()=>{try{return JSON.parse(localStorage.getItem('family-life-baby-care-v1')||'{"hunger":58,"happiness":76,"energy":82,"thirst":90,"hygiene":90}') }catch{return {hunger:58,happiness:76,energy:82,thirst:90,hygiene:90}}})()
        const updated=updateFamilyBrain(familyBrain,t,{hunger:needs.hunger??58,happiness:needs.happiness??76,energy:needs.energy??82,thirst:needs.thirst??90,hygiene:needs.hygiene??90},calendarRef.current.daughterAge)
        familyBrain.mother=updated.mother; familyBrain.father=updated.father; familyBrain.line=updated.line; familyBrain.nextDecisionAt=updated.nextDecisionAt
        if(updated.line!==lastFamilyLine){lastFamilyLine=updated.line}
      }
      const childPosition=calendarRef.current.daughterAge===0?new THREE.Vector3(-4.15,0,-4.65):(daughterStageModels.find(model=>model.visible)?.position.clone()??new THREE.Vector3(-3.75,0,-4.45))
      if(familyBrain.mother==='prepare-care') familyTarget.set(-6.5,0,-5.7)
      else if(familyBrain.mother==='play') familyTarget.copy(daughterPerspective?camera.position:childPosition)
      else if(familyBrain.mother==='rest') familyTarget.set(-2.75,0,0.95)
      else familyTarget.copy(childPosition)
      mother.position.lerp(familyTarget,Math.min(1,delta*0.48))
      const motherDx=familyTarget.x-mother.position.x, motherDz=familyTarget.z-mother.position.z
      if(Math.hypot(motherDx,motherDz)>0.12) mother.rotation.y=Math.atan2(-motherDx,-motherDz)
      motherHead.rotation.y=Math.sin(t*0.7)*0.06
      const interactionActive=t<familyInteractionUntil
      motherArms.rotation.x=interactionActive && familyInteractionAction==='carry'?-0.72:familyBrain.mother==='play'||(interactionActive&&familyInteractionAction==='play-mom')?Math.sin(t*4)*0.42:familyBrain.mother==='prepare-care'||(interactionActive&&familyInteractionAction==='milk')?Math.sin(t*3)*0.22:0
      dadArms.rotation.x=familyBrain.father==='play'||(interactionActive&&familyInteractionAction==='play-dad')?Math.sin(t*3.5)*0.3:familyBrain.father==='check-child'?Math.sin(t*1.8)*0.08:0
      if(interactionActive && daughterPerspective && familyInteractionAction==='carry') camera.position.y=THREE.MathUtils.lerp(camera.position.y,1.28,delta*1.7)
      else if(daughterPerspective){const age=calendarRef.current.daughterAge;const targetHeight=age===0?0.72:age<=2?0.92:age<=5?1.08:age<=12?1.28:1.5;camera.position.y=THREE.MathUtils.lerp(camera.position.y,targetHeight,delta*1.4)}
      if(t>=familyInteractionUntil) familyInteractionAction=null
      if(bathActive)bathBubbles.forEach((bubble,index)=>{bubble.position.y=0.66+Math.floor(index/3)*0.09+Math.sin(t*3+index)*0.12}); houseDoors.forEach(door=>{const dx=camera.position.x-door.x,dz=camera.position.z-door.z;const near=Math.hypot(dx,dz)<1.9;const side=door.axis==='z'?(dx>=0?1:-1):(dz<=0?1:-1);const target=near?side*Math.PI/2:0;door.hinge.rotation.y=THREE.MathUtils.lerp(door.hinge.rotation.y,target,0.09)}); camera.rotation.y=yaw; camera.rotation.x=pitch; if(motherAvatar && activeCameraMode!=='first' && !daughterPerspective){motherAvatar.position.set(camera.position.x,0,camera.position.z);motherAvatar.rotation.y=yaw;motherAvatar.position.y=moving?Math.abs(Math.sin(t*9))*0.025:0;} dad.position.x=3.9; dad.position.z=-1.1; dadHead.rotation.y=Math.sin(t*0.5)*0.08; hair.rotation.y=dadHead.rotation.y; dadBody.rotation.y=Math.sin(t*0.4)*0.025; grandmaHead.rotation.y=Math.sin(t*0.38)*0.07; grandmaSmile.scale.x=1.4+Math.sin(t*0.7)*0.08; dogTail.rotation.y=Math.sin(t*7)*0.55; dogHead.rotation.y=Math.sin(t*1.1)*0.08; catTail.rotation.y=Math.sin(t*3.8)*0.32; catHead.rotation.y=Math.sin(t*0.8)*0.06; updateDaughterAppearance(calendarRef.current.daughterAge); if(daughterPerspective){daughterStageModels.forEach(model=>model.visible=false); cribBaby.visible=calendarRef.current.daughterAge<=0 && babyLocation==='crib'; babyStroller.visible=false;} daughterAnimationRigs.forEach((rig,index)=>{if(!rig.model.visible || daughterPerspective)return;const stage=rig.stage;const elapsed=Math.max(0,t-daughterActionStarted);const toddler=stage===1;const child=stage===2;const pace=daughterAction==='run'?(toddler?7.2:child?9.2:10.2):daughterAction==='walk'?(toddler?4.0:child?5.2:5.8):daughterAction==='play'?(toddler?5.6:child?6.8:5.2):2.2;const stride=daughterAction==='run'?(toddler?0.48:child?0.72:0.62):daughterAction==='walk'?(toddler?0.28:child?0.43:0.34):daughterAction==='play'?0.38:0;const wave=Math.sin(elapsed*pace+index*0.35);const sit=daughterAction==='sit'?1:0;const sleep=daughterAction==='sleep'?1:0;const play=daughterAction==='play'?1:0;const moving=daughterAction==='walk'||daughterAction==='run'||daughterAction==='play';rig.legs.forEach((leg,side)=>{const sign=side===0?1:-1;leg.rotation.x=moving?wave*stride*sign:0;leg.rotation.z=sit?(side===0?0.55:-0.55):sleep?0:0});rig.arms.forEach((arm,side)=>{const sign=side===0?1:-1;arm.rotation.x=moving?-wave*stride*0.55*sign:0;arm.rotation.z=(side===0?1:-1)*(sit?0.78:play?0.95: sleep?0.12:0.08)});rig.model.rotation.z=sleep?-Math.PI/2:sit?(toddler?-0.12:child?-0.16:-0.1):0;rig.model.position.y=sleep?0.55+Math.sin(elapsed*1.5)*0.008:sit?0.02:(moving?Math.abs(Math.sin(elapsed*pace*2))*((toddler?0.035:child?0.055:0.045)+play*0.035):Math.sin(t*2.1+index)*0.008);if(moving){const radius=toddler?0.34:child?0.52:0.44;const travel=elapsed*(daughterAction==='run'?(toddler?0.42:0.62):daughterAction==='walk'?(toddler?0.22:0.32):0.25);rig.model.position.x=rig.baseX+Math.sin(travel)*radius;rig.model.position.z=rig.baseZ+Math.cos(travel*0.7)*radius*0.45;rig.model.rotation.y=Math.cos(travel)*0.5}else if(sleep){rig.model.position.x=-2.75;rig.model.position.z=-5.55;rig.model.rotation.y=0}else{rig.model.position.x=rig.baseX;rig.model.position.z=rig.baseZ;rig.model.rotation.y=0}}); /* La bebé permanece quieta; solo cambia de lugar mediante acciones explícitas. */ eatingProp.visible=eatingRef.current; if(eatingRef.current){eatingProp.position.y=-0.32+Math.abs(Math.sin(t*8))*0.075;eatingProp.rotation.z=Math.sin(t*8)*0.18;eatingProp.scale.setScalar(0.92+Math.abs(Math.sin(t*8))*0.12)}else{eatingProp.position.set(0.3,-0.32,-0.72);eatingProp.rotation.set(0,0,0);eatingProp.scale.setScalar(1)}  kitchenPot.rotation.y=kitchenActionRef.current==='meal'?Math.sin(t*5)*0.06:0; steamPuffs.forEach((puff,i)=>{puff.visible=kitchenActionRef.current==='meal';puff.position.y=0.34+((t*0.5+i*0.3)%0.5);puff.scale.setScalar(0.6+Math.sin(t*4+i)*0.15)}); kitchenBottle.rotation.z=kitchenActionRef.current==='bottle'?Math.sin(t*4)*0.08:0; petDog.position.x=-7.0+Math.sin(t*0.22)*0.34; petCat.position.x=-7.75+Math.sin(t*0.16+1.4)*0.22; petCat.position.z=3.05+Math.cos(t*0.2)*0.18; if(activeCameraMode==='first' || daughterPerspective){viewCamera.position.copy(camera.position);viewCamera.quaternion.copy(camera.quaternion)}else{const forward=new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw));viewCamera.position.copy(camera.position).addScaledVector(forward,activeCameraMode==='third-back'?-3.15:3.15);viewCamera.position.y=camera.position.y+0.95;viewCamera.lookAt(camera.position.x,1.02,camera.position.z);} renderer.render(scene,viewCamera) }
    animate()

    return () => {
      active=false; cancelAnimationFrame(frame); observer.disconnect()
      physicsPlayer?.dispose(); physicsPlayer=null
      window.removeEventListener('family-life-camera-mode',onCameraModeChange); window.removeEventListener('family-life-perspective',onPerspectiveChange); window.removeEventListener('family-life-table-meal',onTableMeal); window.removeEventListener('family-life-family-interaction',onFamilyInteraction); window.removeEventListener('family-life-start-bath',onBathStart)
      window.removeEventListener('family-life-move',onMove); window.removeEventListener('family-life-toggle-seat',onSeatToggle); window.removeEventListener('family-life-toggle-bed',onBedToggle); window.removeEventListener('family-life-toggle-sleep',onSleepToggle); window.removeEventListener('family-life-toggle-crouch',onCrouchToggle); window.removeEventListener('family-life-toggle-baby',onBabyToggle); window.removeEventListener('family-life-toggle-stroller',onStrollerToggle); window.removeEventListener('family-life-daughter-action',onDaughterAction); window.removeEventListener('keydown',onKey); window.removeEventListener('keyup',onKeyUp)
      window.removeEventListener('family-life-shopping-bag',onBagChange); window.removeEventListener('family-life-home-pantry-update',onPantryUpdate)
      window.removeEventListener('family-life-pet-pat',petMessage); soundEvents.forEach(name=>window.removeEventListener(name,onHomeSound))
      renderer.domElement.removeEventListener('pointerdown',onDown); renderer.domElement.removeEventListener('pointermove',onDrag); renderer.domElement.removeEventListener('pointerup',onUp); renderer.domElement.removeEventListener('pointercancel',onUp)
      scene.traverse(object=>{ if(object instanceof THREE.Mesh){object.geometry.dispose(); const mats=Array.isArray(object.material)?object.material:[object.material]; mats.forEach(m=>m.dispose())} })
      renderer.dispose(); renderer.domElement.remove()
    }
  }, [])

  const celebrateDaughterBirthday = () => {
    const age = gameCalendar.pendingBirthdayAge
    if (age === null) return
    const celebrated = { ...calendarRef.current, pendingBirthdayAge: null }
    calendarRef.current = celebrated
    setGameCalendar(celebrated)
    saveGameCalendar(celebrated)
    setMessage(`🎉 ¡Feliz cumpleaños, ${babyName}! Ahora tiene ${age} ${age === 1 ? 'año' : 'años'}. La familia está de celebración.`)
    playHomeSound(760)
  }

  return (
    <main className="hospital-game home-game">
      <div className="hospital-view" ref={mountRef} />
      <header className="game-hud">
        <button className="hud-back" onClick={onBackToHospital}>← Hospital</button>
        <div><strong>MI CASA</strong><span>Un hogar para crecer juntos</span></div>
        <button className="hud-back" onClick={onGoMarket}>🛒 Supermercado</button>
      </header>
      <div className="game-message">{message}</div>
      <button className="hud-back" style={{position:'absolute',top:76,right:12,zIndex:25}} onClick={togglePerspective}>{playerPerspective==='mother'?'👧 Jugar como '+babyName:'👩 Volver a mamá'}</button>
      {playerPerspective==='mother' && <button className="hud-back" style={{position:'absolute',top:122,right:12,zIndex:25}} onClick={toggleCameraMode}>{cameraMode==='first'?'🎥 Tercera persona':cameraMode==='third-back'?'↪ Cámara frontal':'👁 Primera persona'}</button>}
      <section className="home-calendar-panel" style={{position:'absolute',top:76,left:12,zIndex:20,padding:'8px 10px',borderRadius:10,background:'rgba(20,29,38,0.82)',color:'#fff',fontSize:12,lineHeight:1.45,maxWidth:230}}>
        <strong>📅 {formatGameDate(gameCalendar)}</strong>
        <div>🕒 {formatGameTime(gameCalendar.minuteOfDay)}</div>
        <div>👧 {babyName} · {gameCalendar.daughterAge} {gameCalendar.daughterAge === 1 ? 'año' : 'años'} · {getDaughterAgeStage(gameCalendar.daughterAge)}</div>
        {gameCalendar.pendingBirthdayAge !== null && <button onClick={celebrateDaughterBirthday} style={{marginTop:6,width:'100%'}}>🎂 Celebrar cumpleaños</button>}
      </section>
      <div className="home-crosshair" aria-hidden="true"><span /></div>
      <div className="home-room-label">SALA · COCINA · COMEDOR · DORMITORIOS · 👶 {babyName}</div>
      <div className={`home-stock portrait-panel ${mobilePanel==='inventory'?'portrait-panel-open':''}`}>
        <header className="portrait-panel-title"><strong>🛍️ COMPRAS Y CASA</strong><button onClick={()=>setMobilePanel(null)}>Cerrar</button></header>
        <span>🛍️ Bolsa: <b>{bagCount}</b></span>
        <span>🥫 Despensa: <b>{pantryCount}</b></span>
        <button onClick={unloadGroceries} disabled={!bagCount}>Guardar compras</button>
        <button onClick={onGoMarket}>Ir al supermercado</button><button onClick={onGoDistrict}>🏬 Centro comercial</button>
        <button onClick={() => setPantryOpen(value => !value)}>Ver despensa</button>
        <button onClick={() => setSoundEnabled(value=>!value)}>{soundEnabled?'🔊 Sonidos ON':'🔇 Sonidos OFF'}</button>
      </div>
      {pantryOpen && <section className="home-pantry"><header><strong>DESPENSA FAMILIAR</strong><button onClick={() => setPantryOpen(false)}>×</button></header>{HOUSEHOLD_CATALOG.filter(item=>item.category==='food'&&(household.inventory[item.id]??0)>0).map(item=><div key={item.id}><span>{item.name}</span><b>x{household.inventory[item.id]}</b></div>)}{pantryCount===0&&<p>La despensa está vacía. Lleva compras desde la tienda para guardarlas aquí.</p>}</section>}
      <div className="movement-joystick" ref={joystickRef} aria-label="Joystick de movimiento" onPointerDown={event=>{joystickPointer.current=event.pointerId;event.currentTarget.setPointerCapture(event.pointerId);updateJoystick(event)}} onPointerMove={updateJoystick} onPointerUp={endJoystick} onPointerCancel={endJoystick}>
        <div className="joystick-thumb" style={{transform:`translate(calc(-50% + ${stick.x}px), calc(-50% + ${stick.y}px))`}} />
      </div>
      <div className="home-hint">Desliza la pantalla para mirar · Joystick para caminar</div>
      <section className={`family-care-panel portrait-panel ${mobilePanel==='family'?'portrait-panel-open':''}`}>
        <header className="portrait-panel-title"><strong>🐾 FAMILIA Y MASCOTAS</strong><button onClick={()=>setMobilePanel(null)}>Cerrar</button></header>
        <header><strong>🐾 FAMILIA Y MASCOTAS</strong><button onClick={()=>setFamilyPanel(v=>!v)}>{familyPanel?"Ocultar":"Mostrar"}</button></header>
        {familyPanel && <>
          <div className="family-care-row"><span>🐶 Perrito · ánimo</span><b>{petCare.dogMood}%</b></div>
          <div className="family-care-meter"><i style={{width:petCare.dogMood+"%"}}/></div>
          <div className="family-care-row"><span>🐱 Gatita · ánimo</span><b>{petCare.catMood}%</b></div>
          <div className="family-care-meter"><i style={{width:petCare.catMood+"%"}}/></div>
          <div className="family-care-row"><span>🥣 Croquetas</span><b>{petCare.food}</b></div>
          <div className="family-care-actions"><button onClick={feedPets}>🥣 Dar comida</button><button onClick={petDogAction}>🐶 Acariciar perro</button><button onClick={petCatAction}>🐱 Acariciar gato</button><button onClick={grandmaVisit}>👵 Hablar con abuelita</button></div>
          <small>Las mascotas pasean suavemente por la sala. Tus cuidados y visitas se guardan en esta tablet.</small>
        </>}
      </section>
            <nav className="portrait-dock" aria-label="Controles de casa">
        <button onClick={()=>setMobilePanel(v=>v==='inventory'?null:'inventory')}>🛍️ Casa</button>
        <button onClick={()=>setMobilePanel(v=>v==='baby'?null:'baby')}>👶 Bebé</button>
        <button onClick={()=>setMobilePanel(v=>v==='kitchen'?null:'kitchen')}>🍲 Cocina</button>
        <button onClick={()=>setMobilePanel(v=>v==='family'?null:'family')}>🐾 Familia</button>
        <button onClick={()=>setMobilePanel(v=>v==='posture'?null:'posture')}>🎮 Acciones</button>
        <button onClick={()=>setMobilePanel(v=>v==='work'?null:'work')}>💼 Trabajo</button>
      </nav>      <section className={`home-eating portrait-panel ${mobilePanel==='eat'?'portrait-panel-open':''}`}>
        <header className="portrait-panel-title"><strong>🍽️ COMER</strong><button onClick={()=>setMobilePanel(null)}>Cerrar</button></header>
        <select value={foodChoice} onChange={event=>setFoodChoice(event.target.value)}><option value="">Elige alimento</option>{availableFoods.map(item=><option key={item.id} value={item.id}>{item.name} · x{household.inventory[item.id]}</option>)}</select><button onClick={eatFood} disabled={isEating||!availableFoods.some(item=>item.id===foodChoice)}>{isEating ? "Comiendo…" : "Comer"}</button>
      </section>
      <section className={`mom-work-panel portrait-panel ${mobilePanel==='work'?'portrait-panel-open':''}`}>
        <header className="portrait-panel-title"><strong>💼 TRABAJO DE MAMÁ</strong><button onClick={()=>setMobilePanel(null)}>Cerrar</button></header>
        <p>Elige un empleo para mamá. Cada turno dura 3 horas dentro del juego.</p>
        <label>Empleo
          <select value={momJob} onChange={event=>setMomJob(event.target.value as MomJob)} disabled={workMinutesRemaining>0}>
            {Object.entries(momJobs).map(([id,job])=><option key={id} value={id}>{job.name} · ${job.salary.toLocaleString('es-CL')} por turno</option>)}
          </select>
        </label>
        <strong>💰 Dinero familiar: ${household.money.toLocaleString('es-CL')}</strong>
        {workMinutesRemaining>0 ? <><div className="mom-work-progress"><i style={{width:`${Math.max(0,100-workMinutesRemaining/180*100)}%`}}/></div><small>Turno en curso · quedan {Math.ceil(workMinutesRemaining)} minutos de juego.</small></> : <button onClick={()=>{setWorkMinutesRemaining(180);workPaidRef.current=false;setMessage('💼 Mamá comenzó su turno de trabajo. ¡Ánimo!')}}>▶ Comenzar turno de trabajo</button>}
        <small>El sueldo se deposita automáticamente al terminar el turno y se guarda en el dinero familiar, que también se usa en el supermercado.</small>
      </section>
      <section className={`baby-care-panel portrait-panel ${mobilePanel==='baby'?'portrait-panel-open':''}`}>
        <header className="portrait-panel-title"><strong>👶 CUIDADOS DE {babyName.toUpperCase()}</strong><button onClick={()=>setMobilePanel(null)}>Cerrar</button></header>
        <div className="baby-stat"><span>🍼 Hambre</span><b>{babyCare.hunger}%</b><i><em style={{width:babyCare.hunger+'%'}}/></i></div>
        <div className="baby-stat"><span>💗 Felicidad</span><b>{babyCare.happiness}%</b><i><em style={{width:babyCare.happiness+'%'}}/></i></div>
        <div className="baby-stat"><span>🌙 Energía</span><b>{babyCare.energy}%</b><i><em style={{width:babyCare.energy+'%'}}/></i></div>
        <div className="baby-stat"><span>💧 Sed</span><b>{babyCare.thirst}%</b><i><em style={{width:babyCare.thirst+'%'}}/></i></div>
        <div className="baby-stat"><span>🧼 Higiene</span><b>{babyCare.hygiene}%</b><i><em style={{width:babyCare.hygiene+'%'}}/></i></div>
        <div className="baby-action-grid">
          <button onClick={feedBaby} disabled={!babyCare.preparedBottle}>🍼 Dar mamadera {babyCare.preparedBottle?'(lista)':''}</button>
          <button onClick={sootheBaby}>💗 Calmar y hablar</button>
          <button onClick={playWithBaby}>🧸 Jugar un rato</button>
          <button onClick={settleBabyToSleep}>🌙 Ayudar a dormir</button>
          <button onClick={giveWater}>💧 Dar agua</button>
          <button onClick={batheDaughter} disabled={bathing}>{bathing?'🫧 Bañando…':'🛁 Bañar en la bañera'}</button>
          <button onClick={restDaughter}>😴 Descansar</button>
          <button onClick={()=>window.dispatchEvent(new Event('family-life-toggle-baby'))} disabled={gameCalendar.daughterAge>0}>🤱 Cargar / dejar bebé</button>
        </div>
        {playerPerspective==='daughter' && <><header className="portrait-panel-title"><strong>👨‍👩‍👧 FAMILIA CONTIGO</strong></header><div className="baby-action-grid"><button onClick={()=>requestFamilyInteraction('carry')}>🤱 Pedir a mamá que te cargue</button><button onClick={()=>{requestFamilyInteraction('milk');feedBaby()}} disabled={!babyCare.preparedBottle}>🍼 Pedir leche a mamá</button><button onClick={()=>{requestFamilyInteraction('play-mom');playWithBaby()}}>🧸 Jugar con mamá</button><button onClick={()=>{requestFamilyInteraction('play-dad');playWithBaby()}}>⚽ Jugar con papá</button></div></>}
        <small>Las cinco necesidades disminuyen gradualmente y se guardan en esta tablet. Las acciones de cuidado las recuperan.</small>
        {gameCalendar.daughterAge>0 && <>
          <header className="portrait-panel-title"><strong>👧 ACCIONES DE {babyName.toUpperCase()}</strong></header>
          <div className="baby-action-grid">
            <button onClick={()=>window.dispatchEvent(new CustomEvent('family-life-daughter-action',{detail:{action:'walk'}}))}>🚶 Caminar</button>
            <button onClick={()=>window.dispatchEvent(new CustomEvent('family-life-daughter-action',{detail:{action:'run'}}))}>🏃 Correr</button>
            <button onClick={()=>window.dispatchEvent(new CustomEvent('family-life-daughter-action',{detail:{action:'sit'}}))}>🪑 Sentarse</button>
            <button onClick={()=>window.dispatchEvent(new CustomEvent('family-life-daughter-action',{detail:{action:'play'}}))}>🧸 Jugar</button>
            <button onClick={()=>window.dispatchEvent(new CustomEvent('family-life-daughter-action',{detail:{action:'sleep'}}))}>🌙 Dormir</button>
            <button onClick={()=>window.dispatchEvent(new CustomEvent('family-life-daughter-action',{detail:{action:'idle'}}))}>✨ Volver a estar de pie</button>
          </div>
          <small>Los movimientos se adaptan a su etapa de crecimiento.</small>
        </>}
      </section>
      <section className={`kitchen-panel portrait-panel ${mobilePanel==='kitchen'?'portrait-panel-open':''}`}>
        <header className="portrait-panel-title"><strong>🍲 COCINA FAMILIAR</strong><button onClick={()=>setMobilePanel(null)}>Cerrar</button></header>
        <div className="kitchen-worktop"><span>🥣</span><span>🫕</span><span>🍼</span></div>
        {kitchenAction!=='idle'&&<div className="kitchen-progress"><div className="kitchen-progress-fill"/><b>{kitchenAction==='bottle'?'Preparando mamadera…':'Cocinando comida…'}</b></div>}
        <div className="kitchen-recipe"><strong>🍼 Leche para {babyName}</strong><small>Necesitas leche en la despensa y una mamadera comprada.</small><button onClick={()=>startKitchenAction('bottle')} disabled={kitchenAction!=='idle'||babyCare.preparedBottle}>Preparar mamadera</button></div>
        <div className="kitchen-recipe"><strong>🍲 Preparar comida</strong><select value={mealChoice} onChange={e=>setMealChoice(e.target.value as 'chickenRice'|'vegetableSoup')}><option value="chickenRice">Pollo con arroz</option><option value="vegetableSoup">Sopa de verduras</option></select><small>{mealChoice==='chickenRice'?'Requiere pollo, arroz y una olla.':'Requiere papas, zanahorias y una olla.'}</small><button onClick={()=>startKitchenAction('meal')} disabled={kitchenAction!=='idle'}>Cocinar</button><small>Porciones listas: {babyCare.mealsPrepared} · En mesa: {tableMealServed?'Sí':'No'}</small><button onClick={serveMeal} disabled={babyCare.mealsPrepared<1||tableMealServed}>🍽️ Poner comida en la mesa</button><button onClick={eatTableMeal} disabled={!tableMealServed}>😋 Comer</button></div>
        <small className="kitchen-note">Las animaciones y sonidos se reproducen mientras preparas cada receta.</small>
      </section>
      <div className={`home-posture-actions portrait-panel ${mobilePanel==='posture'?'portrait-panel-open':''}`}>
        <header className="portrait-panel-title"><strong>🎮 ACCIONES</strong><button onClick={()=>setMobilePanel(null)}>Cerrar</button></header>
        <button className="hud-back" onClick={() => window.dispatchEvent(new Event('family-life-toggle-seat'))}>🪑 Sentarse / levantarse</button>
        <button className="hud-back" onClick={() => window.dispatchEvent(new Event('family-life-toggle-bed'))}>🛏️ Acostarse / levantarse</button>
        <button className="hud-back" onClick={() => window.dispatchEvent(new Event('family-life-toggle-sleep'))}>🌙 Dormir / despertar</button>
        <button className="hud-back" onClick={() => window.dispatchEvent(new Event('family-life-toggle-crouch'))}>↘️ Agacharse / ponerse de pie</button>
        <button className="hud-back" onClick={() => window.dispatchEvent(new Event('family-life-toggle-baby'))}>👶 Cargar / dejar bebé</button>
        <button className="hud-back" onClick={() => window.dispatchEvent(new Event('family-life-toggle-stroller'))}>🛒 Empujar / estacionar carrito</button>
        <button className="hud-back" onClick={() => window.dispatchEvent(new Event('family-life-pet-pat'))}>🐾 Acariciar mascotas</button>
      </div>
    </main>
  )
}

.mom-work-panel{position:absolute;z-index:42;left:50%;top:auto;bottom:calc(env(safe-area-inset-bottom) + 66px);transform:translateX(-50%);width:min(390px,calc(100% - 24px));max-height:42dvh;overflow:auto;gap:10px;padding:12px;border:1px solid #ffffffc9;border-radius:15px;background:#f7faf0f5;color:#34465a;box-shadow:0 6px 22px #17283b44;font-size:11px}
.mom-work-panel p,.mom-work-panel small{margin:0;line-height:1.4;color:#687789}.mom-work-panel label{display:grid;gap:5px;font-weight:800}.mom-work-panel select,.mom-work-panel>button{min-height:38px;border:1px solid #d5ded8;border-radius:10px;padding:8px;background:#fff;color:#34465a;font-size:10px;font-weight:750}.mom-work-panel>button{background:#f3bd7f}.mom-work-progress{height:8px;border-radius:10px;overflow:hidden;background:#d9e0dc}.mom-work-progress i{display:block;height:100%;background:#82b99b;border-radius:inherit}
 + salary.toLocaleString('es-CL') + ' por su trabajo.')
          playHomeSound(760)
        }
        return next
      })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [workMinutesRemaining > 0, momJob])
  const [kitchenAction, setKitchenAction] = useState<'idle'|'bottle'|'meal'>('idle')
  const [mealChoice, setMealChoice] = useState<'chickenRice'|'vegetableSoup'>('chickenRice')
  const kitchenLock = useRef(false)
  const kitchenActionRef = useRef<'idle'|'bottle'|'meal'>('idle')
  useEffect(() => { const timer=window.setInterval(()=>setBabyCare(v=>({...v,hunger:Math.max(0,v.hunger-1),happiness:Math.max(0,v.happiness-1),energy:Math.max(0,v.energy-1),thirst:Math.max(0,v.thirst-1),hygiene:Math.max(0,v.hygiene-1)})),120000); return ()=>window.clearInterval(timer) }, [])

  const soundEnabledRef = useRef(true)
  useEffect(() => { soundEnabledRef.current = soundEnabled }, [soundEnabled])
  const appleEatingAudioRef = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    return () => {
      const audio = appleEatingAudioRef.current
      if (audio) {
        audio.pause()
        audio.currentTime = 0
        appleEatingAudioRef.current = null
      }
    }
  }, [])
  useEffect(() => { localStorage.setItem('family-life-pet-care-v1', JSON.stringify(petCare)) }, [petCare])
  useEffect(() => { localStorage.setItem('family-life-baby-care-v1', JSON.stringify(babyCare)) }, [babyCare])
  useEffect(() => { localStorage.removeItem('family-life-house-layout-v1'); localStorage.removeItem('family-life-house-additions-v1') }, [])
  const babySound = (kind:'coo'|'giggle'|'cry'|'feed'|'lullaby') => {
    if (!soundEnabledRef.current) return
    const notes:Record<string,number[]> = {coo:[540,680],giggle:[720,880,760],cry:[430,390,450],feed:[520,650],lullaby:[440,392,349]}
    ;(notes[kind] ?? [520]).forEach((frequency,index)=>window.setTimeout(()=>playHomeSound(frequency),index*115))
  }
  const sootheBaby = () => { setBabyCare(v=>({...v,happiness:Math.min(100,v.happiness+14),energy:Math.max(0,v.energy-2)})); setMessage(`Le hablas suavemente a ${babyName}. ¡Se siente acompañada!`); babySound('coo') }
  const playWithBaby = () => { setBabyCare(v=>({...v,happiness:Math.min(100,v.happiness+18),energy:Math.max(0,v.energy-7)})); setMessage(`Juegas un ratito con ${babyName}. ¡Qué alegría!`); babySound('giggle') }
  const settleBabyToSleep = () => { setBabyCare(v=>({...v,energy:Math.min(100,v.energy+28),happiness:Math.min(100,v.happiness+3)})); setMessage(`Acompañas a ${babyName} mientras descansa.`); babySound('lullaby') }
  const giveWater = () => { setBabyCare(v=>({...v,thirst:Math.min(100,v.thirst+30),happiness:Math.min(100,v.happiness+3)})); setMessage(`💧 ${babyName} tomó agua y ahora tiene menos sed.`); playHomeSound(620) }
  const batheDaughter = () => { if(bathing)return; setMessage('🛁 Acércate a la bañera para comenzar el baño de '+babyName+'.'); window.dispatchEvent(new Event('family-life-start-bath')) }
  useEffect(()=>{const started=()=>{setBathing(true);setMessage(`🛁 Preparando el baño de ${babyName}…`);playHomeSound(580);window.setTimeout(()=>{setBabyCare(v=>({...v,hygiene:100,happiness:Math.min(100,v.happiness+8),energy:Math.max(0,v.energy-3)}));setBathing(false);setMessage(`🫧 ¡Baño terminado! ${babyName} quedó limpia y cómoda.`);playHomeSound(720)},6500)};const denied=()=>setMessage('Acércate a la bañera del baño para poder bañar a '+babyName+'.');window.addEventListener('family-life-bath-started',started);window.addEventListener('family-life-bath-denied',denied);return()=>{window.removeEventListener('family-life-bath-started',started);window.removeEventListener('family-life-bath-denied',denied)}},[babyName,bathing])
  const restDaughter = () => { setBabyCare(v=>({...v,energy:Math.min(100,v.energy+35)})); setMessage(`🌙 ${babyName} descansó un rato y recuperó energía.`); babySound('lullaby') }
  const startKitchenAction = (kind:'bottle'|'meal') => {
    if(kitchenLock.current) return
    if(kind==='bottle'){
      if(!household.owned.includes('bottle')){setMessage('Necesitas comprar una mamadera en el supermercado.');return}
      if((household.inventory.milk??0)<1){setMessage('No queda leche en la despensa. Compra leche para preparar la mamadera.');return}
      setHousehold(v=>({...v,inventory:{...v.inventory,milk:Math.max(0,(v.inventory.milk??0)-1)}}))
      setMessage('🍼 Preparando la mamadera…')
    } else {
      if(!household.owned.includes('pot')){setMessage('Necesitas una olla para preparar esta comida.');return}
      const ingredients=mealChoice==='chickenRice'?['chicken','rice']:['potato','carrot']
      if(ingredients.some(id=>(household.inventory[id]??0)<1)){setMessage('Faltan ingredientes en la despensa para esa receta.');return}
      setHousehold(v=>({...v,inventory:{...v.inventory,...Object.fromEntries(ingredients.map(id=>[id,Math.max(0,(v.inventory[id]??0)-1)]))}}))
      setMessage('🍲 Preparando comida…')
    }
    kitchenLock.current=true
    setKitchenAction(kind)
    kitchenActionRef.current=kind
    babySound(kind==='bottle'?'coo':'feed')
    window.setTimeout(()=>{
      kitchenLock.current=false
      setKitchenAction('idle')
      kitchenActionRef.current='idle'
      if(kind==='bottle'){
        setBabyCare(v=>({...v,preparedBottle:true}))
        setMessage('🍼 ¡Mamadera lista! Ya puedes alimentar a '+babyName+'.')
        playHomeSound(720)
      } else {
        setBabyCare(v=>({...v,mealsPrepared:v.mealsPrepared+1}))
        setMessage('🍲 ¡Comida preparada! Quedó una porción lista para servir.')
        playHomeSound(610)
      }
    },2600)
  }
  const feedBaby = () => {
    if(!babyCare.preparedBottle){setMessage('Primero prepara una mamadera en la cocina.');babySound('cry');return}
    setBabyCare(v=>({...v,preparedBottle:false,hunger:Math.min(100,v.hunger+35),happiness:Math.min(100,v.happiness+8)}))
    setMessage(`🍼 ${babyName} tomó su mamadera. ¡Ahora está más tranquila!`)
    babySound('feed')
  }
  const serveMeal = () => {
    if(tableMealServed){setMessage('Ya hay una porción servida en la mesa. Pulsa «Comer» para consumirla.');return}
    if(babyCare.mealsPrepared<1){setMessage('Primero prepara una comida en la cocina.');return}
    setTableMealServed(true)
    setMessage('🍽️ Colocaste la comida en la mesa. ¡Ya pueden comer!')
    playHomeSound(640)
  }
  const eatTableMeal = () => {
    if(!tableMealServed){setMessage('Primero sirve una comida en la mesa.');return}
    setTableMealServed(false)
    setBabyCare(v=>({...v,mealsPrepared:Math.max(0,v.mealsPrepared-1),hunger:Math.min(100,v.hunger+24),happiness:Math.min(100,v.happiness+8)}))
    setMessage('😋 ¡Comida terminada! La familia disfrutó su plato.')
    playHomeSound(720)
  }
  useEffect(()=>{window.dispatchEvent(new CustomEvent('family-life-table-meal',{detail:{served:tableMealServed}}))},[tableMealServed])
  const requestFamilyInteraction = (action:'carry'|'milk'|'play-mom'|'play-dad') => window.dispatchEvent(new CustomEvent('family-life-family-interaction',{detail:{action}}))
  const toggleCameraMode = () => {
    const next = cameraMode === 'first' ? 'third-back' : cameraMode === 'third-back' ? 'third-front' : 'first'
    setCameraMode(next)
    window.dispatchEvent(new CustomEvent('family-life-camera-mode', { detail: { mode: next } }))
  }

  const togglePerspective = () => {
    const next = playerPerspective === 'mother' ? 'daughter' : 'mother'
    setPlayerPerspective(next)
    if(next==='daughter'){setCameraMode('first');window.dispatchEvent(new CustomEvent('family-life-camera-mode',{detail:{mode:'first'}}))}
    window.dispatchEvent(new CustomEvent('family-life-perspective',{detail:{perspective:next}}))
  }

  const feedPets = () => { if (petCare.food <= 0) { setMessage('Se acabaron las croquetas. Recuerda comprar más.'); return } setPetCare(v=>({...v,food:v.food-1,dogMood:Math.min(100,v.dogMood+12),catMood:Math.min(100,v.catMood+12)})); setMessage('🐶🐱 ¡Las mascotas comieron! Su ánimo mejoró.'); playHomeSound(680) }
  const petDogAction = () => { setPetCare(v=>({...v,dogMood:Math.min(100,v.dogMood+10)})); window.dispatchEvent(new Event('family-life-pet-pat')); setMessage('Acariciaste al perrito. ¡Está muy contento!') }
  const petCatAction = () => { setPetCare(v=>({...v,catMood:Math.min(100,v.catMood+10)})); setMessage('🐱 La gatita ronronea cuando la acaricias.'); playHomeSound(760) }
  const grandmaVisit = () => { setPetCare(v=>({...v,grandmaVisits:v.grandmaVisits+1})); const lines=['👵 Abuelita: ¡Qué alegría verlos! ¿Cómo está mi nietecita?','👵 Abuelita: Preparé algo rico para cuando tengan hambre.','👵 Abuelita: ¡Las mascotas están preciosas! Hay que cuidarlas mucho.']; setMessage(lines[petCare.grandmaVisits%3]); playHomeSound(510) }
  const bagCount = Object.values(household.shoppingBag ?? {}).reduce((sum, value) => sum + value, 0)
  const pantryCount = Object.values(household.inventory ?? {}).reduce((sum, value) => sum + value, 0)
  const availableFoods = HOUSEHOLD_CATALOG.filter(item => item.category === 'food' && (household.inventory[item.id] ?? 0) > 0)
  const playHomeSound = (frequency = 520) => {
    if (!soundEnabledRef.current || typeof window === 'undefined') return
    try {
      const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!AudioContextClass) return
      const context = new AudioContextClass()
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      oscillator.type = 'sine'; oscillator.frequency.value = frequency
      gain.gain.setValueAtTime(0.0001, context.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.08, context.currentTime + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.16)
      oscillator.connect(gain); gain.connect(context.destination)
      oscillator.start(); oscillator.stop(context.currentTime + 0.17)
      oscillator.onended = () => void context.close()
    } catch { /* Audio is optional when the browser blocks playback. */ }
  }
  const [isEating, setIsEating] = useState(false)
  const eatingRef = useRef(false)
  const eatFood = () => {
    if(eatingRef.current) return
    const selectedFood = foodChoice
    const quantity = household.inventory[selectedFood] ?? 0
    if(quantity <= 0) { setMessage('No queda ese alimento en la despensa.'); return }

    eatingRef.current = true
    setIsEating(true)
    setMessage(selectedFood === 'apple' ? '🍎 ¡Ñam! Comiendo manzana…' : 'Preparando un bocado…')

    const isApple = selectedFood === 'apple'
    let appleAudio: HTMLAudioElement | null = null
    if (isApple && soundEnabledRef.current) {
      try {
        appleAudio = new Audio('/audio/ElevenLabs_audio_sandbox_2026-12-10T23_40_10.wav')
        appleAudio.loop = true
        appleAudio.volume = 0.72
        appleAudio.playbackRate = 1.15
        appleEatingAudioRef.current = appleAudio
        void appleAudio.play().catch(() => {
          // El navegador puede bloquear el audio; la comida sigue funcionando.
        })
      } catch {
        appleAudio = null
      }
    } else {
      playHomeSound(560)
    }

    const eatingDuration = isApple ? 3200 : 1450
    window.setTimeout(() => {
      if (appleAudio) {
        appleAudio.pause()
        appleAudio.currentTime = 0
        if (appleEatingAudioRef.current === appleAudio) appleEatingAudioRef.current = null
      }
      setHousehold(current => ({
        ...current,
        inventory: {
          ...current.inventory,
          [selectedFood]: Math.max(0, (current.inventory[selectedFood] ?? 0) - 1)
        }
      }))
      const food = HOUSEHOLD_CATALOG.find(item => item.id === selectedFood)
      setMessage(`¡Ñam! Has comido ${food?.name.toLowerCase() ?? 'un alimento'}.`)
      if (!isApple) playHomeSound(720)
      window.dispatchEvent(new CustomEvent('family-life-food-consumed', { detail: { food: selectedFood } }))
      setBabyCare(v=>({...v,happiness:Math.min(100,v.happiness+1)}))
      eatingRef.current = false
      setIsEating(false)
    }, eatingDuration)
  }


  useEffect(() => {
    localStorage.setItem('family-life-household-v1', JSON.stringify(household))
    window.dispatchEvent(new CustomEvent('family-life-shopping-bag', { detail: { count: bagCount } }))
  }, [household, bagCount])

  const unloadGroceries = () => {
    if (!bagCount) {
      setMessage('No llevas compras en la bolsa. Puedes visitar la tienda cuando esté conectada.')
      return
    }
    const next = unloadShoppingBag(household)
    setHousehold(next)
    setMessage('¡Compras guardadas! Los alimentos ya están en la despensa de la casa.')
    setPantryOpen(true)
    window.dispatchEvent(new CustomEvent('family-life-home-pantry-update', { detail: next.inventory }))
  }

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
    window.dispatchEvent(new CustomEvent('family-life-move', { detail: { forward: -y / radius, sideways: x / radius } }))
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
    scene.background = new THREE.Color('#b9d0d1')
    scene.fog = new THREE.Fog('#b9d0d1', 16, 38)
    const camera = new THREE.PerspectiveCamera(72, 1, 0.1, 70)
    const viewCamera = new THREE.PerspectiveCamera(72, 1, 0.1, 70)
    camera.position.set(0, 1.62, 5.5)
    camera.rotation.order = 'YXZ'
    const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'low-power' })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.2))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.shadowMap.enabled = false
    mount.appendChild(renderer.domElement)

    scene.add(new THREE.HemisphereLight(0xe9f5ff, 0x82796c, 2.1))
    const sun = new THREE.DirectionalLight(0xffe5c3, 1.35)
    sun.position.set(-5, 10, 6)
    scene.add(sun)

    const material = (color: string, roughness = 0.88) => new THREE.MeshStandardMaterial({ color, roughness })
    const floor = material('#c8b99f')
    const wall = material('#f0e8d8')
    const trim = material('#fff8e9')
    const wood = material('#a97550')
    const lightWood = material('#d4ad7e')
    const teal = material('#83aeb0')
    const cream = material('#eee4d1')
    const dark = material('#43515b')
    const green = material('#789879')
    const glass = new THREE.MeshStandardMaterial({ color: '#9bc8d5', roughness: 0.35, metalness: 0.05 })

    const box = (parent: THREE.Object3D, w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
      mesh.position.set(x, y, z)
      parent.add(mesh)
      return mesh
    }
    const group = (x = 0, y = 0, z = 0) => {
      const g = new THREE.Group()
      g.position.set(x, y, z)
      scene.add(g)
      return g
    }
    const sphere = (parent: THREE.Object3D, radius: number, mat: THREE.Material, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 10, 8), mat)
      mesh.position.set(x, y, z)
      mesh.scale.set(sx, sy, sz)
      parent.add(mesh)
      return mesh
    }

    // Casa abierta de una planta: cada zona se distingue por sus muebles y alfombras.
    box(scene, 22, 0.2, 14, floor, 2, -0.12, 0)
    // Paredes ordenadas: exteriores altas y divisiones interiores de altura media uniforme.
    const outerH=4.25, innerH=3.2, innerY=innerH/2
    box(scene,22,outerH,0.22,wall,2,outerH/2,-7)
    box(scene,22,outerH,0.22,wall,2,outerH/2,7)
    box(scene,0.22,outerH,14,wall,-9,outerH/2,0)
    box(scene,0.22,outerH,14,wall,13,outerH/2,0)
    // Sala/cocina: tabique con paso central de 1.25 m.
    box(scene,0.16,innerH,2.3,wall,-1.4,innerY,-5.75)
    box(scene,0.16,innerH,0.6,wall,-1.4,innerY,-3.1)
    // Cocina/comedor: entrada ancha y alineada con el pasillo.
    box(scene,1.9,innerH,0.16,wall,-7.95,innerY,-2.55)
    box(scene,0.9,innerH,0.16,wall,-5.35,innerY,-2.55)
    // Dormitorios: tabique completo de lado a lado, dejando solo el hueco de la puerta.
    box(scene,0.16,innerH,2.3,wall,2.1,innerY,3.05)
    box(scene,0.16,innerH,1.6,wall,2.1,innerY,6.2)
    // Pared transversal del dormitorio, con hueco exacto para la puerta.
    box(scene,3.5,innerH,0.16,wall,3.85,innerY,1.9)
    box(scene,2.2,innerH,0.16,wall,7.9,innerY,1.9)
    // Cielo interior un poco más alto que los tabiques.
    box(scene,21.7,0.16,13.7,material('#eee9df'),2,4.32,0)
    // Puertas orientadas en el mismo eje que el tabique donde están instaladas.
    const houseDoors:{hinge:THREE.Group;axis:'z'|'x';x:number;z:number}[]=[]
    const addDoor=(x:number,z:number,axis:'z'|'x')=>{
      const frame=new THREE.Group();frame.position.set(x,0,z);scene.add(frame)
      const span=1.18,thick=0.12,height=2.72
      const postMat=trim,doorMat=material('#a97550')
      if(axis==='z'){
        box(frame,thick,height,thick,postMat,0,height/2,-span/2)
        box(frame,thick,height,thick,postMat,0,height/2,span/2)
        box(frame,thick,thick,span+thick,postMat,0,height,0)
      }else{
        box(frame,thick,height,thick,postMat,-span/2,height/2,0)
        box(frame,thick,height,thick,postMat,span/2,height/2,0)
        box(frame,span+thick,thick,thick,postMat,0,height,0)
      }
      const hinge=new THREE.Group()
      if(axis==='z'){
        hinge.position.set(0,0,-span/2)
        const leaf=box(hinge,0.07,height-0.08,span-0.08,doorMat,0,(height-0.08)/2,span/2)
        leaf.userData.noCollision=true
        box(leaf,0.025,0.1,0.035,trim,0.05,1.25,span*0.36)
      }else{
        hinge.position.set(-span/2,0,0)
        const leaf=box(hinge,span-0.08,height-0.08,0.07,doorMat,span/2,(height-0.08)/2,0)
        leaf.userData.noCollision=true
        box(leaf,0.035,0.1,0.025,trim,span*0.36,1.25,-0.05)
      }
      frame.add(hinge);houseDoors.push({hinge,axis,x,z})
    }
    addDoor(-1.4,-4.0,'z')
    addDoor(-3.95,-3.05,'x')
    addDoor(2.1,4.8,'z')
    addDoor(6.2,1.9,'x')

        // Ventanas y marcos.
    for (const [x, z, rot] of [[-5,-6.86,0],[4,-6.86,0],[-8.86,1,Math.PI/2],[12.86,-3,Math.PI/2]] as number[][]) {
      const vertical = Math.abs(rot) > 0.1
      const pane = box(scene, vertical ? 0.12 : 2.0, 1.35, vertical ? 1.8 : 0.12, glass, x, 2.65, z)
      pane.rotation.y = rot
      const frameMat = trim
      if (!vertical) {
        box(scene, 2.12, 0.09, 0.18, frameMat, x, 3.36, z + 0.04)
        box(scene, 2.12, 0.09, 0.18, frameMat, x, 1.94, z + 0.04)
        box(scene, 0.09, 1.5, 0.18, frameMat, x - 1.05, 2.65, z + 0.04)
        box(scene, 0.09, 1.5, 0.18, frameMat, x + 1.05, 2.65, z + 0.04)
      }
    }

    // SALA: alfombra, sofá, mesa de centro, televisor y plantas.
    box(scene, 5.8, 0.035, 4.2, material('#d9c4a2'), -5.2, 0.015, -0.65)
    const sofa = group(-5.3, 0, 0.25)
    sofa.rotation.y = Math.PI
    box(sofa, 3.2, 0.55, 1.0, teal, 0, 0.55, 0)
    box(sofa, 3.35, 1.0, 0.28, teal, 0, 0.95, -0.42)
    for (const x of [-1.42, 1.42]) box(sofa, 0.35, 0.82, 1.05, teal, x, 0.78, 0)
    for (const x of [-0.85, 0, 0.85]) box(sofa, 0.58, 0.42, 0.12, cream, x, 0.95, -0.22)
    // Banco bajo de madera junto a la sala, con asiento y cuatro patas.
    const livingBench = group(-5.3,0,2.35)
    box(livingBench,1.9,0.16,0.58,lightWood,0,0.56,0)
    for(const x of [-0.78,0.78]) for(const z of [-0.2,0.2]) box(livingBench,0.11,0.52,0.11,wood,x,0.27,z)
    const coffee = group(-5.1, 0, -1.25)
    box(coffee, 2.0, 0.13, 0.95, lightWood, 0, 0.55, 0)
    for (const x of [-0.82,0.82]) for (const z of [-0.34,0.34]) box(coffee, 0.09, 0.55, 0.09, wood, x, 0.27, z)
    // Televisor montado en la pared divisoria, justo frente al sofá.
    box(scene, 2.55, 1.42, 0.14, dark, -5.2, 1.72, -2.39)
    box(scene, 2.38, 1.25, 0.035, material('#17232c'), -5.2, 1.73, -2.29)
    box(scene, 2.45, 0.12, 0.42, wood, -5.2, 0.58, -2.12)
    for (const x of [-6.2, -4.2]) box(scene, 0.08, 0.42, 0.08, wood, x, 0.28, -2.12)
    // Decoración baja y lámpara de pie para dar escala a la sala.
    const floorLamp = group(-2.25, 0, 1.1)
    box(floorLamp, 0.38, 0.06, 0.38, dark, 0, 0.05, 0)
    box(floorLamp, 0.055, 1.55, 0.055, wood, 0, 0.82, 0)
    const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 0.38, 8), material('#f2d9a8'))
    lampShade.position.y = 1.72
    floorLamp.add(lampShade)
    // Cuadros decorativos en la pared de la sala.
    for (const [x, color] of [[-7.8, '#d98d70'], [-6.7, '#8eafaa']] as [number, string][]) {
      box(scene, 0.82, 0.92, 0.08, wood, x, 2.25, -2.43)
      box(scene, 0.68, 0.76, 0.035, material(color), x, 2.25, -2.37)
    }
    const plant = group(-8, 0, 4.8)
    box(plant, 0.62, 0.58, 0.62, wood, 0, 0.3, 0)
    const plantTop = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.2, 7), green)
    plantTop.position.y = 1.15
    plant.add(plantTop)

    // COCINA: muebles bajos, encimera, lavaplatos, cocina y refrigerador.
    for (const x of [2.8,4.2,5.6,7.0]) {
      box(scene, 1.25, 0.9, 0.72, cream, x, 0.45, -5.65)
      box(scene, 1.28, 0.12, 0.76, lightWood, x, 0.94, -5.65)
      box(scene, 1.25, 0.8, 0.42, material('#e3d9c7'), x, 2.55, -6.55)
      box(scene, 1.28, 0.08, 0.45, trim, x, 2.98, -6.55)
    }
    box(scene, 0.75, 0.13, 0.48, dark, 4.2, 1.02, -5.62)
    for (const x of [3.85,4.55]) {
      const burner = new THREE.Mesh(new THREE.CylinderGeometry(0.16,0.16,0.035,12), dark)
      burner.position.set(x,1.04,-5.62); scene.add(burner)
    }
    // Olla y mamadera visibles en la encimera; el vapor se anima durante la preparación.
    const kitchenPot = new THREE.Group()
    kitchenPot.position.set(4.2,1.08,-5.62)
    const potBody = new THREE.Mesh(new THREE.CylinderGeometry(0.28,0.24,0.22,10),material('#9ba6aa'))
    potBody.position.y=0.12; kitchenPot.add(potBody)
    const potLid = new THREE.Mesh(new THREE.CylinderGeometry(0.27,0.27,0.045,10),material('#d7dedc'))
    potLid.position.y=0.255; kitchenPot.add(potLid)
    for(const side of [-1,1]){const handle=new THREE.Mesh(new THREE.BoxGeometry(0.14,0.055,0.07),dark);handle.position.set(side*0.29,0.15,0);kitchenPot.add(handle)}
    const steamPuffs:THREE.Mesh[]=[]
    for(let i=0;i<3;i++){const puff=new THREE.Mesh(new THREE.SphereGeometry(0.055,6,5),material('#ffffff'));puff.position.set((i-1)*0.09,0.38+i*0.06,0);puff.visible=false;kitchenPot.add(puff)}
    scene.add(kitchenPot)
    const kitchenBottle = new THREE.Group()
    kitchenBottle.position.set(2.85,1.03,-5.62)
    const bottleBody = new THREE.Mesh(new THREE.CylinderGeometry(0.095,0.11,0.34,8),material('#fff7e7'))
    bottleBody.position.y=0.18;kitchenBottle.add(bottleBody)
    const bottleTop = new THREE.Mesh(new THREE.CylinderGeometry(0.075,0.075,0.07,8),material('#e7b5a9'))
    bottleTop.position.y=0.39;kitchenBottle.add(bottleTop)
    const nipple = new THREE.Mesh(new THREE.SphereGeometry(0.045,8,6),material('#f2d1bd'))
    nipple.position.y=0.45;kitchenBottle.add(nipple)
    scene.add(kitchenBottle)
    box(scene, 1.15, 2.15, 0.95, material('#d9e1dc'), 7.65, 1.08, -5.8)
    box(scene, 1.18, 0.08, 0.98, trim, 7.65, 2.18, -5.8)
    box(scene, 0.82, 0.65, 0.08, material('#b9c9c2'), 7.65, 1.55, -5.28)

    // DESPENSA física: productos sencillos aparecen en los estantes según el inventario.
    const pantryProducts = new THREE.Group()
    pantryProducts.position.set(2.7, 0, -6.12)
    scene.add(pantryProducts)
    const productColors: Record<string,string> = { milk:'#f4f0df', banana:'#e9c84e', apple:'#cf6558', pumpkin:'#df9a50', potato:'#b99b71', carrot:'#e47e45', rice:'#eee6d4', chicken:'#d9a18d' }
    const renderPantry = (inventory: Record<string,number>) => {
      while (pantryProducts.children.length) {
        const child = pantryProducts.children[0]
        pantryProducts.remove(child)
        if (child instanceof THREE.Mesh) { child.geometry.dispose(); const m = child.material; (Array.isArray(m) ? m : [m]).forEach(item => item.dispose()) }
      }
      let index = 0
      for (const [id, quantity] of Object.entries(inventory)) {
        const color = productColors[id] ?? '#a8b5a2'
        for (let i = 0; i < Math.min(quantity, 5); i++) {
          const col = index % 5
          const row = Math.floor(index / 5)
          const shape = id === 'banana' || id === 'apple' ? new THREE.SphereGeometry(0.12,8,6) : new THREE.BoxGeometry(0.18,0.25,0.16)
          const item = new THREE.Mesh(shape, material(color))
          item.position.set(col * 0.25, 1.25 + row * 0.34, 0.1)
          pantryProducts.add(item)
          index++
        }
      }
    }
    renderPantry(readHousehold().inventory)

    // COMEDOR: mesa y cuatro sillas.
    const dining = group(3.9, 0, 0.15)
    box(dining, 2.6, 0.16, 1.55, lightWood, 0, 0.88, 0)
    const makeDiningChair = (x:number,z:number,back:'north'|'south'|'east'|'west') => {
      box(dining,0.64,0.13,0.64,teal,x,0.5,z)
      const backOffset = back==='north' ? -0.28 : back==='south' ? 0.28 : 0
      const sideOffset = back==='east' ? 0.28 : back==='west' ? -0.28 : 0
      const backMesh = box(dining,back==='east'||back==='west'?0.13:0.64,0.78,back==='east'||back==='west'?0.64:0.13,teal,x+sideOffset,0.88,z+backOffset)
      for (const dx of [-0.23,0.23]) for (const dz of [-0.23,0.23]) box(dining,0.08,0.48,0.08,wood,x+dx,0.24,z+dz)
      return backMesh
    }
    // Sillas colocadas fuera del perímetro de la mesa, una por cada lado.
    makeDiningChair(0,-1.25,'north')
    makeDiningChair(0,1.25,'south')
    makeDiningChair(-1.8,0,'west')
    makeDiningChair(1.8,0,'east')
    for (const x of [-0.8,0,0.8]) {
      const fruit = sphere(dining,0.13,material(x < 0 ? '#d96c55' : '#e8bd57'),x,1.08,0,1,0.8,1)
      fruit.rotation.z = x * 0.08
    }
    // Plato físico que aparece cuando se sirve una receta desde la cocina.
    const tableMeal = new THREE.Group()
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.34,0.31,0.055,16),material('#f7f0e3'))
    plate.position.y=1.02; tableMeal.add(plate)
    const mealRice = new THREE.Mesh(new THREE.SphereGeometry(0.15,8,6),material('#f0dfb0'))
    mealRice.position.set(-0.09,1.095,0); mealRice.scale.set(1.15,0.45,0.9); tableMeal.add(mealRice)
    const mealVegetable = new THREE.Mesh(new THREE.SphereGeometry(0.105,8,6),material('#79a86b'))
    mealVegetable.position.set(0.13,1.09,0.06); mealVegetable.scale.set(1.1,0.65,0.8); tableMeal.add(mealVegetable)
    const mealProtein = new THREE.Mesh(new THREE.SphereGeometry(0.105,8,6),material('#c98255'))
    mealProtein.position.set(0.02,1.1,-0.13); mealProtein.scale.set(1.2,0.55,0.9); tableMeal.add(mealProtein)
    tableMeal.position.set(0,0,0.02); tableMeal.visible=false; dining.add(tableMeal)
    tableMeal.traverse(object=>{if(object instanceof THREE.Mesh)object.userData.noCollision=true})

    // HABITACIÓN DE LA BEBÉ: cuna, móvil y cómoda.
    // Cerramiento adicional para que la cuna quede dentro de una habitación definida.
    box(scene,0.16,innerH,3.05,wall,-8.0,innerY,-4.85)
    // Tabique de la habitación: abertura centrada y ajustada al marco de la puerta.
    box(scene,3.34,innerH,0.16,wall,-6.33,innerY,-3.05)
    box(scene,1.84,innerH,0.16,wall,-2.32,innerY,-3.05)
    box(scene,0.16,innerH,1.15,wall,-1.4,innerY,-3.95)
    box(scene, 4.6, 0.035, 3.5, material('#e9d5c9'), -5.4, 0.015, -4.55)
    const crib = group(-5.3,0,-4.7)
    // Cama infantil para las etapas en que ya no duerme en la cuna.
    const daughterBed=group(-2.75,0,-5.55)
    box(daughterBed,2.5,0.24,1.22,wood,0,0.22,0)
    box(daughterBed,2.42,0.16,1.16,cream,0,0.42,0)
    box(daughterBed,0.12,0.62,1.28,lightWood,1.18,0.63,0)
    box(daughterBed,0.55,0.12,0.42,trim,0.92,0.56,0.22)
    box(daughterBed,2.5,0.08,1.28,material('#d9a8b5'),0,0.08,0)
    // Base apoyada en cuatro patas que llegan hasta el suelo.
    box(crib,1.55,0.14,1.2,wood,0,0.72,0)
    box(crib,1.48,0.12,1.12,cream,0,0.83,0)
    for (const x of [-0.77,0.77]) for (const z of [-0.57,0.57]) box(crib,0.09,0.78,0.09,wood,x,0.39,z)
    // Barandas y barrotes laterales, separados del colchón.
    for (const x of [-0.77,0.77]) box(crib,0.075,0.68,1.18,trim,x,1.18,0)
    for (let i=0;i<7;i++) {
      box(crib,0.045,0.62,0.045,trim,-0.6+i*0.2,1.16,-0.57)
      box(crib,0.045,0.62,0.045,trim,-0.6+i*0.2,1.16,0.57)
    }
    // Carrito de bebé low-poly estacionado junto a la cuna.
    const babyStroller = new THREE.Group()
    babyStroller.position.set(-3.55,0,-4.75)
    const strollerFrame = material('#647f87')
    const strollerFabric = material('#d98eaa')
    const strollerCanopy = material('#f1d7df')
    const strollerMetal = material('#aeb8ba')
    // Chasis inferior y cesta.
    box(babyStroller,0.82,0.12,0.82,strollerFrame,0,0.48,0.02)
    box(babyStroller,0.68,0.2,0.5,material('#879ca0'),0,0.57,0.04)
    // Asiento acolchado con respaldo inclinado hacia el manillar.
    const strollerSeat = box(babyStroller,0.68,0.18,0.58,strollerFabric,0,0.92,-0.12)
    strollerSeat.rotation.x=-0.18
    const strollerBack = box(babyStroller,0.68,0.72,0.14,strollerFabric,0,1.18,-0.38)
    strollerBack.rotation.x=-0.16
    box(babyStroller,0.76,0.12,0.14,strollerCanopy,0,0.94,0.22)
    // Capota arqueada y visera.
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.48,10,7,0,Math.PI*2,0,Math.PI/2),strollerCanopy)
    canopy.scale.set(0.9,0.72,0.82)
    canopy.position.set(0,1.67,-0.28)
    babyStroller.add(canopy)
    box(babyStroller,0.72,0.08,0.24,strollerCanopy,0,1.43,0.05)
    // Manillar y tubos laterales del chasis.
    for(const side of [-1,1]){
      const rail = new THREE.Mesh(new THREE.CapsuleGeometry(0.035,0.72,3,6),strollerFrame)
      rail.position.set(side*0.39,0.91,0.24)
      rail.rotation.x=-0.38
      babyStroller.add(rail)
      const handle = new THREE.Mesh(new THREE.CapsuleGeometry(0.045,0.5,3,6),strollerFrame)
      handle.position.set(side*0.39,1.17,0.62)
      handle.rotation.x=Math.PI/2
      babyStroller.add(handle)
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.19,0.19,0.09,12),strollerMetal)
      wheel.position.set(side*0.47,0.2,0.29)
      wheel.rotation.z=Math.PI/2
      babyStroller.add(wheel)
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.07,0.07,0.1,10),strollerFrame)
      hub.position.copy(wheel.position)
      hub.rotation.copy(wheel.rotation)
      babyStroller.add(hub)
      const frontWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.13,0.13,0.075,10),strollerMetal)
      frontWheel.position.set(side*0.43,0.14,-0.39)
      frontWheel.rotation.z=Math.PI/2
      babyStroller.add(frontWheel)
    }
    // Evita que el objeto decorativo altere los límites de movimiento del jugador.
    babyStroller.traverse(object=>{if(object instanceof THREE.Mesh)object.userData.noCollision=true})
    scene.add(babyStroller)
    babyStroller.visible = false // Solo se muestra cuando la bebé está colocada en el carrito.
    const strollerWheels: THREE.Mesh[] = []
    babyStroller.traverse(object=>{if(object instanceof THREE.Mesh && object.geometry instanceof THREE.CylinderGeometry) strollerWheels.push(object)})
    let strollerPushing=false
    let babyCarried=false
    let babyLocation: 'crib' | 'stroller' | 'carried' = 'crib'
    let activeCameraMode: 'first'|'third-back'|'third-front' = 'first'
    let motherAvatar: THREE.Group | null = null
    const cribBaby = new THREE.Group()
    crib.add(cribBaby)
    // Bebé recostado sobre el colchón: cabeza, torso y manta con proporciones separadas.
    sphere(cribBaby,0.19,material('#f1d7c3'),0,1.075,-0.31,0.92,0.9,0.92)
    sphere(cribBaby,0.205,material('#f1d7c3'),0,1.055,0.08,0.88,0.72,1.42)
    // Enterito del bebé: cuerpo, mangas, cuello y detalles cosidos.
    const babyPalette = getBabyOutfitPalette()
    sphere(cribBaby,0.218,material(babyPalette.main),0,1.13,0.08,0.92,0.62,1.44)
    for (const side of [-1,1]) sphere(cribBaby,0.105,material(babyPalette.main),side*0.17,1.115,0.035,1.0,0.72,1.15)
    sphere(cribBaby,0.105,material(babyPalette.accent),0,1.235,-0.105,1.15,0.38,0.62)
    for (const z of [-0.005,0.09,0.185]) sphere(cribBaby,0.018,material(babyPalette.detail),0,1.247,z,1,1,0.8)
    // Pequeños detalles decorativos visibles según el conjunto equipado.
    if (babyPalette.main === '#d98eaa') {
      for (const [x,z] of [[-0.095,0.02],[0.095,0.13],[-0.07,0.2]] as number[][]) {
        sphere(cribBaby,0.025,material(babyPalette.accent),x,1.235,z,1,0.45,1)
      }
    } else {
      box(cribBaby,0.19,0.018,0.035,material(babyPalette.accent),0,1.245,0.22)
    }
    sphere(cribBaby,0.235,material('#a8cbd1'),0,1.29,0.19,0.94,0.16,0.9)
    for (const x of [-0.065,0.065]) sphere(cribBaby,0.018,material('#46505a'),x,1.14,-0.38,1,1,0.7)
    // La misma instancia del modelo cambia de padre entre cuna, carrito y brazos.
    const setBabyLocation = (location: 'crib' | 'stroller' | 'carried') => {
      babyLocation = location
      babyCarried = location === 'carried'
      babyStroller.visible = location === 'stroller'
      const parent = location === 'crib' ? crib : location === 'stroller' ? babyStroller : activeCameraMode === 'first' || !motherAvatar ? camera : motherAvatar
      parent.add(cribBaby)
      cribBaby.visible = true
      cribBaby.rotation.set(0,0,0)
      if (location === 'crib') {
        cribBaby.position.set(0,0,0)
        cribBaby.scale.setScalar(1)
      } else if (location === 'stroller') {
        cribBaby.position.set(0,0.08,-0.04)
        cribBaby.scale.setScalar(0.72)
      } else {
        cribBaby.position.set(0.36,activeCameraMode === 'first' || !motherAvatar ? -0.55 : 0.98,activeCameraMode === 'first' || !motherAvatar ? -0.78 : -0.42)
        cribBaby.rotation.x = -0.12
        cribBaby.scale.setScalar(0.58)
      }
    }

    // Modelos 3D por etapa: la niña deja de ocupar la cuna al crecer.
    const daughterStageModels: THREE.Group[] = []
    const daughterStagePalette = [
      { skin:'#f1d7c3', hair:'#573b32', shirt:'#e6a1b8', pants:'#8aaacb' },
      { skin:'#f1d7c3', hair:'#573b32', shirt:'#e6a1b8', pants:'#8aaacb' },
      { skin:'#f1d7c3', hair:'#573b32', shirt:'#e8bd65', pants:'#7798bb' },
      { skin:'#f1d7c3', hair:'#49352e', shirt:'#82bca8', pants:'#647b9a' },
      { skin:'#f1d7c3', hair:'#49352e', shirt:'#ad9bd8', pants:'#536985' }
    ]
    const daughterAnimationRigs: { model:THREE.Group; legs:THREE.Group[]; arms:THREE.Group[]; baseX:number; baseZ:number; stage:number }[] = []
    const createDaughterStage = (stageIndex:number, height:number) => {
      const model = new THREE.Group()
      const p = daughterStagePalette[stageIndex]
      const scale = height / 1.65
      model.scale.setScalar(scale)
      const skin = material(p.skin), hairMat = material(p.hair), shirt = material(p.shirt), pants = material(p.pants)
      const legPivots:THREE.Group[]=[]
      const armPivots:THREE.Group[]=[]
      // Extremidades articuladas: cada etapa comparte el rig, pero usa ritmos y amplitudes propios.
      for (const side of [-1,1]) {
        const legPivot=new THREE.Group()
        legPivot.position.set(side*0.105,0.43,0)
        const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.075,0.25,3,6),pants)
        leg.position.y=-0.13; legPivot.add(leg)
        box(legPivot,0.13,0.07,0.22,material('#f3eee4'),0,-0.34,0.045)
        model.add(legPivot); legPivots.push(legPivot)
        const armPivot=new THREE.Group()
        armPivot.position.set(side*0.245,0.98,0.015)
        const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.055,0.25,3,6),shirt)
        arm.position.y=-0.13; arm.rotation.z=side*0.12; armPivot.add(arm)
        sphere(armPivot,0.058,skin,side*0.015,-0.28,0.02)
        model.add(armPivot); armPivots.push(armPivot)
      }
      box(model,0.34,0.43,0.2,shirt,0,0.82,0)
      sphere(model,0.205,skin,0,1.18,0.015,0.95,1.08,0.9)
      // Cabello, flequillo, orejas y ojos para que el rostro sea legible.
      sphere(model,0.214,hairMat,0,1.27,-0.025,1.02,0.72,0.96)
      sphere(model,0.12,hairMat,0,1.12,-0.13,1.45,0.9,0.55)
      for (const side of [-1,1]) {
        sphere(model,0.035,skin,side*0.2,1.17,0.005)
        sphere(model,0.018,material('#3d3432'),side*0.075,1.19,0.195,0.8,1,0.6)
      }
      // Peinado recogido visible desde atrás y de perfil.
      sphere(model,0.105,hairMat,0,1.12,-0.17,0.8,1.0,0.8)
      const baseX=-3.75,baseZ=-4.45
      model.position.set(baseX,0,baseZ)
      model.traverse(object=>{if(object instanceof THREE.Mesh)object.userData.noCollision=true})
      scene.add(model)
      model.visible=false
      daughterStageModels.push(model)
      daughterAnimationRigs.push({model,legs:legPivots,arms:armPivots,baseX,baseZ,stage:stageIndex})
      return model
    }
    createDaughterStage(1,0.86) // 1–2 años: pequeña y de cabeza proporcionalmente grande.
    createDaughterStage(2,1.08) // 3–5 años: etapa preescolar.
    createDaughterStage(3,1.34) // 6–12 años: niñez.
    createDaughterStage(4,1.58) // 13–17 años: adolescencia.
    createDaughterStage(4,1.66) // 18 años: adulta joven.
    const updateDaughterAppearance = (age:number) => {
      const modelIndex = age <= 0 ? -1 : age <= 2 ? 0 : age <= 5 ? 1 : age <= 12 ? 2 : age <= 17 ? 3 : 4
      cribBaby.visible = age <= 0
      babyStroller.visible = age <= 0 && babyLocation === 'stroller'
      daughterStageModels.forEach((model,index)=>{ model.visible = index === modelIndex })
    }
    if (calendarRef.current.daughterAge <= 0) setBabyLocation('crib')
    updateDaughterAppearance(calendarRef.current.daughterAge)
    type DaughterAction='idle'|'walk'|'run'|'sit'|'play'|'sleep'
    let daughterAction:DaughterAction='idle'
    let daughterActionStarted=0
    const onDaughterAction=(event:Event)=>{
      const requested=(event as CustomEvent<{action:DaughterAction}>).detail?.action
      if(!requested || !['idle','walk','run','sit','play','sleep'].includes(requested)) return
      if(calendarRef.current.daughterAge<=0){setMessage('Esta acción estará disponible cuando '+babyName+' crezca.');return}
      daughterAction=requested
      daughterActionStarted=performance.now()*0.001
      setMessage(requested==='walk'?babyName+' está caminando.':requested==='run'?babyName+' está corriendo.':requested==='sit'?babyName+' se sentó a descansar.':requested==='play'?babyName+' está jugando.':requested==='sleep'?babyName+' se está quedando dormida.':babyName+' está de pie.')
    }
    window.addEventListener('family-life-daughter-action',onDaughterAction)

    const eatingProp=new THREE.Group()
    const foodVisual=new THREE.Mesh(new THREE.SphereGeometry(0.13,10,8),material('#e5a64d'))
    foodVisual.scale.set(1.0,0.72,0.72);eatingProp.add(foodVisual)
    const foodLeaf=new THREE.Mesh(new THREE.SphereGeometry(0.045,6,5),material('#6c9b63'))
    foodLeaf.position.set(0.02,0.11,0);foodLeaf.scale.set(0.7,0.45,0.35);eatingProp.add(foodLeaf)
    eatingProp.position.set(0.3,-0.32,-0.72);eatingProp.visible=false;camera.add(eatingProp)

    box(scene,1.25,1.2,0.55,lightWood,-7.65,0.6,-5.9)
    box(scene,1.3,0.08,0.58,trim,-7.65,1.25,-5.9)
    for (let i=0;i<3;i++) box(scene,0.9,0.05,0.04,wood,-7.65,0.42+i*0.28,-5.6)

    // BAÑO FAMILIAR: bañera, agua, ducha, lavamanos y accesorios low-poly.
    const bathroom=group(10.8,0,-3.9)
    const tileFloor=material('#d8e6e5'), tileWall=material('#eaf1ee'), bathWhite=material('#f5f2e9'), bathBlue=material('#78b9c9'), chrome=material('#aab9bd',0.35)
    box(bathroom,4.2,0.035,4.25,tileFloor,0,0.015,0)
    box(bathroom,4.2,2.65,0.12,tileWall,0,1.32,-2.1)
    box(bathroom,0.12,2.65,1.28,tileWall,-2.1,1.32,-1.485)
    box(bathroom,0.12,2.65,1.28,tileWall,-2.1,1.32,1.485) // Entrada libre desde el pasillo, sin invadir la cocina.
    box(bathroom,0.12,2.65,4.25,tileWall,2.1,1.32,0)
    const bathTub=new THREE.Group();bathroom.add(bathTub)
    box(bathTub,2.15,0.38,1.22,bathWhite,0,0.35,0.2)
    box(bathTub,1.88,0.12,0.96,bathBlue,0,0.53,0.2)
    for(const x of [-1.02,1.02])box(bathTub,0.13,0.56,1.28,bathWhite,x,0.55,0.2)
    box(bathTub,2.15,0.56,0.13,bathWhite,0,0.55,-0.42)
    box(bathTub,2.15,0.56,0.13,bathWhite,0,0.55,0.82)
    box(bathroom,0.1,0.62,0.1,chrome,-1.52,0.78,-1.25)
    box(bathroom,0.52,0.08,0.08,chrome,-1.3,1.06,-1.25)
    box(bathroom,0.07,1.85,0.07,chrome,1.55,0.93,-1.42)
    const showerHead=new THREE.Mesh(new THREE.CylinderGeometry(0.18,0.23,0.08,10),chrome);showerHead.rotation.z=Math.PI/2;showerHead.position.set(1.3,1.85,-1.42);bathroom.add(showerHead)
    box(bathroom,0.95,0.12,0.62,bathWhite,-1.35,0.82,1.35)
    box(bathroom,0.12,0.75,0.12,lightWood,-1.35,0.4,1.35)
    box(bathroom,0.82,0.72,0.07,glass,-1.35,1.65,-2.02)
    box(bathroom,0.12,0.42,0.12,chrome,-1.35,1.05,1.08)
    box(bathroom,0.78,0.08,0.16,material('#d7b7a9'),1.35,1.55,-2.02)
    box(bathroom,0.72,0.12,0.34,trim,1.35,0.75,1.48)
    const bathBubbles:THREE.Mesh[]=[]
    for(let i=0;i<9;i++){const bubble=new THREE.Mesh(new THREE.SphereGeometry(0.075+(i%3)*0.018,8,6),new THREE.MeshStandardMaterial({color:'#f8ffff',transparent:true,opacity:0.82}));bubble.position.set(-0.72+(i%3)*0.7,0.66+Math.floor(i/3)*0.09,-0.05+(i%2)*0.28);bubble.visible=false;bathTub.add(bubble);bathBubbles.push(bubble)}
    bathTub.traverse(object=>{if(object instanceof THREE.Mesh)object.userData.noCollision=true})
    // DORMITORIO DE LOS PADRES.
    box(scene,4.4,0.035,3.1,material('#d5d4c4'),5.45,0.015,4.85)
    const bed = group(5.6,0,4.9)
    // Cama matrimonial más larga, con patas visibles, colchón, edredón y cabecera.
    box(bed,3.02,0.4,2.72,wood,0,0.3,0)
    for (const x of [-1.32,1.32]) for (const z of [-1.16,1.16]) box(bed,0.13,0.24,0.13,dark,x,0.12,z)
    box(bed,2.96,0.2,2.66,cream,0,0.6,0)
    box(bed,2.9,0.13,1.55,material('#9bb8b0'),0,0.75,0.48)
    box(bed,3.08,1.12,0.16,wood,0,0.94,-1.34)
    for (const x of [-0.78,0.78]) {
      box(bed,0.9,0.17,0.58,trim,x,0.76,-0.83)
      box(bed,0.94,0.06,0.62,material('#d8e4df'),x,0.86,-0.83)
    }
    // Dos mesas de noche con lámparas a ambos lados.
    for (const x of [-2.0,2.0]) {
      box(bed,0.58,0.58,0.62,lightWood,x,0.34,-0.15)
      box(bed,0.62,0.07,0.66,wood,x,0.66,-0.15)
      const bedsideLamp = group(x,0,-0.15)
      box(bedsideLamp,0.08,0.42,0.08,dark,0,0.91,0)
      const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.13,0.2,0.22,8),material('#f4dfb4'))
      shade.position.y=1.23; bedsideLamp.add(shade); bed.add(bedsideLamp)
    }
    box(scene,1.15,1.3,0.55,wood,7.65,0.65,4.0)
    box(scene,1.2,0.08,0.6,trim,7.65,1.34,4.0)
    // Alfombra suave a los pies de la cama.
    box(scene,3.7,0.035,0.72,material('#c4b6a0'),5.6,0.015,6.55)

    // Papá sentado correctamente en la silla del lado norte, mirando hacia la mesa.
    const dad = group(3.9,0,-1.2)
    dad.traverse(object=>{if(object instanceof THREE.Mesh)object.userData.noCollision=true})
    dad.rotation.y = Math.PI
    const dadBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.27,0.48,3,7),material('#6f91a0'))
    dadBody.position.set(0,0.91,0.02); dadBody.rotation.x=-0.10; dad.add(dadBody)
    const dadHead = sphere(dad,0.22,material('#dba78b'),0,1.48,-0.015)
    const hair = sphere(dad,0.225,dark,0,1.59,-0.015,1,0.52,1)
    // Ojos al frente para que la orientación de la cara sea visible.
    for (const x of [-0.075,0.075]) sphere(dad,0.025,material('#3f3430'),x,1.49,-0.205,1,1,0.55)
    sphere(dad,0.025,material('#c98570'),0,1.43,-0.22,1,0.8,0.8)
    // Brazos apoyados hacia delante sobre el borde de la mesa.
    const dadArms = new THREE.Group(); dadArms.position.y=1.12; dad.add(dadArms)
    for (const x of [-0.29,0.29]) {
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.075,0.27,3,6),material('#6f91a0'))
      arm.position.set(x,-0.12,-0.24); arm.rotation.x=-Math.PI/2; arm.rotation.z=x>0?-0.10:0.10; dadArms.add(arm)
      sphere(dadArms,0.075,material('#dba78b'),x,-0.12,-0.43,1,0.8,0.9)
    }
    // Muslos hacia la mesa; piernas inferiores bajan desde las rodillas.
    for (const x of [-0.15,0.15]) {
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.105,0.28,3,6),material('#43515b'))
      thigh.position.set(x,0.53,-0.31); thigh.rotation.x=-Math.PI/2; dad.add(thigh)
      const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.085,0.27,3,6),material('#43515b'))
      shin.position.set(x,0.29,-0.57); shin.rotation.x=0.12; dad.add(shin)
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.19,0.10,0.28),material('#343b42'))
      shoe.position.set(x,0.12,-0.62); dad.add(shoe)
    }
    dad.traverse(object=>{if(object instanceof THREE.Mesh)object.userData.noCollision=true})

    // MAMÁ: personaje autónomo gobernado por la IA local de la familia.
    const mother = group(-4.15,0,-4.65)
    mother.traverse(object=>{if(object instanceof THREE.Mesh)object.userData.noCollision=true})
    const motherBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.25,0.48,3,7),material('#d98eaa'))
    motherBody.position.set(0,0.86,0); mother.add(motherBody)
    const motherHead = sphere(mother,0.215,material('#e8b99f'),0,1.43,-0.015)
    sphere(mother,0.225,material('#49352e'),0,1.55,0.005,1.05,0.58,1)
    sphere(mother,0.11,material('#49352e'),0.16,1.34,0.08,0.85,1.2,0.9)
    for(const side of [-1,1]) {
      sphere(mother,0.018,material('#3d3432'),side*0.07,1.45,-0.205,1,1,0.6)
      const arm=new THREE.Mesh(new THREE.CapsuleGeometry(0.065,0.27,3,7),material('#d98eaa'))
      arm.position.set(side*0.29,0.91,-0.015); arm.rotation.z=side*0.18; mother.add(arm)
    }
    const motherArms = new THREE.Group(); motherArms.position.y=1.08; mother.add(motherArms)
    for(const side of [-1,1]) {
      const arm=new THREE.Mesh(new THREE.CapsuleGeometry(0.06,0.24,3,7),material('#d98eaa'))
      arm.position.set(side*0.28,-0.06,-0.04); arm.rotation.z=side*0.12; motherArms.add(arm)
      sphere(motherArms,0.06,material('#e8b99f'),side*0.29,-0.2,-0.04)
    }
    mother.traverse(object=>{if(object instanceof THREE.Mesh)object.userData.noCollision=true})
    // Avatar visual de mamá para las cámaras de tercera persona; comparte la geometría ligera.
    motherAvatar = mother.clone(true)
    motherAvatar.position.set(0,0,0)
    motherAvatar.visible = false
    motherAvatar.traverse(object=>{if(object instanceof THREE.Mesh)object.userData.noCollision=true})
    scene.add(motherAvatar)
    const familyBrain = createFamilyBrain()
    let lastFamilyLine = ''
    const familyTarget = new THREE.Vector3(-4.15,0,-4.65)
    let familyInteractionAction:'carry'|'milk'|'play-mom'|'play-dad'|null=null
    let familyInteractionUntil=0

    // ABUELITA: personaje 3D permanente de la familia, sentada junto a la sala.
    const grandma = group(-2.75,0,0.95)
    grandma.rotation.y = -Math.PI/2
    const grandmaBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.29,0.48,3,7),material('#8d69a7'))
    grandmaBody.position.set(0,0.82,0); grandma.add(grandmaBody)
    const grandmaHead = sphere(grandma,0.22,material('#e2b99e'),0,1.43,-0.02)
    sphere(grandma,0.235,material('#ded6d0'),0,1.55,0.015,1.08,0.7,1.02)
    // Moño y mechones plateados.
    sphere(grandma,0.13,material('#d7d0ca'),0.13,1.68,0.09,1,1,1)
    for(const side of [-1,1]) sphere(grandma,0.07,material('#d7d0ca'),side*0.19,1.43,0.015,1,1.2,1)
    // Gafas redondas y ojos visibles.
    for(const side of [-1,1]) {
      const lens = new THREE.Mesh(new THREE.TorusGeometry(0.075,0.012,6,14),material('#554b45'))
      lens.position.set(side*0.085,1.45,-0.205); grandma.add(lens)
      sphere(grandma,0.014,material('#443b37'),side*0.085,1.45,-0.218,1,1,0.6)
    }
    box(grandma,0.11,0.018,0.018,material('#554b45'),0,1.45,-0.205)
    // Brazos apoyados y piernas sentadas.
    for(const side of [-1,1]) {
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.075,0.3,3,6),material('#8d69a7'))
      arm.position.set(side*0.29,0.83,-0.12); arm.rotation.z=side*0.55; grandma.add(arm)
      sphere(grandma,0.07,material('#e2b99e'),side*0.39,0.66,-0.2)
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.105,0.25,3,6),material('#514d66'))
      leg.position.set(side*0.15,0.35,-0.22); leg.rotation.x=Math.PI/2; grandma.add(leg)
      box(grandma,0.2,0.1,0.28,material('#594b48'),side*0.15,0.12,-0.35)
    }
    const grandmaSmile = sphere(grandma,0.035,material('#a85f62'),0,1.365,-0.215,1.4,0.35,0.45)

    // MASCOTA: perrito low-poly con collar, orejas y cola animada.
    const petDog = group(-7.0,0,2.15)
    petDog.rotation.y = -0.45
    sphere(petDog,0.34,material('#d99a55'),0,0.43,0,1.35,0.9,1.65)
    const dogHead = new THREE.Group(); dogHead.position.set(0,0.65,-0.36); petDog.add(dogHead)
    sphere(dogHead,0.27,material('#e2ad6c'),0,0.08,-0.06,1.05,1,1)
    sphere(dogHead,0.14,material('#e9bd82'),0,-0.04,-0.27,1.05,0.72,0.72)
    sphere(dogHead,0.065,material('#342b29'),0,-0.01,-0.34,1,0.72,0.7)
    for(const side of [-1,1]) {
      const ear=sphere(dogHead,0.15,material('#b87942'),side*0.23,0.04,0.02,0.72,1.35,0.62)
      ear.rotation.z=side*0.32
      sphere(dogHead,0.025,material('#342b29'),side*0.105,0.13,-0.29,1,1,0.55)
      const leg=new THREE.Mesh(new THREE.CapsuleGeometry(0.075,0.22,3,6),material('#d99a55'))
      leg.position.set(side*0.2,0.18,-0.02); petDog.add(leg)
      const backLeg=new THREE.Mesh(new THREE.CapsuleGeometry(0.08,0.2,3,6),material('#c98a4d'))
      backLeg.position.set(side*0.2,0.17,0.27); petDog.add(backLeg)
    }
    const dogCollar = new THREE.Mesh(new THREE.TorusGeometry(0.18,0.035,6,16),material('#c84f50'))
    dogCollar.position.set(0,0.58,-0.26); dogCollar.rotation.x=Math.PI/2; petDog.add(dogCollar)
    sphere(petDog,0.055,material('#f2d16f'),0,0.51,-0.47,0.8,1,0.35)
    const dogTail = new THREE.Group(); dogTail.position.set(0,0.53,0.43); petDog.add(dogTail)
    const tailMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.065,0.22,3,6),material('#c98a4d'))
    tailMesh.position.set(0,0.13,0.12); tailMesh.rotation.x=-0.55; dogTail.add(tailMesh)
    // GATITA: segunda mascota disponible en la sala.
    const petCat = group(-7.75,0,3.05)
    petCat.rotation.y = 0.35
    sphere(petCat,0.24,material('#858b91'),0,0.31,0,1.25,0.82,1.35)
    const catHead = new THREE.Group(); catHead.position.set(0,0.55,-0.25); petCat.add(catHead)
    sphere(catHead,0.22,material('#92999e'),0,0.04,-0.03,1.05,0.95,0.95)
    for(const side of [-1,1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.09,0.22,5),material('#858b91'))
      ear.position.set(side*0.14,0.22,-0.015); ear.rotation.z=-side*0.22; catHead.add(ear)
      sphere(catHead,0.022,material('#384047'),side*0.085,0.07,-0.22,1,1,0.55)
      const paw = sphere(petCat,0.085,material('#92999e'),side*0.16,0.12,-0.16,1,0.8,1.2)
      paw.rotation.x=-0.15
    }
    sphere(catHead,0.045,material('#d28a91'),0,-0.045,-0.225,1,0.55,0.5)
    const catTail = new THREE.Group(); catTail.position.set(0,0.38,0.31); petCat.add(catTail)
    const catTailMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.045,0.3,3,6),material('#858b91'))
    catTailMesh.position.set(0,0.19,0.11); catTailMesh.rotation.x=-0.5; catTail.add(catTailMesh)
    const petMessage = () => {
      setMessage('¡Guau, guau! Tu perrito está feliz de recibir cariño. 🐶')
      playHomeSound(720)
      dogHead.rotation.y = -0.22; catHead.rotation.y = 0.18
    }
    window.addEventListener('family-life-pet-pat',petMessage)

    // Bolsa que acompaña a la cámara hasta descargarla en la despensa.
    const carriedBag = new THREE.Group()
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.32,0.36,0.22),material('#c99a63'))
    bag.position.y=-0.02; carriedBag.add(bag)
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.08,0.012,5,12,Math.PI),material('#79583e'))
    handle.position.y=0.18; handle.rotation.z=Math.PI; carriedBag.add(handle)
    carriedBag.position.set(0.46,-0.42,-0.78)
    camera.add(carriedBag); scene.add(camera)
    const onHomeSound = (event:Event) => { const name=event.type; const tones:Record<string,number>={'family-life-toggle-seat':390,'family-life-toggle-bed':330,'family-life-toggle-sleep':280,'family-life-toggle-crouch':440,'family-life-toggle-baby':580,'family-life-shopping-bag':520}; playHomeSound(tones[name] ?? 460) }
    const soundEvents=['family-life-toggle-seat','family-life-toggle-bed','family-life-toggle-sleep','family-life-toggle-crouch','family-life-toggle-baby','family-life-shopping-bag']
    soundEvents.forEach(name=>window.addEventListener(name,onHomeSound))
    const setBagCount = (count:number) => { carriedBag.visible=count>0; carriedBag.scale.setScalar(Math.min(1.25,0.82+count*0.035)) }
    setBagCount(Object.values(readHousehold().shoppingBag).reduce((sum,value)=>sum+value,0))
    const onBagChange = (event:Event) => setBagCount((event as CustomEvent<{count:number}>).detail?.count ?? 0)
    const onPantryUpdate = (event:Event) => renderPantry((event as CustomEvent<Record<string,number>>).detail ?? {})
    window.addEventListener('family-life-shopping-bag',onBagChange)
    window.addEventListener('family-life-home-pantry-update',onPantryUpdate)

    const resize = () => {
      const width=Math.max(1,mount.clientWidth), height=Math.max(1,mount.clientHeight)
      camera.aspect=width/height; camera.updateProjectionMatrix(); viewCamera.aspect=width/height; viewCamera.updateProjectionMatrix(); renderer.setSize(width,height,false)
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(mount)
    let yaw=0, pitch=0, dragging=false, lastX=0, lastY=0
    let daughterPerspective=false
    const motherReturnPosition=new THREE.Vector3(0,1.62,5.5)
    let motherReturnYaw=0, motherReturnPitch=0
    let joystickForward=0, joystickSideways=0
    let sitting: string | null = null
    let lying=false
    let sleeping=false
    let crouching=false
    const standingPosition = new THREE.Vector3(0,1.62,5.5)
    const movementKeys=new Set<string>()
    let physicsPlayer: RapierPlayer | null = null
    const teleportPlayer=(x:number,y:number,z:number)=>{
      if(physicsPlayer) physicsPlayer.teleport(x,y,z)
      else camera.position.set(x,y,z)
    }
    const onCameraModeChange=(event:Event)=>{
      const requested=(event as CustomEvent<{mode:'first'|'third-back'|'third-front'}>).detail?.mode
      if(!requested || !['first','third-back','third-front'].includes(requested)) return
      if(daughterPerspective && requested!=='first'){setMessage('La cámara de mamá está disponible al volver a su personaje.');return}
      activeCameraMode=requested
      if(motherAvatar) motherAvatar.visible=requested!=='first'
      mother.visible=requested==='first'
      if(babyLocation==='carried') setBabyLocation('carried')
      setMessage(requested==='first'?'📷 Cámara en primera persona.':requested==='third-back'?'📷 Cámara en tercera persona, detrás de mamá.':'📷 Cámara frontal: ves a mamá y al bebé de frente.')
    }
    window.addEventListener('family-life-camera-mode',onCameraModeChange)
    const onPerspectiveChange=(event:Event)=>{
      const requested=(event as CustomEvent<{perspective:'mother'|'daughter'}>).detail?.perspective
      if(requested==='daughter' && !daughterPerspective){
        activeCameraMode='first'; mother.visible=true; if(motherAvatar) motherAvatar.visible=false; if(babyLocation==='carried') setBabyLocation('carried')
        motherReturnPosition.copy(camera.position); motherReturnYaw=yaw; motherReturnPitch=pitch
        const age=calendarRef.current.daughterAge
        const eyeHeight=age===0?0.72:age<=2?0.92:age<=5?1.08:age<=12?1.28:1.5
        const spawn={x:age===0?-5.3:-4.45,z:age===0?-5.05:-4.0}
        daughterPerspective=true; sitting=null; lying=false; sleeping=false; crouching=false
        physicsPlayer?.setCrouching(false)
        teleportPlayer(spawn.x,eyeHeight,spawn.z); yaw=age===0?Math.PI:0; pitch=0
        setMessage('👧 Ahora controlas a '+babyName+'. Explora la casa desde su altura.')
      } else if(requested==='mother' && daughterPerspective){
        daughterPerspective=false
        teleportPlayer(motherReturnPosition.x,motherReturnPosition.y,motherReturnPosition.z)
        yaw=motherReturnYaw; pitch=motherReturnPitch
        setMessage('👩 Volviste a controlar a mamá.')
      }
    }
    window.addEventListener('family-life-perspective',onPerspectiveChange)
    const onTableMeal=(event:Event)=>{tableMeal.visible=Boolean((event as CustomEvent<{served:boolean}>).detail?.served)}
    const onFamilyInteraction=(event:Event)=>{
      const action=(event as CustomEvent<{action:'carry'|'milk'|'play-mom'|'play-dad'}>).detail?.action
      if(!action || !daughterPerspective){setMessage('Cambia a la perspectiva de '+babyName+' para interactuar con mamá y papá.');return}
      familyInteractionAction=action; familyInteractionUntil=performance.now()*0.001+3.8
      if(action==='play-dad') familyBrain.father='play'; else familyBrain.mother=action==='play-mom'?'play':'check-child'
      setMessage(action==='carry'?'🤱 Mamá se acerca para cargarte.':action==='milk'?'🍼 Mamá te está dando la mamadera.':action==='play-dad'?'👨 Papá viene a jugar contigo.':'💗 Mamá viene a jugar contigo.')
    }
    window.addEventListener('family-life-table-meal',onTableMeal)
    window.addEventListener('family-life-family-interaction',onFamilyInteraction)
    // Los puntos de postura quedan junto al mueble, no dentro de sus colisionadores.
    const seatSpots=[
      {label:'sillón',x:-5.3,y:1.12,z:-0.98,yaw:0},
      {label:'banco de la sala',x:-5.3,y:1.12,z:2.98,yaw:Math.PI},
      {label:'silla del comedor',x:2.2,y:1.12,z:0.02,yaw:0},
      {label:'silla del comedor',x:2.2,y:1.12,z:3.58,yaw:Math.PI},
      {label:'silla del comedor',x:-0.02,y:1.12,z:1.7,yaw:Math.PI/2},
      {label:'silla del comedor',x:4.62,y:1.12,z:1.7,yaw:-Math.PI/2}
    ]
    const onSeatToggle=()=>{
      if(lying || crouching) return
      if(sitting){
        sitting=null
        physicsPlayer?.setCrouching(false)
        teleportPlayer(standingPosition.x,standingPosition.y,standingPosition.z)
        pitch=0
        setMessage('Te levantaste. Ya puedes caminar por la casa.')
        return
      }
      const nearest=seatSpots
        .map(spot=>({...spot,distance:Math.hypot(camera.position.x-spot.x,camera.position.z-spot.z)}))
        .sort((a,b)=>a.distance-b.distance)[0]
      if(!nearest || nearest.distance>2.4){
        setMessage('Acércate a una silla o al sillón para sentarte.')
        return
      }
      standingPosition.copy(camera.position)
      physicsPlayer?.setCrouching(true)
      teleportPlayer(nearest.x,nearest.y,nearest.z)
      yaw=nearest.yaw; pitch=0; sitting=nearest.label
      setMessage(`Te sentaste en el ${nearest.label}. Pulsa Sentarse / levantarse para continuar.`)
    }
    let bathActive=false
    const onBathStart=()=>{if(bathActive)return;const distance=Math.hypot(camera.position.x-10.8,camera.position.z+3.7);if(distance>3.1){window.dispatchEvent(new Event('family-life-bath-denied'));return}bathActive=true;bathBubbles.forEach(bubble=>bubble.visible=true);window.dispatchEvent(new Event('family-life-bath-started'));window.setTimeout(()=>{bathActive=false;bathBubbles.forEach(bubble=>bubble.visible=false)},6500)}
    window.addEventListener('family-life-start-bath',onBathStart)
    const onBedToggle=()=>{
      if(sitting || crouching) return
      if(lying){
        sleeping=false
        lying=false
        physicsPlayer?.setCrouching(false)
        teleportPlayer(standingPosition.x,standingPosition.y,standingPosition.z)
        camera.rotation.z=0; pitch=0
        setMessage('Te levantaste de la cama. Ya puedes caminar.')
        return
      }
      const bedDistance=Math.hypot(camera.position.x-5.6,camera.position.z-4.9)
      if(bedDistance>3.0){
        setMessage('Acércate a la cama para acostarte.')
        return
      }
      standingPosition.copy(camera.position)
      physicsPlayer?.setCrouching(true)
      // Posición lateral junto a la cama: evita teletransportar al jugador dentro del colchón.
      teleportPlayer(3.55,1.02,4.9)
      yaw=-Math.PI/2; pitch=0.12; camera.rotation.z=0
      lying=true; sleeping=false
      setMessage('Te acostaste en la cama. Puedes dormir o levantarte.')
    }
    const onSleepToggle=()=>{
      if(!lying){
        setMessage('Primero acuéstate en la cama para poder dormir.')
        return
      }
      const startingSleep = !sleeping
      sleeping=startingSleep
      pitch=sleeping?0.32:0.12
      if (startingSleep) {
        const nextMorning = advanceToNextMorning(calendarRef.current)
        calendarRef.current = nextMorning
        setGameCalendar(nextMorning)
      }
      setMessage(sleeping?'Dormiste y amaneció. El calendario avanzó hasta las 8:00 AM.':'Despertaste. Sigues acostado; puedes levantarte.')
    }
    const onStrollerToggle=()=>{
      if(calendarRef.current.daughterAge > 0 || babyCarried){setMessage('El carrito es para la etapa de bebé.');return}
      if(!strollerPushing){
        const distance=Math.hypot(camera.position.x-babyStroller.position.x,camera.position.z-babyStroller.position.z)
        if(distance>2.8){setMessage('Acércate al carrito para empezar a empujarlo.');return}
        strollerPushing=true
        setBabyLocation('stroller')
        setMessage('Empujas el carrito de '+babyName+'. Usa el joystick para pasear por la casa.')
      }else{
        strollerPushing=false
        babyStroller.position.set(-3.55,0,-4.75)
        babyStroller.rotation.set(0,0,0)
        setBabyLocation('crib')
        setMessage('Dejaste el carrito estacionado junto a la cuna.')
      }
    }
    const onBabyToggle=()=>{
      if(strollerPushing){setMessage('Primero estaciona el carrito para cargar a '+babyName+'.');return}
      if(calendarRef.current.daughterAge > 0){
        setMessage(`${babyName} ya creció. Ahora puede caminar y jugar; ya no necesita que la cargues como bebé.`)
        return
      }
      if(!babyCarried){
        const distance=Math.hypot(camera.position.x-crib.position.x,camera.position.z-crib.position.z)
        if(distance>2.6){
          setMessage(`Acércate a la cuna de ${babyName} para cargarla.`)
          return
        }
        setBabyLocation('carried')
        setMessage(`Estás cargando a ${babyName}. La bebé está apoyada en tus brazos.`)
      } else {
        const distance=Math.hypot(camera.position.x-crib.position.x,camera.position.z-crib.position.z)
        if(distance>2.6){
          setMessage('Acércate a la cuna para dejar a la bebé en una superficie segura.')
          return
        }
        setBabyLocation('crib')
        setMessage(`Dejaste a ${babyName} en su cuna.`)
      }
    }
    const onCrouchToggle=()=>{
      if(lying || sitting) return
      crouching=!crouching
      physicsPlayer?.setCrouching(crouching)
      teleportPlayer(camera.position.x,crouching?1.08:1.62,camera.position.z)
      setMessage(crouching?'Te agachaste. Puedes acercarte a la bebé y a objetos bajos.':'Te pusiste de pie.')
    }
    const movePlayer=(delta:number)=>{
      if(sitting || lying) return
      let forward=joystickForward+(movementKeys.has('w')||movementKeys.has('arrowup')?1:0)-(movementKeys.has('s')||movementKeys.has('arrowdown')?1:0)
      let sideways=joystickSideways+(movementKeys.has('d')||movementKeys.has('arrowright')?1:0)-(movementKeys.has('a')||movementKeys.has('arrowleft')?1:0)
      const length=Math.hypot(forward,sideways)
      if(length>1){forward/=length;sideways/=length}
      const distance=2.0*delta
      physicsPlayer?.move((-Math.sin(yaw)*forward+Math.cos(yaw)*sideways)*distance,(-Math.cos(yaw)*forward-Math.sin(yaw)*sideways)*distance)
    }
    const onMove=(event:Event)=>{const d=(event as CustomEvent<{forward:number;sideways:number}>).detail;if(d){joystickForward=d.forward;joystickSideways=d.sideways}}
    const onKey=(event:KeyboardEvent)=>{
      const key=event.key.toLowerCase()
      if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(key)){movementKeys.add(key);event.preventDefault()}
    }
    const onKeyUp=(event:KeyboardEvent)=>movementKeys.delete(event.key.toLowerCase())
    const onDown=(event:PointerEvent) => {
      dragging=true; lastX=event.clientX; lastY=event.clientY; renderer.domElement.setPointerCapture(event.pointerId)
    }
    const onDrag=(event:PointerEvent) => {
      if(!dragging)return
      yaw-=(event.clientX-lastX)*0.003; pitch=THREE.MathUtils.clamp(pitch-(event.clientY-lastY)*0.003,-0.62,0.62); lastX=event.clientX; lastY=event.clientY
    }
    const onUp=()=>{dragging=false}
    window.addEventListener('family-life-move',onMove)
    window.addEventListener('family-life-toggle-seat',onSeatToggle)
    window.addEventListener('family-life-toggle-bed',onBedToggle)
    window.addEventListener('family-life-toggle-sleep',onSleepToggle)
    window.addEventListener('family-life-toggle-crouch',onCrouchToggle)
    window.addEventListener('family-life-toggle-baby',onBabyToggle)
    window.addEventListener('family-life-toggle-stroller',onStrollerToggle)
    window.addEventListener('keydown',onKey)
    window.addEventListener('keyup',onKeyUp)
    renderer.domElement.addEventListener('pointerdown',onDown)
    renderer.domElement.addEventListener('pointermove',onDrag)
    renderer.domElement.addEventListener('pointerup',onUp)
    renderer.domElement.addEventListener('pointercancel',onUp)
    void createRapierPlayer(scene,camera,{minX:-8.15,maxX:12.15,minZ:-6.15,maxZ:6.15}).then(player=>{
      if(active) {
        physicsPlayer=player
        player.setCrouching(crouching || sitting !== null || lying)
      } else player.dispose()
    }).catch(error=>console.error('Rapier initialization failed:',error))
    let active=true, frame=0
    const movementClock=new THREE.Clock()
    const animate=()=>{ if(!active)return; frame=requestAnimationFrame(animate); const delta=Math.min(movementClock.getDelta(),0.05); movePlayer(delta); const moving=Math.abs(joystickForward)+Math.abs(joystickSideways)+movementKeys.size>0; if(strollerPushing){const forwardX=-Math.sin(yaw),forwardZ=-Math.cos(yaw);babyStroller.position.set(camera.position.x+forwardX*1.28,0,camera.position.z+forwardZ*1.28);babyStroller.rotation.y=yaw; if(moving) strollerWheels.forEach(wheel=>wheel.rotation.x+=delta*2.0); babyStroller.position.y=moving?Math.abs(Math.sin(performance.now()*0.018))*0.012:0;} const t=performance.now()*0.001; if(babyLocation==='crib'){cribBaby.position.y=Math.sin(t*2.3)*0.018;cribBaby.rotation.z=Math.sin(t*1.65)*0.025;}
      if(t>=familyBrain.nextDecisionAt){
        const needs=(()=>{try{return JSON.parse(localStorage.getItem('family-life-baby-care-v1')||'{"hunger":58,"happiness":76,"energy":82,"thirst":90,"hygiene":90}') }catch{return {hunger:58,happiness:76,energy:82,thirst:90,hygiene:90}}})()
        const updated=updateFamilyBrain(familyBrain,t,{hunger:needs.hunger??58,happiness:needs.happiness??76,energy:needs.energy??82,thirst:needs.thirst??90,hygiene:needs.hygiene??90},calendarRef.current.daughterAge)
        familyBrain.mother=updated.mother; familyBrain.father=updated.father; familyBrain.line=updated.line; familyBrain.nextDecisionAt=updated.nextDecisionAt
        if(updated.line!==lastFamilyLine){lastFamilyLine=updated.line}
      }
      const childPosition=calendarRef.current.daughterAge===0?new THREE.Vector3(-4.15,0,-4.65):(daughterStageModels.find(model=>model.visible)?.position.clone()??new THREE.Vector3(-3.75,0,-4.45))
      if(familyBrain.mother==='prepare-care') familyTarget.set(-6.5,0,-5.7)
      else if(familyBrain.mother==='play') familyTarget.copy(daughterPerspective?camera.position:childPosition)
      else if(familyBrain.mother==='rest') familyTarget.set(-2.75,0,0.95)
      else familyTarget.copy(childPosition)
      mother.position.lerp(familyTarget,Math.min(1,delta*0.48))
      const motherDx=familyTarget.x-mother.position.x, motherDz=familyTarget.z-mother.position.z
      if(Math.hypot(motherDx,motherDz)>0.12) mother.rotation.y=Math.atan2(-motherDx,-motherDz)
      motherHead.rotation.y=Math.sin(t*0.7)*0.06
      const interactionActive=t<familyInteractionUntil
      motherArms.rotation.x=interactionActive && familyInteractionAction==='carry'?-0.72:familyBrain.mother==='play'||(interactionActive&&familyInteractionAction==='play-mom')?Math.sin(t*4)*0.42:familyBrain.mother==='prepare-care'||(interactionActive&&familyInteractionAction==='milk')?Math.sin(t*3)*0.22:0
      dadArms.rotation.x=familyBrain.father==='play'||(interactionActive&&familyInteractionAction==='play-dad')?Math.sin(t*3.5)*0.3:familyBrain.father==='check-child'?Math.sin(t*1.8)*0.08:0
      if(interactionActive && daughterPerspective && familyInteractionAction==='carry') camera.position.y=THREE.MathUtils.lerp(camera.position.y,1.28,delta*1.7)
      else if(daughterPerspective){const age=calendarRef.current.daughterAge;const targetHeight=age===0?0.72:age<=2?0.92:age<=5?1.08:age<=12?1.28:1.5;camera.position.y=THREE.MathUtils.lerp(camera.position.y,targetHeight,delta*1.4)}
      if(t>=familyInteractionUntil) familyInteractionAction=null
      if(bathActive)bathBubbles.forEach((bubble,index)=>{bubble.position.y=0.66+Math.floor(index/3)*0.09+Math.sin(t*3+index)*0.12}); houseDoors.forEach(door=>{const dx=camera.position.x-door.x,dz=camera.position.z-door.z;const near=Math.hypot(dx,dz)<1.9;const side=door.axis==='z'?(dx>=0?1:-1):(dz<=0?1:-1);const target=near?side*Math.PI/2:0;door.hinge.rotation.y=THREE.MathUtils.lerp(door.hinge.rotation.y,target,0.09)}); camera.rotation.y=yaw; camera.rotation.x=pitch; if(motherAvatar && activeCameraMode!=='first' && !daughterPerspective){motherAvatar.position.set(camera.position.x,0,camera.position.z);motherAvatar.rotation.y=yaw;motherAvatar.position.y=moving?Math.abs(Math.sin(t*9))*0.025:0;} dad.position.x=3.9; dad.position.z=-1.1; dadHead.rotation.y=Math.sin(t*0.5)*0.08; hair.rotation.y=dadHead.rotation.y; dadBody.rotation.y=Math.sin(t*0.4)*0.025; grandmaHead.rotation.y=Math.sin(t*0.38)*0.07; grandmaSmile.scale.x=1.4+Math.sin(t*0.7)*0.08; dogTail.rotation.y=Math.sin(t*7)*0.55; dogHead.rotation.y=Math.sin(t*1.1)*0.08; catTail.rotation.y=Math.sin(t*3.8)*0.32; catHead.rotation.y=Math.sin(t*0.8)*0.06; updateDaughterAppearance(calendarRef.current.daughterAge); if(daughterPerspective){daughterStageModels.forEach(model=>model.visible=false); cribBaby.visible=calendarRef.current.daughterAge<=0 && babyLocation==='crib'; babyStroller.visible=false;} daughterAnimationRigs.forEach((rig,index)=>{if(!rig.model.visible || daughterPerspective)return;const stage=rig.stage;const elapsed=Math.max(0,t-daughterActionStarted);const toddler=stage===1;const child=stage===2;const pace=daughterAction==='run'?(toddler?7.2:child?9.2:10.2):daughterAction==='walk'?(toddler?4.0:child?5.2:5.8):daughterAction==='play'?(toddler?5.6:child?6.8:5.2):2.2;const stride=daughterAction==='run'?(toddler?0.48:child?0.72:0.62):daughterAction==='walk'?(toddler?0.28:child?0.43:0.34):daughterAction==='play'?0.38:0;const wave=Math.sin(elapsed*pace+index*0.35);const sit=daughterAction==='sit'?1:0;const sleep=daughterAction==='sleep'?1:0;const play=daughterAction==='play'?1:0;const moving=daughterAction==='walk'||daughterAction==='run'||daughterAction==='play';rig.legs.forEach((leg,side)=>{const sign=side===0?1:-1;leg.rotation.x=moving?wave*stride*sign:0;leg.rotation.z=sit?(side===0?0.55:-0.55):sleep?0:0});rig.arms.forEach((arm,side)=>{const sign=side===0?1:-1;arm.rotation.x=moving?-wave*stride*0.55*sign:0;arm.rotation.z=(side===0?1:-1)*(sit?0.78:play?0.95: sleep?0.12:0.08)});rig.model.rotation.z=sleep?-Math.PI/2:sit?(toddler?-0.12:child?-0.16:-0.1):0;rig.model.position.y=sleep?0.55+Math.sin(elapsed*1.5)*0.008:sit?0.02:(moving?Math.abs(Math.sin(elapsed*pace*2))*((toddler?0.035:child?0.055:0.045)+play*0.035):Math.sin(t*2.1+index)*0.008);if(moving){const radius=toddler?0.34:child?0.52:0.44;const travel=elapsed*(daughterAction==='run'?(toddler?0.42:0.62):daughterAction==='walk'?(toddler?0.22:0.32):0.25);rig.model.position.x=rig.baseX+Math.sin(travel)*radius;rig.model.position.z=rig.baseZ+Math.cos(travel*0.7)*radius*0.45;rig.model.rotation.y=Math.cos(travel)*0.5}else if(sleep){rig.model.position.x=-2.75;rig.model.position.z=-5.55;rig.model.rotation.y=0}else{rig.model.position.x=rig.baseX;rig.model.position.z=rig.baseZ;rig.model.rotation.y=0}}); /* La bebé permanece quieta; solo cambia de lugar mediante acciones explícitas. */ eatingProp.visible=eatingRef.current; if(eatingRef.current){eatingProp.position.y=-0.32+Math.abs(Math.sin(t*8))*0.075;eatingProp.rotation.z=Math.sin(t*8)*0.18;eatingProp.scale.setScalar(0.92+Math.abs(Math.sin(t*8))*0.12)}else{eatingProp.position.set(0.3,-0.32,-0.72);eatingProp.rotation.set(0,0,0);eatingProp.scale.setScalar(1)}  kitchenPot.rotation.y=kitchenActionRef.current==='meal'?Math.sin(t*5)*0.06:0; steamPuffs.forEach((puff,i)=>{puff.visible=kitchenActionRef.current==='meal';puff.position.y=0.34+((t*0.5+i*0.3)%0.5);puff.scale.setScalar(0.6+Math.sin(t*4+i)*0.15)}); kitchenBottle.rotation.z=kitchenActionRef.current==='bottle'?Math.sin(t*4)*0.08:0; petDog.position.x=-7.0+Math.sin(t*0.22)*0.34; petCat.position.x=-7.75+Math.sin(t*0.16+1.4)*0.22; petCat.position.z=3.05+Math.cos(t*0.2)*0.18; if(activeCameraMode==='first' || daughterPerspective){viewCamera.position.copy(camera.position);viewCamera.quaternion.copy(camera.quaternion)}else{const forward=new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw));viewCamera.position.copy(camera.position).addScaledVector(forward,activeCameraMode==='third-back'?-3.15:3.15);viewCamera.position.y=camera.position.y+0.95;viewCamera.lookAt(camera.position.x,1.02,camera.position.z);} renderer.render(scene,viewCamera) }
    animate()

    return () => {
      active=false; cancelAnimationFrame(frame); observer.disconnect()
      physicsPlayer?.dispose(); physicsPlayer=null
      window.removeEventListener('family-life-camera-mode',onCameraModeChange); window.removeEventListener('family-life-perspective',onPerspectiveChange); window.removeEventListener('family-life-table-meal',onTableMeal); window.removeEventListener('family-life-family-interaction',onFamilyInteraction); window.removeEventListener('family-life-start-bath',onBathStart)
      window.removeEventListener('family-life-move',onMove); window.removeEventListener('family-life-toggle-seat',onSeatToggle); window.removeEventListener('family-life-toggle-bed',onBedToggle); window.removeEventListener('family-life-toggle-sleep',onSleepToggle); window.removeEventListener('family-life-toggle-crouch',onCrouchToggle); window.removeEventListener('family-life-toggle-baby',onBabyToggle); window.removeEventListener('family-life-toggle-stroller',onStrollerToggle); window.removeEventListener('family-life-daughter-action',onDaughterAction); window.removeEventListener('keydown',onKey); window.removeEventListener('keyup',onKeyUp)
      window.removeEventListener('family-life-shopping-bag',onBagChange); window.removeEventListener('family-life-home-pantry-update',onPantryUpdate)
      window.removeEventListener('family-life-pet-pat',petMessage); soundEvents.forEach(name=>window.removeEventListener(name,onHomeSound))
      renderer.domElement.removeEventListener('pointerdown',onDown); renderer.domElement.removeEventListener('pointermove',onDrag); renderer.domElement.removeEventListener('pointerup',onUp); renderer.domElement.removeEventListener('pointercancel',onUp)
      scene.traverse(object=>{ if(object instanceof THREE.Mesh){object.geometry.dispose(); const mats=Array.isArray(object.material)?object.material:[object.material]; mats.forEach(m=>m.dispose())} })
      renderer.dispose(); renderer.domElement.remove()
    }
  }, [])

  const celebrateDaughterBirthday = () => {
    const age = gameCalendar.pendingBirthdayAge
    if (age === null) return
    const celebrated = { ...calendarRef.current, pendingBirthdayAge: null }
    calendarRef.current = celebrated
    setGameCalendar(celebrated)
    saveGameCalendar(celebrated)
    setMessage(`🎉 ¡Feliz cumpleaños, ${babyName}! Ahora tiene ${age} ${age === 1 ? 'año' : 'años'}. La familia está de celebración.`)
    playHomeSound(760)
  }

  return (
    <main className="hospital-game home-game">
      <div className="hospital-view" ref={mountRef} />
      <header className="game-hud">
        <button className="hud-back" onClick={onBackToHospital}>← Hospital</button>
        <div><strong>MI CASA</strong><span>Un hogar para crecer juntos</span></div>
        <button className="hud-back" onClick={onGoMarket}>🛒 Supermercado</button>
      </header>
      <div className="game-message">{message}</div>
      <button className="hud-back" style={{position:'absolute',top:76,right:12,zIndex:25}} onClick={togglePerspective}>{playerPerspective==='mother'?'👧 Jugar como '+babyName:'👩 Volver a mamá'}</button>
      {playerPerspective==='mother' && <button className="hud-back" style={{position:'absolute',top:122,right:12,zIndex:25}} onClick={toggleCameraMode}>{cameraMode==='first'?'🎥 Tercera persona':cameraMode==='third-back'?'↪ Cámara frontal':'👁 Primera persona'}</button>}
      <section className="home-calendar-panel" style={{position:'absolute',top:76,left:12,zIndex:20,padding:'8px 10px',borderRadius:10,background:'rgba(20,29,38,0.82)',color:'#fff',fontSize:12,lineHeight:1.45,maxWidth:230}}>
        <strong>📅 {formatGameDate(gameCalendar)}</strong>
        <div>🕒 {formatGameTime(gameCalendar.minuteOfDay)}</div>
        <div>👧 {babyName} · {gameCalendar.daughterAge} {gameCalendar.daughterAge === 1 ? 'año' : 'años'} · {getDaughterAgeStage(gameCalendar.daughterAge)}</div>
        {gameCalendar.pendingBirthdayAge !== null && <button onClick={celebrateDaughterBirthday} style={{marginTop:6,width:'100%'}}>🎂 Celebrar cumpleaños</button>}
      </section>
      <div className="home-crosshair" aria-hidden="true"><span /></div>
      <div className="home-room-label">SALA · COCINA · COMEDOR · DORMITORIOS · 👶 {babyName}</div>
      <div className={`home-stock portrait-panel ${mobilePanel==='inventory'?'portrait-panel-open':''}`}>
        <header className="portrait-panel-title"><strong>🛍️ COMPRAS Y CASA</strong><button onClick={()=>setMobilePanel(null)}>Cerrar</button></header>
        <span>🛍️ Bolsa: <b>{bagCount}</b></span>
        <span>🥫 Despensa: <b>{pantryCount}</b></span>
        <button onClick={unloadGroceries} disabled={!bagCount}>Guardar compras</button>
        <button onClick={onGoMarket}>Ir al supermercado</button><button onClick={onGoDistrict}>🏬 Centro comercial</button>
        <button onClick={() => setPantryOpen(value => !value)}>Ver despensa</button>
        <button onClick={() => setSoundEnabled(value=>!value)}>{soundEnabled?'🔊 Sonidos ON':'🔇 Sonidos OFF'}</button>
      </div>
      {pantryOpen && <section className="home-pantry"><header><strong>DESPENSA FAMILIAR</strong><button onClick={() => setPantryOpen(false)}>×</button></header>{HOUSEHOLD_CATALOG.filter(item=>item.category==='food'&&(household.inventory[item.id]??0)>0).map(item=><div key={item.id}><span>{item.name}</span><b>x{household.inventory[item.id]}</b></div>)}{pantryCount===0&&<p>La despensa está vacía. Lleva compras desde la tienda para guardarlas aquí.</p>}</section>}
      <div className="movement-joystick" ref={joystickRef} aria-label="Joystick de movimiento" onPointerDown={event=>{joystickPointer.current=event.pointerId;event.currentTarget.setPointerCapture(event.pointerId);updateJoystick(event)}} onPointerMove={updateJoystick} onPointerUp={endJoystick} onPointerCancel={endJoystick}>
        <div className="joystick-thumb" style={{transform:`translate(calc(-50% + ${stick.x}px), calc(-50% + ${stick.y}px))`}} />
      </div>
      <div className="home-hint">Desliza la pantalla para mirar · Joystick para caminar</div>
      <section className={`family-care-panel portrait-panel ${mobilePanel==='family'?'portrait-panel-open':''}`}>
        <header className="portrait-panel-title"><strong>🐾 FAMILIA Y MASCOTAS</strong><button onClick={()=>setMobilePanel(null)}>Cerrar</button></header>
        <header><strong>🐾 FAMILIA Y MASCOTAS</strong><button onClick={()=>setFamilyPanel(v=>!v)}>{familyPanel?"Ocultar":"Mostrar"}</button></header>
        {familyPanel && <>
          <div className="family-care-row"><span>🐶 Perrito · ánimo</span><b>{petCare.dogMood}%</b></div>
          <div className="family-care-meter"><i style={{width:petCare.dogMood+"%"}}/></div>
          <div className="family-care-row"><span>🐱 Gatita · ánimo</span><b>{petCare.catMood}%</b></div>
          <div className="family-care-meter"><i style={{width:petCare.catMood+"%"}}/></div>
          <div className="family-care-row"><span>🥣 Croquetas</span><b>{petCare.food}</b></div>
          <div className="family-care-actions"><button onClick={feedPets}>🥣 Dar comida</button><button onClick={petDogAction}>🐶 Acariciar perro</button><button onClick={petCatAction}>🐱 Acariciar gato</button><button onClick={grandmaVisit}>👵 Hablar con abuelita</button></div>
          <small>Las mascotas pasean suavemente por la sala. Tus cuidados y visitas se guardan en esta tablet.</small>
        </>}
      </section>
            <nav className="portrait-dock" aria-label="Controles de casa">
        <button onClick={()=>setMobilePanel(v=>v==='inventory'?null:'inventory')}>🛍️ Casa</button>
        <button onClick={()=>setMobilePanel(v=>v==='baby'?null:'baby')}>👶 Bebé</button>
        <button onClick={()=>setMobilePanel(v=>v==='kitchen'?null:'kitchen')}>🍲 Cocina</button>
        <button onClick={()=>setMobilePanel(v=>v==='family'?null:'family')}>🐾 Familia</button>
        <button onClick={()=>setMobilePanel(v=>v==='posture'?null:'posture')}>🎮 Acciones</button>
        <button onClick={()=>setMobilePanel(v=>v==='work'?null:'work')}>💼 Trabajo</button>
      </nav>      <section className={`home-eating portrait-panel ${mobilePanel==='eat'?'portrait-panel-open':''}`}>
        <header className="portrait-panel-title"><strong>🍽️ COMER</strong><button onClick={()=>setMobilePanel(null)}>Cerrar</button></header>
        <select value={foodChoice} onChange={event=>setFoodChoice(event.target.value)}><option value="">Elige alimento</option>{availableFoods.map(item=><option key={item.id} value={item.id}>{item.name} · x{household.inventory[item.id]}</option>)}</select><button onClick={eatFood} disabled={isEating||!availableFoods.some(item=>item.id===foodChoice)}>{isEating ? "Comiendo…" : "Comer"}</button>
      </section>
      <section className={`mom-work-panel portrait-panel ${mobilePanel==='work'?'portrait-panel-open':''}`}>
        <header className="portrait-panel-title"><strong>💼 TRABAJO DE MAMÁ</strong><button onClick={()=>setMobilePanel(null)}>Cerrar</button></header>
        <p>Elige un empleo para mamá. Cada turno dura 3 horas dentro del juego.</p>
        <label>Empleo
          <select value={momJob} onChange={event=>setMomJob(event.target.value as MomJob)} disabled={workMinutesRemaining>0}>
            {Object.entries(momJobs).map(([id,job])=><option key={id} value={id}>{job.name} · ${job.salary.toLocaleString('es-CL')} por turno</option>)}
          </select>
        </label>
        <strong>💰 Dinero familiar: ${household.money.toLocaleString('es-CL')}</strong>
        {workMinutesRemaining>0 ? <><div className="mom-work-progress"><i style={{width:`${Math.max(0,100-workMinutesRemaining/180*100)}%`}}/></div><small>Turno en curso · quedan {Math.ceil(workMinutesRemaining)} minutos de juego.</small></> : <button onClick={()=>{setWorkMinutesRemaining(180);workPaidRef.current=false;setMessage('💼 Mamá comenzó su turno de trabajo. ¡Ánimo!')}}>▶ Comenzar turno de trabajo</button>}
        <small>El sueldo se deposita automáticamente al terminar el turno y se guarda en el dinero familiar, que también se usa en el supermercado.</small>
      </section>
      <section className={`baby-care-panel portrait-panel ${mobilePanel==='baby'?'portrait-panel-open':''}`}>
        <header className="portrait-panel-title"><strong>👶 CUIDADOS DE {babyName.toUpperCase()}</strong><button onClick={()=>setMobilePanel(null)}>Cerrar</button></header>
        <div className="baby-stat"><span>🍼 Hambre</span><b>{babyCare.hunger}%</b><i><em style={{width:babyCare.hunger+'%'}}/></i></div>
        <div className="baby-stat"><span>💗 Felicidad</span><b>{babyCare.happiness}%</b><i><em style={{width:babyCare.happiness+'%'}}/></i></div>
        <div className="baby-stat"><span>🌙 Energía</span><b>{babyCare.energy}%</b><i><em style={{width:babyCare.energy+'%'}}/></i></div>
        <div className="baby-stat"><span>💧 Sed</span><b>{babyCare.thirst}%</b><i><em style={{width:babyCare.thirst+'%'}}/></i></div>
        <div className="baby-stat"><span>🧼 Higiene</span><b>{babyCare.hygiene}%</b><i><em style={{width:babyCare.hygiene+'%'}}/></i></div>
        <div className="baby-action-grid">
          <button onClick={feedBaby} disabled={!babyCare.preparedBottle}>🍼 Dar mamadera {babyCare.preparedBottle?'(lista)':''}</button>
          <button onClick={sootheBaby}>💗 Calmar y hablar</button>
          <button onClick={playWithBaby}>🧸 Jugar un rato</button>
          <button onClick={settleBabyToSleep}>🌙 Ayudar a dormir</button>
          <button onClick={giveWater}>💧 Dar agua</button>
          <button onClick={batheDaughter} disabled={bathing}>{bathing?'🫧 Bañando…':'🛁 Bañar en la bañera'}</button>
          <button onClick={restDaughter}>😴 Descansar</button>
          <button onClick={()=>window.dispatchEvent(new Event('family-life-toggle-baby'))} disabled={gameCalendar.daughterAge>0}>🤱 Cargar / dejar bebé</button>
        </div>
        {playerPerspective==='daughter' && <><header className="portrait-panel-title"><strong>👨‍👩‍👧 FAMILIA CONTIGO</strong></header><div className="baby-action-grid"><button onClick={()=>requestFamilyInteraction('carry')}>🤱 Pedir a mamá que te cargue</button><button onClick={()=>{requestFamilyInteraction('milk');feedBaby()}} disabled={!babyCare.preparedBottle}>🍼 Pedir leche a mamá</button><button onClick={()=>{requestFamilyInteraction('play-mom');playWithBaby()}}>🧸 Jugar con mamá</button><button onClick={()=>{requestFamilyInteraction('play-dad');playWithBaby()}}>⚽ Jugar con papá</button></div></>}
        <small>Las cinco necesidades disminuyen gradualmente y se guardan en esta tablet. Las acciones de cuidado las recuperan.</small>
        {gameCalendar.daughterAge>0 && <>
          <header className="portrait-panel-title"><strong>👧 ACCIONES DE {babyName.toUpperCase()}</strong></header>
          <div className="baby-action-grid">
            <button onClick={()=>window.dispatchEvent(new CustomEvent('family-life-daughter-action',{detail:{action:'walk'}}))}>🚶 Caminar</button>
            <button onClick={()=>window.dispatchEvent(new CustomEvent('family-life-daughter-action',{detail:{action:'run'}}))}>🏃 Correr</button>
            <button onClick={()=>window.dispatchEvent(new CustomEvent('family-life-daughter-action',{detail:{action:'sit'}}))}>🪑 Sentarse</button>
            <button onClick={()=>window.dispatchEvent(new CustomEvent('family-life-daughter-action',{detail:{action:'play'}}))}>🧸 Jugar</button>
            <button onClick={()=>window.dispatchEvent(new CustomEvent('family-life-daughter-action',{detail:{action:'sleep'}}))}>🌙 Dormir</button>
            <button onClick={()=>window.dispatchEvent(new CustomEvent('family-life-daughter-action',{detail:{action:'idle'}}))}>✨ Volver a estar de pie</button>
          </div>
          <small>Los movimientos se adaptan a su etapa de crecimiento.</small>
        </>}
      </section>
      <section className={`kitchen-panel portrait-panel ${mobilePanel==='kitchen'?'portrait-panel-open':''}`}>
        <header className="portrait-panel-title"><strong>🍲 COCINA FAMILIAR</strong><button onClick={()=>setMobilePanel(null)}>Cerrar</button></header>
        <div className="kitchen-worktop"><span>🥣</span><span>🫕</span><span>🍼</span></div>
        {kitchenAction!=='idle'&&<div className="kitchen-progress"><div className="kitchen-progress-fill"/><b>{kitchenAction==='bottle'?'Preparando mamadera…':'Cocinando comida…'}</b></div>}
        <div className="kitchen-recipe"><strong>🍼 Leche para {babyName}</strong><small>Necesitas leche en la despensa y una mamadera comprada.</small><button onClick={()=>startKitchenAction('bottle')} disabled={kitchenAction!=='idle'||babyCare.preparedBottle}>Preparar mamadera</button></div>
        <div className="kitchen-recipe"><strong>🍲 Preparar comida</strong><select value={mealChoice} onChange={e=>setMealChoice(e.target.value as 'chickenRice'|'vegetableSoup')}><option value="chickenRice">Pollo con arroz</option><option value="vegetableSoup">Sopa de verduras</option></select><small>{mealChoice==='chickenRice'?'Requiere pollo, arroz y una olla.':'Requiere papas, zanahorias y una olla.'}</small><button onClick={()=>startKitchenAction('meal')} disabled={kitchenAction!=='idle'}>Cocinar</button><small>Porciones listas: {babyCare.mealsPrepared} · En mesa: {tableMealServed?'Sí':'No'}</small><button onClick={serveMeal} disabled={babyCare.mealsPrepared<1||tableMealServed}>🍽️ Poner comida en la mesa</button><button onClick={eatTableMeal} disabled={!tableMealServed}>😋 Comer</button></div>
        <small className="kitchen-note">Las animaciones y sonidos se reproducen mientras preparas cada receta.</small>
      </section>
      <div className={`home-posture-actions portrait-panel ${mobilePanel==='posture'?'portrait-panel-open':''}`}>
        <header className="portrait-panel-title"><strong>🎮 ACCIONES</strong><button onClick={()=>setMobilePanel(null)}>Cerrar</button></header>
        <button className="hud-back" onClick={() => window.dispatchEvent(new Event('family-life-toggle-seat'))}>🪑 Sentarse / levantarse</button>
        <button className="hud-back" onClick={() => window.dispatchEvent(new Event('family-life-toggle-bed'))}>🛏️ Acostarse / levantarse</button>
        <button className="hud-back" onClick={() => window.dispatchEvent(new Event('family-life-toggle-sleep'))}>🌙 Dormir / despertar</button>
        <button className="hud-back" onClick={() => window.dispatchEvent(new Event('family-life-toggle-crouch'))}>↘️ Agacharse / ponerse de pie</button>
        <button className="hud-back" onClick={() => window.dispatchEvent(new Event('family-life-toggle-baby'))}>👶 Cargar / dejar bebé</button>
        <button className="hud-back" onClick={() => window.dispatchEvent(new Event('family-life-toggle-stroller'))}>🛒 Empujar / estacionar carrito</button>
        <button className="hud-back" onClick={() => window.dispatchEvent(new Event('family-life-pet-pat'))}>🐾 Acariciar mascotas</button>
      </div>
    </main>
  )
}
 + salary.toLocaleString('es-CL') + ' por su trabajo.')
          playHomeSound(760)
        }
        return next
      })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [workMinutesRemaining > 0, momJob])
  const [kitchenAction, setKitchenAction] = useState<'idle'|'bottle'|'meal'>('idle')
  const [mealChoice, setMealChoice] = useState<'chickenRice'|'vegetableSoup'>('chickenRice')
  const kitchenLock = useRef(false)
  const kitchenActionRef = useRef<'idle'|'bottle'|'meal'>('idle')
  useEffect(() => { const timer=window.setInterval(()=>setBabyCare(v=>({...v,hunger:Math.max(0,v.hunger-1),happiness:Math.max(0,v.happiness-1),energy:Math.max(0,v.energy-1),thirst:Math.max(0,v.thirst-1),hygiene:Math.max(0,v.hygiene-1)})),120000); return ()=>window.clearInterval(timer) }, [])

  const soundEnabledRef = useRef(true)
  useEffect(() => { soundEnabledRef.current = soundEnabled }, [soundEnabled])
  const appleEatingAudioRef = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    return () => {
      const audio = appleEatingAudioRef.current
      if (audio) {
        audio.pause()
        audio.currentTime = 0
        appleEatingAudioRef.current = null
      }
    }
  }, [])
  useEffect(() => { localStorage.setItem('family-life-pet-care-v1', JSON.stringify(petCare)) }, [petCare])
  useEffect(() => { localStorage.setItem('family-life-baby-care-v1', JSON.stringify(babyCare)) }, [babyCare])
  useEffect(() => { localStorage.removeItem('family-life-house-layout-v1'); localStorage.removeItem('family-life-house-additions-v1') }, [])
  const babySound = (kind:'coo'|'giggle'|'cry'|'feed'|'lullaby') => {
    if (!soundEnabledRef.current) return
    const notes:Record<string,number[]> = {coo:[540,680],giggle:[720,880,760],cry:[430,390,450],feed:[520,650],lullaby:[440,392,349]}
    ;(notes[kind] ?? [520]).forEach((frequency,index)=>window.setTimeout(()=>playHomeSound(frequency),index*115))
  }
  const sootheBaby = () => { setBabyCare(v=>({...v,happiness:Math.min(100,v.happiness+14),energy:Math.max(0,v.energy-2)})); setMessage(`Le hablas suavemente a ${babyName}. ¡Se siente acompañada!`); babySound('coo') }
  const playWithBaby = () => { setBabyCare(v=>({...v,happiness:Math.min(100,v.happiness+18),energy:Math.max(0,v.energy-7)})); setMessage(`Juegas un ratito con ${babyName}. ¡Qué alegría!`); babySound('giggle') }
  const settleBabyToSleep = () => { setBabyCare(v=>({...v,energy:Math.min(100,v.energy+28),happiness:Math.min(100,v.happiness+3)})); setMessage(`Acompañas a ${babyName} mientras descansa.`); babySound('lullaby') }
  const giveWater = () => { setBabyCare(v=>({...v,thirst:Math.min(100,v.thirst+30),happiness:Math.min(100,v.happiness+3)})); setMessage(`💧 ${babyName} tomó agua y ahora tiene menos sed.`); playHomeSound(620) }
  const batheDaughter = () => { if(bathing)return; setMessage('🛁 Acércate a la bañera para comenzar el baño de '+babyName+'.'); window.dispatchEvent(new Event('family-life-start-bath')) }
  useEffect(()=>{const started=()=>{setBathing(true);setMessage(`🛁 Preparando el baño de ${babyName}…`);playHomeSound(580);window.setTimeout(()=>{setBabyCare(v=>({...v,hygiene:100,happiness:Math.min(100,v.happiness+8),energy:Math.max(0,v.energy-3)}));setBathing(false);setMessage(`🫧 ¡Baño terminado! ${babyName} quedó limpia y cómoda.`);playHomeSound(720)},6500)};const denied=()=>setMessage('Acércate a la bañera del baño para poder bañar a '+babyName+'.');window.addEventListener('family-life-bath-started',started);window.addEventListener('family-life-bath-denied',denied);return()=>{window.removeEventListener('family-life-bath-started',started);window.removeEventListener('family-life-bath-denied',denied)}},[babyName,bathing])
  const restDaughter = () => { setBabyCare(v=>({...v,energy:Math.min(100,v.energy+35)})); setMessage(`🌙 ${babyName} descansó un rato y recuperó energía.`); babySound('lullaby') }
  const startKitchenAction = (kind:'bottle'|'meal') => {
    if(kitchenLock.current) return
    if(kind==='bottle'){
      if(!household.owned.includes('bottle')){setMessage('Necesitas comprar una mamadera en el supermercado.');return}
      if((household.inventory.milk??0)<1){setMessage('No queda leche en la despensa. Compra leche para preparar la mamadera.');return}
      setHousehold(v=>({...v,inventory:{...v.inventory,milk:Math.max(0,(v.inventory.milk??0)-1)}}))
      setMessage('🍼 Preparando la mamadera…')
    } else {
      if(!household.owned.includes('pot')){setMessage('Necesitas una olla para preparar esta comida.');return}
      const ingredients=mealChoice==='chickenRice'?['chicken','rice']:['potato','carrot']
      if(ingredients.some(id=>(household.inventory[id]??0)<1)){setMessage('Faltan ingredientes en la despensa para esa receta.');return}
      setHousehold(v=>({...v,inventory:{...v.inventory,...Object.fromEntries(ingredients.map(id=>[id,Math.max(0,(v.inventory[id]??0)-1)]))}}))
      setMessage('🍲 Preparando comida…')
    }
    kitchenLock.current=true
    setKitchenAction(kind)
    kitchenActionRef.current=kind
    babySound(kind==='bottle'?'coo':'feed')
    window.setTimeout(()=>{
      kitchenLock.current=false
      setKitchenAction('idle')
      kitchenActionRef.current='idle'
      if(kind==='bottle'){
        setBabyCare(v=>({...v,preparedBottle:true}))
        setMessage('🍼 ¡Mamadera lista! Ya puedes alimentar a '+babyName+'.')
        playHomeSound(720)
      } else {
        setBabyCare(v=>({...v,mealsPrepared:v.mealsPrepared+1}))
        setMessage('🍲 ¡Comida preparada! Quedó una porción lista para servir.')
        playHomeSound(610)
      }
    },2600)
  }
  const feedBaby = () => {
    if(!babyCare.preparedBottle){setMessage('Primero prepara una mamadera en la cocina.');babySound('cry');return}
    setBabyCare(v=>({...v,preparedBottle:false,hunger:Math.min(100,v.hunger+35),happiness:Math.min(100,v.happiness+8)}))
    setMessage(`🍼 ${babyName} tomó su mamadera. ¡Ahora está más tranquila!`)
    babySound('feed')
  }
  const serveMeal = () => {
    if(tableMealServed){setMessage('Ya hay una porción servida en la mesa. Pulsa «Comer» para consumirla.');return}
    if(babyCare.mealsPrepared<1){setMessage('Primero prepara una comida en la cocina.');return}
    setTableMealServed(true)
    setMessage('🍽️ Colocaste la comida en la mesa. ¡Ya pueden comer!')
    playHomeSound(640)
  }
  const eatTableMeal = () => {
    if(!tableMealServed){setMessage('Primero sirve una comida en la mesa.');return}
    setTableMealServed(false)
    setBabyCare(v=>({...v,mealsPrepared:Math.max(0,v.mealsPrepared-1),hunger:Math.min(100,v.hunger+24),happiness:Math.min(100,v.happiness+8)}))
    setMessage('😋 ¡Comida terminada! La familia disfrutó su plato.')
    playHomeSound(720)
  }
  useEffect(()=>{window.dispatchEvent(new CustomEvent('family-life-table-meal',{detail:{served:tableMealServed}}))},[tableMealServed])
  const requestFamilyInteraction = (action:'carry'|'milk'|'play-mom'|'play-dad') => window.dispatchEvent(new CustomEvent('family-life-family-interaction',{detail:{action}}))
  const toggleCameraMode = () => {
    const next = cameraMode === 'first' ? 'third-back' : cameraMode === 'third-back' ? 'third-front' : 'first'
    setCameraMode(next)
    window.dispatchEvent(new CustomEvent('family-life-camera-mode', { detail: { mode: next } }))
  }

  const togglePerspective = () => {
    const next = playerPerspective === 'mother' ? 'daughter' : 'mother'
    setPlayerPerspective(next)
    if(next==='daughter'){setCameraMode('first');window.dispatchEvent(new CustomEvent('family-life-camera-mode',{detail:{mode:'first'}}))}
    window.dispatchEvent(new CustomEvent('family-life-perspective',{detail:{perspective:next}}))
  }

  const feedPets = () => { if (petCare.food <= 0) { setMessage('Se acabaron las croquetas. Recuerda comprar más.'); return } setPetCare(v=>({...v,food:v.food-1,dogMood:Math.min(100,v.dogMood+12),catMood:Math.min(100,v.catMood+12)})); setMessage('🐶🐱 ¡Las mascotas comieron! Su ánimo mejoró.'); playHomeSound(680) }
  const petDogAction = () => { setPetCare(v=>({...v,dogMood:Math.min(100,v.dogMood+10)})); window.dispatchEvent(new Event('family-life-pet-pat')); setMessage('Acariciaste al perrito. ¡Está muy contento!') }
  const petCatAction = () => { setPetCare(v=>({...v,catMood:Math.min(100,v.catMood+10)})); setMessage('🐱 La gatita ronronea cuando la acaricias.'); playHomeSound(760) }
  const grandmaVisit = () => { setPetCare(v=>({...v,grandmaVisits:v.grandmaVisits+1})); const lines=['👵 Abuelita: ¡Qué alegría verlos! ¿Cómo está mi nietecita?','👵 Abuelita: Preparé algo rico para cuando tengan hambre.','👵 Abuelita: ¡Las mascotas están preciosas! Hay que cuidarlas mucho.']; setMessage(lines[petCare.grandmaVisits%3]); playHomeSound(510) }
  const bagCount = Object.values(household.shoppingBag ?? {}).reduce((sum, value) => sum + value, 0)
  const pantryCount = Object.values(household.inventory ?? {}).reduce((sum, value) => sum + value, 0)
  const availableFoods = HOUSEHOLD_CATALOG.filter(item => item.category === 'food' && (household.inventory[item.id] ?? 0) > 0)
  const playHomeSound = (frequency = 520) => {
    if (!soundEnabledRef.current || typeof window === 'undefined') return
    try {
      const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!AudioContextClass) return
      const context = new AudioContextClass()
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      oscillator.type = 'sine'; oscillator.frequency.value = frequency
      gain.gain.setValueAtTime(0.0001, context.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.08, context.currentTime + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.16)
      oscillator.connect(gain); gain.connect(context.destination)
      oscillator.start(); oscillator.stop(context.currentTime + 0.17)
      oscillator.onended = () => void context.close()
    } catch { /* Audio is optional when the browser blocks playback. */ }
  }
  const [isEating, setIsEating] = useState(false)
  const eatingRef = useRef(false)
  const eatFood = () => {
    if(eatingRef.current) return
    const selectedFood = foodChoice
    const quantity = household.inventory[selectedFood] ?? 0
    if(quantity <= 0) { setMessage('No queda ese alimento en la despensa.'); return }

    eatingRef.current = true
    setIsEating(true)
    setMessage(selectedFood === 'apple' ? '🍎 ¡Ñam! Comiendo manzana…' : 'Preparando un bocado…')

    const isApple = selectedFood === 'apple'
    let appleAudio: HTMLAudioElement | null = null
    if (isApple && soundEnabledRef.current) {
      try {
        appleAudio = new Audio('/audio/ElevenLabs_audio_sandbox_2026-12-10T23_40_10.wav')
        appleAudio.loop = true
        appleAudio.volume = 0.72
        appleAudio.playbackRate = 1.15
        appleEatingAudioRef.current = appleAudio
        void appleAudio.play().catch(() => {
          // El navegador puede bloquear el audio; la comida sigue funcionando.
        })
      } catch {
        appleAudio = null
      }
    } else {
      playHomeSound(560)
    }

    const eatingDuration = isApple ? 3200 : 1450
    window.setTimeout(() => {
      if (appleAudio) {
        appleAudio.pause()
        appleAudio.currentTime = 0
        if (appleEatingAudioRef.current === appleAudio) appleEatingAudioRef.current = null
      }
      setHousehold(current => ({
        ...current,
        inventory: {
          ...current.inventory,
          [selectedFood]: Math.max(0, (current.inventory[selectedFood] ?? 0) - 1)
        }
      }))
      const food = HOUSEHOLD_CATALOG.find(item => item.id === selectedFood)
      setMessage(`¡Ñam! Has comido ${food?.name.toLowerCase() ?? 'un alimento'}.`)
      if (!isApple) playHomeSound(720)
      window.dispatchEvent(new CustomEvent('family-life-food-consumed', { detail: { food: selectedFood } }))
      setBabyCare(v=>({...v,happiness:Math.min(100,v.happiness+1)}))
      eatingRef.current = false
      setIsEating(false)
    }, eatingDuration)
  }


  useEffect(() => {
    localStorage.setItem('family-life-household-v1', JSON.stringify(household))
    window.dispatchEvent(new CustomEvent('family-life-shopping-bag', { detail: { count: bagCount } }))
  }, [household, bagCount])

  const unloadGroceries = () => {
    if (!bagCount) {
      setMessage('No llevas compras en la bolsa. Puedes visitar la tienda cuando esté conectada.')
      return
    }
    const next = unloadShoppingBag(household)
    setHousehold(next)
    setMessage('¡Compras guardadas! Los alimentos ya están en la despensa de la casa.')
    setPantryOpen(true)
    window.dispatchEvent(new CustomEvent('family-life-home-pantry-update', { detail: next.inventory }))
  }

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
    window.dispatchEvent(new CustomEvent('family-life-move', { detail: { forward: -y / radius, sideways: x / radius } }))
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
    scene.background = new THREE.Color('#b9d0d1')
    scene.fog = new THREE.Fog('#b9d0d1', 16, 38)
    const camera = new THREE.PerspectiveCamera(72, 1, 0.1, 70)
    const viewCamera = new THREE.PerspectiveCamera(72, 1, 0.1, 70)
    camera.position.set(0, 1.62, 5.5)
    camera.rotation.order = 'YXZ'
    const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'low-power' })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.2))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.shadowMap.enabled = false
    mount.appendChild(renderer.domElement)

    scene.add(new THREE.HemisphereLight(0xe9f5ff, 0x82796c, 2.1))
    const sun = new THREE.DirectionalLight(0xffe5c3, 1.35)
    sun.position.set(-5, 10, 6)
    scene.add(sun)

    const material = (color: string, roughness = 0.88) => new THREE.MeshStandardMaterial({ color, roughness })
    const floor = material('#c8b99f')
    const wall = material('#f0e8d8')
    const trim = material('#fff8e9')
    const wood = material('#a97550')
    const lightWood = material('#d4ad7e')
    const teal = material('#83aeb0')
    const cream = material('#eee4d1')
    const dark = material('#43515b')
    const green = material('#789879')
    const glass = new THREE.MeshStandardMaterial({ color: '#9bc8d5', roughness: 0.35, metalness: 0.05 })

    const box = (parent: THREE.Object3D, w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
      mesh.position.set(x, y, z)
      parent.add(mesh)
      return mesh
    }
    const group = (x = 0, y = 0, z = 0) => {
      const g = new THREE.Group()
      g.position.set(x, y, z)
      scene.add(g)
      return g
    }
    const sphere = (parent: THREE.Object3D, radius: number, mat: THREE.Material, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 10, 8), mat)
      mesh.position.set(x, y, z)
      mesh.scale.set(sx, sy, sz)
      parent.add(mesh)
      return mesh
    }

    // Casa abierta de una planta: cada zona se distingue por sus muebles y alfombras.
    box(scene, 22, 0.2, 14, floor, 2, -0.12, 0)
    // Paredes ordenadas: exteriores altas y divisiones interiores de altura media uniforme.
    const outerH=4.25, innerH=3.2, innerY=innerH/2
    box(scene,22,outerH,0.22,wall,2,outerH/2,-7)
    box(scene,22,outerH,0.22,wall,2,outerH/2,7)
    box(scene,0.22,outerH,14,wall,-9,outerH/2,0)
    box(scene,0.22,outerH,14,wall,13,outerH/2,0)
    // Sala/cocina: tabique con paso central de 1.25 m.
    box(scene,0.16,innerH,2.3,wall,-1.4,innerY,-5.75)
    box(scene,0.16,innerH,0.6,wall,-1.4,innerY,-3.1)
    // Cocina/comedor: entrada ancha y alineada con el pasillo.
    box(scene,1.9,innerH,0.16,wall,-7.95,innerY,-2.55)
    box(scene,0.9,innerH,0.16,wall,-5.35,innerY,-2.55)
    // Dormitorios: tabique completo de lado a lado, dejando solo el hueco de la puerta.
    box(scene,0.16,innerH,2.3,wall,2.1,innerY,3.05)
    box(scene,0.16,innerH,1.6,wall,2.1,innerY,6.2)
    // Pared transversal del dormitorio, con hueco exacto para la puerta.
    box(scene,3.5,innerH,0.16,wall,3.85,innerY,1.9)
    box(scene,2.2,innerH,0.16,wall,7.9,innerY,1.9)
    // Cielo interior un poco más alto que los tabiques.
    box(scene,21.7,0.16,13.7,material('#eee9df'),2,4.32,0)
    // Puertas orientadas en el mismo eje que el tabique donde están instaladas.
    const houseDoors:{hinge:THREE.Group;axis:'z'|'x';x:number;z:number}[]=[]
    const addDoor=(x:number,z:number,axis:'z'|'x')=>{
      const frame=new THREE.Group();frame.position.set(x,0,z);scene.add(frame)
      const span=1.18,thick=0.12,height=2.72
      const postMat=trim,doorMat=material('#a97550')
      if(axis==='z'){
        box(frame,thick,height,thick,postMat,0,height/2,-span/2)
        box(frame,thick,height,thick,postMat,0,height/2,span/2)
        box(frame,thick,thick,span+thick,postMat,0,height,0)
      }else{
        box(frame,thick,height,thick,postMat,-span/2,height/2,0)
        box(frame,thick,height,thick,postMat,span/2,height/2,0)
        box(frame,span+thick,thick,thick,postMat,0,height,0)
      }
      const hinge=new THREE.Group()
      if(axis==='z'){
        hinge.position.set(0,0,-span/2)
        const leaf=box(hinge,0.07,height-0.08,span-0.08,doorMat,0,(height-0.08)/2,span/2)
        leaf.userData.noCollision=true
        box(leaf,0.025,0.1,0.035,trim,0.05,1.25,span*0.36)
      }else{
        hinge.position.set(-span/2,0,0)
        const leaf=box(hinge,span-0.08,height-0.08,0.07,doorMat,span/2,(height-0.08)/2,0)
        leaf.userData.noCollision=true
        box(leaf,0.035,0.1,0.025,trim,span*0.36,1.25,-0.05)
      }
      frame.add(hinge);houseDoors.push({hinge,axis,x,z})
    }
    addDoor(-1.4,-4.0,'z')
    addDoor(-3.95,-3.05,'x')
    addDoor(2.1,4.8,'z')
    addDoor(6.2,1.9,'x')

        // Ventanas y marcos.
    for (const [x, z, rot] of [[-5,-6.86,0],[4,-6.86,0],[-8.86,1,Math.PI/2],[12.86,-3,Math.PI/2]] as number[][]) {
      const vertical = Math.abs(rot) > 0.1
      const pane = box(scene, vertical ? 0.12 : 2.0, 1.35, vertical ? 1.8 : 0.12, glass, x, 2.65, z)
      pane.rotation.y = rot
      const frameMat = trim
      if (!vertical) {
        box(scene, 2.12, 0.09, 0.18, frameMat, x, 3.36, z + 0.04)
        box(scene, 2.12, 0.09, 0.18, frameMat, x, 1.94, z + 0.04)
        box(scene, 0.09, 1.5, 0.18, frameMat, x - 1.05, 2.65, z + 0.04)
        box(scene, 0.09, 1.5, 0.18, frameMat, x + 1.05, 2.65, z + 0.04)
      }
    }

    // SALA: alfombra, sofá, mesa de centro, televisor y plantas.
    box(scene, 5.8, 0.035, 4.2, material('#d9c4a2'), -5.2, 0.015, -0.65)
    const sofa = group(-5.3, 0, 0.25)
    sofa.rotation.y = Math.PI
    box(sofa, 3.2, 0.55, 1.0, teal, 0, 0.55, 0)
    box(sofa, 3.35, 1.0, 0.28, teal, 0, 0.95, -0.42)
    for (const x of [-1.42, 1.42]) box(sofa, 0.35, 0.82, 1.05, teal, x, 0.78, 0)
    for (const x of [-0.85, 0, 0.85]) box(sofa, 0.58, 0.42, 0.12, cream, x, 0.95, -0.22)
    // Banco bajo de madera junto a la sala, con asiento y cuatro patas.
    const livingBench = group(-5.3,0,2.35)
    box(livingBench,1.9,0.16,0.58,lightWood,0,0.56,0)
    for(const x of [-0.78,0.78]) for(const z of [-0.2,0.2]) box(livingBench,0.11,0.52,0.11,wood,x,0.27,z)
    const coffee = group(-5.1, 0, -1.25)
    box(coffee, 2.0, 0.13, 0.95, lightWood, 0, 0.55, 0)
    for (const x of [-0.82,0.82]) for (const z of [-0.34,0.34]) box(coffee, 0.09, 0.55, 0.09, wood, x, 0.27, z)
    // Televisor montado en la pared divisoria, justo frente al sofá.
    box(scene, 2.55, 1.42, 0.14, dark, -5.2, 1.72, -2.39)
    box(scene, 2.38, 1.25, 0.035, material('#17232c'), -5.2, 1.73, -2.29)
    box(scene, 2.45, 0.12, 0.42, wood, -5.2, 0.58, -2.12)
    for (const x of [-6.2, -4.2]) box(scene, 0.08, 0.42, 0.08, wood, x, 0.28, -2.12)
    // Decoración baja y lámpara de pie para dar escala a la sala.
    const floorLamp = group(-2.25, 0, 1.1)
    box(floorLamp, 0.38, 0.06, 0.38, dark, 0, 0.05, 0)
    box(floorLamp, 0.055, 1.55, 0.055, wood, 0, 0.82, 0)
    const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 0.38, 8), material('#f2d9a8'))
    lampShade.position.y = 1.72
    floorLamp.add(lampShade)
    // Cuadros decorativos en la pared de la sala.
    for (const [x, color] of [[-7.8, '#d98d70'], [-6.7, '#8eafaa']] as [number, string][]) {
      box(scene, 0.82, 0.92, 0.08, wood, x, 2.25, -2.43)
      box(scene, 0.68, 0.76, 0.035, material(color), x, 2.25, -2.37)
    }
    const plant = group(-8, 0, 4.8)
    box(plant, 0.62, 0.58, 0.62, wood, 0, 0.3, 0)
    const plantTop = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.2, 7), green)
    plantTop.position.y = 1.15
    plant.add(plantTop)

    // COCINA: muebles bajos, encimera, lavaplatos, cocina y refrigerador.
    for (const x of [2.8,4.2,5.6,7.0]) {
      box(scene, 1.25, 0.9, 0.72, cream, x, 0.45, -5.65)
      box(scene, 1.28, 0.12, 0.76, lightWood, x, 0.94, -5.65)
      box(scene, 1.25, 0.8, 0.42, material('#e3d9c7'), x, 2.55, -6.55)
      box(scene, 1.28, 0.08, 0.45, trim, x, 2.98, -6.55)
    }
    box(scene, 0.75, 0.13, 0.48, dark, 4.2, 1.02, -5.62)
    for (const x of [3.85,4.55]) {
      const burner = new THREE.Mesh(new THREE.CylinderGeometry(0.16,0.16,0.035,12), dark)
      burner.position.set(x,1.04,-5.62); scene.add(burner)
    }
    // Olla y mamadera visibles en la encimera; el vapor se anima durante la preparación.
    const kitchenPot = new THREE.Group()
    kitchenPot.position.set(4.2,1.08,-5.62)
    const potBody = new THREE.Mesh(new THREE.CylinderGeometry(0.28,0.24,0.22,10),material('#9ba6aa'))
    potBody.position.y=0.12; kitchenPot.add(potBody)
    const potLid = new THREE.Mesh(new THREE.CylinderGeometry(0.27,0.27,0.045,10),material('#d7dedc'))
    potLid.position.y=0.255; kitchenPot.add(potLid)
    for(const side of [-1,1]){const handle=new THREE.Mesh(new THREE.BoxGeometry(0.14,0.055,0.07),dark);handle.position.set(side*0.29,0.15,0);kitchenPot.add(handle)}
    const steamPuffs:THREE.Mesh[]=[]
    for(let i=0;i<3;i++){const puff=new THREE.Mesh(new THREE.SphereGeometry(0.055,6,5),material('#ffffff'));puff.position.set((i-1)*0.09,0.38+i*0.06,0);puff.visible=false;kitchenPot.add(puff)}
    scene.add(kitchenPot)
    const kitchenBottle = new THREE.Group()
    kitchenBottle.position.set(2.85,1.03,-5.62)
    const bottleBody = new THREE.Mesh(new THREE.CylinderGeometry(0.095,0.11,0.34,8),material('#fff7e7'))
    bottleBody.position.y=0.18;kitchenBottle.add(bottleBody)
    const bottleTop = new THREE.Mesh(new THREE.CylinderGeometry(0.075,0.075,0.07,8),material('#e7b5a9'))
    bottleTop.position.y=0.39;kitchenBottle.add(bottleTop)
    const nipple = new THREE.Mesh(new THREE.SphereGeometry(0.045,8,6),material('#f2d1bd'))
    nipple.position.y=0.45;kitchenBottle.add(nipple)
    scene.add(kitchenBottle)
    box(scene, 1.15, 2.15, 0.95, material('#d9e1dc'), 7.65, 1.08, -5.8)
    box(scene, 1.18, 0.08, 0.98, trim, 7.65, 2.18, -5.8)
    box(scene, 0.82, 0.65, 0.08, material('#b9c9c2'), 7.65, 1.55, -5.28)

    // DESPENSA física: productos sencillos aparecen en los estantes según el inventario.
    const pantryProducts = new THREE.Group()
    pantryProducts.position.set(2.7, 0, -6.12)
    scene.add(pantryProducts)
    const productColors: Record<string,string> = { milk:'#f4f0df', banana:'#e9c84e', apple:'#cf6558', pumpkin:'#df9a50', potato:'#b99b71', carrot:'#e47e45', rice:'#eee6d4', chicken:'#d9a18d' }
    const renderPantry = (inventory: Record<string,number>) => {
      while (pantryProducts.children.length) {
        const child = pantryProducts.children[0]
        pantryProducts.remove(child)
        if (child instanceof THREE.Mesh) { child.geometry.dispose(); const m = child.material; (Array.isArray(m) ? m : [m]).forEach(item => item.dispose()) }
      }
      let index = 0
      for (const [id, quantity] of Object.entries(inventory)) {
        const color = productColors[id] ?? '#a8b5a2'
        for (let i = 0; i < Math.min(quantity, 5); i++) {
          const col = index % 5
          const row = Math.floor(index / 5)
          const shape = id === 'banana' || id === 'apple' ? new THREE.SphereGeometry(0.12,8,6) : new THREE.BoxGeometry(0.18,0.25,0.16)
          const item = new THREE.Mesh(shape, material(color))
          item.position.set(col * 0.25, 1.25 + row * 0.34, 0.1)
          pantryProducts.add(item)
          index++
        }
      }
    }
    renderPantry(readHousehold().inventory)

    // COMEDOR: mesa y cuatro sillas.
    const dining = group(3.9, 0, 0.15)
    box(dining, 2.6, 0.16, 1.55, lightWood, 0, 0.88, 0)
    const makeDiningChair = (x:number,z:number,back:'north'|'south'|'east'|'west') => {
      box(dining,0.64,0.13,0.64,teal,x,0.5,z)
      const backOffset = back==='north' ? -0.28 : back==='south' ? 0.28 : 0
      const sideOffset = back==='east' ? 0.28 : back==='west' ? -0.28 : 0
      const backMesh = box(dining,back==='east'||back==='west'?0.13:0.64,0.78,back==='east'||back==='west'?0.64:0.13,teal,x+sideOffset,0.88,z+backOffset)
      for (const dx of [-0.23,0.23]) for (const dz of [-0.23,0.23]) box(dining,0.08,0.48,0.08,wood,x+dx,0.24,z+dz)
      return backMesh
    }
    // Sillas colocadas fuera del perímetro de la mesa, una por cada lado.
    makeDiningChair(0,-1.25,'north')
    makeDiningChair(0,1.25,'south')
    makeDiningChair(-1.8,0,'west')
    makeDiningChair(1.8,0,'east')
    for (const x of [-0.8,0,0.8]) {
      const fruit = sphere(dining,0.13,material(x < 0 ? '#d96c55' : '#e8bd57'),x,1.08,0,1,0.8,1)
      fruit.rotation.z = x * 0.08
    }
    // Plato físico que aparece cuando se sirve una receta desde la cocina.
    const tableMeal = new THREE.Group()
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.34,0.31,0.055,16),material('#f7f0e3'))
    plate.position.y=1.02; tableMeal.add(plate)
    const mealRice = new THREE.Mesh(new THREE.SphereGeometry(0.15,8,6),material('#f0dfb0'))
    mealRice.position.set(-0.09,1.095,0); mealRice.scale.set(1.15,0.45,0.9); tableMeal.add(mealRice)
    const mealVegetable = new THREE.Mesh(new THREE.SphereGeometry(0.105,8,6),material('#79a86b'))
    mealVegetable.position.set(0.13,1.09,0.06); mealVegetable.scale.set(1.1,0.65,0.8); tableMeal.add(mealVegetable)
    const mealProtein = new THREE.Mesh(new THREE.SphereGeometry(0.105,8,6),material('#c98255'))
    mealProtein.position.set(0.02,1.1,-0.13); mealProtein.scale.set(1.2,0.55,0.9); tableMeal.add(mealProtein)
    tableMeal.position.set(0,0,0.02); tableMeal.visible=false; dining.add(tableMeal)
    tableMeal.traverse(object=>{if(object instanceof THREE.Mesh)object.userData.noCollision=true})

    // HABITACIÓN DE LA BEBÉ: cuna, móvil y cómoda.
    // Cerramiento adicional para que la cuna quede dentro de una habitación definida.
    box(scene,0.16,innerH,3.05,wall,-8.0,innerY,-4.85)
    // Tabique de la habitación: abertura centrada y ajustada al marco de la puerta.
    box(scene,3.34,innerH,0.16,wall,-6.33,innerY,-3.05)
    box(scene,1.84,innerH,0.16,wall,-2.32,innerY,-3.05)
    box(scene,0.16,innerH,1.15,wall,-1.4,innerY,-3.95)
    box(scene, 4.6, 0.035, 3.5, material('#e9d5c9'), -5.4, 0.015, -4.55)
    const crib = group(-5.3,0,-4.7)
    // Cama infantil para las etapas en que ya no duerme en la cuna.
    const daughterBed=group(-2.75,0,-5.55)
    box(daughterBed,2.5,0.24,1.22,wood,0,0.22,0)
    box(daughterBed,2.42,0.16,1.16,cream,0,0.42,0)
    box(daughterBed,0.12,0.62,1.28,lightWood,1.18,0.63,0)
    box(daughterBed,0.55,0.12,0.42,trim,0.92,0.56,0.22)
    box(daughterBed,2.5,0.08,1.28,material('#d9a8b5'),0,0.08,0)
    // Base apoyada en cuatro patas que llegan hasta el suelo.
    box(crib,1.55,0.14,1.2,wood,0,0.72,0)
    box(crib,1.48,0.12,1.12,cream,0,0.83,0)
    for (const x of [-0.77,0.77]) for (const z of [-0.57,0.57]) box(crib,0.09,0.78,0.09,wood,x,0.39,z)
    // Barandas y barrotes laterales, separados del colchón.
    for (const x of [-0.77,0.77]) box(crib,0.075,0.68,1.18,trim,x,1.18,0)
    for (let i=0;i<7;i++) {
      box(crib,0.045,0.62,0.045,trim,-0.6+i*0.2,1.16,-0.57)
      box(crib,0.045,0.62,0.045,trim,-0.6+i*0.2,1.16,0.57)
    }
    // Carrito de bebé low-poly estacionado junto a la cuna.
    const babyStroller = new THREE.Group()
    babyStroller.position.set(-3.55,0,-4.75)
    const strollerFrame = material('#647f87')
    const strollerFabric = material('#d98eaa')
    const strollerCanopy = material('#f1d7df')
    const strollerMetal = material('#aeb8ba')
    // Chasis inferior y cesta.
    box(babyStroller,0.82,0.12,0.82,strollerFrame,0,0.48,0.02)
    box(babyStroller,0.68,0.2,0.5,material('#879ca0'),0,0.57,0.04)
    // Asiento acolchado con respaldo inclinado hacia el manillar.
    const strollerSeat = box(babyStroller,0.68,0.18,0.58,strollerFabric,0,0.92,-0.12)
    strollerSeat.rotation.x=-0.18
    const strollerBack = box(babyStroller,0.68,0.72,0.14,strollerFabric,0,1.18,-0.38)
    strollerBack.rotation.x=-0.16
    box(babyStroller,0.76,0.12,0.14,strollerCanopy,0,0.94,0.22)
    // Capota arqueada y visera.
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.48,10,7,0,Math.PI*2,0,Math.PI/2),strollerCanopy)
    canopy.scale.set(0.9,0.72,0.82)
    canopy.position.set(0,1.67,-0.28)
    babyStroller.add(canopy)
    box(babyStroller,0.72,0.08,0.24,strollerCanopy,0,1.43,0.05)
    // Manillar y tubos laterales del chasis.
    for(const side of [-1,1]){
      const rail = new THREE.Mesh(new THREE.CapsuleGeometry(0.035,0.72,3,6),strollerFrame)
      rail.position.set(side*0.39,0.91,0.24)
      rail.rotation.x=-0.38
      babyStroller.add(rail)
      const handle = new THREE.Mesh(new THREE.CapsuleGeometry(0.045,0.5,3,6),strollerFrame)
      handle.position.set(side*0.39,1.17,0.62)
      handle.rotation.x=Math.PI/2
      babyStroller.add(handle)
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.19,0.19,0.09,12),strollerMetal)
      wheel.position.set(side*0.47,0.2,0.29)
      wheel.rotation.z=Math.PI/2
      babyStroller.add(wheel)
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.07,0.07,0.1,10),strollerFrame)
      hub.position.copy(wheel.position)
      hub.rotation.copy(wheel.rotation)
      babyStroller.add(hub)
      const frontWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.13,0.13,0.075,10),strollerMetal)
      frontWheel.position.set(side*0.43,0.14,-0.39)
      frontWheel.rotation.z=Math.PI/2
      babyStroller.add(frontWheel)
    }
    // Evita que el objeto decorativo altere los límites de movimiento del jugador.
    babyStroller.traverse(object=>{if(object instanceof THREE.Mesh)object.userData.noCollision=true})
    scene.add(babyStroller)
    babyStroller.visible = false // Solo se muestra cuando la bebé está colocada en el carrito.
    const strollerWheels: THREE.Mesh[] = []
    babyStroller.traverse(object=>{if(object instanceof THREE.Mesh && object.geometry instanceof THREE.CylinderGeometry) strollerWheels.push(object)})
    let strollerPushing=false
    let babyCarried=false
    let babyLocation: 'crib' | 'stroller' | 'carried' = 'crib'
    let activeCameraMode: 'first'|'third-back'|'third-front' = 'first'
    let motherAvatar: THREE.Group | null = null
    const cribBaby = new THREE.Group()
    crib.add(cribBaby)
    // Bebé recostado sobre el colchón: cabeza, torso y manta con proporciones separadas.
    sphere(cribBaby,0.19,material('#f1d7c3'),0,1.075,-0.31,0.92,0.9,0.92)
    sphere(cribBaby,0.205,material('#f1d7c3'),0,1.055,0.08,0.88,0.72,1.42)
    // Enterito del bebé: cuerpo, mangas, cuello y detalles cosidos.
    const babyPalette = getBabyOutfitPalette()
    sphere(cribBaby,0.218,material(babyPalette.main),0,1.13,0.08,0.92,0.62,1.44)
    for (const side of [-1,1]) sphere(cribBaby,0.105,material(babyPalette.main),side*0.17,1.115,0.035,1.0,0.72,1.15)
    sphere(cribBaby,0.105,material(babyPalette.accent),0,1.235,-0.105,1.15,0.38,0.62)
    for (const z of [-0.005,0.09,0.185]) sphere(cribBaby,0.018,material(babyPalette.detail),0,1.247,z,1,1,0.8)
    // Pequeños detalles decorativos visibles según el conjunto equipado.
    if (babyPalette.main === '#d98eaa') {
      for (const [x,z] of [[-0.095,0.02],[0.095,0.13],[-0.07,0.2]] as number[][]) {
        sphere(cribBaby,0.025,material(babyPalette.accent),x,1.235,z,1,0.45,1)
      }
    } else {
      box(cribBaby,0.19,0.018,0.035,material(babyPalette.accent),0,1.245,0.22)
    }
    sphere(cribBaby,0.235,material('#a8cbd1'),0,1.29,0.19,0.94,0.16,0.9)
    for (const x of [-0.065,0.065]) sphere(cribBaby,0.018,material('#46505a'),x,1.14,-0.38,1,1,0.7)
    // La misma instancia del modelo cambia de padre entre cuna, carrito y brazos.
    const setBabyLocation = (location: 'crib' | 'stroller' | 'carried') => {
      babyLocation = location
      babyCarried = location === 'carried'
      babyStroller.visible = location === 'stroller'
      const parent = location === 'crib' ? crib : location === 'stroller' ? babyStroller : activeCameraMode === 'first' || !motherAvatar ? camera : motherAvatar
      parent.add(cribBaby)
      cribBaby.visible = true
      cribBaby.rotation.set(0,0,0)
      if (location === 'crib') {
        cribBaby.position.set(0,0,0)
        cribBaby.scale.setScalar(1)
      } else if (location === 'stroller') {
        cribBaby.position.set(0,0.08,-0.04)
        cribBaby.scale.setScalar(0.72)
      } else {
        cribBaby.position.set(0.36,activeCameraMode === 'first' || !motherAvatar ? -0.55 : 0.98,activeCameraMode === 'first' || !motherAvatar ? -0.78 : -0.42)
        cribBaby.rotation.x = -0.12
        cribBaby.scale.setScalar(0.58)
      }
    }

    // Modelos 3D por etapa: la niña deja de ocupar la cuna al crecer.
    const daughterStageModels: THREE.Group[] = []
    const daughterStagePalette = [
      { skin:'#f1d7c3', hair:'#573b32', shirt:'#e6a1b8', pants:'#8aaacb' },
      { skin:'#f1d7c3', hair:'#573b32', shirt:'#e6a1b8', pants:'#8aaacb' },
      { skin:'#f1d7c3', hair:'#573b32', shirt:'#e8bd65', pants:'#7798bb' },
      { skin:'#f1d7c3', hair:'#49352e', shirt:'#82bca8', pants:'#647b9a' },
      { skin:'#f1d7c3', hair:'#49352e', shirt:'#ad9bd8', pants:'#536985' }
    ]
    const daughterAnimationRigs: { model:THREE.Group; legs:THREE.Group[]; arms:THREE.Group[]; baseX:number; baseZ:number; stage:number }[] = []
    const createDaughterStage = (stageIndex:number, height:number) => {
      const model = new THREE.Group()
      const p = daughterStagePalette[stageIndex]
      const scale = height / 1.65
      model.scale.setScalar(scale)
      const skin = material(p.skin), hairMat = material(p.hair), shirt = material(p.shirt), pants = material(p.pants)
      const legPivots:THREE.Group[]=[]
      const armPivots:THREE.Group[]=[]
      // Extremidades articuladas: cada etapa comparte el rig, pero usa ritmos y amplitudes propios.
      for (const side of [-1,1]) {
        const legPivot=new THREE.Group()
        legPivot.position.set(side*0.105,0.43,0)
        const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.075,0.25,3,6),pants)
        leg.position.y=-0.13; legPivot.add(leg)
        box(legPivot,0.13,0.07,0.22,material('#f3eee4'),0,-0.34,0.045)
        model.add(legPivot); legPivots.push(legPivot)
        const armPivot=new THREE.Group()
        armPivot.position.set(side*0.245,0.98,0.015)
        const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.055,0.25,3,6),shirt)
        arm.position.y=-0.13; arm.rotation.z=side*0.12; armPivot.add(arm)
        sphere(armPivot,0.058,skin,side*0.015,-0.28,0.02)
        model.add(armPivot); armPivots.push(armPivot)
      }
      box(model,0.34,0.43,0.2,shirt,0,0.82,0)
      sphere(model,0.205,skin,0,1.18,0.015,0.95,1.08,0.9)
      // Cabello, flequillo, orejas y ojos para que el rostro sea legible.
      sphere(model,0.214,hairMat,0,1.27,-0.025,1.02,0.72,0.96)
      sphere(model,0.12,hairMat,0,1.12,-0.13,1.45,0.9,0.55)
      for (const side of [-1,1]) {
        sphere(model,0.035,skin,side*0.2,1.17,0.005)
        sphere(model,0.018,material('#3d3432'),side*0.075,1.19,0.195,0.8,1,0.6)
      }
      // Peinado recogido visible desde atrás y de perfil.
      sphere(model,0.105,hairMat,0,1.12,-0.17,0.8,1.0,0.8)
      const baseX=-3.75,baseZ=-4.45
      model.position.set(baseX,0,baseZ)
      model.traverse(object=>{if(object instanceof THREE.Mesh)object.userData.noCollision=true})
      scene.add(model)
      model.visible=false
      daughterStageModels.push(model)
      daughterAnimationRigs.push({model,legs:legPivots,arms:armPivots,baseX,baseZ,stage:stageIndex})
      return model
    }
    createDaughterStage(1,0.86) // 1–2 años: pequeña y de cabeza proporcionalmente grande.
    createDaughterStage(2,1.08) // 3–5 años: etapa preescolar.
    createDaughterStage(3,1.34) // 6–12 años: niñez.
    createDaughterStage(4,1.58) // 13–17 años: adolescencia.
    createDaughterStage(4,1.66) // 18 años: adulta joven.
    const updateDaughterAppearance = (age:number) => {
      const modelIndex = age <= 0 ? -1 : age <= 2 ? 0 : age <= 5 ? 1 : age <= 12 ? 2 : age <= 17 ? 3 : 4
      cribBaby.visible = age <= 0
      babyStroller.visible = age <= 0 && babyLocation === 'stroller'
      daughterStageModels.forEach((model,index)=>{ model.visible = index === modelIndex })
    }
    if (calendarRef.current.daughterAge <= 0) setBabyLocation('crib')
    updateDaughterAppearance(calendarRef.current.daughterAge)
    type DaughterAction='idle'|'walk'|'run'|'sit'|'play'|'sleep'
    let daughterAction:DaughterAction='idle'
    let daughterActionStarted=0
    const onDaughterAction=(event:Event)=>{
      const requested=(event as CustomEvent<{action:DaughterAction}>).detail?.action
      if(!requested || !['idle','walk','run','sit','play','sleep'].includes(requested)) return
      if(calendarRef.current.daughterAge<=0){setMessage('Esta acción estará disponible cuando '+babyName+' crezca.');return}
      daughterAction=requested
      daughterActionStarted=performance.now()*0.001
      setMessage(requested==='walk'?babyName+' está caminando.':requested==='run'?babyName+' está corriendo.':requested==='sit'?babyName+' se sentó a descansar.':requested==='play'?babyName+' está jugando.':requested==='sleep'?babyName+' se está quedando dormida.':babyName+' está de pie.')
    }
    window.addEventListener('family-life-daughter-action',onDaughterAction)

    const eatingProp=new THREE.Group()
    const foodVisual=new THREE.Mesh(new THREE.SphereGeometry(0.13,10,8),material('#e5a64d'))
    foodVisual.scale.set(1.0,0.72,0.72);eatingProp.add(foodVisual)
    const foodLeaf=new THREE.Mesh(new THREE.SphereGeometry(0.045,6,5),material('#6c9b63'))
    foodLeaf.position.set(0.02,0.11,0);foodLeaf.scale.set(0.7,0.45,0.35);eatingProp.add(foodLeaf)
    eatingProp.position.set(0.3,-0.32,-0.72);eatingProp.visible=false;camera.add(eatingProp)

    box(scene,1.25,1.2,0.55,lightWood,-7.65,0.6,-5.9)
    box(scene,1.3,0.08,0.58,trim,-7.65,1.25,-5.9)
    for (let i=0;i<3;i++) box(scene,0.9,0.05,0.04,wood,-7.65,0.42+i*0.28,-5.6)

    // BAÑO FAMILIAR: bañera, agua, ducha, lavamanos y accesorios low-poly.
    const bathroom=group(10.8,0,-3.9)
    const tileFloor=material('#d8e6e5'), tileWall=material('#eaf1ee'), bathWhite=material('#f5f2e9'), bathBlue=material('#78b9c9'), chrome=material('#aab9bd',0.35)
    box(bathroom,4.2,0.035,4.25,tileFloor,0,0.015,0)
    box(bathroom,4.2,2.65,0.12,tileWall,0,1.32,-2.1)
    box(bathroom,0.12,2.65,1.28,tileWall,-2.1,1.32,-1.485)
    box(bathroom,0.12,2.65,1.28,tileWall,-2.1,1.32,1.485) // Entrada libre desde el pasillo, sin invadir la cocina.
    box(bathroom,0.12,2.65,4.25,tileWall,2.1,1.32,0)
    const bathTub=new THREE.Group();bathroom.add(bathTub)
    box(bathTub,2.15,0.38,1.22,bathWhite,0,0.35,0.2)
    box(bathTub,1.88,0.12,0.96,bathBlue,0,0.53,0.2)
    for(const x of [-1.02,1.02])box(bathTub,0.13,0.56,1.28,bathWhite,x,0.55,0.2)
    box(bathTub,2.15,0.56,0.13,bathWhite,0,0.55,-0.42)
    box(bathTub,2.15,0.56,0.13,bathWhite,0,0.55,0.82)
    box(bathroom,0.1,0.62,0.1,chrome,-1.52,0.78,-1.25)
    box(bathroom,0.52,0.08,0.08,chrome,-1.3,1.06,-1.25)
    box(bathroom,0.07,1.85,0.07,chrome,1.55,0.93,-1.42)
    const showerHead=new THREE.Mesh(new THREE.CylinderGeometry(0.18,0.23,0.08,10),chrome);showerHead.rotation.z=Math.PI/2;showerHead.position.set(1.3,1.85,-1.42);bathroom.add(showerHead)
    box(bathroom,0.95,0.12,0.62,bathWhite,-1.35,0.82,1.35)
    box(bathroom,0.12,0.75,0.12,lightWood,-1.35,0.4,1.35)
    box(bathroom,0.82,0.72,0.07,glass,-1.35,1.65,-2.02)
    box(bathroom,0.12,0.42,0.12,chrome,-1.35,1.05,1.08)
    box(bathroom,0.78,0.08,0.16,material('#d7b7a9'),1.35,1.55,-2.02)
    box(bathroom,0.72,0.12,0.34,trim,1.35,0.75,1.48)
    const bathBubbles:THREE.Mesh[]=[]
    for(let i=0;i<9;i++){const bubble=new THREE.Mesh(new THREE.SphereGeometry(0.075+(i%3)*0.018,8,6),new THREE.MeshStandardMaterial({color:'#f8ffff',transparent:true,opacity:0.82}));bubble.position.set(-0.72+(i%3)*0.7,0.66+Math.floor(i/3)*0.09,-0.05+(i%2)*0.28);bubble.visible=false;bathTub.add(bubble);bathBubbles.push(bubble)}
    bathTub.traverse(object=>{if(object instanceof THREE.Mesh)object.userData.noCollision=true})
    // DORMITORIO DE LOS PADRES.
    box(scene,4.4,0.035,3.1,material('#d5d4c4'),5.45,0.015,4.85)
    const bed = group(5.6,0,4.9)
    // Cama matrimonial más larga, con patas visibles, colchón, edredón y cabecera.
    box(bed,3.02,0.4,2.72,wood,0,0.3,0)
    for (const x of [-1.32,1.32]) for (const z of [-1.16,1.16]) box(bed,0.13,0.24,0.13,dark,x,0.12,z)
    box(bed,2.96,0.2,2.66,cream,0,0.6,0)
    box(bed,2.9,0.13,1.55,material('#9bb8b0'),0,0.75,0.48)
    box(bed,3.08,1.12,0.16,wood,0,0.94,-1.34)
    for (const x of [-0.78,0.78]) {
      box(bed,0.9,0.17,0.58,trim,x,0.76,-0.83)
      box(bed,0.94,0.06,0.62,material('#d8e4df'),x,0.86,-0.83)
    }
    // Dos mesas de noche con lámparas a ambos lados.
    for (const x of [-2.0,2.0]) {
      box(bed,0.58,0.58,0.62,lightWood,x,0.34,-0.15)
      box(bed,0.62,0.07,0.66,wood,x,0.66,-0.15)
      const bedsideLamp = group(x,0,-0.15)
      box(bedsideLamp,0.08,0.42,0.08,dark,0,0.91,0)
      const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.13,0.2,0.22,8),material('#f4dfb4'))
      shade.position.y=1.23; bedsideLamp.add(shade); bed.add(bedsideLamp)
    }
    box(scene,1.15,1.3,0.55,wood,7.65,0.65,4.0)
    box(scene,1.2,0.08,0.6,trim,7.65,1.34,4.0)
    // Alfombra suave a los pies de la cama.
    box(scene,3.7,0.035,0.72,material('#c4b6a0'),5.6,0.015,6.55)

    // Papá sentado correctamente en la silla del lado norte, mirando hacia la mesa.
    const dad = group(3.9,0,-1.2)
    dad.traverse(object=>{if(object instanceof THREE.Mesh)object.userData.noCollision=true})
    dad.rotation.y = Math.PI
    const dadBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.27,0.48,3,7),material('#6f91a0'))
    dadBody.position.set(0,0.91,0.02); dadBody.rotation.x=-0.10; dad.add(dadBody)
    const dadHead = sphere(dad,0.22,material('#dba78b'),0,1.48,-0.015)
    const hair = sphere(dad,0.225,dark,0,1.59,-0.015,1,0.52,1)
    // Ojos al frente para que la orientación de la cara sea visible.
    for (const x of [-0.075,0.075]) sphere(dad,0.025,material('#3f3430'),x,1.49,-0.205,1,1,0.55)
    sphere(dad,0.025,material('#c98570'),0,1.43,-0.22,1,0.8,0.8)
    // Brazos apoyados hacia delante sobre el borde de la mesa.
    const dadArms = new THREE.Group(); dadArms.position.y=1.12; dad.add(dadArms)
    for (const x of [-0.29,0.29]) {
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.075,0.27,3,6),material('#6f91a0'))
      arm.position.set(x,-0.12,-0.24); arm.rotation.x=-Math.PI/2; arm.rotation.z=x>0?-0.10:0.10; dadArms.add(arm)
      sphere(dadArms,0.075,material('#dba78b'),x,-0.12,-0.43,1,0.8,0.9)
    }
    // Muslos hacia la mesa; piernas inferiores bajan desde las rodillas.
    for (const x of [-0.15,0.15]) {
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.105,0.28,3,6),material('#43515b'))
      thigh.position.set(x,0.53,-0.31); thigh.rotation.x=-Math.PI/2; dad.add(thigh)
      const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.085,0.27,3,6),material('#43515b'))
      shin.position.set(x,0.29,-0.57); shin.rotation.x=0.12; dad.add(shin)
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.19,0.10,0.28),material('#343b42'))
      shoe.position.set(x,0.12,-0.62); dad.add(shoe)
    }
    dad.traverse(object=>{if(object instanceof THREE.Mesh)object.userData.noCollision=true})

    // MAMÁ: personaje autónomo gobernado por la IA local de la familia.
    const mother = group(-4.15,0,-4.65)
    mother.traverse(object=>{if(object instanceof THREE.Mesh)object.userData.noCollision=true})
    const motherBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.25,0.48,3,7),material('#d98eaa'))
    motherBody.position.set(0,0.86,0); mother.add(motherBody)
    const motherHead = sphere(mother,0.215,material('#e8b99f'),0,1.43,-0.015)
    sphere(mother,0.225,material('#49352e'),0,1.55,0.005,1.05,0.58,1)
    sphere(mother,0.11,material('#49352e'),0.16,1.34,0.08,0.85,1.2,0.9)
    for(const side of [-1,1]) {
      sphere(mother,0.018,material('#3d3432'),side*0.07,1.45,-0.205,1,1,0.6)
      const arm=new THREE.Mesh(new THREE.CapsuleGeometry(0.065,0.27,3,7),material('#d98eaa'))
      arm.position.set(side*0.29,0.91,-0.015); arm.rotation.z=side*0.18; mother.add(arm)
    }
    const motherArms = new THREE.Group(); motherArms.position.y=1.08; mother.add(motherArms)
    for(const side of [-1,1]) {
      const arm=new THREE.Mesh(new THREE.CapsuleGeometry(0.06,0.24,3,7),material('#d98eaa'))
      arm.position.set(side*0.28,-0.06,-0.04); arm.rotation.z=side*0.12; motherArms.add(arm)
      sphere(motherArms,0.06,material('#e8b99f'),side*0.29,-0.2,-0.04)
    }
    mother.traverse(object=>{if(object instanceof THREE.Mesh)object.userData.noCollision=true})
    // Avatar visual de mamá para las cámaras de tercera persona; comparte la geometría ligera.
    motherAvatar = mother.clone(true)
    motherAvatar.position.set(0,0,0)
    motherAvatar.visible = false
    motherAvatar.traverse(object=>{if(object instanceof THREE.Mesh)object.userData.noCollision=true})
    scene.add(motherAvatar)
    const familyBrain = createFamilyBrain()
    let lastFamilyLine = ''
    const familyTarget = new THREE.Vector3(-4.15,0,-4.65)
    let familyInteractionAction:'carry'|'milk'|'play-mom'|'play-dad'|null=null
    let familyInteractionUntil=0

    // ABUELITA: personaje 3D permanente de la familia, sentada junto a la sala.
    const grandma = group(-2.75,0,0.95)
    grandma.rotation.y = -Math.PI/2
    const grandmaBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.29,0.48,3,7),material('#8d69a7'))
    grandmaBody.position.set(0,0.82,0); grandma.add(grandmaBody)
    const grandmaHead = sphere(grandma,0.22,material('#e2b99e'),0,1.43,-0.02)
    sphere(grandma,0.235,material('#ded6d0'),0,1.55,0.015,1.08,0.7,1.02)
    // Moño y mechones plateados.
    sphere(grandma,0.13,material('#d7d0ca'),0.13,1.68,0.09,1,1,1)
    for(const side of [-1,1]) sphere(grandma,0.07,material('#d7d0ca'),side*0.19,1.43,0.015,1,1.2,1)
    // Gafas redondas y ojos visibles.
    for(const side of [-1,1]) {
      const lens = new THREE.Mesh(new THREE.TorusGeometry(0.075,0.012,6,14),material('#554b45'))
      lens.position.set(side*0.085,1.45,-0.205); grandma.add(lens)
      sphere(grandma,0.014,material('#443b37'),side*0.085,1.45,-0.218,1,1,0.6)
    }
    box(grandma,0.11,0.018,0.018,material('#554b45'),0,1.45,-0.205)
    // Brazos apoyados y piernas sentadas.
    for(const side of [-1,1]) {
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.075,0.3,3,6),material('#8d69a7'))
      arm.position.set(side*0.29,0.83,-0.12); arm.rotation.z=side*0.55; grandma.add(arm)
      sphere(grandma,0.07,material('#e2b99e'),side*0.39,0.66,-0.2)
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.105,0.25,3,6),material('#514d66'))
      leg.position.set(side*0.15,0.35,-0.22); leg.rotation.x=Math.PI/2; grandma.add(leg)
      box(grandma,0.2,0.1,0.28,material('#594b48'),side*0.15,0.12,-0.35)
    }
    const grandmaSmile = sphere(grandma,0.035,material('#a85f62'),0,1.365,-0.215,1.4,0.35,0.45)

    // MASCOTA: perrito low-poly con collar, orejas y cola animada.
    const petDog = group(-7.0,0,2.15)
    petDog.rotation.y = -0.45
    sphere(petDog,0.34,material('#d99a55'),0,0.43,0,1.35,0.9,1.65)
    const dogHead = new THREE.Group(); dogHead.position.set(0,0.65,-0.36); petDog.add(dogHead)
    sphere(dogHead,0.27,material('#e2ad6c'),0,0.08,-0.06,1.05,1,1)
    sphere(dogHead,0.14,material('#e9bd82'),0,-0.04,-0.27,1.05,0.72,0.72)
    sphere(dogHead,0.065,material('#342b29'),0,-0.01,-0.34,1,0.72,0.7)
    for(const side of [-1,1]) {
      const ear=sphere(dogHead,0.15,material('#b87942'),side*0.23,0.04,0.02,0.72,1.35,0.62)
      ear.rotation.z=side*0.32
      sphere(dogHead,0.025,material('#342b29'),side*0.105,0.13,-0.29,1,1,0.55)
      const leg=new THREE.Mesh(new THREE.CapsuleGeometry(0.075,0.22,3,6),material('#d99a55'))
      leg.position.set(side*0.2,0.18,-0.02); petDog.add(leg)
      const backLeg=new THREE.Mesh(new THREE.CapsuleGeometry(0.08,0.2,3,6),material('#c98a4d'))
      backLeg.position.set(side*0.2,0.17,0.27); petDog.add(backLeg)
    }
    const dogCollar = new THREE.Mesh(new THREE.TorusGeometry(0.18,0.035,6,16),material('#c84f50'))
    dogCollar.position.set(0,0.58,-0.26); dogCollar.rotation.x=Math.PI/2; petDog.add(dogCollar)
    sphere(petDog,0.055,material('#f2d16f'),0,0.51,-0.47,0.8,1,0.35)
    const dogTail = new THREE.Group(); dogTail.position.set(0,0.53,0.43); petDog.add(dogTail)
    const tailMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.065,0.22,3,6),material('#c98a4d'))
    tailMesh.position.set(0,0.13,0.12); tailMesh.rotation.x=-0.55; dogTail.add(tailMesh)
    // GATITA: segunda mascota disponible en la sala.
    const petCat = group(-7.75,0,3.05)
    petCat.rotation.y = 0.35
    sphere(petCat,0.24,material('#858b91'),0,0.31,0,1.25,0.82,1.35)
    const catHead = new THREE.Group(); catHead.position.set(0,0.55,-0.25); petCat.add(catHead)
    sphere(catHead,0.22,material('#92999e'),0,0.04,-0.03,1.05,0.95,0.95)
    for(const side of [-1,1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.09,0.22,5),material('#858b91'))
      ear.position.set(side*0.14,0.22,-0.015); ear.rotation.z=-side*0.22; catHead.add(ear)
      sphere(catHead,0.022,material('#384047'),side*0.085,0.07,-0.22,1,1,0.55)
      const paw = sphere(petCat,0.085,material('#92999e'),side*0.16,0.12,-0.16,1,0.8,1.2)
      paw.rotation.x=-0.15
    }
    sphere(catHead,0.045,material('#d28a91'),0,-0.045,-0.225,1,0.55,0.5)
    const catTail = new THREE.Group(); catTail.position.set(0,0.38,0.31); petCat.add(catTail)
    const catTailMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.045,0.3,3,6),material('#858b91'))
    catTailMesh.position.set(0,0.19,0.11); catTailMesh.rotation.x=-0.5; catTail.add(catTailMesh)
    const petMessage = () => {
      setMessage('¡Guau, guau! Tu perrito está feliz de recibir cariño. 🐶')
      playHomeSound(720)
      dogHead.rotation.y = -0.22; catHead.rotation.y = 0.18
    }
    window.addEventListener('family-life-pet-pat',petMessage)

    // Bolsa que acompaña a la cámara hasta descargarla en la despensa.
    const carriedBag = new THREE.Group()
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.32,0.36,0.22),material('#c99a63'))
    bag.position.y=-0.02; carriedBag.add(bag)
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.08,0.012,5,12,Math.PI),material('#79583e'))
    handle.position.y=0.18; handle.rotation.z=Math.PI; carriedBag.add(handle)
    carriedBag.position.set(0.46,-0.42,-0.78)
    camera.add(carriedBag); scene.add(camera)
    const onHomeSound = (event:Event) => { const name=event.type; const tones:Record<string,number>={'family-life-toggle-seat':390,'family-life-toggle-bed':330,'family-life-toggle-sleep':280,'family-life-toggle-crouch':440,'family-life-toggle-baby':580,'family-life-shopping-bag':520}; playHomeSound(tones[name] ?? 460) }
    const soundEvents=['family-life-toggle-seat','family-life-toggle-bed','family-life-toggle-sleep','family-life-toggle-crouch','family-life-toggle-baby','family-life-shopping-bag']
    soundEvents.forEach(name=>window.addEventListener(name,onHomeSound))
    const setBagCount = (count:number) => { carriedBag.visible=count>0; carriedBag.scale.setScalar(Math.min(1.25,0.82+count*0.035)) }
    setBagCount(Object.values(readHousehold().shoppingBag).reduce((sum,value)=>sum+value,0))
    const onBagChange = (event:Event) => setBagCount((event as CustomEvent<{count:number}>).detail?.count ?? 0)
    const onPantryUpdate = (event:Event) => renderPantry((event as CustomEvent<Record<string,number>>).detail ?? {})
    window.addEventListener('family-life-shopping-bag',onBagChange)
    window.addEventListener('family-life-home-pantry-update',onPantryUpdate)

    const resize = () => {
      const width=Math.max(1,mount.clientWidth), height=Math.max(1,mount.clientHeight)
      camera.aspect=width/height; camera.updateProjectionMatrix(); viewCamera.aspect=width/height; viewCamera.updateProjectionMatrix(); renderer.setSize(width,height,false)
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(mount)
    let yaw=0, pitch=0, dragging=false, lastX=0, lastY=0
    let daughterPerspective=false
    const motherReturnPosition=new THREE.Vector3(0,1.62,5.5)
    let motherReturnYaw=0, motherReturnPitch=0
    let joystickForward=0, joystickSideways=0
    let sitting: string | null = null
    let lying=false
    let sleeping=false
    let crouching=false
    const standingPosition = new THREE.Vector3(0,1.62,5.5)
    const movementKeys=new Set<string>()
    let physicsPlayer: RapierPlayer | null = null
    const teleportPlayer=(x:number,y:number,z:number)=>{
      if(physicsPlayer) physicsPlayer.teleport(x,y,z)
      else camera.position.set(x,y,z)
    }
    const onCameraModeChange=(event:Event)=>{
      const requested=(event as CustomEvent<{mode:'first'|'third-back'|'third-front'}>).detail?.mode
      if(!requested || !['first','third-back','third-front'].includes(requested)) return
      if(daughterPerspective && requested!=='first'){setMessage('La cámara de mamá está disponible al volver a su personaje.');return}
      activeCameraMode=requested
      if(motherAvatar) motherAvatar.visible=requested!=='first'
      mother.visible=requested==='first'
      if(babyLocation==='carried') setBabyLocation('carried')
      setMessage(requested==='first'?'📷 Cámara en primera persona.':requested==='third-back'?'📷 Cámara en tercera persona, detrás de mamá.':'📷 Cámara frontal: ves a mamá y al bebé de frente.')
    }
    window.addEventListener('family-life-camera-mode',onCameraModeChange)
    const onPerspectiveChange=(event:Event)=>{
      const requested=(event as CustomEvent<{perspective:'mother'|'daughter'}>).detail?.perspective
      if(requested==='daughter' && !daughterPerspective){
        activeCameraMode='first'; mother.visible=true; if(motherAvatar) motherAvatar.visible=false; if(babyLocation==='carried') setBabyLocation('carried')
        motherReturnPosition.copy(camera.position); motherReturnYaw=yaw; motherReturnPitch=pitch
        const age=calendarRef.current.daughterAge
        const eyeHeight=age===0?0.72:age<=2?0.92:age<=5?1.08:age<=12?1.28:1.5
        const spawn={x:age===0?-5.3:-4.45,z:age===0?-5.05:-4.0}
        daughterPerspective=true; sitting=null; lying=false; sleeping=false; crouching=false
        physicsPlayer?.setCrouching(false)
        teleportPlayer(spawn.x,eyeHeight,spawn.z); yaw=age===0?Math.PI:0; pitch=0
        setMessage('👧 Ahora controlas a '+babyName+'. Explora la casa desde su altura.')
      } else if(requested==='mother' && daughterPerspective){
        daughterPerspective=false
        teleportPlayer(motherReturnPosition.x,motherReturnPosition.y,motherReturnPosition.z)
        yaw=motherReturnYaw; pitch=motherReturnPitch
        setMessage('👩 Volviste a controlar a mamá.')
      }
    }
    window.addEventListener('family-life-perspective',onPerspectiveChange)
    const onTableMeal=(event:Event)=>{tableMeal.visible=Boolean((event as CustomEvent<{served:boolean}>).detail?.served)}
    const onFamilyInteraction=(event:Event)=>{
      const action=(event as CustomEvent<{action:'carry'|'milk'|'play-mom'|'play-dad'}>).detail?.action
      if(!action || !daughterPerspective){setMessage('Cambia a la perspectiva de '+babyName+' para interactuar con mamá y papá.');return}
      familyInteractionAction=action; familyInteractionUntil=performance.now()*0.001+3.8
      if(action==='play-dad') familyBrain.father='play'; else familyBrain.mother=action==='play-mom'?'play':'check-child'
      setMessage(action==='carry'?'🤱 Mamá se acerca para cargarte.':action==='milk'?'🍼 Mamá te está dando la mamadera.':action==='play-dad'?'👨 Papá viene a jugar contigo.':'💗 Mamá viene a jugar contigo.')
    }
    window.addEventListener('family-life-table-meal',onTableMeal)
    window.addEventListener('family-life-family-interaction',onFamilyInteraction)
    // Los puntos de postura quedan junto al mueble, no dentro de sus colisionadores.
    const seatSpots=[
      {label:'sillón',x:-5.3,y:1.12,z:-0.98,yaw:0},
      {label:'banco de la sala',x:-5.3,y:1.12,z:2.98,yaw:Math.PI},
      {label:'silla del comedor',x:2.2,y:1.12,z:0.02,yaw:0},
      {label:'silla del comedor',x:2.2,y:1.12,z:3.58,yaw:Math.PI},
      {label:'silla del comedor',x:-0.02,y:1.12,z:1.7,yaw:Math.PI/2},
      {label:'silla del comedor',x:4.62,y:1.12,z:1.7,yaw:-Math.PI/2}
    ]
    const onSeatToggle=()=>{
      if(lying || crouching) return
      if(sitting){
        sitting=null
        physicsPlayer?.setCrouching(false)
        teleportPlayer(standingPosition.x,standingPosition.y,standingPosition.z)
        pitch=0
        setMessage('Te levantaste. Ya puedes caminar por la casa.')
        return
      }
      const nearest=seatSpots
        .map(spot=>({...spot,distance:Math.hypot(camera.position.x-spot.x,camera.position.z-spot.z)}))
        .sort((a,b)=>a.distance-b.distance)[0]
      if(!nearest || nearest.distance>2.4){
        setMessage('Acércate a una silla o al sillón para sentarte.')
        return
      }
      standingPosition.copy(camera.position)
      physicsPlayer?.setCrouching(true)
      teleportPlayer(nearest.x,nearest.y,nearest.z)
      yaw=nearest.yaw; pitch=0; sitting=nearest.label
      setMessage(`Te sentaste en el ${nearest.label}. Pulsa Sentarse / levantarse para continuar.`)
    }
    let bathActive=false
    const onBathStart=()=>{if(bathActive)return;const distance=Math.hypot(camera.position.x-10.8,camera.position.z+3.7);if(distance>3.1){window.dispatchEvent(new Event('family-life-bath-denied'));return}bathActive=true;bathBubbles.forEach(bubble=>bubble.visible=true);window.dispatchEvent(new Event('family-life-bath-started'));window.setTimeout(()=>{bathActive=false;bathBubbles.forEach(bubble=>bubble.visible=false)},6500)}
    window.addEventListener('family-life-start-bath',onBathStart)
    const onBedToggle=()=>{
      if(sitting || crouching) return
      if(lying){
        sleeping=false
        lying=false
        physicsPlayer?.setCrouching(false)
        teleportPlayer(standingPosition.x,standingPosition.y,standingPosition.z)
        camera.rotation.z=0; pitch=0
        setMessage('Te levantaste de la cama. Ya puedes caminar.')
        return
      }
      const bedDistance=Math.hypot(camera.position.x-5.6,camera.position.z-4.9)
      if(bedDistance>3.0){
        setMessage('Acércate a la cama para acostarte.')
        return
      }
      standingPosition.copy(camera.position)
      physicsPlayer?.setCrouching(true)
      // Posición lateral junto a la cama: evita teletransportar al jugador dentro del colchón.
      teleportPlayer(3.55,1.02,4.9)
      yaw=-Math.PI/2; pitch=0.12; camera.rotation.z=0
      lying=true; sleeping=false
      setMessage('Te acostaste en la cama. Puedes dormir o levantarte.')
    }
    const onSleepToggle=()=>{
      if(!lying){
        setMessage('Primero acuéstate en la cama para poder dormir.')
        return
      }
      const startingSleep = !sleeping
      sleeping=startingSleep
      pitch=sleeping?0.32:0.12
      if (startingSleep) {
        const nextMorning = advanceToNextMorning(calendarRef.current)
        calendarRef.current = nextMorning
        setGameCalendar(nextMorning)
      }
      setMessage(sleeping?'Dormiste y amaneció. El calendario avanzó hasta las 8:00 AM.':'Despertaste. Sigues acostado; puedes levantarte.')
    }
    const onStrollerToggle=()=>{
      if(calendarRef.current.daughterAge > 0 || babyCarried){setMessage('El carrito es para la etapa de bebé.');return}
      if(!strollerPushing){
        const distance=Math.hypot(camera.position.x-babyStroller.position.x,camera.position.z-babyStroller.position.z)
        if(distance>2.8){setMessage('Acércate al carrito para empezar a empujarlo.');return}
        strollerPushing=true
        setBabyLocation('stroller')
        setMessage('Empujas el carrito de '+babyName+'. Usa el joystick para pasear por la casa.')
      }else{
        strollerPushing=false
        babyStroller.position.set(-3.55,0,-4.75)
        babyStroller.rotation.set(0,0,0)
        setBabyLocation('crib')
        setMessage('Dejaste el carrito estacionado junto a la cuna.')
      }
    }
    const onBabyToggle=()=>{
      if(strollerPushing){setMessage('Primero estaciona el carrito para cargar a '+babyName+'.');return}
      if(calendarRef.current.daughterAge > 0){
        setMessage(`${babyName} ya creció. Ahora puede caminar y jugar; ya no necesita que la cargues como bebé.`)
        return
      }
      if(!babyCarried){
        const distance=Math.hypot(camera.position.x-crib.position.x,camera.position.z-crib.position.z)
        if(distance>2.6){
          setMessage(`Acércate a la cuna de ${babyName} para cargarla.`)
          return
        }
        setBabyLocation('carried')
        setMessage(`Estás cargando a ${babyName}. La bebé está apoyada en tus brazos.`)
      } else {
        const distance=Math.hypot(camera.position.x-crib.position.x,camera.position.z-crib.position.z)
        if(distance>2.6){
          setMessage('Acércate a la cuna para dejar a la bebé en una superficie segura.')
          return
        }
        setBabyLocation('crib')
        setMessage(`Dejaste a ${babyName} en su cuna.`)
      }
    }
    const onCrouchToggle=()=>{
      if(lying || sitting) return
      crouching=!crouching
      physicsPlayer?.setCrouching(crouching)
      teleportPlayer(camera.position.x,crouching?1.08:1.62,camera.position.z)
      setMessage(crouching?'Te agachaste. Puedes acercarte a la bebé y a objetos bajos.':'Te pusiste de pie.')
    }
    const movePlayer=(delta:number)=>{
      if(sitting || lying) return
      let forward=joystickForward+(movementKeys.has('w')||movementKeys.has('arrowup')?1:0)-(movementKeys.has('s')||movementKeys.has('arrowdown')?1:0)
      let sideways=joystickSideways+(movementKeys.has('d')||movementKeys.has('arrowright')?1:0)-(movementKeys.has('a')||movementKeys.has('arrowleft')?1:0)
      const length=Math.hypot(forward,sideways)
      if(length>1){forward/=length;sideways/=length}
      const distance=2.0*delta
      physicsPlayer?.move((-Math.sin(yaw)*forward+Math.cos(yaw)*sideways)*distance,(-Math.cos(yaw)*forward-Math.sin(yaw)*sideways)*distance)
    }
    const onMove=(event:Event)=>{const d=(event as CustomEvent<{forward:number;sideways:number}>).detail;if(d){joystickForward=d.forward;joystickSideways=d.sideways}}
    const onKey=(event:KeyboardEvent)=>{
      const key=event.key.toLowerCase()
      if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(key)){movementKeys.add(key);event.preventDefault()}
    }
    const onKeyUp=(event:KeyboardEvent)=>movementKeys.delete(event.key.toLowerCase())
    const onDown=(event:PointerEvent) => {
      dragging=true; lastX=event.clientX; lastY=event.clientY; renderer.domElement.setPointerCapture(event.pointerId)
    }
    const onDrag=(event:PointerEvent) => {
      if(!dragging)return
      yaw-=(event.clientX-lastX)*0.003; pitch=THREE.MathUtils.clamp(pitch-(event.clientY-lastY)*0.003,-0.62,0.62); lastX=event.clientX; lastY=event.clientY
    }
    const onUp=()=>{dragging=false}
    window.addEventListener('family-life-move',onMove)
    window.addEventListener('family-life-toggle-seat',onSeatToggle)
    window.addEventListener('family-life-toggle-bed',onBedToggle)
    window.addEventListener('family-life-toggle-sleep',onSleepToggle)
    window.addEventListener('family-life-toggle-crouch',onCrouchToggle)
    window.addEventListener('family-life-toggle-baby',onBabyToggle)
    window.addEventListener('family-life-toggle-stroller',onStrollerToggle)
    window.addEventListener('keydown',onKey)
    window.addEventListener('keyup',onKeyUp)
    renderer.domElement.addEventListener('pointerdown',onDown)
    renderer.domElement.addEventListener('pointermove',onDrag)
    renderer.domElement.addEventListener('pointerup',onUp)
    renderer.domElement.addEventListener('pointercancel',onUp)
    void createRapierPlayer(scene,camera,{minX:-8.15,maxX:12.15,minZ:-6.15,maxZ:6.15}).then(player=>{
      if(active) {
        physicsPlayer=player
        player.setCrouching(crouching || sitting !== null || lying)
      } else player.dispose()
    }).catch(error=>console.error('Rapier initialization failed:',error))
    let active=true, frame=0
    const movementClock=new THREE.Clock()
    const animate=()=>{ if(!active)return; frame=requestAnimationFrame(animate); const delta=Math.min(movementClock.getDelta(),0.05); movePlayer(delta); const moving=Math.abs(joystickForward)+Math.abs(joystickSideways)+movementKeys.size>0; if(strollerPushing){const forwardX=-Math.sin(yaw),forwardZ=-Math.cos(yaw);babyStroller.position.set(camera.position.x+forwardX*1.28,0,camera.position.z+forwardZ*1.28);babyStroller.rotation.y=yaw; if(moving) strollerWheels.forEach(wheel=>wheel.rotation.x+=delta*2.0); babyStroller.position.y=moving?Math.abs(Math.sin(performance.now()*0.018))*0.012:0;} const t=performance.now()*0.001; if(babyLocation==='crib'){cribBaby.position.y=Math.sin(t*2.3)*0.018;cribBaby.rotation.z=Math.sin(t*1.65)*0.025;}
      if(t>=familyBrain.nextDecisionAt){
        const needs=(()=>{try{return JSON.parse(localStorage.getItem('family-life-baby-care-v1')||'{"hunger":58,"happiness":76,"energy":82,"thirst":90,"hygiene":90}') }catch{return {hunger:58,happiness:76,energy:82,thirst:90,hygiene:90}}})()
        const updated=updateFamilyBrain(familyBrain,t,{hunger:needs.hunger??58,happiness:needs.happiness??76,energy:needs.energy??82,thirst:needs.thirst??90,hygiene:needs.hygiene??90},calendarRef.current.daughterAge)
        familyBrain.mother=updated.mother; familyBrain.father=updated.father; familyBrain.line=updated.line; familyBrain.nextDecisionAt=updated.nextDecisionAt
        if(updated.line!==lastFamilyLine){lastFamilyLine=updated.line}
      }
      const childPosition=calendarRef.current.daughterAge===0?new THREE.Vector3(-4.15,0,-4.65):(daughterStageModels.find(model=>model.visible)?.position.clone()??new THREE.Vector3(-3.75,0,-4.45))
      if(familyBrain.mother==='prepare-care') familyTarget.set(-6.5,0,-5.7)
      else if(familyBrain.mother==='play') familyTarget.copy(daughterPerspective?camera.position:childPosition)
      else if(familyBrain.mother==='rest') familyTarget.set(-2.75,0,0.95)
      else familyTarget.copy(childPosition)
      mother.position.lerp(familyTarget,Math.min(1,delta*0.48))
      const motherDx=familyTarget.x-mother.position.x, motherDz=familyTarget.z-mother.position.z
      if(Math.hypot(motherDx,motherDz)>0.12) mother.rotation.y=Math.atan2(-motherDx,-motherDz)
      motherHead.rotation.y=Math.sin(t*0.7)*0.06
      const interactionActive=t<familyInteractionUntil
      motherArms.rotation.x=interactionActive && familyInteractionAction==='carry'?-0.72:familyBrain.mother==='play'||(interactionActive&&familyInteractionAction==='play-mom')?Math.sin(t*4)*0.42:familyBrain.mother==='prepare-care'||(interactionActive&&familyInteractionAction==='milk')?Math.sin(t*3)*0.22:0
      dadArms.rotation.x=familyBrain.father==='play'||(interactionActive&&familyInteractionAction==='play-dad')?Math.sin(t*3.5)*0.3:familyBrain.father==='check-child'?Math.sin(t*1.8)*0.08:0
      if(interactionActive && daughterPerspective && familyInteractionAction==='carry') camera.position.y=THREE.MathUtils.lerp(camera.position.y,1.28,delta*1.7)
      else if(daughterPerspective){const age=calendarRef.current.daughterAge;const targetHeight=age===0?0.72:age<=2?0.92:age<=5?1.08:age<=12?1.28:1.5;camera.position.y=THREE.MathUtils.lerp(camera.position.y,targetHeight,delta*1.4)}
      if(t>=familyInteractionUntil) familyInteractionAction=null
      if(bathActive)bathBubbles.forEach((bubble,index)=>{bubble.position.y=0.66+Math.floor(index/3)*0.09+Math.sin(t*3+index)*0.12}); houseDoors.forEach(door=>{const dx=camera.position.x-door.x,dz=camera.position.z-door.z;const near=Math.hypot(dx,dz)<1.9;const side=door.axis==='z'?(dx>=0?1:-1):(dz<=0?1:-1);const target=near?side*Math.PI/2:0;door.hinge.rotation.y=THREE.MathUtils.lerp(door.hinge.rotation.y,target,0.09)}); camera.rotation.y=yaw; camera.rotation.x=pitch; if(motherAvatar && activeCameraMode!=='first' && !daughterPerspective){motherAvatar.position.set(camera.position.x,0,camera.position.z);motherAvatar.rotation.y=yaw;motherAvatar.position.y=moving?Math.abs(Math.sin(t*9))*0.025:0;} dad.position.x=3.9; dad.position.z=-1.1; dadHead.rotation.y=Math.sin(t*0.5)*0.08; hair.rotation.y=dadHead.rotation.y; dadBody.rotation.y=Math.sin(t*0.4)*0.025; grandmaHead.rotation.y=Math.sin(t*0.38)*0.07; grandmaSmile.scale.x=1.4+Math.sin(t*0.7)*0.08; dogTail.rotation.y=Math.sin(t*7)*0.55; dogHead.rotation.y=Math.sin(t*1.1)*0.08; catTail.rotation.y=Math.sin(t*3.8)*0.32; catHead.rotation.y=Math.sin(t*0.8)*0.06; updateDaughterAppearance(calendarRef.current.daughterAge); if(daughterPerspective){daughterStageModels.forEach(model=>model.visible=false); cribBaby.visible=calendarRef.current.daughterAge<=0 && babyLocation==='crib'; babyStroller.visible=false;} daughterAnimationRigs.forEach((rig,index)=>{if(!rig.model.visible || daughterPerspective)return;const stage=rig.stage;const elapsed=Math.max(0,t-daughterActionStarted);const toddler=stage===1;const child=stage===2;const pace=daughterAction==='run'?(toddler?7.2:child?9.2:10.2):daughterAction==='walk'?(toddler?4.0:child?5.2:5.8):daughterAction==='play'?(toddler?5.6:child?6.8:5.2):2.2;const stride=daughterAction==='run'?(toddler?0.48:child?0.72:0.62):daughterAction==='walk'?(toddler?0.28:child?0.43:0.34):daughterAction==='play'?0.38:0;const wave=Math.sin(elapsed*pace+index*0.35);const sit=daughterAction==='sit'?1:0;const sleep=daughterAction==='sleep'?1:0;const play=daughterAction==='play'?1:0;const moving=daughterAction==='walk'||daughterAction==='run'||daughterAction==='play';rig.legs.forEach((leg,side)=>{const sign=side===0?1:-1;leg.rotation.x=moving?wave*stride*sign:0;leg.rotation.z=sit?(side===0?0.55:-0.55):sleep?0:0});rig.arms.forEach((arm,side)=>{const sign=side===0?1:-1;arm.rotation.x=moving?-wave*stride*0.55*sign:0;arm.rotation.z=(side===0?1:-1)*(sit?0.78:play?0.95: sleep?0.12:0.08)});rig.model.rotation.z=sleep?-Math.PI/2:sit?(toddler?-0.12:child?-0.16:-0.1):0;rig.model.position.y=sleep?0.55+Math.sin(elapsed*1.5)*0.008:sit?0.02:(moving?Math.abs(Math.sin(elapsed*pace*2))*((toddler?0.035:child?0.055:0.045)+play*0.035):Math.sin(t*2.1+index)*0.008);if(moving){const radius=toddler?0.34:child?0.52:0.44;const travel=elapsed*(daughterAction==='run'?(toddler?0.42:0.62):daughterAction==='walk'?(toddler?0.22:0.32):0.25);rig.model.position.x=rig.baseX+Math.sin(travel)*radius;rig.model.position.z=rig.baseZ+Math.cos(travel*0.7)*radius*0.45;rig.model.rotation.y=Math.cos(travel)*0.5}else if(sleep){rig.model.position.x=-2.75;rig.model.position.z=-5.55;rig.model.rotation.y=0}else{rig.model.position.x=rig.baseX;rig.model.position.z=rig.baseZ;rig.model.rotation.y=0}}); /* La bebé permanece quieta; solo cambia de lugar mediante acciones explícitas. */ eatingProp.visible=eatingRef.current; if(eatingRef.current){eatingProp.position.y=-0.32+Math.abs(Math.sin(t*8))*0.075;eatingProp.rotation.z=Math.sin(t*8)*0.18;eatingProp.scale.setScalar(0.92+Math.abs(Math.sin(t*8))*0.12)}else{eatingProp.position.set(0.3,-0.32,-0.72);eatingProp.rotation.set(0,0,0);eatingProp.scale.setScalar(1)}  kitchenPot.rotation.y=kitchenActionRef.current==='meal'?Math.sin(t*5)*0.06:0; steamPuffs.forEach((puff,i)=>{puff.visible=kitchenActionRef.current==='meal';puff.position.y=0.34+((t*0.5+i*0.3)%0.5);puff.scale.setScalar(0.6+Math.sin(t*4+i)*0.15)}); kitchenBottle.rotation.z=kitchenActionRef.current==='bottle'?Math.sin(t*4)*0.08:0; petDog.position.x=-7.0+Math.sin(t*0.22)*0.34; petCat.position.x=-7.75+Math.sin(t*0.16+1.4)*0.22; petCat.position.z=3.05+Math.cos(t*0.2)*0.18; if(activeCameraMode==='first' || daughterPerspective){viewCamera.position.copy(camera.position);viewCamera.quaternion.copy(camera.quaternion)}else{const forward=new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw));viewCamera.position.copy(camera.position).addScaledVector(forward,activeCameraMode==='third-back'?-3.15:3.15);viewCamera.position.y=camera.position.y+0.95;viewCamera.lookAt(camera.position.x,1.02,camera.position.z);} renderer.render(scene,viewCamera) }
    animate()

    return () => {
      active=false; cancelAnimationFrame(frame); observer.disconnect()
      physicsPlayer?.dispose(); physicsPlayer=null
      window.removeEventListener('family-life-camera-mode',onCameraModeChange); window.removeEventListener('family-life-perspective',onPerspectiveChange); window.removeEventListener('family-life-table-meal',onTableMeal); window.removeEventListener('family-life-family-interaction',onFamilyInteraction); window.removeEventListener('family-life-start-bath',onBathStart)
      window.removeEventListener('family-life-move',onMove); window.removeEventListener('family-life-toggle-seat',onSeatToggle); window.removeEventListener('family-life-toggle-bed',onBedToggle); window.removeEventListener('family-life-toggle-sleep',onSleepToggle); window.removeEventListener('family-life-toggle-crouch',onCrouchToggle); window.removeEventListener('family-life-toggle-baby',onBabyToggle); window.removeEventListener('family-life-toggle-stroller',onStrollerToggle); window.removeEventListener('family-life-daughter-action',onDaughterAction); window.removeEventListener('keydown',onKey); window.removeEventListener('keyup',onKeyUp)
      window.removeEventListener('family-life-shopping-bag',onBagChange); window.removeEventListener('family-life-home-pantry-update',onPantryUpdate)
      window.removeEventListener('family-life-pet-pat',petMessage); soundEvents.forEach(name=>window.removeEventListener(name,onHomeSound))
      renderer.domElement.removeEventListener('pointerdown',onDown); renderer.domElement.removeEventListener('pointermove',onDrag); renderer.domElement.removeEventListener('pointerup',onUp); renderer.domElement.removeEventListener('pointercancel',onUp)
      scene.traverse(object=>{ if(object instanceof THREE.Mesh){object.geometry.dispose(); const mats=Array.isArray(object.material)?object.material:[object.material]; mats.forEach(m=>m.dispose())} })
      renderer.dispose(); renderer.domElement.remove()
    }
  }, [])

  const celebrateDaughterBirthday = () => {
    const age = gameCalendar.pendingBirthdayAge
    if (age === null) return
    const celebrated = { ...calendarRef.current, pendingBirthdayAge: null }
    calendarRef.current = celebrated
    setGameCalendar(celebrated)
    saveGameCalendar(celebrated)
    setMessage(`🎉 ¡Feliz cumpleaños, ${babyName}! Ahora tiene ${age} ${age === 1 ? 'año' : 'años'}. La familia está de celebración.`)
    playHomeSound(760)
  }

  return (
    <main className="hospital-game home-game">
      <div className="hospital-view" ref={mountRef} />
      <header className="game-hud">
        <button className="hud-back" onClick={onBackToHospital}>← Hospital</button>
        <div><strong>MI CASA</strong><span>Un hogar para crecer juntos</span></div>
        <button className="hud-back" onClick={onGoMarket}>🛒 Supermercado</button>
      </header>
      <div className="game-message">{message}</div>
      <button className="hud-back" style={{position:'absolute',top:76,right:12,zIndex:25}} onClick={togglePerspective}>{playerPerspective==='mother'?'👧 Jugar como '+babyName:'👩 Volver a mamá'}</button>
      {playerPerspective==='mother' && <button className="hud-back" style={{position:'absolute',top:122,right:12,zIndex:25}} onClick={toggleCameraMode}>{cameraMode==='first'?'🎥 Tercera persona':cameraMode==='third-back'?'↪ Cámara frontal':'👁 Primera persona'}</button>}
      <section className="home-calendar-panel" style={{position:'absolute',top:76,left:12,zIndex:20,padding:'8px 10px',borderRadius:10,background:'rgba(20,29,38,0.82)',color:'#fff',fontSize:12,lineHeight:1.45,maxWidth:230}}>
        <strong>📅 {formatGameDate(gameCalendar)}</strong>
        <div>🕒 {formatGameTime(gameCalendar.minuteOfDay)}</div>
        <div>👧 {babyName} · {gameCalendar.daughterAge} {gameCalendar.daughterAge === 1 ? 'año' : 'años'} · {getDaughterAgeStage(gameCalendar.daughterAge)}</div>
        {gameCalendar.pendingBirthdayAge !== null && <button onClick={celebrateDaughterBirthday} style={{marginTop:6,width:'100%'}}>🎂 Celebrar cumpleaños</button>}
      </section>
      <div className="home-crosshair" aria-hidden="true"><span /></div>
      <div className="home-room-label">SALA · COCINA · COMEDOR · DORMITORIOS · 👶 {babyName}</div>
      <div className={`home-stock portrait-panel ${mobilePanel==='inventory'?'portrait-panel-open':''}`}>
        <header className="portrait-panel-title"><strong>🛍️ COMPRAS Y CASA</strong><button onClick={()=>setMobilePanel(null)}>Cerrar</button></header>
        <span>🛍️ Bolsa: <b>{bagCount}</b></span>
        <span>🥫 Despensa: <b>{pantryCount}</b></span>
        <button onClick={unloadGroceries} disabled={!bagCount}>Guardar compras</button>
        <button onClick={onGoMarket}>Ir al supermercado</button><button onClick={onGoDistrict}>🏬 Centro comercial</button>
        <button onClick={() => setPantryOpen(value => !value)}>Ver despensa</button>
        <button onClick={() => setSoundEnabled(value=>!value)}>{soundEnabled?'🔊 Sonidos ON':'🔇 Sonidos OFF'}</button>
      </div>
      {pantryOpen && <section className="home-pantry"><header><strong>DESPENSA FAMILIAR</strong><button onClick={() => setPantryOpen(false)}>×</button></header>{HOUSEHOLD_CATALOG.filter(item=>item.category==='food'&&(household.inventory[item.id]??0)>0).map(item=><div key={item.id}><span>{item.name}</span><b>x{household.inventory[item.id]}</b></div>)}{pantryCount===0&&<p>La despensa está vacía. Lleva compras desde la tienda para guardarlas aquí.</p>}</section>}
      <div className="movement-joystick" ref={joystickRef} aria-label="Joystick de movimiento" onPointerDown={event=>{joystickPointer.current=event.pointerId;event.currentTarget.setPointerCapture(event.pointerId);updateJoystick(event)}} onPointerMove={updateJoystick} onPointerUp={endJoystick} onPointerCancel={endJoystick}>
        <div className="joystick-thumb" style={{transform:`translate(calc(-50% + ${stick.x}px), calc(-50% + ${stick.y}px))`}} />
      </div>
      <div className="home-hint">Desliza la pantalla para mirar · Joystick para caminar</div>
      <section className={`family-care-panel portrait-panel ${mobilePanel==='family'?'portrait-panel-open':''}`}>
        <header className="portrait-panel-title"><strong>🐾 FAMILIA Y MASCOTAS</strong><button onClick={()=>setMobilePanel(null)}>Cerrar</button></header>
        <header><strong>🐾 FAMILIA Y MASCOTAS</strong><button onClick={()=>setFamilyPanel(v=>!v)}>{familyPanel?"Ocultar":"Mostrar"}</button></header>
        {familyPanel && <>
          <div className="family-care-row"><span>🐶 Perrito · ánimo</span><b>{petCare.dogMood}%</b></div>
          <div className="family-care-meter"><i style={{width:petCare.dogMood+"%"}}/></div>
          <div className="family-care-row"><span>🐱 Gatita · ánimo</span><b>{petCare.catMood}%</b></div>
          <div className="family-care-meter"><i style={{width:petCare.catMood+"%"}}/></div>
          <div className="family-care-row"><span>🥣 Croquetas</span><b>{petCare.food}</b></div>
          <div className="family-care-actions"><button onClick={feedPets}>🥣 Dar comida</button><button onClick={petDogAction}>🐶 Acariciar perro</button><button onClick={petCatAction}>🐱 Acariciar gato</button><button onClick={grandmaVisit}>👵 Hablar con abuelita</button></div>
          <small>Las mascotas pasean suavemente por la sala. Tus cuidados y visitas se guardan en esta tablet.</small>
        </>}
      </section>
            <nav className="portrait-dock" aria-label="Controles de casa">
        <button onClick={()=>setMobilePanel(v=>v==='inventory'?null:'inventory')}>🛍️ Casa</button>
        <button onClick={()=>setMobilePanel(v=>v==='baby'?null:'baby')}>👶 Bebé</button>
        <button onClick={()=>setMobilePanel(v=>v==='kitchen'?null:'kitchen')}>🍲 Cocina</button>
        <button onClick={()=>setMobilePanel(v=>v==='family'?null:'family')}>🐾 Familia</button>
        <button onClick={()=>setMobilePanel(v=>v==='posture'?null:'posture')}>🎮 Acciones</button>
        <button onClick={()=>setMobilePanel(v=>v==='work'?null:'work')}>💼 Trabajo</button>
      </nav>      <section className={`home-eating portrait-panel ${mobilePanel==='eat'?'portrait-panel-open':''}`}>
        <header className="portrait-panel-title"><strong>🍽️ COMER</strong><button onClick={()=>setMobilePanel(null)}>Cerrar</button></header>
        <select value={foodChoice} onChange={event=>setFoodChoice(event.target.value)}><option value="">Elige alimento</option>{availableFoods.map(item=><option key={item.id} value={item.id}>{item.name} · x{household.inventory[item.id]}</option>)}</select><button onClick={eatFood} disabled={isEating||!availableFoods.some(item=>item.id===foodChoice)}>{isEating ? "Comiendo…" : "Comer"}</button>
      </section>
      <section className={`mom-work-panel portrait-panel ${mobilePanel==='work'?'portrait-panel-open':''}`}>
        <header className="portrait-panel-title"><strong>💼 TRABAJO DE MAMÁ</strong><button onClick={()=>setMobilePanel(null)}>Cerrar</button></header>
        <p>Elige un empleo para mamá. Cada turno dura 3 horas dentro del juego.</p>
        <label>Empleo
          <select value={momJob} onChange={event=>setMomJob(event.target.value as MomJob)} disabled={workMinutesRemaining>0}>
            {Object.entries(momJobs).map(([id,job])=><option key={id} value={id}>{job.name} · ${job.salary.toLocaleString('es-CL')} por turno</option>)}
          </select>
        </label>
        <strong>💰 Dinero familiar: ${household.money.toLocaleString('es-CL')}</strong>
        {workMinutesRemaining>0 ? <><div className="mom-work-progress"><i style={{width:`${Math.max(0,100-workMinutesRemaining/180*100)}%`}}/></div><small>Turno en curso · quedan {Math.ceil(workMinutesRemaining)} minutos de juego.</small></> : <button onClick={()=>{setWorkMinutesRemaining(180);workPaidRef.current=false;setMessage('💼 Mamá comenzó su turno de trabajo. ¡Ánimo!')}}>▶ Comenzar turno de trabajo</button>}
        <small>El sueldo se deposita automáticamente al terminar el turno y se guarda en el dinero familiar, que también se usa en el supermercado.</small>
      </section>
      <section className={`baby-care-panel portrait-panel ${mobilePanel==='baby'?'portrait-panel-open':''}`}>
        <header className="portrait-panel-title"><strong>👶 CUIDADOS DE {babyName.toUpperCase()}</strong><button onClick={()=>setMobilePanel(null)}>Cerrar</button></header>
        <div className="baby-stat"><span>🍼 Hambre</span><b>{babyCare.hunger}%</b><i><em style={{width:babyCare.hunger+'%'}}/></i></div>
        <div className="baby-stat"><span>💗 Felicidad</span><b>{babyCare.happiness}%</b><i><em style={{width:babyCare.happiness+'%'}}/></i></div>
        <div className="baby-stat"><span>🌙 Energía</span><b>{babyCare.energy}%</b><i><em style={{width:babyCare.energy+'%'}}/></i></div>
        <div className="baby-stat"><span>💧 Sed</span><b>{babyCare.thirst}%</b><i><em style={{width:babyCare.thirst+'%'}}/></i></div>
        <div className="baby-stat"><span>🧼 Higiene</span><b>{babyCare.hygiene}%</b><i><em style={{width:babyCare.hygiene+'%'}}/></i></div>
        <div className="baby-action-grid">
          <button onClick={feedBaby} disabled={!babyCare.preparedBottle}>🍼 Dar mamadera {babyCare.preparedBottle?'(lista)':''}</button>
          <button onClick={sootheBaby}>💗 Calmar y hablar</button>
          <button onClick={playWithBaby}>🧸 Jugar un rato</button>
          <button onClick={settleBabyToSleep}>🌙 Ayudar a dormir</button>
          <button onClick={giveWater}>💧 Dar agua</button>
          <button onClick={batheDaughter} disabled={bathing}>{bathing?'🫧 Bañando…':'🛁 Bañar en la bañera'}</button>
          <button onClick={restDaughter}>😴 Descansar</button>
          <button onClick={()=>window.dispatchEvent(new Event('family-life-toggle-baby'))} disabled={gameCalendar.daughterAge>0}>🤱 Cargar / dejar bebé</button>
        </div>
        {playerPerspective==='daughter' && <><header className="portrait-panel-title"><strong>👨‍👩‍👧 FAMILIA CONTIGO</strong></header><div className="baby-action-grid"><button onClick={()=>requestFamilyInteraction('carry')}>🤱 Pedir a mamá que te cargue</button><button onClick={()=>{requestFamilyInteraction('milk');feedBaby()}} disabled={!babyCare.preparedBottle}>🍼 Pedir leche a mamá</button><button onClick={()=>{requestFamilyInteraction('play-mom');playWithBaby()}}>🧸 Jugar con mamá</button><button onClick={()=>{requestFamilyInteraction('play-dad');playWithBaby()}}>⚽ Jugar con papá</button></div></>}
        <small>Las cinco necesidades disminuyen gradualmente y se guardan en esta tablet. Las acciones de cuidado las recuperan.</small>
        {gameCalendar.daughterAge>0 && <>
          <header className="portrait-panel-title"><strong>👧 ACCIONES DE {babyName.toUpperCase()}</strong></header>
          <div className="baby-action-grid">
            <button onClick={()=>window.dispatchEvent(new CustomEvent('family-life-daughter-action',{detail:{action:'walk'}}))}>🚶 Caminar</button>
            <button onClick={()=>window.dispatchEvent(new CustomEvent('family-life-daughter-action',{detail:{action:'run'}}))}>🏃 Correr</button>
            <button onClick={()=>window.dispatchEvent(new CustomEvent('family-life-daughter-action',{detail:{action:'sit'}}))}>🪑 Sentarse</button>
            <button onClick={()=>window.dispatchEvent(new CustomEvent('family-life-daughter-action',{detail:{action:'play'}}))}>🧸 Jugar</button>
            <button onClick={()=>window.dispatchEvent(new CustomEvent('family-life-daughter-action',{detail:{action:'sleep'}}))}>🌙 Dormir</button>
            <button onClick={()=>window.dispatchEvent(new CustomEvent('family-life-daughter-action',{detail:{action:'idle'}}))}>✨ Volver a estar de pie</button>
          </div>
          <small>Los movimientos se adaptan a su etapa de crecimiento.</small>
        </>}
      </section>
      <section className={`kitchen-panel portrait-panel ${mobilePanel==='kitchen'?'portrait-panel-open':''}`}>
        <header className="portrait-panel-title"><strong>🍲 COCINA FAMILIAR</strong><button onClick={()=>setMobilePanel(null)}>Cerrar</button></header>
        <div className="kitchen-worktop"><span>🥣</span><span>🫕</span><span>🍼</span></div>
        {kitchenAction!=='idle'&&<div className="kitchen-progress"><div className="kitchen-progress-fill"/><b>{kitchenAction==='bottle'?'Preparando mamadera…':'Cocinando comida…'}</b></div>}
        <div className="kitchen-recipe"><strong>🍼 Leche para {babyName}</strong><small>Necesitas leche en la despensa y una mamadera comprada.</small><button onClick={()=>startKitchenAction('bottle')} disabled={kitchenAction!=='idle'||babyCare.preparedBottle}>Preparar mamadera</button></div>
        <div className="kitchen-recipe"><strong>🍲 Preparar comida</strong><select value={mealChoice} onChange={e=>setMealChoice(e.target.value as 'chickenRice'|'vegetableSoup')}><option value="chickenRice">Pollo con arroz</option><option value="vegetableSoup">Sopa de verduras</option></select><small>{mealChoice==='chickenRice'?'Requiere pollo, arroz y una olla.':'Requiere papas, zanahorias y una olla.'}</small><button onClick={()=>startKitchenAction('meal')} disabled={kitchenAction!=='idle'}>Cocinar</button><small>Porciones listas: {babyCare.mealsPrepared} · En mesa: {tableMealServed?'Sí':'No'}</small><button onClick={serveMeal} disabled={babyCare.mealsPrepared<1||tableMealServed}>🍽️ Poner comida en la mesa</button><button onClick={eatTableMeal} disabled={!tableMealServed}>😋 Comer</button></div>
        <small className="kitchen-note">Las animaciones y sonidos se reproducen mientras preparas cada receta.</small>
      </section>
      <div className={`home-posture-actions portrait-panel ${mobilePanel==='posture'?'portrait-panel-open':''}`}>
        <header className="portrait-panel-title"><strong>🎮 ACCIONES</strong><button onClick={()=>setMobilePanel(null)}>Cerrar</button></header>
        <button className="hud-back" onClick={() => window.dispatchEvent(new Event('family-life-toggle-seat'))}>🪑 Sentarse / levantarse</button>
        <button className="hud-back" onClick={() => window.dispatchEvent(new Event('family-life-toggle-bed'))}>🛏️ Acostarse / levantarse</button>
        <button className="hud-back" onClick={() => window.dispatchEvent(new Event('family-life-toggle-sleep'))}>🌙 Dormir / despertar</button>
        <button className="hud-back" onClick={() => window.dispatchEvent(new Event('family-life-toggle-crouch'))}>↘️ Agacharse / ponerse de pie</button>
        <button className="hud-back" onClick={() => window.dispatchEvent(new Event('family-life-toggle-baby'))}>👶 Cargar / dejar bebé</button>
        <button className="hud-back" onClick={() => window.dispatchEvent(new Event('family-life-toggle-stroller'))}>🛒 Empujar / estacionar carrito</button>
        <button className="hud-back" onClick={() => window.dispatchEvent(new Event('family-life-pet-pat'))}>🐾 Acariciar mascotas</button>
      </div>
    </main>
  )
}
