# Fase 1: almacenamiento V2 (módulo aislado)

Este cambio todavía no conecta storage.js con app.js ni modifica el Service Worker. La PWA sigue siendo V1 en esta rama hasta integrar y validar el flujo de escritura y recuperación.

- V1 se conserva intacta bajo su clave original. V2 se inicializa solo si no existe; un V2 dañado bloquea la carga en vez de regresar silenciosamente a V1.
- La migración mantiene todos los campos y las claves de registro; solo cambia version a 2 y añade v2.loadTypes con valores unknown. program.version permanece en 1.
- prepareRestore valida y prepara una copia en memoria, no reemplaza datos. Las escrituras de restauración, respaldo previo, manejo de conflictos entre pestañas y exportación de reversión requieren integración posterior.
- Las referencias válidas de series fuera del número de series actualmente visible se conservan. Los registros inválidos bloquean la migración y requieren revisión, no se eliminan.
- Pruebas: `node tests/storage.test.cjs`. Opcionalmente pasa una ruta privada al JSON local como segundo argumento. Nunca guardes respaldos reales en el repositorio.
- Antes de desplegar: probar Safari/PWA, cuota, actualización de caché, uso simultáneo V1/V2, restauración y reversión con datos nuevos. No desplegar ni fusionar sin autorización expresa.
