# Bot de Messenger

Contesta los mensajes de la página de Facebook, clasifica a cada persona y la guarda en Interesados.

- `../js/motor.js`: decide qué responder y calcula los puntos. Lo usan el bot y la prueba dentro de la app.
- `entrada.js`: servidor (webhook de Messenger y Firestore).
- `worker.js`: archivo listo para publicar. No editarlo a mano: se genera desde `entrada.js`.

Para volver a generarlo, desde la carpeta principal:

    npx esbuild bot/entrada.js --bundle --format=esm --charset=utf8 --outfile=bot/worker.js

## Conexión

1. **App:** publicar `firestore.rules` y crear en Usuarios una persona con usuario `bot` y rol Bot.
2. **Cloudflare:** crear un Worker, reemplazar su código por `worker.js` y cargar como secretos:

| Secreto | Qué es |
|---|---|
| `BOT_USUARIO` | `bot` |
| `BOT_CLAVE` | contraseña de ese usuario |
| `CLAVE_WEBHOOK` | una clave inventada, la misma que se carga en Meta |
| `APP_SECRET` | clave secreta de la app de Meta |
| `PAGE_TOKEN` | token de acceso de la página |

3. **Meta:** crear una app con Messenger, conectar la página y configurar el webhook con la dirección del Worker terminada en `/webhook`. Suscribir `messages`, `messaging_postbacks` y `message_echoes`.
4. **Página:** apagar las respuestas automáticas propias de Facebook. Si quedan activas, el bot cree que contestó una persona y se calla.

Ningún secreto va en este repositorio ni en un chat.
