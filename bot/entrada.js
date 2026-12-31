// Servidor del bot (Cloudflare Workers). Recibe los mensajes de la página de Facebook,
// le pregunta al motor qué contestar y guarda la clasificación en Firestore.
// El archivo para publicar es worker.js, que se genera a partir de este.
import { responder, estadoNuevo } from "../js/motor.js";
import { firebaseConfig as F } from "../js/firebase-config.js";

const DB = `projects/${F.projectId}/databases/(default)/documents`;
const FS = `https://firestore.googleapis.com/v1/${DB}`;
const FB = "https://graph.facebook.com";
const MARCA = "figo-bot"; // identifica los mensajes que manda el bot
const DIA = 24 * 60 * 60 * 1000;

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (url.pathname !== "/webhook") return new Response("Bot de Figo Automotores en línea");
    if (req.method === "GET") {
      const q = url.searchParams, ok = q.get("hub.mode") === "subscribe" && env.CLAVE_WEBHOOK && q.get("hub.verify_token") === env.CLAVE_WEBHOOK;
      return ok ? new Response(q.get("hub.challenge") || "") : new Response("No autorizado", { status: 403 });
    }
    if (req.method !== "POST") return new Response("", { status: 405 });
    const cuerpo = await req.text();
    if (!await firmaValida(cuerpo, req.headers.get("x-hub-signature-256"), env.APP_SECRET)) return new Response("Firma inválida", { status: 403 });
    // Facebook espera una respuesta rápida: se contesta ya y se procesa aparte.
    ctx.waitUntil(procesar(JSON.parse(cuerpo), env));
    return new Response("EVENT_RECEIVED");
  }
};

