export type GameCalendar = {
  minuteOfDay: number
  day: number
  month: number
  year: number
  daughterAge: number
  daysTowardBirthday: number
  pendingBirthdayAge: number | null
}

export const GAME_CALENDAR_KEY = 'family-life-game-calendar-v1'
export const GAME_SPEEDS = {
  slow: { label: 'Lenta · 4 h/año', minutesPerSecond: 36 },
  normal: { label: 'Normal · 2 h/año', minutesPerSecond: 72 },
  fast: { label: 'Rápida · 1 h/año', minutesPerSecond: 144 },
  veryFast: { label: 'Muy rápida · 30 min/año', minutesPerSecond: 288 }
} as const
export type GameSpeed = keyof typeof GAME_SPEEDS
export const DEFAULT_GAME_SPEED: GameSpeed = 'fast'
export const GAME_DAYS_PER_YEAR = 60
export const GAME_MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']

export const INITIAL_GAME_CALENDAR: GameCalendar = {
  minuteOfDay: 8 * 60,
  day: 1,
  month: 1,
  year: 1,
  daughterAge: 0,
  daysTowardBirthday: 0,
  pendingBirthdayAge: null
}

function normalizeCalendar(value: Partial<GameCalendar> | null | undefined): GameCalendar {
  const safeInt = (input: unknown, fallback: number, min: number, max: number) =>
    typeof input === 'number' && Number.isFinite(input) ? Math.min(max, Math.max(min, Math.floor(input))) : fallback
  return {
    minuteOfDay: safeInt(value?.minuteOfDay, INITIAL_GAME_CALENDAR.minuteOfDay, 0, 1439),
    day: safeInt(value?.day, 1, 1, 30),
    month: safeInt(value?.month, 1, 1, 12),
    year: safeInt(value?.year, 1, 1, 9999),
    daughterAge: safeInt(value?.daughterAge, 0, 0, 18),
    daysTowardBirthday: safeInt(value?.daysTowardBirthday, 0, 0, GAME_DAYS_PER_YEAR - 1),
    pendingBirthdayAge: typeof value?.pendingBirthdayAge === 'number'
      ? safeInt(value.pendingBirthdayAge, 0, 1, 18)
      : null
  }
}

export function readGameCalendar(): GameCalendar {
  try {
    const raw = localStorage.getItem(GAME_CALENDAR_KEY)
    return raw ? normalizeCalendar(JSON.parse(raw) as Partial<GameCalendar>) : INITIAL_GAME_CALENDAR
  } catch {
    return INITIAL_GAME_CALENDAR
  }
}

export function saveGameCalendar(calendar: GameCalendar): void {
  try {
    localStorage.setItem(GAME_CALENDAR_KEY, JSON.stringify(calendar))
  } catch {
    // The in-memory calendar keeps working if device storage is temporarily unavailable.
  }
}

export function getDaughterAgeStage(age: number): string {
  if (age <= 0) return 'Recién nacida'
  if (age === 1) return 'Bebé · gateo'
  if (age === 2) return 'Primeros pasos'
  if (age <= 4) return 'Niñez temprana'
  if (age <= 9) return 'Niñez'
  if (age <= 14) return 'Preadolescencia'
  return 'Adolescencia'
}

export function formatGameTime(minuteOfDay: number): string {
  const hour24 = Math.floor(minuteOfDay / 60)
  const minute = minuteOfDay % 60
  const suffix = hour24 >= 12 ? 'PM' : 'AM'
  const hour12 = hour24 % 12 || 12
  return `${hour12}:${String(minute).padStart(2, '0')} ${suffix}`
}

export function formatGameDate(calendar: GameCalendar): string {
  return `Día ${calendar.day} · ${GAME_MONTHS[calendar.month - 1]} · Año ${calendar.year}`
}

function advanceOneDay(calendar: GameCalendar): GameCalendar {
  let day = calendar.day + 1
  let month = calendar.month
  let year = calendar.year
  if (day > 30) {
    day = 1
    month += 1
    if (month > 12) {
      month = 1
      year += 1
    }
  }

  let daughterAge = calendar.daughterAge
  let daysTowardBirthday = calendar.daysTowardBirthday
  let pendingBirthdayAge = calendar.pendingBirthdayAge
  if (daughterAge < 18) {
    daysTowardBirthday += 1
    if (daysTowardBirthday >= GAME_DAYS_PER_YEAR) {
      daughterAge += 1
      daysTowardBirthday = 0
      pendingBirthdayAge = daughterAge
    }
  }

  return { ...calendar, day, month, year, daughterAge, daysTowardBirthday, pendingBirthdayAge }
}

export function advanceGameMinutes(calendar: GameCalendar, minutes: number): GameCalendar {
  if (!Number.isFinite(minutes) || minutes <= 0) return calendar
  const totalMinutes = calendar.minuteOfDay + Math.floor(minutes)
  const daysPassed = Math.floor(totalMinutes / 1440)
  let next = { ...calendar, minuteOfDay: totalMinutes % 1440 }
  for (let day = 0; day < daysPassed; day += 1) next = advanceOneDay(next)
  return next
}

export function advanceToNextMorning(calendar: GameCalendar): GameCalendar {
  const morning = 8 * 60
  const minutesUntilMorning = calendar.minuteOfDay < morning
    ? morning - calendar.minuteOfDay
    : 1440 - calendar.minuteOfDay + morning
  return advanceGameMinutes(calendar, minutesUntilMorning)
}
