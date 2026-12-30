# RC7 — programas repetibles e interoperabilidad

## Pruebas y alcance
- RC6 sigue en main; backup/v2.0-rc6 conserva el commit de producción. Las ramas anteriores permanecen intactas.
- 245 comprobaciones previas y 16 nuevas pasan en el entorno JS simulado. Incluye 306 ciclos con plantilla compacta, guardado/reapertura, respaldo, separación de datos, recomendación entre ciclos, error de cuota y conflicto concurrente. El archivo real de una rutina semanal se validó de forma privada con dos ciclos, sin subirlo al repositorio. Un respaldo previo de la biblioteca se restauró y exportó exactamente igual.
- Pendientes: interfaz física en iPhone y Android, actualización de caché y modo avión. La capacidad efectiva depende de almacenamiento y rendimiento del dispositivo.

## Decisiones de implementación
- program.repeatMode opcional (finite/cycle). La ausencia conserva semántica finita. El esquema v1 anterior sigue admitido en RC7; RC6 no admite documentos que incluyan el nuevo campo. No volver a RC6 después de activar ciclos o importar definiciones RC7 sin un plan de compatibilidad que preserve todos los registros. Exportar antes de actualizar.
- Se conserva el ID de la primera vuelta; cada nueva ocurrencia tiene ID derivado con prefijo reservado. Guardado compacto de plantilla y contador, reconstrucción y validación exactas, avance solo tras completar sesiones obligatorias. No se copian cargas, ajustes, notas, fechas, resultados, variantes ni omisiones a nuevas ocurrencias. Los perfiles y el historial siguen disponibles. Los opcionales anteriores se pueden revisar en Rutina y no bloquean por sí solos el ciclo siguiente.
- Confirmación antes de convertir programa universal finito existente o avanzar. Las rutinas antiguas permanecen finitas.
- Ayuda offline: esquema, prompt, guía funcional y ejemplos finito/cíclico. No se incluyen rutinas privadas.
- Los backups son locales; no se garantiza recuperación de datos eliminados por el navegador. No forzar reinstalación ni borrar almacenamiento.
