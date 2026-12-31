// Cerebro del bot: recibe un mensaje y decide qué responder y cómo clasificar a la persona.
// No sabe nada de Facebook ni de Firebase, así se puede probar desde la app.
// Solo responde con datos cargados. Si no tiene el dato, lo deriva a un asesor.

/* ---------- Puntaje ---------- */
// Cada pregunta, qué respuesta suma y cuánto pesa si el dueño no lo cambió.
export const PREGUNTAS = [
  { k: "entrega", pregunta: "¿Contás con el monto de la entrega?", suma: "Sí, o paga de contado (una parte suma la mitad)", puntos: 30 },
  { k: "plazo", pregunta: "¿Para cuándo pensás comprar?", suma: "Este mes", puntos: 25 },
  { k: "turno", pregunta: "¿Querés coordinar un día para venir a verlo?", suma: "Sí", puntos: 20 },
  { k: "pago", pregunta: "¿Cómo pensás pagarlo?", suma: "Contado, o entrega y cuotas", puntos: 10 },
  { k: "vehiculo", pregunta: "¿Qué vehículo te interesa?", suma: "Elige uno puntual", puntos: 10 },
  { k: "usado", pregunta: "¿Tenés un usado para entregar en parte de pago?", suma: "Sí", puntos: 5 }
];
// Lo que se guarda de cada interesado: a qué pregunta corresponde y qué parte de los puntos suma.
export const RESPUESTAS = {
  "Tiene la entrega": ["entrega", 1], "Paga de contado": ["entrega", 1], "Tiene una parte de la entrega": ["entrega", 0.5],
  "Compra en 30 días": ["plazo", 1], "Pidió turno": ["turno", 1], "Pago definido": ["pago", 1], "Modelo puntual": ["vehiculo", 1], "Entrega usado": ["usado", 1]
};
export const pesosDe = conf => Object.fromEntries(PREGUNTAS.map(q => { const n = conf?.puntos?.[q.k]; return [q.k, Number.isFinite(n) && n >= 0 ? n : q.puntos]; }));

// Puntos de 0 a 100 y nivel. Sin la plata de la entrega no se llega a interés alto.
export function califica(respuestas, conf) {
  const w = pesosDe(conf), total = Object.values(w).reduce((a, b) => a + b, 0), mejor = {};
  for (const r of respuestas || []) { const [k, f] = RESPUESTAS[r] || []; if (k) mejor[k] = Math.max(mejor[k] || 0, f); }
  const puntos = total ? Math.round(Object.entries(mejor).reduce((t, [k, f]) => t + w[k] * f, 0) / total * 100) : 0;
  const plata = !w.entrega || mejor.entrega === 1;
  return { puntos, nivel: puntos >= 60 && plata ? "alto" : puntos >= 30 ? "medio" : "bajo" };
}

const plano = t => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9$?+ ]/g, " ").replace(/\s+/g, " ").trim();
const pesos = n => "$ " + Math.round(n).toLocaleString("es-AR");
const nombreDe = v => `${v.marca || ""} ${v.modelo || ""} ${v.version || ""}`.replace(/\s+/g, " ").trim();
const corto = (t, n = 20) => t.length <= n ? t : t.slice(0, n - 1).trimEnd() + "…"; // límite de Messenger

export const estadoNuevo = () => ({ saludo: false, vehiculo: "", paso: "", hechas: [], datos: {}, dudas: 0, humano: false, fin: false, pendientes: [] });

