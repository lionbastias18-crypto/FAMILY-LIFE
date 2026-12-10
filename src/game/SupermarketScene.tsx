import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { createRapierPlayer, type RapierPlayer } from './rapierPlayer'
import { buyHouseholdItem, HOUSEHOLD_CATALOG, INITIAL_HOUSEHOLD, type HouseholdSave, type HouseholdItem } from './householdSystem'

type SupermarketSceneProps = { onGoHome: () => void; onExit: () => void }

function readSave(): HouseholdSave {
  try {
    const raw = localStorage.getItem('family-life-household-v1')
    if (!raw) return INITIAL_HOUSEHOLD
    const parsed = JSON.parse(raw)
    return { ...INITIAL_HOUSEHOLD, ...parsed, inventory: parsed.inventory ?? {}, shoppingBag: parsed.shoppingBag ?? {}, vehicleTrunk: parsed.vehicleTrunk ?? {}, owned: parsed.owned ?? [] }
  } catch { return INITIAL_HOUSEHOLD }
}

const categories = [
  { id: 'food', label: 'Alimentos' },
  { id: 'kitchen', label: 'Cocina' },
  { id: 'furniture', label: 'Muebles' },
  { id: 'care', label: 'Cuidado' }
] as const

const productColors: Record<string, string> = {
  milk: '#f3eee0', banana: '#eacb4e', apple: '#cf6259', pumpkin: '#dc984e',
  potato: '#b99a70', carrot: '#e67d45', rice: '#eee6d4', chicken: '#dba38e',
  bottle: '#a8d4dc', spoon: '#c6cbd0', pot: '#747f8b', pan: '#515c68',
  board: '#bd9369', highchair: '#8bb4b0', crib: '#d6b48b', fridge: '#d9e3df',
  soap: '#9fc9d1', diapers: '#f1dfd2'
}

