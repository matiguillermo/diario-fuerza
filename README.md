# Diario de fuerza

App web instalable (PWA) para registrar entrenamiento y comida. Funciona sin internet y guarda todo en el dispositivo, en IndexedDB. No envía datos a ningún servidor.

## Uso local
- `npm start` abre un servidor en http://localhost:8080
- `npm test` ejecuta las pruebas
- `npm run version` actualiza la versión del caché. Hazlo antes de publicar cualquier cambio, o los teléfonos no lo recibirán.

No hay dependencias ni paso de compilación.

## Archivos
- `js/calc.js`: cálculos (1RM, objetivo, semana)
- `js/data.js`: plantilla de rutina, respaldo y CSV
- `js/store.js`: guardado en IndexedDB
- `js/app.js`: pantallas y acciones
- `sw.js`: funcionamiento sin internet

## Datos
Perfil, rutina, sesiones por fecha, comida por fecha y peso corporal por fecha. El respaldo JSON contiene todo eso. **No subas respaldos al repositorio.**

## Fuentes
Barlow Condensed e IBM Plex Sans, con licencia SIL OFL (ver `fonts/`).
