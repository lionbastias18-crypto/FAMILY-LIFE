import { Capacitor } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'

const BIRTHDAY_NOTIFICATION_BASE_ID = 14120000

export function isBirthdayToday(): boolean {
  const now = new Date()
  return now.getMonth() === 11 && now.getDate() === 14
}

export async function scheduleBirthdayReminders(requestPermission = true): Promise<string> {
  if (!Capacitor.isNativePlatform()) {
    return 'El recordatorio programado está disponible en la aplicación Android.'
  }

  let permission = await LocalNotifications.checkPermissions()
  if (permission.display !== 'granted' && requestPermission) {
    permission = await LocalNotifications.requestPermissions()
  }
  if (permission.display !== 'granted') {
    return 'Activa el permiso de notificaciones de FAMILY LIFE para recibir el aviso.'
  }

  const now = new Date()
  const upcoming = []
  for (let year = now.getFullYear(); upcoming.length < 5 && year <= now.getFullYear() + 7; year++) {
    const at = new Date(year, 11, 14, 12, 0, 0, 0)
    if (at.getTime() > now.getTime()) {
      upcoming.push({
        id: BIRTHDAY_NOTIFICATION_BASE_ID + year,
        title: '🎂 ¡Hoy es tu cumpleaños, Lion!',
        body: '¡La celebración de Lion ya comenzó en FAMILY LIFE!',
        schedule: { at },
        extra: { familyLifeBirthday: true, year }
      })
    }
  }

  const idsToReplace = []
  for (let year = now.getFullYear() - 1; year <= now.getFullYear() + 7; year++) {
    idsToReplace.push({ id: BIRTHDAY_NOTIFICATION_BASE_ID + year })
  }
  await LocalNotifications.cancel({ notifications: idsToReplace })
  if (upcoming.length) {
    await LocalNotifications.schedule({ notifications: upcoming })
  }
  return '¡Recordatorio activado! Te avisaremos cada 14 de diciembre a las 12:00 PM (mediodía).'
}
