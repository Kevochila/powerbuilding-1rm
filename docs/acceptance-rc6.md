# GymratZ RC6 — inicio guiado y recuperación

Desarrollo exclusivamente en develop/v2.0. Producción RC5 y backup/v2.0-rc5 intactos.

Comenzar entrenamiento abre Calendario y recuperación con fecha de hoy, sesión propuesta, formulario prellenado, selección manual, Guardar y comenzar, Omitir y comenzar y Cancelar. Omitir no altera el registro diario existente; cancelar no escribe. No se inventan citas ni series ni finalizaciones. Prioridad: sesión activa o actividad real pendiente posterior a la última finalización; sesión elegible programada hoy; primera pendiente en el orden del programa. Saltar una sesión elegible anterior requiere confirmación. Se conserva la revisión manual de la rutina.

Marca opcional recovery.active (sessionId, day, startedAt) dentro del respaldo existente, creada únicamente al iniciar y retirada al finalizar esa sesión. No cambia claves, versión de esquema ni programa/historial. RC5 puede leer el respaldo porque tolera metadatos adicionales en recovery. Sin marca, la apertura de RC4/RC5 no escribe nuevos campos. Reapertura mismo día permite reanudar; otro día pide check-in opcional actualizado.

Recuperación general: <12 h cautela elevada, 12–20 h conservadora, 20–24 h tolerancia solo con divisiones explícitas upper/lower distintas y sin otros motivos de cautela. Misma variante conserva 24/48 h. Dolor, sueño corto, fatiga, datos incompletos o fechas inválidas conservan restricciones. Se excluye actividad de la sesión pendiente actual al calcular intervalo anterior para no bloquear los ejercicios siguientes por el propio entrenamiento; la progresión sigue validando registros previos y actuales. Tolerancias de software, no umbrales fisiológicos. Reevaluación al abrir sesión; cambios de selección actualizan orientación guardada sin perder campos del formulario.

Validación física de interfaz y offline en iPhone pendiente. No publicar sin autorización explícita.