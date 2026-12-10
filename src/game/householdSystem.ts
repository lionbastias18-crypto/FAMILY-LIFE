export type HouseholdItem = {
  id: string
  name: string
  category: 'food' | 'kitchen' | 'furniture' | 'care'
  price: number
  unit: string
  ingredient?: 'milk' | 'banana' | 'apple' | 'pumpkin' | 'potato' | 'carrot' | 'rice' | 'chicken'
}

export const HOUSEHOLD_CATALOG: HouseholdItem[] = [
  { id: 'milk', name: 'Leche', category: 'food', price: 1200, unit: '1 botella', ingredient: 'milk' },
  { id: 'banana', name: 'Plátanos', category: 'food', price: 900, unit: '3 unidades', ingredient: 'banana' },
  { id: 'apple', name: 'Manzanas', category: 'food', price: 1100, unit: '3 unidades', ingredient: 'apple' },
  { id: 'pumpkin', name: 'Zapallo', category: 'food', price: 1500, unit: '1 porción', ingredient: 'pumpkin' },
  { id: 'potato', name: 'Papas', category: 'food', price: 1000, unit: '3 unidades', ingredient: 'potato' },
  { id: 'carrot', name: 'Zanahorias', category: 'food', price: 850, unit: '3 unidades', ingredient: 'carrot' },
  { id: 'rice', name: 'Arroz', category: 'food', price: 1800, unit: '1 paquete', ingredient: 'rice' },
  { id: 'chicken', name: 'Pollo', category: 'food', price: 3200, unit: '1 bandeja', ingredient: 'chicken' },
  { id: 'bottle', name: 'Mamadera', category: 'kitchen', price: 4500, unit: '1 unidad' },
  { id: 'spoon', name: 'Cucharas infantiles', category: 'kitchen', price: 2200, unit: '1 set' },
  { id: 'pot', name: 'Olla', category: 'kitchen', price: 8500, unit: '1 unidad' },
  { id: 'pan', name: 'Sartén', category: 'kitchen', price: 7200, unit: '1 unidad' },
  { id: 'board', name: 'Tabla de cortar', category: 'kitchen', price: 2800, unit: '1 unidad' },
  { id: 'highchair', name: 'Silla de comer', category: 'furniture', price: 18900, unit: '1 unidad' },
  { id: 'crib', name: 'Cuna', category: 'furniture', price: 45900, unit: '1 unidad' },
  { id: 'fridge', name: 'Refrigerador', category: 'furniture', price: 89900, unit: '1 unidad' },
  { id: 'soap', name: 'Jabón suave', category: 'care', price: 1600, unit: '1 unidad' },
  { id: 'diapers', name: 'Pañales', category: 'care', price: 5200, unit: '1 paquete' }
]

export type HouseholdSave = {
  money: number
  inventory: Record<string, number>
  shoppingBag: Record<string, number>
  vehicleTrunk?: Record<string, number>
  owned: string[]
  equipped?: Record<string, string>
}

export const INITIAL_HOUSEHOLD: HouseholdSave = {
  money: 120000,
  inventory: {},
  shoppingBag: {},
  vehicleTrunk: {},
  owned: [],
  equipped: {}
}

export function buyHouseholdItem(save: HouseholdSave, itemId: string): { ok: true; save: HouseholdSave } | { ok: false; reason: 'item' | 'money' | 'owned' } {
  const item = HOUSEHOLD_CATALOG.find(entry => entry.id === itemId)
  if (!item) return { ok: false, reason: 'item' }
  if (item.category !== 'food' && save.owned.includes(item.id)) return { ok: false, reason: 'owned' }
  if (save.money < item.price) return { ok: false, reason: 'money' }
  const inventory = { ...save.inventory }
  const shoppingBag = { ...(save.shoppingBag ?? {}) }
  const owned = [...save.owned]
  if (item.category === 'food') shoppingBag[item.id] = (shoppingBag[item.id] ?? 0) + 1
  else owned.push(item.id)
  return { ok: true, save: { ...save, money: save.money - item.price, inventory, shoppingBag, owned, equipped: { ...(save.equipped ?? {}) } } }
}

/** Move purchased groceries from carried shopping bags into the home pantry. Call only at the home entrance. */
export function unloadShoppingBag(save: HouseholdSave): HouseholdSave {
  const inventory = { ...save.inventory }
  for (const [id, quantity] of Object.entries(save.shoppingBag ?? {})) {
    inventory[id] = (inventory[id] ?? 0) + quantity
  }
  return { ...save, inventory, shoppingBag: {} }
}