/* ---------- Preguntas para clasificar ---------- */
const SI = /^(si|sii+|dale|claro|obvio|por supuesto|ok|okey|bueno|perfecto|me interesa|quiero)\b/;
const NO = /^(no|nop|ahora no|por ahora no|todavia no|ninguno|nada)\b/;
const PASOS = {
  vehiculo: {
    texto: "¿Qué vehículo te interesa?",
    opciones: x => [...x.lista.slice(0, 11).map(v => ({ t: corto(`${v.modelo} ${v.version || ""}`.trim()), p: "auto:" + v.id })), { t: "Todavía no sé", p: "auto:" }],
    lee: () => null
  },
  plazo: {
    texto: "¿Para cuándo pensás comprar?",
    opciones: () => [{ t: "Este mes", p: "plazo:si" }, { t: "En unos meses", p: "plazo:no" }, { t: "Solo averiguo", p: "plazo:no" }],
    lee: t => /averigu|mirando|curios|mas adelante|en unos meses|meses|proximo ano|el ano que viene|no se|sin apuro/.test(t) ? "no"
      : /\bya\b|ahora|\bhoy\b|manana|semana|este mes|cuanto antes|urgente|inmediat|lo antes posible|dias/.test(t) ? "si" : null
  },
  pago: {
    texto: "¿Cómo pensás pagarlo?",
    opciones: () => [{ t: "Contado", p: "pago:Contado" }, { t: "Entrega y cuotas", p: "pago:Entrega y cuotas" }, { t: "Todavía no sé", p: "pago:" }],
    lee: t => NO.test(t) || /no se|nose|\bver\b|depende|no estoy segur/.test(t) ? "" : /contado|efectivo|transfer|todo junto/.test(t) ? "Contado" : /cuota|financ|credito|entrega|anticipo|prestamo|plan/.test(t) ? "Entrega y cuotas" : null
  },
  entrega: {
    texto: x => x.auto?.ent ? `La entrega es de ${pesos(x.auto.ent)}. ¿Contás con ese monto?` : "¿Ya contás con dinero para la entrega?",
    opciones: () => [{ t: "Sí, lo tengo", p: "entrega:si" }, { t: "Tengo una parte", p: "entrega:parte" }, { t: "Todavía no", p: "entrega:no" }],
    lee: t => /parte|mitad|falta|algo|un poco|casi|menos/.test(t) ? "parte" : NO.test(t) || /no (llego|tengo|cuento|me alcanza)|no se/.test(t) ? "no" : SI.test(t) || /tengo|cuento|llego|dispongo/.test(t) ? "si" : null
  },
  usado: {
    texto: "¿Tenés un usado para entregar en parte de pago?",
    opciones: () => [{ t: "Sí", p: "usado:si" }, { t: "No", p: "usado:no" }],
    lee: t => NO.test(t) || /no tengo/.test(t) ? "no" : SI.test(t) || /tengo|entrego|entregaria|mi auto|mi moto/.test(t) ? "si" : null
  },
  turno: {
    texto: "¿Querés coordinar un día para venir a verlo?",
    opciones: () => [{ t: "Sí, coordinemos", p: "turno:si" }, { t: "Por ahora no", p: "turno:no" }],
    lee: t => NO.test(t) ? "no" : SI.test(t) || /coordin|turno|voy|paso|puedo ir|lunes|martes|miercoles|jueves|viernes|sabado|manana|tarde/.test(t) ? "si" : null
  },
  contacto: {
    texto: "¿Me dejás tu nombre y un teléfono, así te contacta un asesor?",
    opciones: () => [{ t: "Prefiero por acá", p: "contacto:no" }],
    lee: () => null
  }
};
const ORDEN = ["vehiculo", "plazo", "pago", "entrega", "usado", "turno", "contacto"];

