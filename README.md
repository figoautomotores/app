# Figo Automotores: sistema de gestión

App web para manejar inventario, precios, ventas, interesados, finanzas y publicaciones.
Funciona con GitHub Pages y Firebase (Authentication y Firestore, plan gratuito Spark).

## Archivos

- `index.html`: portada de ingreso y estructura
- `css/app.css`: estilos
- `js/app.js`: pantallas y acciones
- `js/datos.js`: toda la conexión con Firebase
- `js/placa.js`: generador de placas
- `js/util.js`: funciones compartidas
- `js/firebase-config.js`: configuración pública del proyecto
- `firestore.rules`: permisos de la base. Se publican a mano en Firebase Console > Firestore Database > Reglas

## Primer usuario (dueño)

1. Authentication > Usuarios > Agregar usuario. Copiar su UID.
2. Firestore Database > Iniciar colección `usuarios`. ID del documento: el UID.
3. Campos: `nombre` (string), `usuario` (string), `rol` (string) = `dueno`, `activo` (boolean) = `true`.

Las demás personas se crean desde la app, en Usuarios.

## Datos en Firestore

- `usuarios`: nombre, usuario, rol (`dueno` o `vendedor`), activo
- `vehiculos`: datos de cada unidad, sin el costo
- `costos`: costo por vehículo, solo para el dueño
- `fotos`: foto grande por vehículo, guardada como texto
- `ventas` e `interesados`: cada vendedor ve solo los suyos

No subir contraseñas, claves de cuentas de servicio ni datos de clientes a este repositorio.
