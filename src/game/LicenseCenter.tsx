import React from 'react'

type LicenseCenterProps = { onBack: () => void }

type LicenseRecord = { id: string; title: string; scope: string; details: string; status: string }

const LICENSES: LicenseRecord[] = [
  { id: 'FL-EDU-001', title: 'Educational Simulation License', scope: 'Experiencia del desmayo', details: 'Define el propósito educativo, el aviso de simulación y los límites de la experiencia. No es diagnóstico, tratamiento ni formación médica certificada.', status: 'Aviso educativo definido · revisión pendiente' },
  { id: 'FL-MED-001', title: 'Medical Simulation License', scope: 'Hospital y recuperación', details: 'Identifica escenas médicas ficticias y exige que las interacciones se presenten como simulación de videojuego, no como instrucciones clínicas.', status: 'Borrador · revisión pendiente' },
  { id: 'FL-CONT-001', title: 'Game Content License', scope: 'Código, modelos 3D y escenarios propios', details: 'Registra autoría, versión, permisos de uso, modificación y distribución para cada recurso creado para FAMILY LIFE.', status: 'Registro creado · derechos por documentar' },
  { id: 'FL-AUDIO-001', title: 'Audio License', scope: 'Música, voces y efectos', details: 'Cada archivo debe indicar procedencia, titular, licencia original, atribución requerida y permiso de redistribución cuando corresponda.', status: 'Verificación por archivo pendiente' },
  { id: 'FL-THIRD-001', title: 'Third-Party Asset License', scope: 'Recursos de terceros', details: 'Conserva el nombre del creador, URL de origen, licencia exacta, atribución y restricciones. No se marcará un recurso como aprobado sin comprobarlo.', status: 'Pendiente de comprobación' }
]

export default function LicenseCenter({ onBack }: LicenseCenterProps) {
  return (
    <main className="license-screen">
      <div className="license-wrap">
        <header className="license-top">
          <div><div className="license-kicker">FAMILY LIFE · PROJECT DOCUMENTATION</div><h1>LICENSE CENTER</h1></div>
          <button onClick={onBack}>← Volver a casa</button>
        </header>
        <p className="license-intro">Centro de documentación de licencias y permisos del proyecto. Cada recurso debe tener su propia ficha; una categoría creada aquí no significa que todos sus archivos ya estén autorizados.</p>
        <section className="license-grid" aria-label="Categorías de licencias">
          {LICENSES.map(item => <article className="license-card" key={item.id}>
            <div className="license-id">{item.id}</div>
            <h2>{item.title}</h2>
            <p><strong>Ámbito:</strong> {item.scope}</p>
            <p>{item.details}</p>
            <span className="license-status">{item.status}</span>
          </article>)}
        </section>
        <aside className="license-note"><strong>Regla del License Center:</strong> registrar por separado el código, modelos, imágenes, música, narraciones y efectos. Guardar siempre la licencia original y su atribución. Si no se conoce la procedencia o el permiso, el recurso queda como pendiente y no se presenta como aprobado.</aside>
      </div>
    </main>
  )
}