/* ---------- Preguntas frecuentes ---------- */
const TEMAS = [
  ["humano", /asesor|vendedor|persona|humano|alguien que|hablar con|me llam|llamen|llamame/],
  ["baja", /no me escrib|dejen de escribir|dejame de|basta|no molest|\bstop\b/],
  ["direccion", /donde (estan|queda|es|se)|direccion|ubicacion|ubicados|como llego|que parte|local\b/],
  ["horario", /horario|a que hora|que hora|abren|cierran|abierto|atienden/],
  ["financiacion", /requisito|que piden|que necesito|dni|recibo de sueldo|garante|banco|veraz|interes(es)?\b|tasa|financia/],
  ["usados", /tom(an|as)\b|permuta|reciben|aceptan.*(usado|auto|moto)|parte de pago/],
  ["garantia", /garantia|service|servicio tecnico/],
  ["entrega", /cuando (lo )?entregan|entrega inmediata|demora|envio|envian|a domicilio/],
  ["turno", /verlo|ver el auto|probar|test drive|turno|visita|pasar a ver|ir a ver|puedo ver|quiero ver/],
  ["disponible", /disponible|esta a la venta|lo tenes|lo tienen|queda alguno|sigue en venta|hay stock/],
  ["precio", /precio|cuanto|valor|vale|sale|cuesta|cuota|anticipo|entrega|costo|\$/],
  ["lista", /que (autos|vehiculos|modelos|unidades)|que tienen|catalogo|lista|stock|opciones|usados tienen|nuevos tienen|^(tenes|tienen|venden|vendes|hay)\b|^info(rmacion)?$|mas info|^me interesa$/],
  ["detalle", /kilometr|\bkm\b|que ano|que modelo|color|motor|nafta|diesel|gnc|caja|automatic|manual|ficha|caracteristic|equipamiento/],
  ["gracias", /^(muchas )?gracias|^mil gracias|^genial|^barbaro/],
  ["saludo", /^(hola|buenas|buen dia|buenos dias|buenas tardes|buenas noches|que tal)/]
];
// "10 millones", "8,5 palos" o "10.000.000" escritos en un mensaje.
function monto(texto) {
  const a = String(texto).match(/(\d+(?:[.,]\d+)?)\s*(?:millones|millon|millón|palos?)/i);
  if (a) return Math.round(parseFloat(a[1].replace(",", ".")) * 1e6);
  const b = String(texto).match(/(?<![\d.])\d{1,3}(?:\.\d{3}){2,}(?![\d.])/);
  return b ? +b[0].replace(/\./g, "") : 0;
}
const esPregunta = t => /\?/.test(t) || /^(cuanto|que |cual|donde|como|cuando|tienen|tenes|hacen|aceptan|toman|puedo|hay |me pas|quisiera saber|queria saber|precio|info)/.test(t);

function buscaAutos(t, lista) {
  const w = new Set(t.replace(/\?/g, " ").split(" ")), plata = /mill|\$|mil\b/.test(t);
  const p = lista.map(v => {
    const m = plano(v.modelo).split(" ").filter(x => x.length > 1 && !(plata && /^\d+$/.test(x)));
    const hit = m.filter(x => w.has(x)).length;
    return { v, n: hit ? hit * 10 + plano(v.version).split(" ").filter(x => x.length > 1 && w.has(x)).length : 0 };
  }).filter(x => x.n);
  const mx = Math.max(0, ...p.map(x => x.n));
  return p.filter(x => x.n === mx).map(x => x.v);
}

function describe(v) {
  const km = v.km ? `${v.anio ? "modelo " + v.anio + ", " : ""}${v.km.toLocaleString("es-AR")} km` : "0 km";
  return `${nombreDe(v)} (${km}${v.color ? ", " + v.color.toLowerCase() : ""})`;
}
function precios(v) {
  const c = [v.c18 && `18 cuotas de ${pesos(v.c18)}`, v.c36 && `36 cuotas de ${pesos(v.c36)}`].filter(Boolean).join(", o ");
  if (!v.ent && !c) return null;
  return `${nombreDe(v)}: ${v.ent ? "entrega de " + pesos(v.ent) : ""}${v.ent && c ? " y " : ""}${c}. Los valores pueden cambiar; te los confirma un asesor.${v.estado === "Reservado" ? " Por ahora está reservado; si se libera, te avisamos." : ""}`;
}

function contesta(tema, e, x) {
  const v = x.lista.find(a => a.id === e.vehiculo), c = x.conf;
  const deriva = que => { if (!e.pendientes.includes(que)) e.pendientes.push(que); return "Ese dato te lo confirma un asesor. Ya le dejo anotada tu consulta."; };
  switch (tema) {
    case "precio": return v ? precios(v) || deriva("Precio de " + nombreDe(v)) : x.lista.length ? "Te paso los valores del que te interese." : deriva("Precios");
    case "disponible": return v ? v.estado === "Reservado" ? `El ${nombreDe(v)} está reservado en este momento. Si se libera, te avisa un asesor.` : `Sí, el ${nombreDe(v)} está disponible.` : e.vehiculo ? "Ese vehículo ya no está en venta." : "Decime cuál viste y te confirmo.";
    case "detalle": return v ? `${describe(v)}. ${deriva("Detalles de " + nombreDe(v))}` : "Decime cuál te interesa y te paso los datos.";
    case "lista": {
      if (!x.lista.length) return deriva("Vehículos disponibles");
      const n = x.lista.filter(a => a.cat !== "Autos Usados"), u = x.lista.filter(a => a.cat === "Autos Usados"), f = a => a.slice(0, 12).map(nombreDe).join(", ");
      return [x.busca && "Ese modelo no lo tengo en stock ahora.", n.length && `0 km: ${f(n)}.`, u.length && `Usados: ${f(u)}.`].filter(Boolean).join("\n");
    }
    case "direccion": return c.direccion ? `Estamos en ${c.direccion}.` : deriva("Dirección");
    case "horario": return c.horario ? `Nuestro horario: ${c.horario}` : deriva("Horario");
    case "financiacion": return c.financiacion || deriva("Requisitos de financiación");
    case "usados": return c.usados || deriva("Si toman usados");
    case "garantia": return c.garantia || deriva("Garantía");
    case "entrega": return c.entrega || deriva("Plazo de entrega");
    case "gracias": return e.fin ? "¡Gracias a vos! Cualquier cosa, escribinos." : "";
    default: return "";
  }
}

