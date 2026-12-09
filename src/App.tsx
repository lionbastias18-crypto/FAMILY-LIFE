import { useState } from 'react'
import HospitalScene from './game/HospitalScene'

export default function App() {
  const [showInfo, setShowInfo] = useState(false)
  const [started, setStarted] = useState(false)

  if (started) return <HospitalScene onExit={() => setStarted(false)} />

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

        <div className="scene-card" role="img" aria-label="Ilustración de una casa familiar al atardecer">
          <div className="sun" />
          <div className="cloud cloud-one" />
          <div className="cloud cloud-two" />
          <div className="hill hill-back" />
          <div className="hill hill-front" />
          <div className="house">
            <div className="roof" />
            <div className="house-body">
              <div className="window window-left" />
              <div className="door" />
              <div className="window window-right" />
            </div>
          </div>
          <div className="tree tree-left"><i /><b /></div>
          <div className="tree tree-right"><i /><b /></div>
          <div className="scene-caption">UN NUEVO COMIENZO</div>
        </div>

        <button className="primary-button" onClick={() => setStarted(true)}>
          <span>Comenzar en el hospital</span><span className="arrow">→</span>
        </button>
        <button className="secondary-button" onClick={() => setShowInfo(true)}>
          Conocer el proyecto
        </button>
      </section>

      <footer className="footer">
        <span>FAMILY LIFE</span>
        <span>CONSTRUYENDO RECUERDOS</span>
      </footer>

      {showInfo && (
        <div className="modal-backdrop" role="presentation" onClick={() => setShowInfo(false)}>
          <section className="info-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" onClick={event => event.stopPropagation()}>
            <button className="close-button" onClick={() => setShowInfo(false)} aria-label="Cerrar">×</button>
            <span className="modal-kicker">PRIMERA ETAPA JUGABLE</span>
            <h2 id="modal-title">La historia comienza en el hospital.</h2>
            <p>Ya puedes entrar a una primera escena 3D en primera persona: explora la habitación, mira a la bebé y habla con papá. Esta es la base inicial; el crecimiento, la ciudad y los demás sistemas se incorporarán después.</p>
            <div className="status-line"><span className="status-dot" /> Escena 3D inicial integrada</div>
            <button className="primary-button modal-button" onClick={() => { setShowInfo(false); setStarted(true) }}>Entrar al hospital</button>
          </section>
        </div>
      )}
    </main>
  )
}