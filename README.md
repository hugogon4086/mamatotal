# Mamá Total — Control de embarazo

App web instalable (PWA) para registrar glucosa, tensión arterial, síntomas,
notas y los movimientos del bebé, día a día — con tu semana de embarazo
calculada automáticamente. Todos los datos se guardan **solo en tu teléfono**
(en el almacenamiento local del navegador). Nada se envía a ningún servidor.

## 1. Publicarla en internet (gratis, con GitHub Pages)

Necesitas una cuenta gratuita de GitHub: https://github.com/signup

1. Entra a https://github.com/new
2. Ponle un nombre al repositorio, por ejemplo `mamatotal`. Déjalo en **Public**.
   No marques ninguna casilla adicional. Clic en **Create repository**.
3. En la página del repositorio recién creado, busca el enlace **"uploading an
   existing file"** (o el botón **Add file → Upload files**).
4. Arrastra ahí **todos los archivos de esta carpeta** (`index.html`,
   `styles.css`, `app.js`, `manifest.json`, `sw.js`, y la carpeta `icons` con
   sus 4 imágenes). Todos deben quedar en la raíz del repositorio, no dentro de
   una subcarpeta.
5. Baja y da clic en **Commit changes**.
6. Ve a la pestaña **Settings** del repositorio → en el menú lateral **Pages**.
7. En "Build and deployment" → **Source**, elige **Deploy from a branch**.
8. En **Branch**, elige `main` (o `master`) y carpeta `/ (root)`. Guarda.
9. Espera 1–2 minutos. GitHub te mostrará una URL así:
   `https://TU-USUARIO.github.io/mamatotal/`
   Esa es la dirección de tu app.

## 2. Instalarla en tu Android

1. Abre esa URL en **Chrome** en tu teléfono Android.
2. Toca el menú (⋮, arriba a la derecha) → **"Instalar app"** o **"Agregar a
   pantalla de inicio"**.
3. Confirma. Aparecerá un ícono de Mamá Total en tu pantalla de inicio, igual
   que cualquier otra app.
4. Ábrela desde ese ícono: abrirá a pantalla completa, sin la barra de Chrome,
   y funcionará también sin conexión a internet una vez que la hayas abierto
   la primera vez.

No necesitas activar "orígenes desconocidos" ni ningún permiso especial de
seguridad — es una página web instalada, no un archivo .apk.

## 3. Actualizar la app más adelante

Si quieres cambiar algo del código, edita los archivos y vuelve a subirlos al
mismo repositorio (Add file → Upload files, sobrescribiendo los existentes).
GitHub Pages se actualiza solo en 1–2 minutos. La próxima vez que abras la app
instalada en tu teléfono (con internet), el service worker detectará la nueva
versión y la actualizará en segundo plano.

## 4. Notas importantes

- **Privacidad**: los datos viven únicamente en el almacenamiento local de tu
  navegador, en tu teléfono. Si desinstalas la app, borras los datos del sitio
  desde Chrome, o cambias de teléfono, los perderás — usa el botón **"Hacer
  respaldo (JSON)"** en Ajustes de vez en cuando, o exporta a CSV.
- **Recordatorios**: son notificaciones locales del navegador. Funcionan bien
  mientras el teléfono tiene la app instalada y las notificaciones permitidas,
  pero (como toda PWA, no una app nativa) no están garantizadas al 100% si
  Android cierra el proceso del navegador por ahorro de batería tras mucho
  tiempo sin abrir la app.
- **No sustituye consejo médico**: la app solo lleva un registro de tus datos,
  no da diagnósticos. Consulta siempre a tu médico.
- **Tu perfil**: en Ajustes → "Tu perfil" puedes poner tu nombre y la fecha de
  tu última regla (o la fecha probable de parto que te dio tu médico). Con eso,
  la app calcula sola tu semana de embarazo cada vez que la abres, y la muestra
  arriba en Registrar y también al exportar el PDF. Es informativo (regla de
  Naegele: FPP = FUM + 280 días) y puede diferir un poco de la fecha exacta que
  te dé tu médico por ecografía.
- **Movimientos del bebé**: la pestaña de Registrar incluye un botón "Bebé"
  para marcar cada día si sentiste movimiento o no, y en Gráficas hay una
  tira con los últimos 7 días para detectar patrones de un vistazo. Si pasas
  varias horas sin sentir movimiento o notas un cambio brusco, contacta a tu
  médico u obstetra de inmediato — la app es solo un registro, no un monitor
  médico.

## Estructura de archivos

```
index.html   → interfaz
styles.css   → estilos
app.js       → toda la lógica (registro, historial, gráficas, recordatorios, exportar)
manifest.json→ metadatos de instalación (PWA)
sw.js        → service worker (funcionamiento offline)
icons/       → íconos de la app
vendor/      → Chart.js incluido localmente (para que las gráficas funcionen sin internet)
```
