// Pruebas del motor. Correr con: node bot/prueba.mjs
import { responder, califica } from "../js/motor.js";
const V = [
  { id: "fiorino", cat: "Autos Nuevos", marca: "Fiat", modelo: "Fiorino", version: "Endurance MT", ent: 12300000, c18: 1482240, c36: 1081200, estado: "Disponible" },
  { id: "titano", cat: "Autos Nuevos", marca: "Fiat", modelo: "Titano", version: "Freedom Plus", ent: 28500000, c18: 2273250, c36: 1651300, estado: "Reservado" },
  { id: "gol", cat: "Autos Usados", marca: "VW", modelo: "Gol Trend", version: "Trendline", anio: 2018, km: 78000, ent: 6500000, estado: "Disponible" }
];
let mal = 0;
function charla(nombre, mensajes, espera) {
  let e = null, r;
  for (const m of mensajes) { r = responder(e, { texto: m }, { vehiculos: V, conf: {} }); e = r.estado; }
  const real = { nivel: r.nivel, puntos: r.puntos, auto: e.vehiculo, humano: e.humano, texto: r.mensajes.map(m => m.texto).join(" "), ...e.datos };
  const falla = Object.entries(espera).filter(([k, v]) => v instanceof RegExp ? !v.test(real[k]) : real[k] !== v);
  if (falla.length) { mal++; console.log("FALLA", nombre, falla.map(([k, v]) => `${k}: esperaba ${v}, dio ${real[k]}`)); }
}
const base = ["cuanto sale la fiorino?", "este mes", "en cuotas"];
charla("tiene la entrega", [...base, "si", "no", "si"], { nivel: "alto", puntos: 95 });
charla("no tiene la entrega", [...base, "todavia no", "no", "si"], { nivel: "medio", puntos: 65 });
charla("tiene una parte", [...base, "tengo 8 millones", "no", "si"], { nivel: "medio", entrega: "parte" });
charla("monto con puntos", [...base, "10.000.000"], { entrega: "parte" });
charla("monto que alcanza", ["tengo 15 millones, cuotas de la fiorino", "este mes", "cuotas"], { entrega: "si", auto: "fiorino" });
charla("cambia a uno más caro", ["tengo 15 millones, cuotas de la fiorino", "y la titano?"], { entrega: "parte", auto: "titano" });
charla("contado", ["quiero la fiorino de contado", "este mes"], { nivel: "alto", pago: "Contado" });
charla("entrega su usado", ["me interesa la fiorino y entrego mi gol"], { auto: "fiorino", usado: "si" });
charla("usado en la charla", ["la fiorino", "tengo un gol para entregar"], { auto: "fiorino", usado: "si" });
charla("quiere el gol", ["precio del gol"], { auto: "gol" });
charla("consulta general", ["hola", "solo averiguo"], { nivel: "bajo" });
charla("reservado", ["sigue disponible la titano?"], { texto: /reservado/ });
charla("pide una persona", ["quiero hablar con un vendedor"], { humano: true });
charla("no entiende dos veces", ["asdf qwer", "zxcv uiop"], { humano: true });
charla("no inventa", ["que garantia tiene la fiorino?"], { texto: /asesor/ });
charla("teléfono", [...base, "si", "no", "si", "Ana Paz 362 4001122"], { telefono: "3624001122", nombre: "Ana Paz" });
if (califica(["Compra en 30 días"], { puntos: { entrega: 0, plazo: 10, turno: 0, pago: 0, vehiculo: 0, usado: 0 } }).nivel !== "alto") { mal++; console.log("FALLA puntos propios"); }
console.log(mal ? `${mal} pruebas con fallas` : "Todas las pruebas bien");
process.exit(mal ? 1 : 0);