export default function SupermarketScene({ onGoHome, onExit }: SupermarketSceneProps) {
  const mountRef = useRef<HTMLDivElement>(null)
  const joystickRef = useRef<HTMLDivElement>(null)
  const pointerRef = useRef<number | null>(null)
  const [stick, setStick] = useState({ x: 0, y: 0 })
  const [save, setSave] = useState<HouseholdSave>(readSave)
  const [category, setCategory] = useState<typeof categories[number]['id']>('food')
  const [shopOpen, setShopOpen] = useState(false)
  const [message, setMessage] = useState('¡Bienvenida al supermercado! Recorre los pasillos y elige lo que necesita la familia.')
  const bagCount = Object.values(save.shoppingBag ?? {}).reduce((sum, value) => sum + value, 0)

  useEffect(() => {
    localStorage.setItem('family-life-household-v1', JSON.stringify(save))
    window.dispatchEvent(new CustomEvent('family-life-shopping-bag', { detail: { count: bagCount } }))
  }, [save, bagCount])

  const purchase = (item: HouseholdItem) => {
    const result = buyHouseholdItem(save, item.id)
    if (!result.ok) {
      setMessage(result.reason === 'money' ? 'No alcanza el dinero familiar para comprar eso.' : result.reason === 'owned' ? 'Ese objeto ya lo tiene la familia.' : 'No se encontró ese producto.')
      return
    }
    setSave(result.save)
    setMessage(item.category === 'food' ? `Agregaste ${item.name} a la bolsa. ¡No se guarda en casa hasta que regreses!` : `Compraste ${item.name}; quedó registrado como compra familiar.`)
  }

  const updateJoystick = (event: React.PointerEvent<HTMLDivElement>) => {
    if (pointerRef.current !== event.pointerId || !joystickRef.current) return
    const rect = joystickRef.current.getBoundingClientRect()
    const radius = rect.width * 0.34
    const dx = event.clientX - (rect.left + rect.width / 2)
    const dy = event.clientY - (rect.top + rect.height / 2)
    const distance = Math.hypot(dx, dy)
    const scale = distance > radius ? radius / distance : 1
    const x = dx * scale, y = dy * scale
    setStick({ x, y })
    window.dispatchEvent(new CustomEvent('family-life-market-move', { detail: { forward: -y / radius, sideways: x / radius } }))
  }
  const endJoystick = (event: React.PointerEvent<HTMLDivElement>) => {
    if (pointerRef.current !== event.pointerId) return
    pointerRef.current = null
    setStick({ x: 0, y: 0 })
    window.dispatchEvent(new CustomEvent('family-life-market-move', { detail: { forward: 0, sideways: 0 } }))
  }

  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return
    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#c7d9dc')
    scene.fog = new THREE.Fog('#c7d9dc', 19, 42)
    const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 70)
    camera.position.set(0, 1.62, 8)
    camera.rotation.order = 'YXZ'
    const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'low-power' })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.15))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.shadowMap.enabled = false
    mount.appendChild(renderer.domElement)
    scene.add(new THREE.HemisphereLight(0xf4fbff, 0x766d61, 2.0))
    const ceilingLight = new THREE.DirectionalLight(0xfff1d6, 1.25)
    ceilingLight.position.set(-4, 10, 5)
    scene.add(ceilingLight)

    const mat = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.9 })
    const box = (parent: THREE.Object3D, w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material)
      mesh.position.set(x, y, z)
      parent.add(mesh)
      return mesh
    }
    const floor = mat('#d9d4c9'), wall = mat('#f0eee5'), shelf = mat('#78939a')
    const shelfEdge = mat('#e6e0d4'), signBlue = mat('#4c7382'), accent = mat('#e5b66f')
    box(scene, 22, 0.2, 24, floor, 0, -0.12, 0)
    box(scene, 22, 4.8, 0.25, wall, 0, 2.3, -12)
    box(scene, 0.25, 4.8, 24, wall, -11, 2.3, 0)
    box(scene, 0.25, 4.8, 24, wall, 11, 2.3, 0)

    // Entrada, caja y letrero exterior visible desde el pasillo principal.
    box(scene, 5.2, 0.55, 0.35, signBlue, 0, 4.0, -11.65)
    box(scene, 4.6, 0.08, 0.42, accent, 0, 3.68, -11.4)
    const sign = new THREE.Mesh(new THREE.BoxGeometry(3.5,0.55,0.08),mat('#f6d99c'))
    sign.position.set(0,4.05,-11.42); scene.add(sign)
    box(scene, 2.2, 1.0, 0.8, mat('#9aaba5'), -8.2, 0.5, -9.5)
    box(scene, 2.3, 0.12, 0.85, mat('#f4eee2'), -8.2, 1.06, -9.5)
    box(scene, 1.1, 1.1, 0.08, mat('#6c8e91'), -8.2, 1.65, -9.05)

    // Estantes dobles con bandejas y mercadería low-poly visible.
    const productGroups: THREE.Group[] = []
    const aisleZ = [-7.1, -2.4, 2.3]
    const aisleX = [-5.4, 0, 5.4]
    aisleZ.forEach((z, aisleIndex) => {
      aisleX.forEach((x, rowIndex) => {
        const unit = new THREE.Group()
        unit.position.set(x,0,z)
        scene.add(unit)
        box(unit,3.6,2.5,0.72,shelf,0,1.25,0)
        for (const y of [0.55,1.25,1.95]) {
          box(unit,3.65,0.09,0.82,shelfEdge,0,y,0)
          box(unit,3.65,0.06,0.08,accent,0,y+0.08,0.39)
        }
        // Filas de paquetes, latas y botellas para que los pasillos se lean como tienda.
        for (let level=0;level<3;level++) {
          for (let n=0;n<8;n++) {
            const color = [ '#e6b66e','#8db6a0','#d98c79','#9eb8ce','#e5d8b8' ][(n+level+aisleIndex+rowIndex)%5]
            if ((n+level)%3===0) {
              const can = new THREE.Mesh(new THREE.CylinderGeometry(0.105,0.105,0.28,8),mat(color))
              can.position.set(-1.48+n*0.42,0.76+level*0.7,0.03); unit.add(can)
            } else {
              box(unit,0.25,0.34,0.24,mat(color),-1.48+n*0.42,0.76+level*0.7,0.04)
            }
          }
        }
        productGroups.push(unit)
      })
    })

    // Refrigeradores de lácteos y congelados al fondo.
    for (let i=0;i<4;i++) {
      const x=-7.4+i*1.45
      box(scene,1.25,2.7,0.65,mat('#dce5e1'),x,1.35,-10.7)
      box(scene,1.12,2.35,0.08,mat('#a9c9ce'),x,1.35,-10.32)
      box(scene,0.06,2.25,0.08,mat('#f8f7ef'),x+0.5,1.35,-10.25)
    }

    // Cajas de pago, cintas y separadores.
    for (let i=0;i<3;i++) {
      const x=5.5+i*1.8
      box(scene,1.35,0.95,0.72,mat('#a5b7ad'),x,0.48,9.3)
      box(scene,1.4,0.12,0.76,mat('#566e70'),x,1.02,9.3)
      box(scene,0.36,0.38,0.28,mat('#d9a76e'),x-0.32,1.25,9.28)
    }

    // Bolsa visible en la mano de la cámara.
    const carriedBag = new THREE.Group()
    box(carriedBag,0.32,0.36,0.22,mat('#c99a63'),0,-0.02,0)
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.08,0.012,5,12,Math.PI),mat('#79583e'))
    loop.position.y=0.18; loop.rotation.z=Math.PI; carriedBag.add(loop)
    carriedBag.position.set(0.46,-0.42,-0.78)
    camera.add(carriedBag); scene.add(camera)
    const syncBag=(count:number)=>{ carriedBag.visible=count>0; carriedBag.scale.setScalar(Math.min(1.25,0.82+count*0.035)) }
    syncBag(Object.values(readSave().shoppingBag ?? {}).reduce((sum,value)=>sum+value,0))
    const onBagChange=(event:Event)=>syncBag((event as CustomEvent<{count:number}>).detail?.count ?? 0)
    window.addEventListener('family-life-shopping-bag',onBagChange)

    const resize=()=>{ const w=Math.max(1,mount.clientWidth),h=Math.max(1,mount.clientHeight); camera.aspect=w/h; camera.updateProjectionMatrix(); renderer.setSize(w,h,false) }
    resize()
    const observer=new ResizeObserver(resize); observer.observe(mount)
    let yaw=0,pitch=0,dragging=false,lastX=0,lastY=0
    let inputForward=0,inputSideways=0
    let rapierPlayer: RapierPlayer | null = null
    let previousTime=0
    let keys: Record<string,boolean> = {}
    let playerReady=false
    createRapierPlayer(scene,camera,{minX:-9.7,maxX:9.7,minZ:-10.6,maxZ:10.6}).then(player=>{
      if(!active){player.dispose();return}
      rapierPlayer=player;playerReady=true
    }).catch(error=>console.error('No se pudo iniciar la colisión del supermercado:',error))
    const onMove=(event:Event)=>{const d=(event as CustomEvent<{forward:number;sideways:number}>).detail;if(d){inputForward=THREE.MathUtils.clamp(d.forward,-1,1);inputSideways=THREE.MathUtils.clamp(d.sideways,-1,1)}}
    const onKeyDown=(event:KeyboardEvent)=>{keys[event.key.toLowerCase()]=true}
    const onKeyUp=(event:KeyboardEvent)=>{keys[event.key.toLowerCase()]=false}

    const down=(event:PointerEvent)=>{dragging=true;lastX=event.clientX;lastY=event.clientY;renderer.domElement.setPointerCapture(event.pointerId)}
    const drag=(event:PointerEvent)=>{if(!dragging)return;yaw-=(event.clientX-lastX)*0.003;pitch=THREE.MathUtils.clamp(pitch-(event.clientY-lastY)*0.003,-0.58,0.58);lastX=event.clientX;lastY=event.clientY}
    const up=()=>{dragging=false}
    window.addEventListener('family-life-market-move',onMove)
    window.addEventListener('keydown',onKeyDown)
    window.addEventListener('keyup',onKeyUp)
    renderer.domElement.addEventListener('pointerdown',down)
    renderer.domElement.addEventListener('pointermove',drag)
    renderer.domElement.addEventListener('pointerup',up)
    renderer.domElement.addEventListener('pointercancel',up)
    let active=true,frame=0
    const animate=(time:number)=>{
      if(!active)return
      frame=requestAnimationFrame(animate)
      const dt=previousTime?Math.min((time-previousTime)/1000,0.05):0
      previousTime=time
      const forward=inputForward + ((keys.w||keys.arrowup)?1:0) - ((keys.s||keys.arrowdown)?1:0)
      const sideways=inputSideways + ((keys.d||keys.arrowright)?1:0) - ((keys.a||keys.arrowleft)?1:0)
      const length=Math.hypot(forward,sideways)
      if(playerReady&&rapierPlayer&&length>0.001){
        const f=forward/Math.max(1,length),s=sideways/Math.max(1,length)
        const speed=2.0
        const dx=(-Math.sin(yaw)*f+Math.cos(yaw)*s)*speed*dt
        const dz=(-Math.cos(yaw)*f-Math.sin(yaw)*s)*speed*dt
        rapierPlayer.move(dx,dz)
      }
      camera.rotation.y=yaw;camera.rotation.x=pitch;renderer.render(scene,camera)
    }
    animate(0)
    return ()=>{
      active=false;cancelAnimationFrame(frame);observer.disconnect();rapierPlayer?.dispose()
      window.removeEventListener('family-life-market-move',onMove);window.removeEventListener('family-life-shopping-bag',onBagChange);window.removeEventListener('keydown',onKeyDown);window.removeEventListener('keyup',onKeyUp)
      renderer.domElement.removeEventListener('pointerdown',down);renderer.domElement.removeEventListener('pointermove',drag);renderer.domElement.removeEventListener('pointerup',up);renderer.domElement.removeEventListener('pointercancel',up)
      scene.traverse(object=>{if(object instanceof THREE.Mesh){object.geometry.dispose();const materials=Array.isArray(object.material)?object.material:[object.material];materials.forEach(entry=>entry.dispose())}})
      renderer.dispose();renderer.domElement.remove()
    }
  }, [])

  const visibleItems = HOUSEHOLD_CATALOG.filter(item => item.category === category)
  return (
    <main className="hospital-game market-game">
      <div className="hospital-view" ref={mountRef} />
      <header className="game-hud">
        <button className="hud-back" onClick={onExit}>← Menú</button>
        <div><strong>SUPERMERCADO</strong><span>Compra para tu familia</span></div>
        <button className="hud-back" onClick={onGoHome}>🏠 Volver a casa</button>
      </header>
      <div className="market-message">{message}</div>
      <div className="market-summary">
        <span>💰 $ {save.money.toLocaleString('es-CL')}</span>
        <span>🛍️ Bolsa: {bagCount} productos</span>
        <button onClick={()=>setShopOpen(true)}>Ver productos</button>
      </div>
      <div className="movement-joystick market-joystick" ref={joystickRef} aria-label="Joystick del supermercado" onPointerDown={event=>{pointerRef.current=event.pointerId;event.currentTarget.setPointerCapture(event.pointerId);updateJoystick(event)}} onPointerMove={updateJoystick} onPointerUp={endJoystick} onPointerCancel={endJoystick}>
        <div className="joystick-thumb" style={{transform:`translate(calc(-50% + ${stick.x}px), calc(-50% + ${stick.y}px))`}} />
      </div>
      <div className="market-hint">Desliza para mirar · Joystick para recorrer los pasillos</div>
      {shopOpen && <section className="market-shop" role="dialog" aria-modal="true" aria-label="Productos del supermercado">
        <header><div><strong>CARRO DE COMPRAS</strong><span>Elige productos para llevar en tu bolsa</span></div><button onClick={()=>setShopOpen(false)} aria-label="Cerrar">×</button></header>
        <div className="market-wallet"><span>Dinero familiar</span><strong>$ {save.money.toLocaleString('es-CL')}</strong></div>
        <nav className="market-categories">{categories.map(entry=><button key={entry.id} className={category===entry.id?'selected':''} onClick={()=>setCategory(entry.id)}>{entry.label}</button>)}</nav>
        <div className="market-items">{visibleItems.map(item=>{
          const owned=item.category!=='food'&&save.owned.includes(item.id)
          const quantity=item.category==='food'?(save.shoppingBag?.[item.id]??0):0
          return <article key={item.id}><div className="market-product-icon" style={{background:productColors[item.id]??'#d7ded5'}}><span>{item.category==='food'?'🥕':item.category==='kitchen'?'🍳':item.category==='furniture'?'🪑':'🧼'}</span></div><div className="market-product-info"><strong>{item.name}</strong><span>{item.unit}{item.category==='food'?` · En bolsa: ${quantity}`:''}</span><b>$ {item.price.toLocaleString('es-CL')}</b></div><button disabled={owned||save.money<item.price} onClick={()=>purchase(item)}>{owned?'Comprado':save.money<item.price?'Sin dinero':'Añadir'}</button></article>
        })}</div>
        <footer>Las compras quedan en tu bolsa. No se guardan en la despensa hasta regresar a casa.</footer>
      </section>}
    </main>
  )
}
