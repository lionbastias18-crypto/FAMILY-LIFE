export type FamilyVehicle = {
  id: string
  name: string
  price: number
  color: string
  capacity: number
  fuelCapacity: number
}

export const VEHICLE_CATALOG: FamilyVehicle[] = [
  { id: 'compact', name: 'Compacto familiar', price: 65000, color: '#e6a65c', capacity: 8, fuelCapacity: 45 },
  { id: 'suv', name: 'SUV familiar', price: 125000, color: '#6d9ca8', capacity: 14, fuelCapacity: 60 },
  { id: 'van', name: 'Van familiar', price: 158000, color: '#d7ddd5', capacity: 22, fuelCapacity: 75 }
]

export type VehicleSave = {
  owned: string[]
  selected: string | null
  fuel: Record<string, number>
  trunkContents: Record<string, number>
  distanceKm: number
}

export const INITIAL_VEHICLES: VehicleSave = {
  owned: [],
  selected: null,
  fuel: {},
  trunkContents: {},
  distanceKm: 0
}

export function purchaseVehicle(save: VehicleSave, vehicleId: string, money: number) {
  const vehicle = VEHICLE_CATALOG.find(item => item.id === vehicleId)
  if (!vehicle) return { ok: false as const, reason: 'vehicle' as const }
  if (save.owned.includes(vehicleId)) return { ok: false as const, reason: 'owned' as const }
  if (money < vehicle.price) return { ok: false as const, reason: 'money' as const }
  return {
    ok: true as const,
    money: money - vehicle.price,
    save: {
      ...save,
      owned: [...save.owned, vehicleId],
      selected: save.selected ?? vehicleId,
      fuel: { ...save.fuel, [vehicleId]: vehicle.fuelCapacity }
    }
  }
}

export function driveVehicle(save: VehicleSave, vehicleId: string, distanceKm: number) {
  const vehicle = VEHICLE_CATALOG.find(item => item.id === vehicleId)
  if (!vehicle || !save.owned.includes(vehicleId) || distanceKm <= 0) return save
  const currentFuel = save.fuel[vehicleId] ?? vehicle.fuelCapacity
  const fuelUsed = distanceKm * 0.085
  if (currentFuel < fuelUsed) return save
  return {
    ...save,
    selected: vehicleId,
    distanceKm: save.distanceKm + distanceKm,
    fuel: { ...save.fuel, [vehicleId]: Math.max(0, currentFuel - fuelUsed) }
  }
}

export function refuelVehicle(save: VehicleSave, vehicleId: string, amount: number) {
  const vehicle = VEHICLE_CATALOG.find(item => item.id === vehicleId)
  if (!vehicle || !save.owned.includes(vehicleId) || amount <= 0) return save
  return { ...save, fuel: { ...save.fuel, [vehicleId]: Math.min(vehicle.fuelCapacity, (save.fuel[vehicleId] ?? 0) + amount) } }
}
