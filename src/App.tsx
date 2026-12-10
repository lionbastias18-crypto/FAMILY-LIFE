import { useState } from 'react'
import HospitalScene from './game/HospitalScene'
import HomeScene from './game/HomeScene'
import SupermarketScene from './game/SupermarketScene'
import ShoppingDistrictScene from './game/ShoppingDistrictScene'
import HospitalDepartureScene from './game/HospitalDepartureScene'

type GameScene = 'menu' | 'hospital' | 'departure' | 'home' | 'market' | 'district'

export default function App() {
  const [showInfo, setShowInfo] = useState(false)
  const [scene, setScene] = useState<GameScene>('menu')
  const [babyName, setBabyName] = useState(() => localStorage.getItem('family-life-baby-name-v1') ?? '')
  const [nameDraft, setNameDraft] = useState(() => localStorage.getItem('family-life-baby-name-v1') ?? '')
  const startFamily = () => {
    const cleanName = nameDraft.trim().slice(0, 18)
    if (!cleanName) return
    localStorage.setItem('family-life-baby-name-v1', cleanName)
    setBabyName(cleanName)
    setScene('hospital')
  }

  if (scene === 'hospital') return <HospitalScene babyName={babyName} onExit={() => setScene('menu')} onGoHome={() => setScene('departure')} />
  if (scene === 'departure') return <HospitalDepartureScene babyName={babyName} onArriveHome={() => setScene('home')} />
  if (scene === 'home') return <HomeScene babyName={babyName} onBackToHospital={() => setScene('hospital')} onGoMarket={() => setScene('market')} onGoDistrict={() => setScene('district')} />
  if (scene === 'market') return <SupermarketScene onGoHome={() => setScene('home')} onExit={() => setScene('menu')} />
  if (scene === 'district') return <ShoppingDistrictScene onBack={() => setScene('home')} onGoMarket={() => setScene('market')} />

  return (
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
      </section>
      <footer className="footer"><span>FAMILY LIFE</span><span>CONSTRUYENDO RECUERDOS</span></footer>
      {showInfo && <div className="modal-backdrop" role="presentation" onClick={() => setShowInfo(false)}><section className="info-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" onClick={event => event.stopPropagation()}><button className="close-button" onClick={() => setShowInfo(false)} aria-label="Cerrar">×</button><span className="modal-kicker">PRIMERAS ESCENAS JUGABLES</span><h2 id="modal-title">La historia comienza en el hospital y continúa en casa.</h2><p>Explora el hospital y una casa familiar 3D en primera persona. La casa incluye sala, cocina, comedor, dormitorios y una despensa donde puedes guardar las compras.</p><div className="status-line"><span className="status-dot" /> Hospital y casa 3D integrados</div><button className="primary-button modal-button" onClick={() => { setShowInfo(false); startFamily() }}>Entrar al hospital</button></section></div>}
    </main>
  )
}
