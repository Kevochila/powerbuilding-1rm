# GymratZ — formato universal de programa v1

Contrato: [JSON Schema](schema/gymratz-program-v1.schema.json), [ejemplo ficticio](examples/program-v1.example.json). El validador local aplica el mismo esquema estructural y reglas semánticas adicionales. No contiene historial ni preferencias, no es formato de respaldo.

## Campos
- Raíz: format = gymratz.program, schemaVersion = 1, program.
- program: id documental (no ID de biblioteca), name, weeks; opcionales description, author, objective.
- week: id, sessions; label y kind normal/deload opcionales. Puede estar vacía, programa requiere una sesión.
- session: id, title, blocks; optional, kind normal/deload/test, division, notes.
- block: id, kind single/superset/circuit, exercises; rounds, restAfterRoundSeconds (grupos), notes opcionales. Individual un ejercicio, grupo al menos dos. Con rounds explícito, sets de cada ejercicio igual a rounds.
- exercise: id, name, prescription; unilateral, repBasis total/per_side, alternatives (nombres), notes, video HTTPS sin credenciales. Unilateral requiere repBasis.
- prescription: sets entero 1–20 o {min,max}; exactamente una de reps (1–1000) o durationSeconds (1–3600), ambas {value} o {min,max}. effort {kind:rpe|rir,value} o {kind,min,max}; RPE 1–10, RIR 0–10. percent1RM {value,liftRef} o {min,max,liftRef}, porcentaje 1–200, liftRef simbólico. restSeconds 0–3600, warmupSets 0–20. setOverrides: lista {set, ...campos de trabajo, notes} (1-based, hasta mínimo de series, sin duplicar, hereda base, no cambia unidad). Rangos ordenados.
- IDs ASCII 1–80 caracteres, comienzan con letra/número, punto, guion y guion bajo permitidos. IDs sesiones únicos en programa; ejercicios y bloques únicos en sesión, semanas únicas. Alternativas sin duplicados. Campos desconocidos rechazados. 100 semanas, 300 sesiones, 80 ejercicios/sesión, 5000/programa, archivo hasta 2 MB, profundidad/nodos acotados.

## Importación
Ajustes > Rutina privada > Validar y previsualizar. Lectura local, errores con ruta en español, vista previa de metadata, sesiones y prescripción. Cancelar no escribe. Confirmar añade un programa independiente a la biblioteca local (etapa 9); no reemplaza la rutina existente. El usuario puede importar una copia adicional de la misma definición. Respaldos por su botón propio. No ejecuta HTML ni descarga videos durante importación.

## Adaptación y límites
Documento íntegro y representación derivada determinista, validada al guardar/restaurar. Conserva IDs de sesión, ejercicio y bloque, orden y valores; índices existentes. No activa 10A/10B/11 en universal; optional, kind y orden. RIR/porcentajes sin conversión a carga; agrupaciones, por serie, unilaterales y tiempo se muestran y registran manualmente; no automatiza rondas ni overrides. No duplica volumen por lado. Legado conservado íntegro, no se reinterpretan reglas originales. V1 no puede exportar universal. La biblioteca encapsula definición y estado por ID local. Validación real Safari/offline/concurrencia pendiente.

## Instrucciones para ChatGPT
Adjunta la rutina que tengas derecho a utilizar, este documento y JSON Schema.

> Convierte exclusivamente mi rutina adjunta al formato gymratz.program, schemaVersion 1, según el esquema adjunto. Conserva autor, título, orden, semanas, sesiones, ejercicios, alternativas, series, repeticiones, duración, descansos, RPE/RIR, porcentajes, instrucciones técnicas, videos, descargas, días opcionales, unilateralidad y agrupaciones. Asigna IDs únicos, estables y deterministas; no reordenes ni cambies nombres. Distingue calentamientos, series efectivas, reps totales, por lado y segundos. Usa setOverrides para variaciones por serie. No inventes datos ausentes, no conviertas RIR a RPE ni porcentajes a peso. Omite solo opcionales ausentes. Si una regla no es representable (AMRAP o selección condicional, por ejemplo), explícala y pide aclaración; no la sustituyas silenciosamente. Valida sintaxis, esquema y reglas semánticas, informa las pruebas realizadas y entrega un archivo .json descargable. No incluyas historial ni datos personales, no publiques la rutina ni la subas a GitHub.

Sin lector PDF ni IA integrada. Ejemplo ficticio, no recomendación. Pruebas: node tests/programs.test.cjs.
