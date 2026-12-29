# GymratZ RC5 — flujo de entrenamiento

Candidata de desarrollo. RC4 permanece en main y backup/v2.0-rc4. Ocho mejoras: objetivos derivados, plegado y foco, interfaz compacta, avance individual, descansos, discrepancias de carga, resúmenes y alternativas.

Los objetivos de peso provienen del último plan compatible aceptado. Reps/RPE provienen de la readaptación activa o prescripción (incluye overrides universales); rangos/AMRAP no se convierten automáticamente a una cifra. Editar propuestas individuales no crea logs; confirmar guarda datos reales, no copia RPE objetivo. Los borradores individuales son temporales y separados por sesión, variante, contexto y unidad; los datos RC4 ya existentes conservan la edición original. Cambiar carga después de calentar crea plan nuevo sin calentamientos automáticos, conservando el anterior en Planes anteriores. Reps/RPE se ajustan por readaptación. No se cambia esquema, manifest, claves, ni storage.js.

Plegado y foco en memoria; cambios válidos de calentamiento actualizan sus resúmenes sin reconstruir el DOM. El avance no marca series ni finaliza sesión. Descansos manuales reutilizan la marca de tiempo. Para correcciones de carga se mantiene el flujo existente con aviso, acceso a la serie y vista previa; no hay corrección masiva. Readaptación general y descanso automático pospuestos.

Validación iPhone pendiente: interacción y foco con teclado, desplazamiento, tamaños, actualización y apertura offline. Pruebas automatizadas usan datos ficticios; respaldo real se procesa solo en memoria fuera del repositorio. No publicar sin autorización explícita.
