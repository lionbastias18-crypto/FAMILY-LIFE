import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { driveVehicle, INITIAL_VEHICLES, refuelVehicle, VEHICLE_CATALOG, type VehicleSave } from './vehicleSystem'

type Props = {
  money: number
  onPurchase: (vehicleId: string, price: number) => void
  shoppingBag: Record<string, number>
  onLoadBags: (contents: Record<string, number>) => void
  onUnloadBags: (contents: Record<string, number>) => void
  onClose: () => void
}

export default function VehiclePanel({ money, onPurchase, shoppingBag, onLoadBags, onUnloadBags, onClose }: Props) {
  const mountRef = useRef<HTMLDivElement>(null)
  const [save, setSave] = useState<VehicleSave>(() => {
    try { return { ...INITIAL_VEHICLES, ...JSON.parse(localStorage.getItem('family-life-vehicles-v1') || '{}') } }
    catch { return INITIAL_VEHICLES }
  })
  const [tab, setTab] = useState<'dealer' | 'garage' | 'drive'>('dealer')
  const [message, setMessage] = useState('Compra un vehículo para comenzar.')
  const [steer, setSteer] = useState(0)
  const selected = VEHICLE_CATALOG.find(item => item.id === save.selected && save.owned.includes(item.id))
  const fuel = selected ? save.fuel[selected.id] ?? selected.fuelCapacity : 0

  useEffect(() => { localStorage.setItem('family-life-vehicles-v1', JSON.stringify(save)) }, [save])

  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return
    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#b8d0d2')
    scene.fog = new THREE.Fog('#b8d0d2', 16, 48)
    const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 100)
    camera.position.set(5.8, 4.2, 7.5)
    camera.lookAt(0, 0.65, 0)
    const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'low-power' })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.2))
    renderer.shadowMap.enabled = false
    mount.appendChild(renderer.domElement)
    scene.add(new THREE.HemisphereLight(0xeaf7ff, 0x66716a, 2))
    const sun = new THREE.DirectionalLight(0xffedce, 1.8)
    sun.position.set(-4, 8, 5)
    scene.add(sun)
    const material = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.82 })
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), material('#8eaa88'))
    ground.rotation.x = -Math.PI / 2
    ground.position.y = -0.08
    scene.add(ground)
    const asphalt = new THREE.Mesh(new THREE.BoxGeometry(30, 0.08, 9), material('#555e65'))
    asphalt.position.set(0, 0, -4)
    scene.add(asphalt)
    for (let i = -12; i <= 12; i += 4) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(2, 0.012, 0.12), material('#f5e5ae'))
      stripe.position.set(i, 0.05, -4)
      scene.add(stripe)
    }
    const car = new THREE.Group()
    const bodyMat = material(selected?.color ?? '#e6a65c')
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.62, 4.1), bodyMat)
    body.position.y = 0.72
    car.add(body)
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.78, 2.15), material('#a9c6ca'))
    cabin.position.set(0, 1.35, -0.18)
    car.add(cabin)
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 2.05), material('#e9e5d8'))
    roof.position.set(0, 1.78, -0.18)
    car.add(roof)
    const bumperMat = material('#414b51')
    for (const z of [-2.08, 2.08]) {
      const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.2, 0.16), bumperMat)
      bumper.position.set(0, 0.48, z)
      car.add(bumper)
    }
    const wheels: THREE.Mesh[] = []
    for (const x of [-1.2, 1.2]) for (const z of [-1.35, 1.35]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.43, 0.22, 12), material('#30383e'))
      wheel.rotation.z = Math.PI / 2
      wheel.position.set(x, 0.48, z)
      car.add(wheel)
      wheels.push(wheel)
    }
    const lightMat = material('#fff1c7')
    for (const x of [-0.82, 0.82]) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.08), lightMat)
      lamp.position.set(x, 0.78, 2.1)
      car.add(lamp)
    }
    car.position.set(0, 0, 0.2)
    scene.add(car)
    const resize = () => {
      const w = Math.max(1, mount.clientWidth), h = Math.max(1, mount.clientHeight)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h, false)
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(mount)
    let frame = 0
    let active = true
    const animate = () => {
      if (!active) return
      frame = requestAnimationFrame(animate)
      car.rotation.y = steer * 0.12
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
          const mats = Array.isArray(object.material) ? object.material : [object.material]
          mats.forEach(item => item.dispose())
        }
      })
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [selected?.id, selected?.color, steer])

  const buy = (id: string, price: number) => {
    const vehicle = VEHICLE_CATALOG.find(item => item.id === id)
    if (!vehicle || save.owned.includes(id)) return
    if (money < price) { setMessage('No alcanza el dinero familiar para este vehículo.'); return }
    onPurchase(id, price)
    setSave(previous => ({ ...previous, owned: [...previous.owned, id], selected: previous.selected ?? id, fuel: { ...previous.fuel, [id]: vehicle.fuelCapacity } }))
    setMessage(`Compraste el ${vehicle.name}. Ahora está en tu garaje.`)
    setTab('garage')
  }
  const selectVehicle = (id: string) => {
    setSave(previous => ({ ...previous, selected: id }))
    setMessage('Vehículo seleccionado. Puedes conducirlo.')
    setTab('drive')
  }
  const drive = () => {
    if (!selected) { setMessage('Primero compra y selecciona un vehículo.'); return }
    if (fuel < 0.1) { setMessage('No queda combustible. Visita la estación de servicio.'); return }
    setSave(previous => driveVehicle(previous, selected.id, 1.5))
    setMessage('Avanzaste por la ruta. El combustible disminuyó.')
  }
  const refuel = () => {
    if (!selected) return
    if (money < 2500) { setMessage('No alcanza el dinero para cargar combustible.'); return }
    onPurchase('fuel', 2500)
    setSave(previous => refuelVehicle(previous, selected.id, 15))
    setMessage('Cargaste 15 litros de combustible.')
  }
  const load = () => {
    if (Object.values(shoppingBag).reduce((sum, value) => sum + value, 0) <= 0) { setMessage('No tienes bolsas para cargar en el maletero.'); return }
    if (!selected) { setMessage('Necesitas un vehículo propio para usar el maletero.'); return }
    const capacity = selected.capacity
    const room = Math.max(0, capacity - Object.values(save.trunkContents ?? {}).reduce((sum, value) => sum + value, 0))
    const bagCount = Object.values(shoppingBag).reduce((sum, value) => sum + value, 0)
    const count = Math.min(room, bagCount)
    if (!count) { setMessage('El maletero está lleno.'); return }
    const contents: Record<string, number> = {}
    let remaining = count
    for (const [id, quantity] of Object.entries(shoppingBag)) {
      const take = Math.min(quantity, remaining)
      if (take > 0) contents[id] = take
      remaining -= take
      if (remaining <= 0) break
    }
    setSave(previous => {
      const trunkContents = { ...(previous.trunkContents ?? {}) }
      for (const [id, quantity] of Object.entries(contents)) trunkContents[id] = (trunkContents[id] ?? 0) + quantity
      return { ...previous, trunkContents }
    })
    onLoadBags(contents)
    setMessage(`Guardaste ${count} productos en el maletero.`)
  }
  const unload = () => {
    const contents = save.trunkContents ?? {}
    if (!Object.values(contents).some(Boolean)) { setMessage('El maletero está vacío.'); return }
    onUnloadBags(contents)
    setSave(previous => ({ ...previous, trunkContents: {} }))
    setMessage('Descargaste las bolsas al llegar a casa. (La despensa física se conectará con la escena de casa.)')
  }

  return (
    <section className="vehicle-panel" role="dialog" aria-modal="true" aria-label="Vehículos familiares">
      <header className="vehicle-header"><div><strong>GARAJE FAMILIAR</strong><span>Concesionaria · vehículos · conducción</span></div><button onClick={onClose}>×</button></header>
      <div className="vehicle-view" ref={mountRef} />
      <div className="vehicle-tabs">
        <button className={tab === 'dealer' ? 'selected' : ''} onClick={() => setTab('dealer')}>Concesionaria</button>
        <button className={tab === 'garage' ? 'selected' : ''} onClick={() => setTab('garage')}>Mi garaje ({save.owned.length})</button>
        <button className={tab === 'drive' ? 'selected' : ''} onClick={() => setTab('drive')}>Conducir</button>
      </div>
      <div className="vehicle-content">
        {tab === 'dealer' && VEHICLE_CATALOG.map(vehicle => <article className="vehicle-item" key={vehicle.id}><div><strong>{vehicle.name}</strong><span>Maletero: {vehicle.capacity} productos · Depósito: {vehicle.fuelCapacity} L</span><b>$ {vehicle.price.toLocaleString('es-CL')}</b></div><button disabled={save.owned.includes(vehicle.id) || money < vehicle.price} onClick={() => buy(vehicle.id, vehicle.price)}>{save.owned.includes(vehicle.id) ? 'Comprado' : 'Comprar'}</button></article>)}
        {tab === 'garage' && (save.owned.length ? save.owned.map(id => { const vehicle = VEHICLE_CATALOG.find(item => item.id === id)!; return <article className="vehicle-item" key={id}><div><strong>{vehicle.name}</strong><span>Combustible: {(save.fuel[id] ?? vehicle.fuelCapacity).toFixed(1)} L · Maletero: {Object.values(save.trunkContents ?? {}).reduce((sum, value) => sum + value, 0)}/{vehicle.capacity}</span></div><button onClick={() => selectVehicle(id)}>{save.selected === id ? 'Seleccionado' : 'Usar'}</button></article> }) : <p className="vehicle-empty">Todavía no tienes vehículos. Visita la concesionaria.</p>)}
        {tab === 'drive' && <div className="drive-controls"><div className="vehicle-stats"><span>Combustible <b>{fuel.toFixed(1)} L</b></span><span>Viaje acumulado <b>{save.distanceKm.toFixed(1)} km</b></span><span>Maletero <b>{Object.values(save.trunkContents ?? {}).reduce((sum, value) => sum + value, 0)} productos</b></span></div><div className="drive-buttons"><button onClick={() => setSteer(value => Math.max(-1, value - 1))}>↶ Girar izquierda</button><button onClick={() => setSteer(value => Math.min(1, value + 1))}>Girar derecha ↷</button><button className="drive-main" onClick={drive}>Acelerar</button><button onClick={() => setSteer(0)}>Frenar / enderezar</button><button onClick={refuel}>⛽ Cargar 15 L ($2.500)</button></div><div className="trunk-controls"><button onClick={load}>🛍️ Cargar bolsas al maletero</button><button onClick={unload}>🏠 Descargar al llegar a casa</button></div></div>}
      </div>
      <div className="vehicle-message">{message}</div>
      <div className="vehicle-wallet">Dinero familiar disponible: <strong>$ {money.toLocaleString('es-CL')}</strong></div>
    </section>
  )
}