/* ---------- Clasificación ---------- */
export function clasifica(e, conf) {
  const d = e.datos, r = [];
  if (d.pago === "Contado") r.push("Paga de contado");
  else if (d.entrega === "si") r.push("Tiene la entrega");
  else if (d.entrega === "parte") r.push("Tiene una parte de la entrega");
  if (d.plazo === "si") r.push("Compra en 30 días");
  if (d.turno === "si") r.push("Pidió turno");
  if (d.pago) r.push("Pago definido");
  if (e.vehiculo) r.push("Modelo puntual");
  if (d.usado === "si") r.push("Entrega usado");
  return { respuestas: r, ...califica(r, conf) };
}
const cierre = (e, conf) => clasifica(e, conf).nivel === "alto"
  ? "¡Listo! Le paso tu consulta a un asesor para que te contacte lo antes posible."
  : "¡Gracias! Dejo tu consulta registrada. Si querés saber algo más, escribime por acá.";

function aplica(e, paso, val) {
  if (paso === "auto") { e.vehiculo = val; paso = "vehiculo"; }
  else if (paso === "contacto") e.datos.contacto = val;
  else e.datos[paso] = val;
  if (!e.hechas.includes(paso)) e.hechas.push(paso);
  if (e.paso === paso) e.paso = "";
}

