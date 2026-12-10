import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'

type Props = { babyName: string; onArriveHome: () => void }

export default function HospitalDepartureScene({ babyName, onArriveHome }: Props) {
  const mountRef = useRef<HTMLDivElement>(null)
  const [caption, setCaption] = useState('Papá prepara el auto que compró para la familia.')
  const onArriveHomeRef = useRef(onArriveHome)
  onArriveHomeRef.current = onArriveHome
  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return
    let active = true
    let frame = 0
    let captionStage = -1
    const updateCaption = (stage: number, message: string) => { if (stage !== captionStage) { captionStage = stage; setCaption(message) } }
    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#b8cbd2')
    scene.fog = new THREE.Fog('#b8cbd2', 18, 62)
    const camera = new THREE.PerspectiveCamera(65, 1, 0.1, 100)
    camera.position.set(0, 1.65, 5)
    const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'low-power' })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    mount.appendChild(renderer.domElement)
    scene.add(new THREE.HemisphereLight(0xeaf6ff, 0x697b83, 2))
    const sun = new THREE.DirectionalLight(0xffe6c5, 1.5)
    sun.position.set(-5, 12, 8)
    scene.add(sun)
    const material = (color: string, roughness = 0.9) => new THREE.MeshStandardMaterial({ color, roughness })
    const floor = material('#c7c9c4'), wall = material('#e7ece8'), trim = material('#9cb4bc')
    const dark = material('#34434c'), metal = material('#aab8bd')
    const pink = material('#d98eaa'), white = material('#fff0f4')
    const addBox = (parent: THREE.Object3D, w:number,h:number,d:number, color:THREE.Material, x:number,y:number,z:number) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), color)
      mesh.position.set(x,y,z); parent.add(mesh); return mesh
    }
    // Pasillo de salida con iluminación, señalética y puertas automáticas.
    addBox(scene, 12, .2, 44, floor, 0, -.1, -12)
    addBox(scene, 12, 4, .2, wall, 0, 1.9, -34)
    addBox(scene, .2, 4, 44, wall, -6, 1.9, -12)
    addBox(scene, .2, 4, 44, wall, 6, 1.9, -12)
    for (let z=-3; z>-29; z-=5) {
      addBox(scene, .08, 3.2, .08, trim, -5.7, 1.7, z)
      addBox(scene, .08, 3.2, .08, trim, 5.7, 1.7, z)
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.6,.08,.45), material('#fff4d8'))
      lamp.position.set(0,3.65,z); scene.add(lamp)
    }
    // Marco de puerta abierto: jambas laterales y dintel, sin bloque que tape el paso.
    addBox(scene, .14, 2.8, .2, trim, -.95, 1.4, -3)
    addBox(scene, .14, 2.8, .2, trim, .95, 1.4, -3)
    addBox(scene, 2.04, .16, .2, trim, 0, 2.82, -3)
    const doorLeft = addBox(scene, .92, 2.55, .12, material('#6e9aa5'), -.48, 1.3, -3)
    const doorRight = addBox(scene, .92, 2.55, .12, material('#6e9aa5'), .48, 1.3, -3)
    addBox(scene, 1.5, .18, .08, white, 0, 3, -3)
    // Señales de salida.
    addBox(scene, 1.3, .42, .08, material('#43846d'), 0, 3.15, -8)
    // Ascensor al final del pasillo.
    const elevator = new THREE.Group()
    elevator.position.set(0,0,-28)
    scene.add(elevator)
    addBox(elevator, 4.2, .18, 4.2, metal, 0, .08, 0)
    addBox(elevator, 4.2, .18, 4.2, metal, 0, 3.15, 0)
    addBox(elevator, .16, 3.2, 4.2, metal, -2.05, 1.6, 0)
    addBox(elevator, .16, 3.2, 4.2, metal, 2.05, 1.6, 0)
    // Ascensor con doble salida: entrada desde el pasillo y salida hacia el estacionamiento.
    const rearLiftDoors = new THREE.Group()
    elevator.add(rearLiftDoors)
    const rearLiftDoorL = addBox(rearLiftDoors, 1, 2.8, .12, material('#8dabb3'), -.5, 1.5, -2.05)
    const rearLiftDoorR = addBox(rearLiftDoors, 1, 2.8, .12, material('#8dabb3'), .5, 1.5, -2.05)
    const liftDoors = new THREE.Group()
    elevator.add(liftDoors)
    const liftDoorL = addBox(liftDoors, 1, 2.8, .12, material('#8dabb3'), -.5, 1.5, 2.05)
    const liftDoorR = addBox(liftDoors, 1, 2.8, .12, material('#8dabb3'), .5, 1.5, 2.05)
    // Estacionamiento inferior y vial de salida conectado (sin borde de mapa).
    const parking = material('#727c80')
    const road = material('#59666b')
    const lane = material('#e9dfb4')
    addBox(scene, 34, .2, 28, parking, 0, -3.42, -48)
    addBox(scene, 10, .2, 42, road, 0, -3.42, -81)
    for (let i=0;i<5;i++) addBox(scene, .12, .04, 8, lane, -12+i*6, -3.29, -48)
    for (let z=-62; z>=-96; z-=7) addBox(scene, .1, .035, 3.2, lane, 0, -3.29, z)
    addBox(scene, .28, .28, 28, material('#aeb8b5'), -5.2, -3.25, -48)
    addBox(scene, .28, .28, 28, material('#aeb8b5'), 5.2, -3.25, -48)
    addBox(scene, .28, .28, 42, material('#aeb8b5'), -5.2, -3.25, -81)
    addBox(scene, .28, .28, 42, material('#aeb8b5'), 5.2, -3.25, -81)
    // Auto familiar gratuito comprado por papá: modelo low-poly completo.
    const car = new THREE.Group()
    scene.add(car)
    car.position.set(0,-3.3,-48)
    // El frente del vehículo mira hacia la salida de la carretera (-Z).
    car.rotation.y = Math.PI
    const carPaint = material('#6d9ca8', .55), glass = material('#b8d9df', .35), tire = material('#30383d')
    // Carrocería compacta de auto familiar: ancho y largo proporcionados.
    addBox(car, 1.92, .62, 4.35, carPaint, 0, .72, 0)
    addBox(car, 1.58, .88, 2.25, carPaint, 0, 1.42, -.28)
    addBox(car, 1.48, .68, 2.08, glass, 0, 1.46, -.28)
    addBox(car, 1.84, .16, .12, dark, 0, .68, 2.2)
    addBox(car, 1.84, .16, .12, dark, 0, .68, -2.2)
    addBox(car, .34, .16, .08, material('#fff0c4'), -.62, .86, 2.2)
    addBox(car, .34, .16, .08, material('#fff0c4'), .62, .86, 2.2)
    addBox(car, .32, .14, .08, material('#d96e69'), -.62, .86, -2.2)
    addBox(car, .32, .14, .08, material('#d96e69'), .62, .86, -2.2)
    for (const x of [-1.02,1.02]) for (const z of [-1.38,1.38]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(.38,.38,.22,10), tire)
      wheel.rotation.z=Math.PI/2; wheel.position.set(x,.42,z); car.add(wheel)
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(.17,.17,.24,8), metal)
      hub.rotation.z=Math.PI/2; hub.position.set(x,.42,z); car.add(hub)
    }
    // Papá al volante, visible a través del parabrisas.
    const dad = new THREE.Group()
    dad.position.set(-.42,.98,-.92); car.add(dad)
    const dadBody = new THREE.Mesh(new THREE.CapsuleGeometry(.25,.48,3,7), material('#52788b'))
    dadBody.position.y=.25; dad.add(dadBody)
    const dadHead = new THREE.Mesh(new THREE.SphereGeometry(.2,10,8), material('#dba78b'))
    dadHead.position.y=.72; dad.add(dadHead)
    const hair = new THREE.Mesh(new THREE.SphereGeometry(.205,10,7,0,Math.PI*2,0,Math.PI*.55), dark)
    hair.position.y=.78; dad.add(hair)
    // Bebé envuelta en mantita rosada, acompañando el viaje.
    const babyBundle = new THREE.Group()
    babyBundle.position.set(.48,1.02,-.18); car.add(babyBundle)
    const bundle = new THREE.Mesh(new THREE.SphereGeometry(.34,10,8), pink)
    bundle.scale.set(1,.55,1.35); babyBundle.add(bundle)
    const babyFace = new THREE.Mesh(new THREE.SphereGeometry(.14,10,8), material('#f1c7ad'))
    babyFace.position.set(0,.16,-.28); babyBundle.add(babyFace)
    addBox(car, .55, .12, .12, white, .55, 1.2, .16)
    // Cámara se desplaza por pasillo, entra al elevador y acompaña el trayecto.
    const start = performance.now()
    const resize=()=>{const w=Math.max(1,mount.clientWidth),h=Math.max(1,mount.clientHeight);camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false)}
    resize()
    const observer=new ResizeObserver(resize); observer.observe(mount)
    const animate=()=>{
      if(!active)return
      frame=requestAnimationFrame(animate)
      const t=(performance.now()-start)/1000
      // Puertas de salida se abren al comenzar.
      const doorOpen=THREE.MathUtils.clamp(t/2,0,1)
      doorLeft.position.x=-.48-doorOpen*.48
      doorRight.position.x=.48+doorOpen*.48
      if(t<4) {
        camera.position.set(0,1.65,5- t*2.0)
        camera.lookAt(0,1.55,-8)
        if(t>1.3) updateCaption(1,'Sales de la habitación y recorres el pasillo del hospital.')
      } else if(t<8) {
        const p=(t-4)/4
        camera.position.set(0,1.65,-3-p*22)
        camera.lookAt(0,1.55,-28)
        liftDoors.position.x=0
        // Abrir la puerta de entrada del ascensor al llegar desde el pasillo.
        liftDoorL.position.x=-.5-p*.5
        liftDoorR.position.x=.5+p*.5
        if(t>5) updateCaption(2,'Las puertas se cierran y el ascensor baja al estacionamiento.')
      } else if(t<11) {
        const p=(t-8)/3
        elevator.position.y=-p*3.3
        // Cerrar la puerta del pasillo mientras baja la cabina.
        liftDoorL.position.x=-.5*(1-p)
        liftDoorR.position.x=.5*(1-p)
        // La puerta trasera se abre al llegar al nivel del estacionamiento.
        rearLiftDoorL.position.x=-.5-p*.5
        rearLiftDoorR.position.x=.5+p*.5
        camera.position.set(0,1.65-p*3.3,-28)
        camera.lookAt(0,1.45-p*3.3,-25.7)
        if(t>9) updateCaption(3,'Llegan al estacionamiento. Papá abre el auto familiar.')
      } else if(t<14) {
        const p=(t-11)/3
        camera.position.set(-3.2+p*3.2,-1.65,-34-p*14/3)
        camera.lookAt(0,-2.05,-48)
        if(t>12) updateCaption(4,`Subes al auto con ${babyName || 'la bebé'}; papá se pone al volante.`)
      } else if(t<20) {
        const p=(t-14)/6
        car.position.z=-48-p*24
        camera.position.set(0,-.85,-40-p*24)
        camera.lookAt(0,-2.05,-48-p*24)
        if(t>15) updateCaption(5,'Papá conduce de regreso a casa. ¡Comienza una nueva etapa!')
      } else {
        updateCaption(6,'¡Llegaron a casa! La familia está lista para comenzar.')
        if(active){active=false; onArriveHomeRef.current()}
      }
      renderer.render(scene,camera)
    }
    animate()
    return ()=>{active=false;cancelAnimationFrame(frame);observer.disconnect();scene.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>m.dispose())}});renderer.dispose();renderer.domElement.remove()}
  }, [babyName])
  return <main className="hospital-game departure-game"><div className="hospital-view" ref={mountRef}/><div className="departure-caption">{caption}</div><div className="departure-title">RUMBO A CASA <span>· VIAJE EN FAMILIA</span></div></main>
}
