import { useEffect, useState } from 'react'
import HospitalScene from './game/HospitalScene'
import HomeScene from './game/HomeScene'
import SupermarketScene from './game/SupermarketScene'
import ShoppingDistrictScene from './game/ShoppingDistrictScene'
import HospitalDepartureScene from './game/HospitalDepartureScene'
import { scheduleBirthdayReminders } from './birthdayNotifications'
import { advanceGameMinutes, advanceToNextMorning, readGameCalendar, saveGameCalendar, GAME_MINUTES_PER_REAL_SECOND, type GameCalendar } from './game/gameCalendar'

type GameScene = 'menu' | 'hospital' | 'departure' | 'home' | 'market' | 'district'

function BirthdayCelebration({ onClose }: { onClose: () => void }) {
  return (
    <div className="birthday-overlay">
      <section className="birthday-scene" role="dialog" aria-modal="true" aria-labelledby="birthday-title">
        <button className="birthday-close" onClick={onClose} aria-label="Cerrar">×</button>
        <div className="birthday-confetti" aria-hidden="true">🎈 ✨ 🎉 🎊 ✨ 🎈</div>
        <h2 id="birthday-title">¡Feliz cumpleaños, Lion!</h2>
        <p>¡Hoy celebramos contigo! 💛</p>
        <div className="birthday-family" aria-label="Lion celebra con su familia">
          <div className="birthday-person"><span className="birthday-avatar lion-avatar">👦🏻</span><b>Lion</b></div>
          <div className="birthday-person"><span className="birthday-avatar">👩🏻</span><b>Mamá</b></div>
          <div className="birthday-person"><span className="birthday-avatar">👨🏻</span><b>Papá</b></div>
          <div className="birthday-person"><span className="birthday-avatar">👵🏻</span><b>Abuela</b></div>
        </div>
        <div className="birthday-cake" aria-label="Torta de cumpleaños"><span>🎂</span><b>¡Felicidades!</b></div>
        <p className="birthday-message">Un día lleno de cariño, alegría y recuerdos en familia.</p>
        <button className="primary-button birthday-thanks" onClick={onClose}>¡Gracias, familia!</button>
      </section>
    </div>
  )
}

function DaughterBirthdayCelebration({ name, age, onClose }: { name: string; age: number; onClose: () => void }) {
  return (
    <div className="birthday-overlay">
      <section className="birthday-scene daughter-birthday-scene" role="dialog" aria-modal="true" aria-labelledby="daughter-birthday-title">
        <div className="birthday-confetti" aria-hidden="true">🎈 ✨ 🎉 🎊 ✨ 🎈</div>
        <h2 id="daughter-birthday-title">¡Feliz cumpleaños, {name}!</h2>
        <p>¡Hoy cumples {age} {age === 1 ? 'año' : 'años'}! 💗</p>
        <div className="birthday-family" aria-label="La familia celebra el cumpleaños">
          <div className="birthday-person"><span className="birthday-avatar">👶🏻</span><b>{name}</b></div>
          <div className="birthday-person"><span className="birthday-avatar">👩🏻</span><b>Mamá</b></div>
          <div className="birthday-person"><span className="birthday-avatar">👨🏻</span><b>Papá</b></div>
          <div className="birthday-person"><span className="birthday-avatar">👵🏻</span><b>Abuela</b></div>
        </div>
        <div className="birthday-cake" aria-label="Torta de cumpleaños"><span>🎂</span><b>¡A celebrar en familia!</b></div>
        <p className="birthday-message">Un nuevo año, nuevas aventuras y muchos recuerdos juntos.</p>
        <button className="primary-button birthday-thanks" onClick={onClose}>¡A celebrar!</button>
      </section>
    </div>
  )
}

function isBirthdayEventActive(date = new Date()): boolean {
  const start = new Date(date.getFullYear(), 11, 14, 12, 0, 0, 0)
  const end = new Date(date.getFullYear(), 11, 15, 12, 0, 0, 0)
  return date.getTime() >= start.getTime() && date.getTime() < end.getTime()
}

