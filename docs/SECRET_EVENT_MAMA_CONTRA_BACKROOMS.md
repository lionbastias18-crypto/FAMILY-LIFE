# Evento secreto: MAMÁ CONTRA LOS BACKROOMS

**Estado:** mejora 3D y corrección del bucle implementadas en la rama `feature/crib-perspective-and-mom-jobs`; pendiente de validación automática y prueba en dispositivo antes de integrarse en `main`.

## Primera aparición
- Existe una probabilidad muy baja de que la mamá atraviese accidentalmente el suelo de la casa y caiga a los Backrooms.
- La mamá reconoce el lugar y reacciona sorprendida: «¿¡QUÉ!?... ¡Yo sé dónde estoy!».
- Se enfada y realiza una transformación cómica inspirada en un héroe de anime, con aura y energía luminosa.
- Un destello blanco cubre la pantalla y la mamá reaparece en casa.
- Se muestra una breve escena de los Backrooms destruidos.
- El evento no modifica el progreso, la partida guardada ni el estado de la hija.

## Reentrada: los Backrooms tienen miedo
- Si el jugador vuelve a entrar a los Backrooms después del primer incidente, el lugar aparece casi completamente negro.
- La oscuridad representa que los propios Backrooms le tienen miedo a mamá después de lo ocurrido.
- El escenario usa geometría 3D de pasillos ramificados, paredes, suelo, techo y molduras; en la segunda visita mantiene siluetas visibles y luces débiles para orientarse.
- El ambiente transmite que el lugar está asustado: sonidos ambientales apagados y una reacción visual sutil del escenario.
- Esta segunda visita es principalmente un remate humorístico y no debe reiniciar ni repetir automáticamente la escena de transformación.

## Requisitos técnicos
- Mantener el evento como contenido opcional, secreto y no intrusivo.
- La segunda visita se completa una sola vez: al salir se guarda una marca persistente, se oculta el portal y el jugador reaparece fuera del área de activación. No vuelve a entrar en bucle.
- Usar efectos ligeros y limitar luces, partículas y postprocesado para cuidar el rendimiento en tablets Android con 4 GB de RAM.
- No alterar la simulación familiar normal ni el guardado.