async function firmaValida(cuerpo, firma, secreto) {
  if (!secreto || !/^sha256=[0-9a-f]{64}$/i.test(firma || "")) return false;
  const enc = new TextEncoder(), hex = firma.slice(7);
  const clave = await crypto.subtle.importKey("raw", enc.encode(secreto), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  return crypto.subtle.verify("HMAC", clave, Uint8Array.from(hex.match(/../g), x => parseInt(x, 16)), enc.encode(cuerpo));
}

async function procesar(datos, env) {
  if (datos.object !== "page") return;
  for (const entrada of datos.entry || []) for (const ev of entrada.messaging || []) {
    try { await evento(ev, env); } catch (e) { console.error("No se pudo procesar un mensaje:", e.message); }
  }
}

async function evento(ev, env) {
  const m = ev.message;
  if (m?.is_echo) {
    // Contestó una persona desde la página: el bot se aparta de esa conversación.
    if (m.metadata !== MARCA && ev.recipient?.id) await conChat(ev.recipient.id, env, c => ({ ...c, humano: true, mensajes: [...c.mensajes, { d: "h", t: m.text || "(archivo)" }] }), m.mid, true);
    return;
  }
  if (!m && !ev.postback) return;
  const psid = ev.sender?.id;
  if (!psid) return;
  const conf = await leer("config/bot", env) || {};
  if (conf.activo === false) return;
  const opcion = m?.quick_reply?.payload || ev.postback?.payload || "", texto = m?.text || ev.postback?.title || "";
  const vehiculos = await listaVehiculos(env);
  let respuestas = [];
  const hecho = await conChat(psid, env, async (c, nuevo) => {
    if (nuevo) c.perfil = await perfil(psid, env);
    // Después de un día sin mensajes, el bot vuelve a atender (salvo que hayan pedido que no escriba).
    if (c.humano && !c.estado.baja && Date.now() - c.ultimo > DIA) { c.humano = false; c.estado = { ...c.estado, dudas: 0 }; }
    const r = responder({ ...c.estado, humano: c.humano }, { texto, opcion }, { vehiculos, conf, nombre: c.perfil });
    respuestas = r.mensajes;
    return { ...c, estado: r.estado, humano: r.estado.humano, clasificacion: r, mensajes: [...c.mensajes, { d: "c", t: texto || "(archivo)" }, ...r.mensajes.map(x => ({ d: "b", t: x.texto }))] };
  }, m?.mid || `${psid}-${ev.timestamp}`);
  if (hecho) for (const r of respuestas) await enviar(psid, r, env);
}

/* ---------- Conversación ---------- */
// Lee, cambia y guarda la conversación. Si llegaron dos mensajes juntos, reintenta con lo último.
async function conChat(psid, env, cambio, mid, soloSiExiste) {
  const id = "fb_" + psid;
  for (let i = 0; i < 4; i++) {
    const [chat, interesado] = await Promise.all([leer("chats/" + id, env, true), leer("interesados/" + id, env, true)]);
    if (!chat && soloSiExiste) return false;
    const d = chat?.datos || {}, mids = JSON.parse(d.mids || "[]");
    if (mid && mids.includes(mid)) return false; // Facebook puede repetir un aviso
    const c = await cambio({ estado: JSON.parse(d.estado || "null") || estadoNuevo(), mensajes: JSON.parse(d.mensajes || "[]"), humano: !!d.humano, perfil: d.perfil || "", ultimo: Date.parse(d.cuando || 0) || 0 }, !chat);
    const ahora = new Date(), w = [];
    const campos = { estado: JSON.stringify(c.estado), mensajes: JSON.stringify(c.mensajes.slice(-60)), mids: JSON.stringify([...mids, mid].slice(-20)), humano: c.humano, perfil: c.perfil, cuando: ahora };
    w.push(escribir("chats/" + id, chat ? campos : { ...campos, vendedor: "" }, chat ? { updateTime: chat.version } : { exists: false }, !!chat));
    if (c.clasificacion) {
      const e = c.estado, f = { nombre: e.datos.nombre || c.perfil || "Sin nombre (Messenger)", telefono: e.datos.telefono || "", vehiculo: e.vehiculo, respuestas: c.clasificacion.respuestas, nota: e.pendientes.length ? "Consultó: " + e.pendientes.join(" · ") : "", actualizado: ahora };
      w.push(escribir("interesados/" + id, interesado ? f : { ...f, origen: "Messenger", bot: true, llamado: false, vendedor: "", creado: ahora }, { exists: !!interesado }, !!interesado));
    }
    const r = await fsFetch(`${FS}:commit`, env, { method: "POST", body: JSON.stringify({ writes: w }) });
    if (r.ok) return true;
    if (![400, 409].includes(r.status)) throw Error("Firestore respondió " + r.status);
  }
  throw Error("No se pudo guardar la conversación");
}

/* ---------- Facebook ---------- */
const fbFetch = (ruta, env, op = {}) => fetch(`${FB}/${ruta}`, { ...op, headers: { Authorization: "Bearer " + env.PAGE_TOKEN, "Content-Type": "application/json" } });
async function perfil(psid, env) {
  try { const r = await fbFetch(`${psid}?fields=first_name`, env); return r.ok ? (await r.json()).first_name || "" : ""; } catch { return ""; }
}
async function enviar(psid, r, env) {
  const message = { text: r.texto, metadata: MARCA };
  if (r.opciones) message.quick_replies = r.opciones.map(o => ({ content_type: "text", title: o.t, payload: o.p }));
  const x = await fbFetch("me/messages", env, { method: "POST", body: JSON.stringify({ recipient: { id: psid }, messaging_type: "RESPONSE", message }) });
  if (!x.ok) throw Error(`Facebook respondió ${x.status}: ${(await x.text()).slice(0, 200)}`);
}

/* ---------- Firestore ---------- */
let sesion = null, autos = null;
async function token(env) {
  if (sesion && sesion.vence > Date.now()) return sesion.t;
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${F.apiKey}`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: env.BOT_USUARIO.includes("@") ? env.BOT_USUARIO : `${env.BOT_USUARIO}@${F.authDomain}`, password: env.BOT_CLAVE, returnSecureToken: true })
  });
  if (!r.ok) throw Error("El usuario del bot no pudo ingresar a Firebase");
  const d = await r.json();
  sesion = { t: d.idToken, vence: Date.now() + (d.expiresIn - 300) * 1000 };
  return sesion.t;
}
const fsFetch = async (url, env, op = {}) => fetch(url, { ...op, headers: { Authorization: "Bearer " + await token(env), "Content-Type": "application/json" } });
async function leer(ruta, env, conVersion) {
  const r = await fsFetch(`${FS}/${ruta}`, env);
  if (r.status === 404) return null;
  if (!r.ok) throw Error(`Firestore respondió ${r.status} al leer ${ruta.split("/")[0]}`);
  const d = await r.json(), datos = desde(d.fields);
  return conVersion ? { datos, version: d.updateTime } : datos;
}
async function listaVehiculos(env) {
  if (autos && autos.vence > Date.now()) return autos.l;
  const campos = ["cat", "marca", "modelo", "version", "color", "anio", "km", "ent", "c18", "c36", "estado"], l = [];
  let pag = "";
  do {
    const r = await fsFetch(`${FS}/vehiculos?pageSize=300${campos.map(c => "&mask.fieldPaths=" + c).join("")}${pag && "&pageToken=" + pag}`, env);
    if (!r.ok) throw Error("Firestore respondió " + r.status + " al leer vehiculos");
    const d = await r.json();
    for (const x of d.documents || []) l.push({ ...desde(x.fields), id: x.name.split("/").pop() });
    pag = d.nextPageToken || "";
  } while (pag);
  autos = { l, vence: Date.now() + 60000 };
  return l;
}
const escribir = (ruta, campos, currentDocument, parcial) => ({ update: { name: `${DB}/${ruta}`, fields: hacia(campos) }, currentDocument, ...(parcial ? { updateMask: { fieldPaths: Object.keys(campos) } } : {}) });
const valor = v => typeof v === "boolean" ? { booleanValue: v } : typeof v === "number" ? { doubleValue: v } : v instanceof Date ? { timestampValue: v.toISOString() } : Array.isArray(v) ? { arrayValue: { values: v.map(valor) } } : { stringValue: String(v ?? "") };
const hacia = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, valor(v)]));
const lee = v => "integerValue" in v ? +v.integerValue : "arrayValue" in v ? (v.arrayValue.values || []).map(lee) : "mapValue" in v ? desde(v.mapValue.fields) : "nullValue" in v ? null : Object.values(v)[0];
const desde = f => Object.fromEntries(Object.entries(f || {}).map(([k, v]) => [k, lee(v)]));