export default function App() {
  const [showInfo, setShowInfo] = useState(false)
  const [scene, setScene] = useState<GameScene>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('family-life-progress-v1') || 'null')
      if (saved?.scene && ['hospital','departure','home','market','district'].includes(saved.scene)) return saved.scene === 'departure' ? 'home' : saved.scene as GameScene
    } catch { /* Start at the menu when the save is invalid. */ }
    return 'menu'
  })
  const [babyName, setBabyName] = useState(() => {
    try {
      const progress = JSON.parse(localStorage.getItem('family-life-progress-v1') || 'null')
      return localStorage.getItem('family-life-baby-name-v1') ?? progress?.babyName ?? ''
    } catch { return localStorage.getItem('family-life-baby-name-v1') ?? '' }
  })
  const [saveStatus, setSaveStatus] = useState('')
  const [nameDraft, setNameDraft] = useState(() => localStorage.getItem('family-life-baby-name-v1') ?? '')
  const [showBirthday, setShowBirthday] = useState(false)
  const [birthdayStatus, setBirthdayStatus] = useState('')
  const [birthdayEventActive, setBirthdayEventActive] = useState(() => isBirthdayEventActive())
  const [gameCalendar, setGameCalendar] = useState<GameCalendar>(() => readGameCalendar())
  const [showDaughterBirthday, setShowDaughterBirthday] = useState(() => readGameCalendar().pendingBirthdayAge !== null)
  const [isGameSleeping, setIsGameSleeping] = useState(false)

  useEffect(() => {
    if (scene === 'menu') return
    let previous = performance.now()
    const tick = () => {
      if (document.visibilityState !== 'visible' || isGameSleeping) { previous = performance.now(); return }
      const now = performance.now()
      const elapsedSeconds = Math.floor((now - previous) / 1000)
      if (elapsedSeconds > 0) {
        previous += elapsedSeconds * 1000
        setGameCalendar(current => advanceGameMinutes(current, elapsedSeconds * GAME_MINUTES_PER_REAL_SECOND))
      }
    }
    const timer = window.setInterval(tick, 250)
    const resetClock = () => { previous = performance.now() }
    document.addEventListener('visibilitychange', resetClock)
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', resetClock) }
  }, [scene, isGameSleeping])

  useEffect(() => { saveGameCalendar(gameCalendar) }, [gameCalendar])

  useEffect(() => {
    const onSleepAdvance = () => { setGameCalendar(current => advanceToNextMorning(current)); setIsGameSleeping(true) }
    const onSleepEnd = () => setIsGameSleeping(false)
    window.addEventListener('family-life-sleep-advance', onSleepAdvance)
    window.addEventListener('family-life-sleep-end', onSleepEnd)
    return () => { window.removeEventListener('family-life-sleep-advance', onSleepAdvance); window.removeEventListener('family-life-sleep-end', onSleepEnd) }
  }, [])

  useEffect(() => {
    if (gameCalendar.pendingBirthdayAge !== null) setShowDaughterBirthday(true)
  }, [gameCalendar.pendingBirthdayAge])

  useEffect(() => {
    if (scene !== 'menu') {
      localStorage.setItem('family-life-progress-v1', JSON.stringify({ scene, babyName, savedAt: new Date().toISOString() }))
      if (babyName) localStorage.setItem('family-life-baby-name-v1', babyName)
    }
  }, [scene, babyName])

  const saveGame = () => {
    try {
      localStorage.setItem('family-life-progress-v1', JSON.stringify({ scene: scene === 'departure' ? 'home' : scene, babyName, savedAt: new Date().toISOString() }))
      if (babyName) localStorage.setItem('family-life-baby-name-v1', babyName)
      setSaveStatus('Partida guardada en este dispositivo.')
      window.setTimeout(() => setSaveStatus(''), 2600)
    } catch {
      setSaveStatus('No se pudo guardar. Revisa el espacio disponible del dispositivo.')
    }
  }

  useEffect(() => {
    const refreshEvent = () => setBirthdayEventActive(isBirthdayEventActive())
    const timer = window.setInterval(refreshEvent, 15000)
    refreshEvent()
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    // Si ya se concedió el permiso, renueva silenciosamente los próximos cinco cumpleaños.
    void scheduleBirthdayReminders(false).catch(error => console.error('Birthday reminder refresh failed:', error))
  }, [])

  const activateBirthdayReminder = async () => {
    try {
      const result = await scheduleBirthdayReminders()
      setBirthdayStatus(result)
    } catch (error) {
      console.error('Birthday notification setup failed:', error)
      setBirthdayStatus('No se pudo activar el recordatorio. Revisa los permisos de notificaciones de Android.')
    }
  }

  const closeBirthday = () => setShowBirthday(false)
  const birthdayLayer = showBirthday ? <BirthdayCelebration onClose={closeBirthday} /> : null
  const closeDaughterBirthday = () => {
    setShowDaughterBirthday(false)
    setGameCalendar(current => ({ ...current, pendingBirthdayAge: null }))
  }
  const daughterBirthdayLayer = showDaughterBirthday && gameCalendar.pendingBirthdayAge !== null
    ? <DaughterBirthdayCelebration name={babyName || 'tu hija'} age={gameCalendar.pendingBirthdayAge} onClose={closeDaughterBirthday} />
    : null
  const birthdayButton = birthdayEventActive ? <button className="birthday-floating-button" onClick={() => setShowBirthday(true)}>🎂 Evento de cumpleaños: Lion</button> : null

  const startFamily = () => {
    const cleanName = nameDraft.trim().slice(0, 18)
    if (!cleanName) return
    localStorage.setItem('family-life-baby-name-v1', cleanName)
    setBabyName(cleanName)
    setScene('hospital')
  }

  const saveControl = scene !== 'menu' ? <><button className="game-save-button" onClick={saveGame}>💾 Guardar</button>{saveStatus && <div className="game-save-status" role="status">{saveStatus}</div>}</> : null

  if (scene === 'hospital') return <>{saveControl}{birthdayButton}{birthdayLayer}{daughterBirthdayLayer}<HospitalScene babyName={babyName} onExit={() => setScene('menu')} onGoHome={() => setScene('departure')} /></>
  if (scene === 'departure') return <>{saveControl}{birthdayButton}{birthdayLayer}{daughterBirthdayLayer}<HospitalDepartureScene babyName={babyName} onArriveHome={() => setScene('home')} /></>
  if (scene === 'home') return <>{saveControl}{birthdayButton}{birthdayLayer}{daughterBirthdayLayer}<HomeScene babyName={babyName} calendar={gameCalendar} onBackToHospital={() => setScene('hospital')} onGoMarket={() => setScene('market')} onGoDistrict={() => setScene('district')} /></>
  if (scene === 'market') return <>{saveControl}{birthdayButton}{birthdayLayer}{daughterBirthdayLayer}<SupermarketScene onGoHome={() => setScene('home')} onExit={() => setScene('menu')} /></>
  if (scene === 'district') return <>{saveControl}{birthdayButton}{birthdayLayer}{daughterBirthdayLayer}<ShoppingDistrictScene onBack={() => setScene('home')} onGoMarket={() => setScene('market')} /></>

  return (
    <>
      <main className="screen">
        <div className="sky-glow" aria-hidden="true" />
        <header className="topbar">
          <span className="brand-mark">FL</span>
          <span className="top-label">SIMULADOR DE VIDA FAMILIAR</span>
        </header>
        <section className="hero">
          <div className="eyebrow"><span className="dot" /> UNA HISTORIA QUE CRECE CONTIGO</div>
          <h1>FAMILY<br /><span>LIFE</span></h1>
          <p className="subtitle">Cada etapa, cada recuerdo,<br />una vida en familia.</p>
          <label className="baby-name-label" htmlFor="baby-name">Nombre de la bebé</label>
          <input id="baby-name" className="baby-name-input" value={nameDraft} onChange={event => setNameDraft(event.target.value)} maxLength={18} placeholder="Escribe su nombre" autoComplete="off" />
          <div className="scene-card" role="img" aria-label="Ilustración de una casa familiar al atardecer">
            <div className="sun" /><div className="cloud cloud-one" /><div className="cloud cloud-two" />
            <div className="hill hill-back" /><div className="hill hill-front" />
            <div className="house"><div className="roof" /><div className="house-body"><div className="window window-left" /><div className="door" /><div className="window window-right" /></div></div>
            <div className="tree tree-left"><i /><b /></div><div className="tree tree-right"><i /><b /></div>
            <div className="scene-caption">UN NUEVO COMIENZO</div>
          </div>
          <button className="primary-button" onClick={startFamily} disabled={!nameDraft.trim()}><span>Comenzar en el hospital</span><span className="arrow">→</span></button>
          <button className="secondary-button" onClick={() => setShowInfo(true)}>Conocer el proyecto</button>
          {birthdayEventActive && <button className="birthday-event-button" onClick={() => setShowBirthday(true)}>🎂 Celebración de Lion</button>}
          <button className="secondary-button" onClick={activateBirthdayReminder}>🎂 Activar recordatorio de cumpleaños</button>
          {birthdayStatus && <p role="status" style={{ maxWidth: 340, margin: '10px auto 0', fontSize: 13, lineHeight: 1.45 }}>{birthdayStatus}</p>}
        </section>
        <footer className="footer"><span>FAMILY LIFE</span><span>CONSTRUYENDO RECUERDOS</span></footer>
        {showInfo && <div className="modal-backdrop" role="presentation" onClick={() => setShowInfo(false)}><section className="info-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" onClick={event => event.stopPropagation()}><button className="close-button" onClick={() => setShowInfo(false)} aria-label="Cerrar">×</button><span className="modal-kicker">PRIMERAS ESCENAS JUGABLES</span><h2 id="modal-title">La historia comienza en el hospital y continúa en casa.</h2><p>Explora el hospital y una casa familiar 3D en primera persona. La casa incluye sala, cocina, comedor, dormitorios y una despensa donde puedes guardar las compras.</p><div className="status-line"><span className="status-dot" /> Hospital y casa 3D integrados</div><button className="primary-button modal-button" onClick={() => { setShowInfo(false); startFamily() }}>Entrar al hospital</button></section></div>}
      </main>
      {birthdayButton}
      {birthdayLayer}
      {daughterBirthdayLayer}
    </>
  )
}