/* ---------- Entrada principal ---------- */
// mensaje: { texto, opcion }. contexto: { vehiculos, conf, nombre }.
export function responder(previo, mensaje, contexto) {
  const e = { ...estadoNuevo(), ...structuredClone(previo || {}) };
  const x = { conf: contexto.conf || {}, lista: (contexto.vehiculos || []).filter(v => v.estado !== "Vendido").sort((a, b) => nombreDe(a).localeCompare(nombreDe(b))) };
  const w = pesosDe(x.conf), antes = x.lista.find(v => v.id === e.vehiculo);
  const t = plano(mensaje.texto), salida = [], dice = (texto, opciones) => texto && salida.push(opciones ? { texto, opciones } : { texto });
  if (e.humano) return { estado: e, mensajes: [], ...clasifica(e, x.conf) };
  let partes = [], entendio = false;
  if (!e.saludo) { partes.push(`¡Hola${contexto.nombre ? " " + contexto.nombre : ""}! Soy el asistente automático de Figo Automotores.`); e.saludo = true; }

  if (mensaje.opcion && mensaje.opcion.includes(":")) {
    const i = mensaje.opcion.indexOf(":"), k = mensaje.opcion.slice(0, i), val = mensaje.opcion.slice(i + 1);
    aplica(e, k, val); entendio = true;
    const v = k === "auto" && x.lista.find(a => a.id === val);
    if (v) partes.push(precios(v) || `Anotado: ${nombreDe(v)}.`);
  } else if (!t) {
    partes.push("Por ahora solo puedo leer mensajes de texto."); entendio = true;
  } else {
    // Teléfono: sirve en cualquier momento.
    const plata = monto(mensaje.texto);
    const tel = plata ? "" : (mensaje.texto.match(/(?:\+?\d[\s().-]*){8,15}/) || [])[0];
    const digitos = tel ? tel.replace(/\D/g, "") : "";
    if (digitos.length >= 8 && (e.paso === "contacto" || digitos.length >= 10)) {
      e.datos.telefono = digitos;
      const n = mensaje.texto.replace(tel, " ").replace(/\b(hola|soy|me llamo|mi nombre es|mi numero es|mi telefono es|numero|telefono|tel|cel|celular|whatsapp|es|y|mi)\b/gi, " ").replace(/[^\p{L} ]/gu, " ").replace(/\s+/g, " ").trim();
      if (n && n.length <= 40 && e.paso === "contacto") e.datos.nombre = n;
      aplica(e, "contacto", "si"); entendio = true;
    }
    // Si dice cuánta plata tiene, se guarda y se compara con la entrega del auto que elija.
    if (plata && !/cuanto|precio/.test(t) && (e.paso === "entrega" || /tengo|cuento|dispongo/.test(t))) { e.datos.monto = plata; entendio = true; }
    if (/(de|al) contado|en efectivo/.test(t) && !esPregunta(t) && !e.hechas.includes("pago")) { aplica(e, "pago", "Contado"); entendio = true; }
    if (e.paso !== "plazo" && !e.hechas.includes("plazo") && /este mes|esta semana|cuanto antes|urgente|lo antes posible/.test(t)) { aplica(e, "plazo", "si"); entendio = true; }
    // "Entrego mi Gol" habla de su usado, no de lo que quiere comprar: se separa del resto del mensaje.
    const propio = /\b(?:(?:tengo|entrego|entregaria|doy) (?:un|una|el|la|mi)|mi) (?!duda|consulta|pregunta|nombre|numero|telefono|whatsapp|correo|mail|problema|presupuesto|idea|parte|mitad|entrega|plata|dinero)[a-z0-9]+(?: (?:para|en) (?:entregar|parte de pago|permuta))?/;
    const suyo = (t.match(propio) || [""])[0], resto = t.replace(propio, " ").trim();
    if (suyo && e.paso !== "usado" && !e.hechas.includes("usado") && /entrego|entregaria|doy|entregar|parte de pago|permuta|\b(auto|moto|camioneta|usado)\b/.test(suyo) && !esPregunta(t)) { aplica(e, "usado", "si"); entendio = true; }
    const autos = e.paso === "usado" && !esPregunta(t) ? [] : buscaAutos(resto, x.lista);
    let nuevo = false;
    if (autos.length === 1) { nuevo = e.vehiculo !== autos[0].id; aplica(e, "auto", autos[0].id); entendio = true; }
    const pregunta = esPregunta(t), q = PASOS[e.paso];
    let leido = null;
    if (q && !pregunta && !digitos) { leido = q.lee(e.paso === "pago" && suyo ? resto : t); if (leido !== null) { aplica(e, e.paso, leido); entendio = true; } }
    if (leido === null && e.paso === "contacto" && !pregunta && !digitos && !entendio) {
      if (NO.test(t) || /por aca|por aqui|no quiero/.test(t)) aplica(e, "contacto", "no");
      else if (/^[a-z ]{2,40}$/.test(t) && !e.datos.nombre && !TEMAS.some(([, r]) => r.test(t))) { e.datos.nombre = mensaje.texto.trim().slice(0, 40); partes.push(`Gracias, ${e.datos.nombre}. ¿Y un teléfono?`); return cerrar(true); }
      entendio = entendio || e.datos.contacto === "no";
    }
    const temas = leido === null || pregunta ? TEMAS.filter(([, r]) => r.test(suyo && !pregunta ? resto : t)).map(([k]) => k) : [];
    if (temas.includes("baja")) { e.humano = e.baja = true; dice("Entendido, no te escribo más. Si necesitás algo, dejanos un mensaje y te responde una persona."); return { estado: e, mensajes: salida, ...clasifica(e, x.conf) }; }
    if (temas.includes("humano")) { e.humano = true; e.pendientes.push("Pidió hablar con una persona"); dice([...partes, "Dale, le aviso a un asesor para que siga la conversación por acá."].join(" ")); return { estado: e, mensajes: salida, ...clasifica(e, x.conf) }; }
    if (temas.includes("turno")) { aplica(e, "turno", "si"); partes.push("Buenísimo, un asesor te confirma día y hora."); entendio = true; }
    if (autos.length > 1) {
      partes.push(`Tenemos ${autos.length} opciones de ese modelo.`); dice(partes.join(" "));
      dice("¿Cuál te interesa?", autos.slice(0, 12).map(v => ({ t: corto(`${v.version || v.modelo} ${v.km ? v.anio || "" : "0 km"}`.trim()), p: "auto:" + v.id })));
      e.paso = "vehiculo"; e.dudas = 0; return { estado: e, mensajes: salida, ...clasifica(e, x.conf) };
    }
    // Hasta dos respuestas por mensaje; "precio" suele aparecer junto con otros temas.
    let tt = temas.filter(k => !["turno", "saludo"].includes(k));
    if (tt.includes("financiacion") && !/precio|cuanto|valor|sale|vale/.test(t)) tt = tt.filter(k => k !== "precio");
    if (tt.some(k => ["entrega", "usados"].includes(k)) && !/precio|cuanto|valor/.test(t)) tt = tt.filter(k => k !== "precio");
    if (tt.includes("horario") || tt.includes("direccion")) tt = tt.filter(k => k !== "precio" || /precio|cuota|vale|sale/.test(t));
    if (tt.length > 1) tt = tt.filter(k => k !== "lista" || (!e.vehiculo && !tt.includes("disponible")));
    if (e.vehiculo && autos.length) tt = tt.filter(k => k !== "lista");
    x.busca = /^(tenes|tienen|venden|vendes|hay) (el|la|un|una|algun|alguna) /.test(t) && !autos.length && !/auto|vehiculo|usado|camioneta|opcion/.test(t);
    for (const k of tt.slice(0, 2)) { const r = contesta(k, e, x); if (r && !partes.includes(r)) partes.push(r); entendio = true; }
    if (nuevo && !tt.includes("precio")) { const v = x.lista.find(a => a.id === e.vehiculo), r = precios(v); partes.push(r || `Anotado: ${nombreDe(v)}.`); }
    if (temas.includes("saludo")) { entendio = true; if (partes.length === 0) partes.push("¡Hola de nuevo!"); }
  }

  // Si cambió a un auto con una entrega más alta, hay que volver a preguntarle.
  x.auto = x.lista.find(v => v.id === e.vehiculo);
  if (x.auto && antes && x.auto.id !== antes.id && (x.auto.ent || 0) > (antes.ent || 0) && e.datos.entrega === "si") { delete e.datos.entrega; e.hechas = e.hechas.filter(p => p !== "entrega"); e.fin = false; }

  if (e.datos.monto && (x.auto?.ent || e.paso === "entrega")) aplica(e, "entrega", x.auto?.ent && e.datos.monto < x.auto.ent ? "parte" : "si");

  if (!entendio) {
    e.dudas++;
    const duda = String(mensaje.texto).trim().slice(0, 120);
    if (duda && !e.pendientes.includes(duda)) e.pendientes.push(duda);
    if (e.dudas >= 2) { e.humano = true; dice([...partes, "Prefiero que te responda una persona. Ya le aviso a un asesor para que siga por acá."].join(" ")); return { estado: e, mensajes: salida, ...clasifica(e, x.conf) }; }
    partes.push(partes.length ? "Anoté tu consulta para que la vea un asesor." : "No estoy seguro de haber entendido. Se lo dejo anotado a un asesor.");
  } else e.dudas = 0;
  return cerrar(false);

  function cerrar(quieto) {
    e.pendientes = e.pendientes.slice(-8);
    const sig = quieto ? null : ORDEN.find(p => !e.hechas.includes(p) && !(p === "vehiculo" && (e.vehiculo || !x.lista.length))
      && !(p === "entrega" && e.datos.pago === "Contado") && (p === "vehiculo" || p === "contacto" || w[p] > 0));
    if (!quieto && !sig && !e.fin) { e.fin = true; e.paso = ""; partes.push(cierre(e, x.conf)); }
    dice(partes.join(" ").replace(/ (?=0 km:)/, "\n"));
    if (sig) { e.paso = sig; const q = PASOS[sig].texto; dice(typeof q === "function" ? q(x) : q, PASOS[sig].opciones(x)); }
    return { estado: e, mensajes: salida, ...clasifica(e, x.conf) };
  }
}
