# GymratZ V2 — plan ampliado

## Estado y orden
La identidad oficial del proyecto es GymratZ (G = GPT, Z = Zoloeta), lema propuesto por el propietario: Train. Track. Evolve. La marca está aplicada en desarrollo al encabezado, título, iconos y manifiesto; producción intacta. Se conserva la ruta pública, repositorio y origen existentes.

| Etapa | Alcance | Estado |
|---|---|---|
| 1 | Motor de migración sin pérdida | Implementado, pruebas simuladas |
| 2 | Integración de almacenamiento, respaldos y archivos de variantes | Implementado; validación real pendiente |
| 3 | Readaptación y alternativas personalizadas | Implementado |
| 4 | Tipos de carga, equipos, confirmación histórica | Implementado |
| 5 | Calentamientos independientes, progresión conservadora, historial por variante/equipo/RPE, aprobación manual | Implementado; validación real pendiente |
| 6 | Calendario, recuperación, días opcionales y planificación genérica | Implementado; validación real pendiente |
| 7 | Progreso, estadísticas, notas técnicas, CSV, UX | Implementado; validación real pendiente |
| 8 | Fundamentos universales: esquema JSON estable, adaptador legado, validación, previsualización | Implementado; validación real pendiente |
| 9 | Biblioteca privada multiprograma, creación/editor, importación, selección, archivo, migración | Implementado; validación real pendiente |
| 10 | Apariencia accesible: oscuro, claro, sistema, acentos y vista previa | Implementado; validación real pendiente |
| 11 | Identidad visual GymratZ, icono, manifiesto y ayuda de instalación | Implementado; validación en dispositivo pendiente |
| 12 | Pruebas finales, actualización instalada, recuperación y autorización de publicación | RC1 preparado; pruebas automatizadas aprobadas; dispositivos reales y autorización pendientes |

Los puntos 11 y 12 de los nuevos requisitos del propietario se distribuyen en etapas 5–12; la numeración de esta tabla organiza la implementación y no sustituye sus requisitos.

## Contrato para el desarrollo que continúa
Desde la etapa 5, los módulos de entrenamiento operan sobre el contexto del programa activo recibido como argumento. No usan la marca como clave, ni índices de semana o nombres como identidad global. Las claves existentes de sesión/ejercicio/serie se conservan dentro de su espacio de programa. Calentamientos, objetivos, recuperación y estadísticas deben quedar asociados a ese contexto y ser serializables. Las preferencias de visualización/unidades pertenecen al dispositivo. No implementar ahora la biblioteca ni alterar las claves de almacenamiento solo para anticiparla; centralizar el acceso mediante interfaces y adaptadores. No introducir supuestos nuevos sobre 11 semanas, 10A/10B o frecuencia fija. Las excepciones originales serán reglas explícitas del adaptador legado, no del motor universal.

## Puertas de aceptación
Cada etapa requiere pruebas de regresión con datos ficticios y, cuando cambie persistencia, prueba privada de igualdad de campos con copia del respaldo vigente. No publicar datos reales ni rutinas protegidas. La biblioteca requiere prueba con dos programas sintéticos que compartan IDs internos, selección A→B→A, archivo y restauración, progreso independiente, respaldo integral y migración repetida. Las modificaciones a rutinas con historial deben versionar la prescripción en lugar de reasignar posiciones. No introducir una nueva clave de almacenamiento sin estrategia verificada. La apariencia requiere pruebas de contraste y persistencia, cambio de esquema del sistema y accesibilidad. La identidad requiere comprobar una actualización desde la PWA instalada sin desinstalarla. Validar caché, Safari/iPhone, Android, conflicto simultáneo, cuota y recuperación antes de autorizar producción. Las copias V1/V2 deben seguir siendo importables; no exportar versiones antiguas si se perderían datos, ni realizar downgrade silencioso.

## Ayuda para amigos (entregable etapa 11)
Sección dentro de la aplicación, accesible sin conexión: instalar en iPhone (Safari, Compartir, Añadir a pantalla de inicio, según disponibilidad) y Android (navegador compatible, Instalar o Añadir a pantalla de inicio); importar JSON generado externamente, revisar vista previa y confirmar; elegir apariencia; configurar equipo, unidades y tipo de carga; registrar primer entrenamiento; exportar y restaurar respaldos con advertencia de sustitución. Verificar los pasos reales en dispositivos antes de publicarlos. Explicar que la app no lee PDF, no incluye rutinas comerciales, no sincroniza dispositivos y que perder los datos del navegador puede eliminar el historial. El cambio de icono/nombre de una instalación iOS puede no reflejarse inmediatamente; no recomendar desinstalación ni borrar datos.
