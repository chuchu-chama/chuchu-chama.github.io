# Conectar datos reales con GitHub Actions + GitHub Pages

Esta guía deja la web de **Suzu (`@chuchuchama`)** actualizándose sola cada ~15 minutos sin pagar servidor y sin exponer claves privadas en el navegador.

## 1. Obtener claves gratuitas

### Twitch Helix API
1. Entra a https://dev.twitch.tv/console/apps e inicia sesión con tu cuenta de Twitch.
2. Pulsa **Register Your Application**:
   - **Name**: `suzu-estudio-directos`
   - **OAuth Redirect URLs**: `https://localhost`
   - **Category**: `Website Integration`
   - **Client Type**: `Confidential`
3. Entra a **Manage** y copia:
   - `Client ID`
   - Genera y copia `Client Secret` (guárdalo; solo se muestra una vez).

### YouTube Data API v3
1. Entra a https://console.cloud.google.com/ y crea un proyecto.
2. Activa **YouTube Data API v3**.
3. Ve a **Credenciales → Crear credenciales → Clave de API** y copia la clave.
   - Recomendado: restríngela a **YouTube Data API v3**.

## 2. Subir esta carpeta a GitHub

```bash
cd /home/jean/Web/suzu-hub
git init
git add .
git commit -m "feat: web de Suzu con sync de GitHub Actions"
git branch -M main
git remote add origin https://github.com/TU-USUARIO/suzu-hub.git
git push -u origin main
```

## 3. Configurar Secrets y permisos

1. En tu repositorio: **Settings → Secrets and variables → Actions → New repository secret**.
2. Añade estos tres secretos:
   - `TWITCH_CLIENT_ID`
   - `TWITCH_CLIENT_SECRET`
   - `YOUTUBE_API_KEY`
3. Ve a **Settings → Actions → General → Workflow permissions**:
   - Selecciona **Read and write permissions** y pulsa **Save**.

## 4. Activar GitHub Pages

1. Ve a **Settings → Pages**.
2. En **Build and deployment → Source**, elige **Deploy from a branch**.
3. Selecciona la rama **`main`** y la carpeta **`/ (root)`**, y pulsa **Save**.

## 5. Primera ejecución

1. Ve a la pestaña **Actions → Sincronizar datos de Suzu → Run workflow**.
2. En unos segundos se creará `real-data.json` en la raíz del repo y la página de GitHub Pages lo leerá automáticamente.

## Qué pasa a ser real desde el día 1 vs con el tiempo

- **Desde la primera ejecución:** estado en vivo (`EN VIVO`), seguidores exactos de `Suzu`, `Chuchuchama` y `Suzu Shorts`, horario oficial de Twitch (si Suzu lo tiene configurado), directos pasados guardados en Twitch con **enlace exacto al stream (`twitch.tv/videos/<id>`)**, y los **Suzu Shorts** / **Suzu Vods** reales de YouTube (actualizados ~1 vez/hora para ahorrar cuota).
- **Con el paso de los días:** cada 15 minutos, cuando Suzu o Chuchuchama están en directo, `scripts/sync.mjs` guarda el juego y espectadores actuales en `real-data.json`. Con eso el sitio calcula la **media real por hora, el pico y el reparto real por juego**, conservándolos incluso después de que Twitch borre los VODs antiguos.
- **Para streams antiguos previos al inicio:** Twitch no devuelve retrospectivamente espectadores por minuto en la API pública; en esos días antiguos la web mostrará las vistas del VOD (`VOD vistas`) sin inventar espectadores.
