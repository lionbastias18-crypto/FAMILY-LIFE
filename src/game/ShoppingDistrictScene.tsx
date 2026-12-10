import { useEffect, useMemo, useState } from 'react'
import * as THREE from 'three'
import { INITIAL_HOUSEHOLD, type HouseholdSave } from './householdSystem'

type Shop = { id:string; name:string; subtitle:string; color:string; items:{id:string;name:string;price:number;description:string}[] }
const SHOPS:Shop[] = [
  {id:'clothes',name:'Tienda de ropa',subtitle:'Ropa para toda la familia',color:'#d58b79',items:[{id:'clothes-baby',name:'Conjunto de bebé',price:8500,description:'Ropa suave para la hija'},{id:'clothes-mom',name:'Ropa de mamá',price:16000,description:'Conjunto casual'},{id:'clothes-dad',name:'Ropa de papá',price:16000,description:'Conjunto casual'}]},
  {id:'toys',name:'Juguetería',subtitle:'Juegos y juguetes',color:'#e7b65f',items:[{id:'toy-rattle',name:'Sonajero',price:3200,description:'Primer juguete'},{id:'toy-blocks',name:'Bloques de colores',price:7900,description:'Juego de construcción'},{id:'toy-plush',name:'Peluche',price:6500,description:'Compañero suave'}]},
  {id:'furniture',name:'Mueblería',subtitle:'Equipa y decora tu hogar',color:'#8eaa91',items:[{id:'furniture-lamp',name:'Lámpara',price:12500,description:'Iluminación para casa'},{id:'furniture-rug',name:'Alfombra',price:18900,description:'Decoración de sala'},{id:'furniture-table',name:'Mesa auxiliar',price:24500,description:'Mueble para el hogar'}]},
  {id:'pets',name:'Tienda de mascotas',subtitle:'Adopción y accesorios',color:'#c69b70',items:[{id:'pet-bed',name:'Cama para mascota',price:9900,description:'Accesorio para futura mascota'},{id:'pet-bowl',name:'Plato para mascota',price:2800,description:'Accesorio de alimentación'},{id:'pet-toy',name:'Juguete para mascota',price:3900,description:'Accesorio de juego'}]},
  {id:'pharmacy',name:'Farmacia',subtitle:'Cuidado e higiene familiar',color:'#82b7b2',items:[{id:'care-kit',name:'Kit de higiene',price:6200,description:'Productos básicos de cuidado'},{id:'baby-care',name:'Kit de cuidado infantil',price:8900,description:'Artículos de cuidado diario'}]},
  {id:'salon',name:'Peluquería',subtitle:'Cuidado personal',color:'#a99ac5',items:[{id:'salon-mom',name:'Servicio para mamá',price:12000,description:'Corte y peinado'},{id:'salon-dad',name:'Servicio para papá',price:10000,description:'Corte de cabello'}]},
  {id:'cafe',name:'Cafetería',subtitle:'Una pausa en familia',color:'#bd9271',items:[{id:'cafe-snack',name:'Merienda familiar',price:6500,description:'Colación para compartir'},{id:'cafe-drink',name:'Bebidas',price:3200,description:'Bebidas para la familia'}]},
  {id:'restaurant',name:'Restaurante',subtitle:'Comer fuera de casa',color:'#d58d65',items:[{id:'restaurant-lunch',name:'Almuerzo familiar',price:18500,description:'Comida para la familia'},{id:'restaurant-dinner',name:'Cena familiar',price:22000,description:'Cena para compartir'}]}
]
function readSave():HouseholdSave { try { const p=JSON.parse(localStorage.getItem('family-life-household-v1')||'{}'); return {...INITIAL_HOUSEHOLD,...p,inventory:p.inventory??{},shoppingBag:p.shoppingBag??{},vehicleTrunk:p.vehicleTrunk??{},owned:p.owned??[]} } catch { return INITIAL_HOUSEHOLD } }

