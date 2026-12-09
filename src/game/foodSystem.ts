export type FoodIngredient = 'milk' | 'banana' | 'apple' | 'pumpkin' | 'potato' | 'carrot' | 'rice' | 'chicken'
export type PreparedFood = {
  id: string
  name: string
  minAgeMonths: number
  ingredients: FoodIngredient[]
  description: string
}

export const FOOD_RECIPES: PreparedFood[] = [
  {
    id: 'milk-bottle',
    name: 'Toma de leche',
    minAgeMonths: 0,
    ingredients: ['milk'],
    description: 'Toma preparada para la etapa de recién nacida.'
  },
  {
    id: 'banana-puree',
    name: 'Puré de plátano',
    minAgeMonths: 6,
    ingredients: ['banana'],
    description: 'Primera comida triturada del juego.'
  },
  {
    id: 'apple-puree',
    name: 'Puré de manzana',
    minAgeMonths: 6,
    ingredients: ['apple'],
    description: 'Puré suave para una etapa posterior.'
  },
  {
    id: 'pumpkin-mash',
    name: 'Puré de zapallo',
    minAgeMonths: 8,
    ingredients: ['pumpkin', 'potato'],
    description: 'Comida triturada con más ingredientes.'
  },
  {
    id: 'family-rice',
    name: 'Arroz familiar blandito',
    minAgeMonths: 12,
    ingredients: ['rice', 'carrot', 'chicken'],
    description: 'Comida de la etapa toddler, adaptada dentro del juego.'
  }
]

export type FoodInventory = Partial<Record<FoodIngredient, number>>

export type FoodPreparationResult =
  | { ok: true; food: PreparedFood; inventory: FoodInventory }
  | { ok: false; reason: 'age' | 'ingredients' | 'recipe' }

/** Returns only recipes unlocked for the child's current age in months. */
export function getAvailableFoodRecipes(ageMonths: number): PreparedFood[] {
  return FOOD_RECIPES.filter(recipe => ageMonths >= recipe.minAgeMonths)
}

/** Prepares a recipe only when it is age-unlocked and all ingredients are in inventory. */
export function prepareFood(
  recipeId: string,
  ageMonths: number,
  inventory: FoodInventory
): FoodPreparationResult {
  const recipe = FOOD_RECIPES.find(item => item.id === recipeId)
  if (!recipe) return { ok: false, reason: 'recipe' }
  if (ageMonths < recipe.minAgeMonths) return { ok: false, reason: 'age' }

  const hasIngredients = recipe.ingredients.every(
    ingredient => (inventory[ingredient] ?? 0) > 0
  )
  if (!hasIngredients) return { ok: false, reason: 'ingredients' }

  const nextInventory = { ...inventory }
  recipe.ingredients.forEach(ingredient => {
    nextInventory[ingredient] = Math.max(0, (nextInventory[ingredient] ?? 0) - 1)
  })

  return { ok: true, food: recipe, inventory: nextInventory }
}
