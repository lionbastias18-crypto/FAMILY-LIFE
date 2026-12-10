import { Capacitor } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'

const BIRTHDAY_NOTIFICATION_BASE_ID = 14120000

export function isBirthdayToday(): boolean {
  const now = new Date()
  return now.getMonth() === 11 && now.getDate() === 14
}

export async function scheduleBirthdayReminders(): Promise<string> {
  if (!Capacitor.isNativePlatform()) {
    return 'El recordatorio programado está disponible en la aplicación Android.'
  }

  let permission = await LocalNotifications.checkPermissions()
  if (permission.display !== 'granted') {
    permission = await LocalNotifications.requestPermissions()
  }
  if (permission.display !== 'granted') {
    return 'No se concedió el permiso. Puedes activarlo en los ajustes de Android.'
  }

  const now = new Date()
  const upcoming = []
  for (let year = now.getFullYear(); upcoming.length < 2 && year <= now.getFullYear() + 4; year++) {
    const at = new Date(year, 11, 14, 9, 0, 0, 0)
    if (at.getTime() > now.getTime()) {
      upcoming.push({
        id: BIRTHDAY_NOTIFICATION_BASE_ID + year,
        title: '🎂 ¡Hoy es tu cumpleaños!',
        body: '¡Feliz cumpleaños! FAMILY LIFE te desea un día increíble.',
        schedule: { at },
        extra: { familyLifeBirthday: true, year }
      })
    }
  }

  const idsToReplace = []
  for (let year = now.getFullYear() - 1; year <= now.getFullYear() + 4; year++) {
    idsToReplace.push({ id: BIRTHDAY_NOTIFICATION_BASE_ID + year })
  }
  await LocalNotifications.cancel({ notifications: idsToReplace })
  if (upcoming.length) {
    await LocalNotifications.schedule({ notifications: upcoming })
  }
  return '¡Recordatorio activado! Te avisaremos cada 14 de diciembre a las 09:00.'
}