export default function ShoppingDistrictScene({onBack,onGoMarket}:{onBack:()=>void;onGoMarket:()=>void}) {
 const [save,setSave]=useState<HouseholdSave>(readSave)
 const [selected,setSelected]=useState<Shop|null>(null)
 const [message,setMessage]=useState('¡Bienvenida al centro comercial! Elige una tienda para entrar.')
 useEffect(()=>{localStorage.setItem('family-life-household-v1',JSON.stringify(save))},[save])
 useEffect(()=>{
  const mount=document.getElementById('shopping-district-canvas'); if(!mount)return
  const scene=new THREE.Scene(); scene.background=new THREE.Color('#b9d0d5'); scene.fog=new THREE.Fog('#b9d0d5',18,48)
  const camera=new THREE.PerspectiveCamera(48,1,0.1,100); camera.position.set(0,9,19); camera.lookAt(0,1,0)
  const renderer=new THREE.WebGLRenderer({antialias:false,powerPreference:'low-power'}); renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.15)); renderer.outputColorSpace=THREE.SRGBColorSpace; mount.appendChild(renderer.domElement)
  scene.add(new THREE.HemisphereLight(0xf2fbff,0x65736e,2)); const sun=new THREE.DirectionalLight(0xffe4bd,1.4); sun.position.set(-5,10,7); scene.add(sun)
  const mat=(c:string)=>new THREE.MeshStandardMaterial({color:c,roughness:.9})
  const add=(w:number,h:number,d:number,x:number,y:number,z:number,m:THREE.Material)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);scene.add(o);return o}
  add(32,.2,22,0,-.12,0,mat('#8eaa88')); add(32,.08,5,0,.02,7,mat('#59636a'))
  SHOPS.forEach((shop,i)=>{const x=-12.25+(i%4)*8.15,z=i<4?-4.2:3.3;add(6.2,4.5,5.2,x,2.25,z,mat(shop.color));add(6.5,.45,5.45,x,4.65,z,mat('#eee7d7'));add(4.7,1.05,.14,x,2.7,z+2.68,mat('#e8f0e8'));add(3.3,.75,.18,x,4.0,z+2.72,mat('#f4dba5'));for(const sx of [-2.35,2.35])add(.2,2.4,.25,x+sx,1.2,z+2.75,mat('#6e7773'))})
  const resize=()=>{const w=Math.max(1,mount.clientWidth),h=Math.max(1,mount.clientHeight);camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false)};resize();const obs=new ResizeObserver(resize);obs.observe(mount)
  let frame=0,active=true;const animate=()=>{if(!active)return;frame=requestAnimationFrame(animate);renderer.render(scene,camera)};animate()
  return()=>{active=false;cancelAnimationFrame(frame);obs.disconnect();scene.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>m.dispose())}});renderer.dispose();renderer.domElement.remove()}
 },[])
 const buy=(item:{id:string;name:string;price:number})=>{if(save.money<item.price){setMessage('No alcanza el dinero familiar.');return}if(save.owned.includes(item.id)){setMessage('Ese artículo ya pertenece a la familia.');return}setSave(p=>({...p,money:p.money-item.price,owned:[...p.owned,item.id]}));setMessage('Compra realizada: '+item.name+'. Se guardó en las pertenencias familiares.')}
 const ownedCount=useMemo(()=>SHOPS.flatMap(s=>s.items).filter(i=>save.owned.includes(i.id)).length,[save.owned])
 return <main className="hospital-game market-game district-game"><div id="shopping-district-canvas" className="hospital-view"/><header className="game-hud"><button className="hud-back" onClick={onBack}>← Casa</button><div><strong>CENTRO COMERCIAL</strong><span>Tiendas y servicios familiares</span></div><button className="hud-back" onClick={onGoMarket}>🛒 Supermercado</button></header><div className="market-message">{message}</div><div className="market-summary"><span>💰 $ {save.money.toLocaleString('es-CL')}</span><span>🛍️ Compras: {ownedCount}</span></div><section className="district-shops">{SHOPS.map((shop,i)=><button key={shop.id} onClick={()=>setSelected(shop)}><i style={{background:shop.color}}>{['👕','🧸','🛋️','🐾','🧴','✂️','☕','🍽️'][i]}</i><span><b>{shop.name}</b><small>{shop.subtitle}</small></span><b>›</b></button>)}</section>{selected&&<section className="market-shop district-shop" role="dialog" aria-modal="true"><header><div><strong>{selected.name.toUpperCase()}</strong><span>{selected.subtitle}</span></div><button onClick={()=>setSelected(null)}>×</button></header><div className="market-wallet"><span>Dinero familiar</span><strong>$ {save.money.toLocaleString('es-CL')}</strong></div><div className="market-items">{selected.items.map(item=><article key={item.id}><div className="market-product-icon"><span>🛍️</span></div><div className="market-product-info"><strong>{item.name}</strong><span>{item.description}</span><b>$ {item.price.toLocaleString('es-CL')}</b></div><button disabled={save.owned.includes(item.id)||save.money<item.price} onClick={()=>buy(item)}>{save.owned.includes(item.id)?'Comprado':save.money<item.price?'Sin dinero':'Comprar'}</button></article>)}</div></section>}</main>
}
