// Conexión con Firebase: ingreso de usuarios y lectura y escritura de datos.
// El resto de la app no habla con Firebase directamente: usa estas funciones.
import { initializeApp, deleteApp } from "https://www.gstatic.com/firebasejs/12.11.0/firebase-app.js";
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut,
  createUserWithEmailAndPassword, reauthenticateWithCredential, updatePassword, EmailAuthProvider
} from "https://www.gstatic.com/firebasejs/12.11.0/firebase-auth.js";
import {
  initializeFirestore, collection, doc, getDoc, onSnapshot, query, where,
  setDoc, updateDoc, writeBatch, runTransaction, serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.11.0/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = initializeFirestore(app, { ignoreUndefinedProperties: true });
const ref = (coleccion, id) => doc(db, coleccion, id);
const nuevoRef = coleccion => doc(collection(db, coleccion));

// Firebase trabaja con correos. Si la persona escribe solo su usuario, se le agrega
// un dominio del propio proyecto, que no recibe correo.
const correo = usuario => {
  const u = usuario.trim().toLowerCase();
  return u.includes("@") ? u : `${u}@${firebaseConfig.authDomain}`;
};

/* ---------- Ingreso ---------- */
export const entrar = (usuario, clave) => signInWithEmailAndPassword(auth, correo(usuario), clave);
export const salir = () => signOut(auth);
export const alCambiarSesion = aviso => onAuthStateChanged(auth, u => aviso(u ? u.uid : null));
export const escucharPerfil = (uid, aviso, error) =>
  onSnapshot(ref("usuarios", uid), d => {
    if (!d.exists() && d.metadata.fromCache) return; // sin conexión: todavía no se sabe
    aviso(d.exists() ? { ...d.data(), uid } : null);
  }, error);

export async function cambiarClave(actual, nueva) {
  const u = auth.currentUser;
  await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, actual));
  await updatePassword(u, nueva);
}

/* ---------- Lectura en vivo ---------- */
// Avisa cada vez que cambia una colección. Devuelve una función para dejar de escuchar.
export function escuchar(perfil, aviso, error) {
  const dueno = perfil.rol === "dueno";
  const mias = c => dueno ? collection(db, c) : query(collection(db, c), where("vendedor", "==", perfil.uid));
  const fuentes = {
    vehiculos: collection(db, "vehiculos"),
    ventas: mias("ventas"),
    interesados: mias("interesados"),
    ...(dueno ? { costos: collection(db, "costos"), usuarios: collection(db, "usuarios"), config: collection(db, "config") } : {})
  };
  const cortes = Object.entries(fuentes).map(([nombre, f]) =>
    onSnapshot(f, s => aviso(nombre, s.docs.map(d => ({ ...d.data(), id: d.id }))), e => error(e, nombre)));
  // El vendedor lee los puntos del bot para ver la misma clasificación que el dueño.
  if (!dueno) cortes.push(onSnapshot(ref("config", "bot"), d => aviso("config", d.exists() ? [{ ...d.data(), id: "bot" }] : []), e => console.warn("Se usan los puntos de fábrica", e.code)));
  return () => cortes.forEach(c => c());
}

export async function leerFoto(id) {
  const d = await getDoc(ref("fotos", id));
  return d.exists() ? d.data().data : null;
}

/* ---------- Vehículos ---------- */
export async function guardarVehiculo(id, datos, costo, foto) {
  const r = id ? ref("vehiculos", id) : nuevoRef("vehiculos");
  const lote = writeBatch(db);
  if (foto) {
    lote.set(ref("fotos", r.id), { data: foto.grande });
    datos = { ...datos, mini: foto.mini, foto: Date.now() };
  }
  if (id) lote.update(r, datos);
  else lote.set(r, { ...datos, creado: serverTimestamp() });
  lote.set(ref("costos", r.id), { costo });
  await lote.commit();
}
export const cambiarVehiculo = (id, datos) => updateDoc(ref("vehiculos", id), datos);
export async function cambiarVarios(cambios) {
  const lote = writeBatch(db);
  cambios.forEach(c => lote.update(ref("vehiculos", c.id), c.datos));
  await lote.commit();
}
export async function borrarVehiculo(id) {
  const lote = writeBatch(db);
  ["vehiculos", "fotos", "costos"].forEach(c => lote.delete(ref(c, id)));
  await lote.commit();
}
export const guardarCosto = (id, costo) => setDoc(ref("costos", id), { costo });
export async function cargarIniciales(lista) {
  const lote = writeBatch(db);
  lista.forEach(({ id, ...v }) => {
    lote.set(ref("vehiculos", id), { ...v, creado: serverTimestamp() });
    lote.set(ref("costos", id), { costo: 0 });
  });
  await lote.commit();
}

/* ---------- Ventas ---------- */
// La transacción evita que dos personas vendan el mismo vehículo a la vez.
export const registrarVenta = venta => runTransaction(db, async t => {
  const r = ref("vehiculos", venta.vehiculo);
  const v = await t.get(r);
  if (!v.exists() || v.data().estado === "Vendido") throw { code: "figo/ya-vendido" };
  t.update(r, { estado: "Vendido" });
  t.set(nuevoRef("ventas"), { ...venta, creada: serverTimestamp() });
});
export const anularVenta = venta => runTransaction(db, async t => {
  const r = ref("vehiculos", venta.vehiculo);
  const v = await t.get(r);
  if (v.exists()) t.update(r, { estado: "Disponible" });
  t.delete(ref("ventas", venta.id));
});

/* ---------- Interesados ---------- */
export const agregarInteresado = datos => setDoc(nuevoRef("interesados"), { ...datos, creado: serverTimestamp() });
export const cambiarInteresado = (id, datos) => updateDoc(ref("interesados", id), datos);
// Los que llegan por el bot tienen además su conversación, con el mismo id.
const delBot = id => id.startsWith("fb_");
export async function asignarInteresado(id, vendedor) {
  const lote = writeBatch(db);
  lote.update(ref("interesados", id), { vendedor });
  if (delBot(id)) lote.update(ref("chats", id), { vendedor });
  await lote.commit();
}
export async function borrarInteresado(id) {
  const lote = writeBatch(db);
  lote.delete(ref("interesados", id));
  if (delBot(id)) lote.delete(ref("chats", id));
  await lote.commit();
}

/* ---------- Bot ---------- */
export const guardarBot = datos => setDoc(ref("config", "bot"), datos);
export const pausarChat = (id, humano) => updateDoc(ref("chats", id), { humano });
export async function leerChat(id) {
  const d = await getDoc(ref("chats", id));
  return d.exists() ? { ...d.data(), mensajes: JSON.parse(d.data().mensajes || "[]") } : null;
}

/* ---------- Usuarios ---------- */
// Se crea con una conexión aparte para no cerrar la sesión del dueño.
export async function crearUsuario({ nombre, usuario, clave, rol }) {
  const aparte = initializeApp(firebaseConfig, "alta-" + Date.now());
  try {
    const alta = getAuth(aparte);
    const { user } = await createUserWithEmailAndPassword(alta, correo(usuario), clave);
    await setDoc(ref("usuarios", user.uid), { nombre, usuario: usuario.trim().toLowerCase(), rol, activo: true });
    await signOut(alta);
  } finally {
    await deleteApp(aparte);
  }
}
export const cambiarUsuario = (uid, datos) => updateDoc(ref("usuarios", uid), datos);
