# CLAUDE.md — Service Report

Guía para asistentes de código que trabajen en este repositorio.

## Qué es

Aplicación web de informes de servicio para técnicos (interfaz en español). Permite completar el informe, registrar partes y tiempos (mano de obra y viaje), capturar la firma del cliente, adjuntar hasta 8 fotos y exportar a PDF o Word (.docx). Sincroniza con Supabase.

## Estructura

- `index.html` — marcado, estilos y casi todo el JavaScript de la aplicación.
- `sw.js` — service worker (caché de la app y de las librerías CDN).
- `manifest.webmanifest` — manifiesto de app web.
- `Readme.md` — descripción breve del proyecto.
- `supabase/functions/calendar-agenda/` — Edge Function que lee el calendario de Google (iCal) y devuelve las citas en JSON. Requiere sesión; el enlace secreto va en el secreto `GOOGLE_CALENDAR_ICAL_URL`, nunca en el repo.

No hay sistema de build, gestor de paquetes ni framework. No introduzcas ninguno sin revisar primero el impacto y discutirlo.

## Stack

- HTML, CSS y JavaScript vanilla.
- APIs del navegador: `localStorage`, IndexedDB, Canvas, Pointer Events, inputs de archivo y Web Share cuando exista.
- Dependencias por CDN: jsPDF 2.5.1 (PDF), docx 8.5.0 (Word), Supabase JS 2.45.4 (nube y fotos).

## Almacenamiento local

| Dato | Dónde | Clave |
|---|---|---|
| Borrador del formulario | `localStorage` | `svcreport-draft-v2` |
| Firma | IndexedDB (`svcreport` / `kv`) | `svcreport-draft-v2-sig` |
| Fotos del borrador | IndexedDB (`svcreport` / `kv`) | `svcreport-draft-v2-photos` |
| Cola de sincronización | `localStorage` | `svc-queue` |
| Identificador local del reporte | `localStorage` | `svc-rid` |
| Bloque de números de reporte reservados | `localStorage` | `svc-no-pool` |

Firma y fotos están en IndexedDB porque `localStorage` (~5 MB) se llenaba y los guardados fallaban en silencio. Si existe un valor antiguo en `localStorage` con esas claves, se migra automáticamente a IndexedDB (`legacyMigra`).

## Reglas de trabajo

1. **Inspecciona antes de editar.** Lee la parte relevante de `index.html`, `sw.js` y `manifest.webmanifest`.
2. **Conserva el stack.** Cambios pequeños en vanilla JS/CSS/HTML, salvo migración pedida explícitamente.
3. **No rompas flujos existentes:** creación de reporte, exportación PDF/Word, firma, fotos, borradores, cola offline, sincronización y consulta de reportes.
4. **Protege los datos del usuario.** No borres, sobrescribas ni migres borradores o colas sin un plan seguro y explícito.
5. **Respeta el uso sin conexión.** Prueba online y offline al tocar persistencia local, caché del service worker, dependencias CDN o sincronización.
6. **Valida en móvil.** La app usa cámara/galería, firma con punteros táctiles y APIs de descarga/compartir.
7. **Muestra los fallos.** Informa al usuario cuando falle una librería PDF/Word, el guardado de fotos o firma, la autenticación o la sincronización.
8. **Caché del service worker.** Al cambiar `index.html` o cualquier recurso cacheado, sube la versión de `C` en `sw.js` (actualmente `svc-v9`). La estrategia es *cache-first* con actualización en segundo plano.
9. **Dependencias.** No añadas librerías ni cambies versiones de CDN sin explicar el motivo y comprobar compatibilidad.
10. **Documentación al día.** Actualiza `Readme.md` y este archivo cuando cambien arquitectura, configuración o comportamiento visible.
11. **Sin secretos en el repo.** Nunca subas claves `service_role`, contraseñas ni tokens privados. Solo la clave pública (anon) va en el cliente.
12. **Explica los cambios.** Resume archivos modificados, comportamiento afectado, pruebas realizadas y riesgos pendientes.

## Seguridad y privacidad

- La clave anon de Supabase en el cliente no sustituye a RLS. Verifica políticas de tablas y de Storage (bucket `reportes-fotos`) antes de dar por privados los registros o las fotos.
- Los informes contienen datos de clientes, números de serie, firmas y fotos de sitio. Trátalos como datos sensibles.
- No registres en consola ni expongas contenido de informes, firmas, fotos o credenciales.
- No cambies retención, acceso ni compartición sin autorización explícita.

## Pruebas

No hay suite automatizada. Tras cambios relevantes, prueba manualmente:

- [ ] La app carga en escritorio y móvil.
- [ ] Los campos se guardan y se restauran al recargar.
- [ ] Los números de reporte no se repiten (dos equipos, reset y sin conexión).
- [ ] Partes y tiempos se agregan y se restauran.
- [ ] Firma: dibujar, borrar y restaurar.
- [ ] Fotos: seleccionar/capturar, quitar, límite de 8.
- [ ] Firma y fotos sobreviven a cerrar y reabrir la app.
- [ ] Exportación PDF contiene datos, firma y fotos.
- [ ] Exportación Word contiene datos, firma y fotos.
- [ ] Avisos de campos obligatorios.
- [ ] Borrador y cola funcionan sin conexión.
- [ ] Sincronización y consulta de reportes funcionan con Supabase configurado.
- [ ] El service worker y la instalación siguen válidos.

## Pendientes por verificar

Esta revisión confirma la implementación del navegador, pero no la configuración completa del backend. Antes de cambiar backend o despliegue, verifica:

- Nombres de tablas y esquema exacto en Supabase. El esquema real manda sobre el objeto JavaScript del informe.
- Políticas RLS y de Storage.
- Proveedor de autenticación y reglas de roles.
- Comportamiento de actualización del service worker en iOS.
- Configuración de hosting.
- Disponibilidad offline de los recursos CDN.

## Flujo para la próxima tarea

1. Describe el resultado pedido y el flujo de usuario afectado.
2. Lee la implementación actual y cómo maneja el estado.
3. Identifica riesgos de pérdida de datos, privacidad, uso sin conexión y compatibilidad hacia atrás.
4. Haz el cambio más pequeño que quede completo.
5. Ejecuta las comprobaciones disponibles (`node --check` sobre los scripts inline como mínimo) y las pruebas manuales de arriba.
6. Informa qué cambió y qué no pudo verificarse.

## Números de reporte

- Son únicos en la nube. El equipo toma números de un bloque (hasta 5 en `svc-no-pool`) que reserva el servidor con `reserve_report_nos` (ver `supabase/migrations/20261215_report_numbers.sql`).
- El campo `No. de reporte` es de solo lectura. No vuelvas a generar números en el cliente ni a aceptar escritura manual.
- Si un número ya existe en la nube, la sincronización muestra el error y conserva el reporte en cola. No lo sobrescribas. En el panel de sincronización, **Cambiar número** le da al reporte el siguiente número reservado (no se escribe a mano).
- Sin conexión, solo se usan números ya reservados. Si el bloque está vacío, la app pide conexión.
