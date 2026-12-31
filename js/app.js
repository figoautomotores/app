// Pantallas y acciones del sistema.
import * as datos from './datos.js';
import { placa, grande } from './placa.js';
import { responder, estadoNuevo, califica, pesosDe, PREGUNTAS, RESPUESTAS } from './motor.js';
import { $, esc, num, mil, $$, sum, nom, hoy, fecha, CAR, IC } from './util.js';

/* ================= Estado ================= */
const VACIO=()=>({yo:null,vehiculos:[],ventas:[],interesados:[],costos:[],usuarios:[],config:[],listo:new Set});
let S=VACIO(),cortar=null,cortarPerfil=null,pendiente=false,elegido='';
const F={cat:'',est:'',q:''};
const CATS=['Autos Nuevos','Autos Usados'];
const D=()=>S.yo?.rol==='dueno';
const ROL={dueno:'Dueño',vendedor:'Vendedor',bot:'Bot'};
const confBot=()=>S.config.find(c=>c.id==='bot')||{};
const by=id=>S.vehiculos.find(v=>v.id===id);
const costo=id=>S.costos.find(c=>c.id===id)?.costo||0;
const stock=()=>S.vehiculos.filter(v=>v.estado!=='Vendido');
const equipo=()=>S.usuarios.filter(u=>u.activo&&u.rol!=='bot').sort((a,b)=>a.nombre.localeCompare(b.nombre));
const persona=uid=>uid===S.yo.uid?S.yo.nombre:S.usuarios.find(u=>u.id===uid)?.nombre||'Sin asignar';
const mes=f=>String(f||'').slice(0,7);

/* ================= Interesados: puntaje ================= */
// Los puntos están en motor.js, así la app y el bot clasifican igual.
const cal=l=>califica(l.respuestas,confBot()),pts=l=>cal(l).puntos;
const NIV={alto:['Interés alto','ok'],medio:['Interés medio','wa'],bajo:['Consulta general','']},niv=n=>`<span class="tag ${NIV[n][1]}">${NIV[n][0]}</span>`;
const ORN={alto:2,medio:1,bajo:0},masAlto=(a,b)=>ORN[cal(b).nivel]-ORN[cal(a).nivel]||pts(b)-pts(a);

/* ================= Piezas de pantalla ================= */
const foto=v=>v.mini||v.img;
const pic=(v,c='')=>`<span class="pic ${c}">${foto(v)?`<img src="${esc(foto(v))}" alt="${esc(nom(v))}">`:CAR}</span>`;
const cel=v=>`<div class="v">${pic(v)}<div><strong>${esc(nom(v))}</strong><small>${v.km?`${esc(v.anio||'')} · ${mil(v.km)} km`:'0 km'}${v.color?' · '+esc(v.color):''}</small></div></div>`;
const tP=v=>v.viejo?'<span class="tag re">Precio viejo</span>':`<span class="tag ${v.pub==='Publicado'?'ok':v.pub==='Preparado'?'wa':''}">${esc(v.pub)}</span>`;
const cv=(v,w=1080)=>`<canvas width="${w}" height="${w*1.25}" data-p="${esc(v.id)}" role="img" aria-label="Placa de ${esc(nom(v))}"></canvas>`;
const kp=a=>`<section class="kp">${a.map(([l,n,s])=>`<div><small>${l}</small><span class="n">${n}</span><small>${s}</small></div>`).join('')}</section>`;
const ph=(t,s,b='')=>`<div class="ph"><div><h1>${t}</h1><p class="m">${s}</p></div>${b}</div>`;
const tb=(h,rows,nada)=>rows.length?`<div class="tw"><table class="st"><thead><tr>${h.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map((c,i)=>`<td data-l="${h[i]}">${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:vacio(nada);
const bars=a=>{const m=Math.max(1,...a.map(x=>x[1]));return a.map(([l,n,t])=>`<div class="br"><span>${esc(l)}</span><span class="n">${t}</span><i><em style="width:${Math.max(0,n)/m*100}%"></em></i></div>`).join('')};
const vacio=(t,b='')=>`<section class="box vacio"><p class="m">${t}</p>${b}</section>`;
const ir=(h,t)=>`<a class="btn" href="#${h}" style="text-decoration:none;line-height:36px">${t}</a>`;
const n_=x=>`<span class="n">${x}</span>`;
const op=(a,sel)=>a.map(x=>{const [k,t]=Array.isArray(x)?x:[x,x];return`<option value="${esc(k)}" ${k===sel?'selected':''}>${esc(t)}</option>`}).join('');

/* ================= Pantallas ================= */
const VI={
resumen(){
  const M=hoy().slice(0,7),V=S.ventas.filter(s=>mes(s.fecha)===M),k=stock(),A=S.interesados.filter(l=>cal(l).nivel==='alto'&&!l.llamado).sort(masAlto);
  const con=V.filter(s=>costo(s.vehiculo)),sin=V.length-con.length;
  const ms=[...Array(6)].map((_,i)=>{const d=new Date;d.setDate(1);d.setMonth(d.getMonth()-5+i);const c=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;return[d.toLocaleDateString('es-AR',{month:'short'}).replace('.',''),sum(S.ventas.filter(s=>mes(s.fecha)===c),s=>s.precio)]}),mx=Math.max(1,...ms.map(m=>m[1]));
  const li=(n,t,h)=>`<a class="li" href="#${h}"><span class="n">${n}</span>${t}</a>`,est=e=>S.vehiculos.filter(v=>v.estado===e).length;
  return ph('Resumen',D()?'Cómo viene el mes':'Tus ventas y tus interesados')
  +kp([[D()?'Vendido este mes':'Vendiste este mes',$$(sum(V,s=>s.precio)),V.length+(V.length===1?' venta':' ventas')],...(D()?[['Ganancia del mes',$$(sum(con,s=>s.precio-costo(s.vehiculo))),sin?`${sin} sin costo cargado`:'Precio menos costo']]:[]),['Vehículos en stock',k.length,est('Reservado')+' reservados'],['Interés alto',A.length,'Para llamar']])
  +`<div class="six grow">${D()?`<section class="box s4"><h2>Ventas por mes, en millones</h2><div class="cols">${ms.map(([m,n],i)=>`<div class="${i===5?'hoy':''}">${n_((n/1e6).toLocaleString('es-AR',{maximumFractionDigits:1}))}<i style="height:${n/mx*78}%"></i><small>${m}</small></div>`).join('')}</div></section>`:''}
  <section class="box s2" style="gap:0"><h2>Para resolver</h2>${(D()?li(k.filter(v=>v.viejo).length,'publicaciones con precio viejo','publicaciones'):'')+li(k.filter(v=>v.pub==='Sin publicar').length,'vehículos sin publicar','publicaciones')+(D()?li(S.interesados.filter(l=>!l.vendedor).length,'interesados sin vendedor','interesados')+li(k.filter(v=>!costo(v.id)).length,'vehículos sin costo cargado','costos'):'')+li(est('Reservado'),'reservas para cerrar','inventario')}</section>
  <section class="box s2"><h2>Para llamar primero</h2>${A.slice(0,3).map(l=>`<div class="v">${pic(by(l.vehiculo)||{})}<div><strong>${esc(l.nombre)}</strong><small>${esc(nom(by(l.vehiculo)||{})||'Sin vehículo puntual')}</small></div><span class="tag ok" style="margin-left:auto">${pts(l)} puntos</span></div>`).join('')||'<p class="m">No hay llamados pendientes.</p>'}<a class="btn" href="#interesados" style="text-decoration:none;align-self:start;line-height:36px;margin-top:auto">Ver interesados</a></section>
  ${D()?`<section class="box s2"><h2>Ganancia por venta</h2>${bars(con.slice(-4).map(s=>[s.auto,s.precio-costo(s.vehiculo),$$(s.precio-costo(s.vehiculo))]))||'<p class="m">Aparece cuando registres ventas de vehículos con el costo cargado.</p>'}</section>`:''}
  <section class="box s2"><h2>Estado de los vehículos</h2>${bars(['Disponible','Reservado','Vendido'].map(e=>[e,est(e),est(e)]))}</section></div>`},

inventario(){
  const k=stock(),C=c=>k.filter(v=>v.cat===c).length,w=F.q.toLowerCase();
  const L=S.vehiculos.filter(v=>(!F.cat||v.cat===F.cat)&&(F.est?v.estado===F.est:v.estado!=='Vendido')&&nom(v).toLowerCase().includes(w)).sort((a,b)=>nom(a).localeCompare(nom(b)));
  const fila=v=>`<tr><td class="w">${cel(v)}</td><td class="r n w" data-l="Entrega">${$$(v.ent)}</td><td class="r n" data-l="18 cuotas de">${$$(v.c18)}</td><td class="r n" data-l="36 cuotas de">${$$(v.c36)}</td><td data-l="Estado">${v.estado==='Vendido'?'<span class="tag">Vendido</span>':`<select data-c="estado" data-v="${v.id}" aria-label="Estado de ${esc(nom(v))}">${op(['Disponible','Reservado','Vendido'],v.estado)}</select>`}</td><td data-l="Facebook">${tP(v)}</td><td class="w"><div class="act">${v.estado==='Vendido'?'':`<button class="btn" data-a="publicar" data-v="${v.id}">Publicar</button>`}${D()?`<button class="btn" data-a="editar" data-v="${v.id}">Editar</button>`:''}</div></td></tr>`;
  return ph('Inventario',`${k.length} vehículos en stock`,D()&&S.vehiculos.length?`<div class="bar"><button class="btn cel" data-a="nuevo">+ Nuevo vehículo</button>${ir('precios','Cambiar precios en grupo')}</div>`:'')
  +`<div class="top2"><div class="cats">${[[CATS[0],'nuevos'],[CATS[1],'usados']].map(([c,f])=>`<button class="cat" data-a="cat" data-v="${c}" aria-pressed="${F.cat===c}"><img src="img/${f}.jpg" width="1344" height="756" alt="${c}"></button>`).join('')}</div>`
  +kp([['En stock',k.length,`${C(CATS[0])} nuevos y ${C(CATS[1])} usados`],['Disponibles',k.filter(v=>v.estado==='Disponible').length,'Listos para vender'],['Reservados',k.filter(v=>v.estado==='Reservado').length,'Con seña'],['Sin publicar',k.filter(v=>v.pub==='Sin publicar').length,'Faltan en Facebook']])+'</div>'
  +(S.vehiculos.length?`<div class="bar"><span class="m">${F.cat||'Todas las categorías'}: ${L.length}</span>${F.cat||F.q||F.est?'<button class="btn" data-a="todo">Ver todo</button>':''}<select class="in" data-c="est" aria-label="Filtrar por estado">${op([['','En stock'],['Disponible','Disponibles'],['Reservado','Reservados'],['Vendido','Vendidos']],F.est)}</select></div>
  <div class="tw"><table class="inv"><thead><tr><th>Vehículo</th><th class="r">Entrega</th><th class="r">18 cuotas de</th><th class="r">36 cuotas de</th><th>Estado</th><th>Facebook</th><th></th></tr></thead><tbody>${CATS.map(c=>{const R=L.filter(v=>v.cat===c);return R.length?`<tr class="gr"><td colspan="7">${c} (${R.length})</td></tr>`+R.map(fila).join(''):''}).join('')||'<tr class="gr"><td colspan="7">No hay vehículos con ese filtro.</td></tr>'}</tbody></table></div>`
  :D()?vacio('<strong>Todavía no hay vehículos cargados.</strong><br>Podés empezar con los seis Fiat de las placas (Fiorino, Strada, Toro, Pulse, Cronos y Titano), con la entrega y las cuotas publicadas. El precio de lista y el costo quedan para completar.','<div class="bar"><button class="btn pri" data-a="iniciales">Cargar los seis Fiat</button><button class="btn" data-a="nuevo">Cargar otro vehículo</button></div>'):vacio('Todavía no hay vehículos cargados.'))},

precios(){return ph('Precios en grupo','Elegí los vehículos, poné el cambio y revisá cómo queda antes de aplicarlo.')
  +`<section class="box"><div class="g3"><label class="f">Qué cambia<select class="in" data-z="campo">${op(Object.entries(CP).map(([k,c])=>[k,c[0]]),Z.campo)}</select></label><label class="f">Cómo<select class="in" data-z="modo">${op([['sube','Aumentar un porcentaje'],['baja','Bajar un porcentaje'],['fijo','Poner un importe nuevo']],Z.modo)}</select></label><label class="f"><span id="zl"></span><input class="in n" data-z="val" inputmode="decimal" value="${esc(Z.val)}"></label></div><div class="bar"><button class="btn" data-a="zsel" data-v="Autos Nuevos">Marcar nuevos</button><button class="btn" data-a="zsel" data-v="Autos Usados">Marcar usados</button><button class="btn" data-a="zsel" data-v="">Desmarcar todo</button><span class="m" id="zn" style="margin-left:auto"></span><button class="btn pri" id="zb" data-a="zok">Aplicar cambios</button></div></section>
  <div class="tw grow"><table class="st"><thead><tr>${['Cambiar','Vehículo','Entrega','18 cuotas de','36 cuotas de','Precio de lista','Facebook'].map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody id="zt"></tbody></table></div>`},

venta(){const K=stock().sort((a,b)=>nom(a).localeCompare(nom(b)));
  return ph('Nueva venta','Al registrarla, el vehículo pasa a Vendido y sale del stock.')+(K.length?`<form class="sale grow" id="fv"><section class="box"><label class="f">Vehículo<select class="in" name="vehiculo" id="vv" required>${op(K.map(v=>[v.id,nom(v)+(v.km?` · ${v.anio||''} · ${mil(v.km)} km`:'')+(v.estado==='Reservado'?' (reservado)':'')]),elegido)}</select></label><div class="g"><label class="f">Cliente<input class="in" name="cliente" required placeholder="Nombre y apellido"></label><label class="f">Teléfono<input class="in" name="telefono" inputmode="tel" placeholder="362 400-0000"></label><label class="f">Precio de venta ($)<input class="in n" name="precio" id="vp" data-m inputmode="numeric" required></label><label class="f">Fecha<input class="in" type="date" name="fecha" value="${hoy()}" max="${hoy()}" required></label><label class="f">Forma de pago<select class="in" name="pago">${op(['Contado','Entrega + 18 cuotas','Entrega + 36 cuotas','Otra'])}</select></label><label class="f">Usado en parte de pago<input class="in" name="usado" placeholder="Opcional"></label><label class="f">Vendedor<select class="in" name="vendedor">${op(D()?equipo().map(u=>[u.id,u.nombre]):[[S.yo.uid,S.yo.nombre]],S.yo.uid)}</select></label></div><label class="f obs">Observaciones<textarea class="in" name="obs" placeholder="Opcional: fecha de entrega, papeles pendientes, accesorios"></textarea></label><button class="btn pri" style="align-self:start">Registrar venta</button></section><section class="box" id="vr"></section></form>`:vacio('No hay vehículos en stock para vender.'))},

ventas(){const O=[...S.ventas].sort((a,b)=>String(b.fecha).localeCompare(String(a.fecha))),V=O.filter(s=>mes(s.fecha)===hoy().slice(0,7)),con=V.filter(s=>costo(s.vehiculo)),T=sum(V,s=>s.precio);
  return ph('Ventas e ingresos',D()?'Todas las ventas registradas':'Las ventas que registraste')
  +kp([['Vendido este mes',$$(T),V.length+(V.length===1?' venta':' ventas')],...(D()?[['Ganancia del mes',$$(sum(con,s=>s.precio-costo(s.vehiculo))),con.length<V.length?`${V.length-con.length} sin costo cargado`:'Precio menos costo']]:[]),['Promedio por venta',$$(V.length?T/V.length:0),'Este mes']])
  +tb(['Fecha','Vehículo','Cliente','Vendedor','Pago','Total',...(D()?['Acción']:[])],O.map(s=>[fecha(s.fecha),esc(s.auto),esc(s.cliente),esc(s.vendedorNombre),esc(s.pago+(s.usado?` + ${s.usado}`:'')),n_($$(s.precio)),...(D()?[`<button class="btn peligro" data-a="anular" data-v="${s.id}">Anular</button>`]:[])]),'Todavía no hay ventas registradas.')
  +(D()&&V.length?`<section class="box"><h2>Vendido por vendedor este mes</h2>${bars([...new Set(V.map(s=>s.vendedor))].map(u=>{const x=V.filter(s=>s.vendedor===u),t=sum(x,s=>s.precio);return[x[0].vendedorNombre,t,$$(t)]}).sort((a,b)=>b[1]-a[1]))}</section>`:'')},

interesados(){const L=[...S.interesados].sort((a,b)=>!!a.llamado-!!b.llamado||masAlto(a,b));
  return ph('Interesados',D()?'El bot los clasifica solo, y también podés cargarlos a mano. Arriba quedan los que tienen intención real de comprar.':'Los interesados a tu cargo, ordenados por puntaje.','<button class="btn pri" data-a="interesado">+ Nuevo interesado</button>')
  +(L.map(l=>{const p=pts(l),v=by(l.vehiculo);return`<article class="box lead"><div><div class="sc">${p}</div><small style="text-align:center">puntos</small></div><div><strong>${esc(l.nombre)}</strong> ${niv(cal(l).nivel)}${l.llamado?' <span class="tag">Ya llamado</span>':''}<small>${[l.telefono,v&&nom(v),l.origen].filter(Boolean).map(esc).join(' · ')}</small>${l.nota?`<small style="white-space:pre-line">${esc(l.nota)}</small>`:''}<div class="ans">${(l.respuestas||[]).map(x=>`<span class="tag">${esc(x)}</span>`).join('')}</div></div><div class="asg" style="display:flex;flex-direction:column;gap:8px">${D()?`<label class="f">Vendedor a cargo<select class="in" data-c="asig" data-v="${l.id}">${op([['','Sin asignar'],...equipo().map(u=>[u.id,u.nombre])],l.vendedor||'')}</select></label>`:''}<div class="bar"><button class="btn ${l.llamado?'':'pri'}" data-a="llamado" data-v="${l.id}">${l.llamado?'Volver a pendiente':'Ya lo llamé'}</button>${l.bot?`<button class="btn" data-a="chat" data-v="${l.id}">Ver conversación</button>`:''}${D()?`<button class="btn peligro" data-a="borraint" data-v="${l.id}">Borrar</button>`:''}</div></div></article>`}).join('')||vacio('Todavía no hay interesados. Cargá a la primera persona que consultó.'))},

clientes(){const m=new Map;for(const s of [...S.ventas].sort((a,b)=>String(b.fecha).localeCompare(String(a.fecha)))){const k=(s.cliente+'|'+(s.telefono||'').replace(/\D/g,'')).toLowerCase(),c=m.get(k)||{n:s.cliente,t:s.telefono,a:[],p:0};c.a.push(s.auto);c.p+=s.precio;m.set(k,c)}
  return ph('Clientes','Se cargan solos con cada venta')+tb(['Cliente','Teléfono','Compró','Total'],[...m.values()].map(c=>[esc(c.n),esc(c.t||'Sin cargar'),esc(c.a.join(', ')),n_($$(c.p))]),'Los clientes aparecen cuando registres la primera venta.')},

costos(){return ph('Costos y ganancias','Cargá el costo y la ganancia se calcula sola.')+tb(['Vehículo','Precio de lista','Costo','Ganancia','Margen'],stock().sort((a,b)=>nom(a).localeCompare(nom(b))).map(v=>{const c=costo(v.id),ok=c&&v.precio;return[esc(nom(v)),v.precio?n_($$(v.precio)):'<span class="tag wa">Falta cargar</span>',`<input class="in n" style="width:150px;text-align:right" inputmode="numeric" data-m data-c="costo" data-v="${v.id}" value="${c?mil(c):''}" placeholder="Sin cargar" aria-label="Costo de ${esc(nom(v))}">`,ok?n_($$(v.precio-c)):'—',ok?n_(((v.precio-c)/v.precio*100).toFixed(1).replace('.',',')+' %'):'—']}),'No hay vehículos en stock.')},

stock(){const k=stock(),t=c=>sum(k.filter(v=>v.cat===c),v=>v.precio||0),s=k.filter(v=>!v.precio).length;return ph('Valor del stock','Lo que ingresaría vendiendo todo a precio de lista')+kp([[CATS[0],$$(t(CATS[0])),'A precio de lista'],[CATS[1],$$(t(CATS[1])),'A precio de lista'],['Total',$$(sum(k,v=>v.precio||0)),s?`${s} sin precio de lista`:k.length+' vehículos']])+(k.length?`<section class="box">${bars(k.map(v=>[nom(v),v.precio||0,v.precio?$$(v.precio):'Sin precio']))}</section>`:vacio('No hay vehículos en stock.'))},

invertido(){const k=stock(),c=sum(k,v=>costo(v.id)),ok=k.filter(v=>v.precio&&costo(v.id)),s=k.filter(v=>!costo(v.id)).length;return ph('Valor invertido','El costo de los vehículos que están en stock')+kp([['Invertido',$$(c),s?`${s} sin costo cargado`:k.length+' vehículos'],['Ganancia esperada',$$(sum(ok,v=>v.precio-costo(v.id))),`De ${ok.length} vehículos con precio y costo`]])+(k.length?`<section class="box">${bars(k.map(v=>[nom(v),costo(v.id),costo(v.id)?$$(costo(v.id)):'Sin costo']))}</section>`:vacio('No hay vehículos en stock.'))},

publicaciones(){const k=stock();return ph('Publicaciones','Cada placa se arma sola con los datos del vehículo. Si cambia el precio, cambia la placa.')+(k.length?`<div class="pubs">${k.map(v=>`<article class="pub">${cv(v,640)}<div>${tP(v)}<strong>${esc(nom(v))}</strong><button class="btn ${v.viejo?'pri':''}" data-a="publicar" data-v="${v.id}">${v.viejo?'Volver a publicar':v.pub==='Sin publicar'?'Preparar publicación':'Ver publicación'}</button></div></article>`).join('')}</div>`:vacio('Las placas aparecen cuando cargues vehículos.'))},

bot(){const c=confBot(),a=(k,t,p,h='')=>`<label class="f">${t}<textarea class="in" name="${k}" rows="2" maxlength="600" placeholder="${p}">${esc(c[k]||'')}</textarea>${h?`<small>${h}</small>`:''}</label>`;
  return ph('Bot de Messenger','Responde las consultas, clasifica a cada persona y la deja en Interesados.')+`<div class="two grow" style="align-items:stretch"><form class="box" id="fb"><label class="chk" style="padding:0"><input type="checkbox" name="activo" ${c.activo===false?'':'checked'}>El bot contesta los mensajes</label>
  <h2>Cómo clasifica</h2><p class="m">El bot hace estas preguntas. Poné más puntos a lo que mejor anticipa una venta, o 0 para que no la haga.</p><div class="pts">${PREGUNTAS.map(q=>`<label><span><strong>${q.pregunta}</strong><small>Suma si responde: ${q.suma}</small></span><input class="in n" type="number" min="0" max="100" step="1" required name="p_${q.k}" value="${pesosDe(c)[q.k]}"></label>`).join('')}</div><p class="m"><strong>Interés alto:</strong> 60 % de los puntos o más, y tiene la entrega o paga de contado. <strong>Medio:</strong> desde 30 %. <strong>Consulta general:</strong> menos.</p>
  <h2>Qué responde</h2>${a('direccion','Dirección','Ej. Av. Hernandarias 963, Resistencia')+a('horario','Horario de atención','Ej. lunes a viernes de 8 a 12 y de 16 a 20')+a('financiacion','Requisitos de financiación','Qué se pide y con quién se financia')+a('usados','¿Toman usados?','Ej. Sí, los tasamos en el local')+a('garantia','Garantía','Qué garantía tienen los 0 km y los usados')+a('entrega','Plazo de entrega','Ej. entrega inmediata en unidades en stock')}<p class="m">Los precios, las cuotas y la disponibilidad los toma del Inventario. Si dejás algo vacío, el bot no inventa: lo deriva a un asesor.</p><button class="btn pri" style="align-self:start">Guardar cambios</button></form>
  <section class="box"><div class="bar"><h2>Probalo acá</h2><button class="btn" data-a="pbini" style="margin-left:auto">Empezar de nuevo</button></div><p class="m">Escribile como si fueras un cliente. Usa tu inventario y lo que guardaste, y no se registra nada.</p><div class="chat" id="pb" aria-live="polite"></div><form class="bar" id="fp2" style="flex-wrap:nowrap"><input class="in" name="t" autocomplete="off" placeholder="Hola, ¿sigue disponible?" aria-label="Mensaje de prueba"><button class="btn pri">Enviar</button></form><p id="pbc" class="m"></p></section></div>`},

usuarios(){const P=[['Ver inventario, entregas y cuotas',1],['Preparar publicaciones',1],['Registrar ventas',1],['Ver interesados','Solo los suyos'],['Ver ventas y clientes','Solo los suyos'],['Cargar y editar vehículos',0],['Ver costos y ganancias',0],['Cambiar precios',0],['Administrar usuarios',0]];
  return ph('Usuarios','Cada persona entra con su cuenta y ve solo lo que le corresponde.','<button class="btn pri" data-a="persona">+ Nueva persona</button>')+`<div class="two grow" style="align-items:stretch"><section class="box"><h2>Personas</h2>${[...S.usuarios].sort((a,b)=>a.nombre.localeCompare(b.nombre)).map(u=>{const yo=u.id===S.yo.uid;return`<div class="li" style="flex-wrap:wrap"><div style="flex:1 1 130px"><strong>${esc(u.nombre)}</strong><small>${esc(u.usuario||'')}${yo?' · Sos vos':u.activo?'':' · Sin acceso'}</small></div>${yo?'<span class="tag">Dueño</span>':`<select class="in" style="width:130px" data-c="urol" data-v="${u.id}" aria-label="Rol de ${esc(u.nombre)}">${op(Object.entries(ROL),u.rol)}</select><button class="btn" data-a="uact" data-v="${u.id}">${u.activo?'Quitar acceso':'Dar acceso'}</button>`}</div>`}).join('')}</section>
  <section class="box"><h2>Qué puede hacer cada uno</h2><table><thead><tr><th>Permiso</th><th>Dueño</th><th>Vendedor</th></tr></thead><tbody>${P.map(([x,s])=>`<tr><td>${x}</td><td><span class="tag ok">Sí</span></td><td><span class="tag ${s===1?'ok':s?'wa':''}">${s===1?'Sí':s||'No'}</span></td></tr>`).join('')}</tbody></table></section></div>`}
};

/* ================= Precios en grupo ================= */
const CP={cuotas:['Las dos cuotas','c18','c36'],c18:['18 cuotas','c18'],c36:['36 cuotas','c36'],ent:['Entrega','ent'],precio:['Precio de lista','precio'],todo:['Todo','ent','c18','c36','precio']};
const Z={campo:'cuotas',modo:'sube',val:'',sel:new Set};
const zv=()=>parseFloat(String(Z.val).replace(/\./g,Z.modo==='fijo'?'':'.').replace(',','.'))||0,zErr=()=>Z.modo==='fijo'&&CP[Z.campo].length>2,zNew=(v,k)=>{const x=zv();return!x||zErr()||!Z.sel.has(v.id)||!CP[Z.campo].slice(1).includes(k)?v[k]:Z.modo==='fijo'?x:Math.max(0,Math.round(v[k]*(1+(Z.modo==='sube'?x:-x)/100)/10)*10)};
const PR=[['ent','Entrega'],['c18','18 cuotas de'],['c36','36 cuotas de'],['precio','Precio de lista']];
const cambiosZ=()=>stock().map(v=>({v,datos:Object.fromEntries(PR.map(([k])=>[k,zNew(v,k)]).filter(([k,x])=>x!==v[k]))})).filter(c=>Object.keys(c.datos).length);
function zDraw(){if(!$('#zt'))return;const n=cambiosZ().length;$('#zl').textContent=Z.modo==='fijo'?'Importe nuevo ($)':'Porcentaje (%)';$('#zn').textContent=zErr()?'Para poner un importe, elegí un solo valor':!Z.sel.size?'Marcá los vehículos':n===1?'1 vehículo cambia':`${n} vehículos cambian`;$('#zb').disabled=!n;
$('#zt').innerHTML=stock().sort((a,b)=>nom(a).localeCompare(nom(b))).map(v=>`<tr><td data-l="Cambiar"><input type="checkbox" data-c="zc" data-v="${v.id}" ${Z.sel.has(v.id)?'checked':''} aria-label="Cambiar ${esc(nom(v))}"></td><td data-l="Vehículo"><strong>${esc(nom(v))}</strong></td>${PR.map(([k,l])=>{const x=zNew(v,k);return`<td data-l="${l}" class="n">${x!==v[k]?`<span><s>${$$(v[k])}</s><span class="sube">${$$(x)}</span></span>`:$$(v[k])}</td>`}).join('')}<td data-l="Facebook">${tP(v)}</td></tr>`).join('')}
// Si cambia un precio de la placa, la publicación queda marcada como vieja.
const conMarca=(v,d)=>v.pub!=='Sin publicar'&&['ent','c18','c36'].some(k=>k in d&&d[k]!==v[k])?{...d,viejo:true,desc:''}:d;

/* ================= Menú y navegación ================= */
const MN=[['resumen','Resumen'],['venta','Nueva venta'],['inventario','Inventario'],['precios','Precios en grupo'],['ventas','Ventas e ingresos'],['interesados','Interesados'],['clientes','Clientes'],['costos','Finanzas'],['publicaciones','Publicaciones'],['bot','Bot'],['usuarios','Usuarios']],SB=[['costos','Costos y ganancias'],['stock','Valor del stock'],['invertido','Valor invertido']];
const PRIV=['bot','precios','costos','stock','invertido','usuarios'],ruta=()=>{const h=location.hash.slice(1);return VI[h]&&(D()||!PRIV.includes(h))?h:'resumen'};
function draw(top){
  const dentro=!!S.yo;$('#login').hidden=dentro;$('#shell').hidden=!dentro;pendiente=false;if(!dentro)return;
  const r=ruta(),cu=x=>x?'aria-current="page"':'';
  $('#yo').textContent=S.yo.nombre;$('#yorol').textContent=ROL[S.yo.rol]||'';$('#bn').hidden=!D();
  const pend=S.interesados.filter(l=>!l.llamado).length;
  $('#nav').innerHTML=MN.filter(([k])=>D()||!PRIV.includes(k)).map(([k,t])=>`<a href="#${k}" ${t==='Finanzas'?'':cu(k===r)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[k]}"/></svg>${t}${k==='interesados'&&pend?`<b>${pend}</b>`:''}</a>`+(t==='Finanzas'?`<div class="sub">${SB.map(([a,b])=>`<a href="#${a}" ${cu(a===r)}>${b}</a>`).join('')}</div>`:'')).join('');
  const faltan=['vehiculos','ventas','interesados'].some(x=>!S.listo.has(x));
  $('#main').innerHTML=faltan?'<p class="m">Cargando…</p>':VI[r]();
  zDraw();vDraw(true);pDraw();document.querySelectorAll('#main canvas').forEach(c=>placa(c,by(c.dataset.p)));
  if(top){$('#side').classList.remove('open');scrollTo(0,0)}
}
// Cuando llegan datos nuevos se redibuja, salvo que la persona esté escribiendo.
const escribiendo=()=>!!$('#fv')||!!$('#fb')||!!document.activeElement?.closest?.('#main input,#main textarea,#main select');
const refresca=()=>{if(escribiendo())pendiente=true;else draw()};
document.addEventListener('focusout',()=>setTimeout(()=>{if(pendiente&&!escribiendo())draw()},150));

/* ================= Prueba del bot ================= */
let PB={estado:estadoNuevo(),m:[],r:null};
const globos=m=>m.map(x=>`<div class="gl ${x.d}">${esc(x.t)}</div>`).join('');
function pDraw(){const c=$('#pb');if(!c)return;const u=PB.m.at(-1);c.innerHTML=(globos(PB.m)||'<p class="m">La conversación aparece acá.</p>')+(u?.op?`<div class="ans">${u.op.map(o=>`<button class="btn" data-a="pbop" data-v="${esc(o.p)}">${esc(o.t)}</button>`).join('')}</div>`:'');c.scrollTop=c.scrollHeight;
  const p=PB.r?.puntos||0;$('#pbc').innerHTML=PB.r?`Clasificación: <strong>${NIV[PB.r.nivel][0]}, ${p} de 100 puntos</strong>${PB.estado.humano?' · Derivado a una persona, el bot no contesta más':''}${PB.estado.pendientes.length?`<br>Para el asesor: ${PB.estado.pendientes.map(esc).join(' · ')}`:''}`:''}
function pEnvia(texto,opcion){PB.m.push({d:'c',t:texto});PB.r=responder(PB.estado,{texto:opcion?'':texto,opcion},{vehiculos:S.vehiculos,conf:confBot()});PB.estado=PB.r.estado;PB.r.mensajes.forEach(x=>PB.m.push({d:'b',t:x.texto,op:x.opciones}));pDraw()}

/* ================= Avisos, paneles y errores ================= */
let tt;const toast=(t,ms=3500)=>{const e=$('#toast');e.textContent=t;e.hidden=false;clearTimeout(tt);tt=setTimeout(()=>e.hidden=true,ms)};
let ult;const abre=h=>{ult=document.activeElement;$('#ov').innerHTML=h;$('#ov').hidden=false;$('#ov [data-a=cerrar]').focus()},cierra=()=>{$('#ov').hidden=true;$('#ov').innerHTML='';ult?.isConnected&&ult.focus()};
const X='<button type="button" class="btn" data-a="cerrar" aria-label="Cerrar">✕</button>';
const ERR={'auth/invalid-credential':'El usuario o la contraseña no son correctos.','auth/wrong-password':'La contraseña no es correcta.','auth/user-not-found':'El usuario o la contraseña no son correctos.','auth/invalid-email':'Revisá el usuario: no puede tener espacios ni acentos.','auth/user-disabled':'Tu usuario está deshabilitado.','auth/too-many-requests':'Hubo muchos intentos seguidos. Esperá unos minutos y probá de nuevo.','auth/network-request-failed':'No hay conexión. Revisá internet y probá de nuevo.','auth/email-already-in-use':'Ese usuario ya existe. Elegí otro.','auth/weak-password':'La contraseña es muy corta. Usá al menos 8 caracteres.','auth/password-does-not-meet-requirements':'La contraseña no cumple los requisitos de seguridad.','auth/operation-not-allowed':'Falta activar el ingreso con correo y contraseña en Firebase.','auth/unauthorized-domain':'Falta autorizar esta dirección en Firebase.','permission-denied':'Tu usuario no tiene permiso para hacer eso.','unavailable':'No hay conexión. Revisá internet y probá de nuevo.','figo/ya-vendido':'Ese vehículo ya figura como vendido.','figo/sin-red':'No hay conexión. Revisá internet y probá de nuevo.','figo/foto':'No pude leer esa foto. Probá con otra en JPG o PNG.'};
const queError=e=>ERR[String(e?.code||'').replace('firestore/','')]||'Algo salió mal y no se guardó. Probá de nuevo.';
// Ejecuta un guardado: bloquea el botón, avisa el resultado y muestra los errores en claro.
async function hacer(b,f,ok){
  if(b?.disabled)return false;if(b)b.disabled=true;
  try{if(!navigator.onLine)throw{code:'figo/sin-red'};await f();if(ok)toast(ok);return true}
  catch(e){console.error(e);toast(queError(e),6000);return false}
  finally{if(b?.isConnected)b.disabled=false}
}
// Las acciones que no se pueden deshacer piden un segundo toque.
function confirma(b,t){if(b.dataset.ok)return true;const a=b.textContent;b.dataset.ok=1;b.textContent=t;setTimeout(()=>{if(b.isConnected&&!b.disabled){delete b.dataset.ok;b.textContent=a}},4000);return false}

/* ================= Paneles ================= */
const desc=v=>`${nom(v)}\n${+v.km?`Modelo ${v.anio}, ${(+v.km).toLocaleString('es-AR')} km`:'0 km'}${v.color&&v.km?`, color ${v.color.toLowerCase()}`:''}.\n\nEntrega: ${$$(v.ent)}\n18 cuotas de ${$$(v.c18)}\n36 cuotas de ${$$(v.c36)}\n\nConsultanos por WhatsApp: 362 4225655\nAv. Hernandarias 963`;
let nueva,tmp;
// Achica la foto para guardarla: una grande para la placa y una mini para las listas.
async function achicar(file){
  const url=URL.createObjectURL(file),i=new Image;i.src=url;
  try{await i.decode()}catch{throw{code:'figo/foto'}}finally{setTimeout(()=>URL.revokeObjectURL(url),1000)}
  const dib=(lado,tipo,q)=>{const k=Math.min(1,lado/Math.max(i.naturalWidth,i.naturalHeight)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(i.naturalWidth*k));c.height=Math.max(1,Math.round(i.naturalHeight*k));const g=c.getContext('2d');if(tipo==='image/jpeg'){g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height)}g.drawImage(i,0,0,c.width,c.height);return c.toDataURL(tipo,q)};
  const tipo=/png|webp/.test(file.type)?'image/webp':'image/jpeg';let l=1200,g;
  do{g=dib(l,tipo,.85);l*=.8}while(g.length>800000&&l>300);
  let m=dib(260,tipo,.8);if(m.length>90000)m=dib(200,'image/jpeg',.8);
  return{grande:g,mini:m};
}
function editor(v){nueva=null;const e=v||{cat:F.cat||CATS[0],estado:'Disponible'};
  const i=(k,t,n,val=e[k])=>`<label class="f">${t}<input class="in" name="${k}" value="${esc(n==='m'?(val?mil(val):''):val||'')}" ${n?'inputmode="numeric"':''} ${n==='m'?'data-m':''} ${k==='marca'||k==='modelo'?'required':''}></label>`,s=(k,t,o)=>`<label class="f">${t}<select class="in" name="${k}">${op(o,e[k])}</select></label>`;
  abre(`<form class="dr" id="fe" data-v="${v?.id||''}" role="dialog" aria-modal="true" aria-label="Vehículo"><header><h2>${v?'Editar vehículo':'Nuevo vehículo'}</h2>${X}</header><div class="db"><div id="fp">${pic(e,'big')}</div><label class="f">Foto<input type="file" accept="image/*" id="foto"><small>Si la foto tiene fondo transparente (PNG), la placa queda mejor.</small></label><div class="g">${s('cat','Categoría',CATS)+(e.estado==='Vendido'?'':s('estado','Estado',['Disponible','Reservado']))+i('marca','Marca')+i('modelo','Modelo')+i('version','Versión')+i('color','Color')+i('anio','Año','a')+i('km','Kilómetros','m')+i('ent','Entrega ($)','m')+i('c18','18 cuotas de ($)','m')+i('c36','36 cuotas de ($)','m')+i('precio','Precio de lista ($)','m')+i('costo','Costo ($)','m',v?costo(v.id):0)}</div></div><footer>${v&&v.estado!=='Vendido'?`<button type="button" class="btn peligro izq" data-a="borrar" data-v="${v.id}">Eliminar</button>`:''}<button type="button" class="btn" data-a="cerrar">Cancelar</button><button class="btn pri">Guardar</button></footer></form>`);
  if(v)grande(v).then(g=>{const im=$('#fp img');if(g&&im&&!nueva&&$('#fe')?.dataset.v===v.id)im.src=g})}
function publicar(v){tmp={...v};const i=(k,x)=>`<label class="f">${x}<input class="in n" data-m data-t="${k}" inputmode="numeric" value="${mil(v[k])}"></label>`;
  abre(`<section class="dr" role="dialog" aria-modal="true" aria-label="Preparar publicación"><header><h2>Preparar publicación</h2>${tP(v)}${X}</header><div class="db"><div class="post">${cv(v)}</div>${D()?`<div class="g3">${i('ent','Entrega ($)')+i('c18','18 cuotas de ($)')+i('c36','36 cuotas de ($)')}</div>`:''}<label class="f">Texto<textarea class="in" id="txt" rows="10">${esc(v.desc||desc(v))}</textarea></label><div class="bar"><button class="btn" data-a="copiar">Copiar texto</button><button class="btn" data-a="bajar">Descargar placa</button></div><p class="m">Descargá la placa, copiá el texto y subilos a Facebook o a Marketplace. Después marcala como publicada.</p></div><footer><button class="btn" data-a="lista" data-v="${v.id}" data-p="Preparado">Guardar como preparada</button><button class="btn pri" data-a="lista" data-v="${v.id}" data-p="Publicado">Ya la publiqué</button></footer></section>`);placa($('#ov canvas'),tmp)}
function interesado(){abre(`<form class="dr" id="fi" role="dialog" aria-modal="true" aria-label="Nuevo interesado"><header><h2>Nuevo interesado</h2>${X}</header><div class="db"><div class="g"><label class="f">Nombre<input class="in" name="nombre" required></label><label class="f">Teléfono<input class="in" name="telefono" inputmode="tel"></label><label class="f">Vehículo<select class="in" name="vehiculo">${op([['','Ninguno puntual'],...stock().map(v=>[v.id,nom(v)])])}</select></label><label class="f">Por dónde consultó<select class="in" name="origen">${op(['WhatsApp','Marketplace','Página de Facebook','Instagram','En el local','Teléfono'])}</select></label></div><div><h2>¿Qué respondió?</h2>${Object.entries(RESPUESTAS).map(([t,[k,x]])=>[t,pesosDe(confBot())[k]*x]).map(([t,p])=>`<label class="chk"><input type="checkbox" name="r" value="${t}">${t}<span class="n">+${mil(Math.round(p))}</span></label>`).join('')}</div><label class="f">Nota<textarea class="in" name="nota" rows="3" placeholder="Opcional"></textarea></label></div><footer><button type="button" class="btn" data-a="cerrar">Cancelar</button><button class="btn pri">Guardar</button></footer></form>`)}
async function verChat(id){const l=S.interesados.find(l=>l.id===id);let c;try{c=await datos.leerChat(id)}catch(e){return toast(queError(e),6000)}if(!c)return toast('No encontré la conversación.');
  abre(`<section class="dr" role="dialog" aria-modal="true" aria-label="Conversación"><header><h2>${esc(l?.nombre||'Conversación')}</h2><span class="tag ${c.humano?'wa':'ok'}">${c.humano?'Sigue una persona':'Contesta el bot'}</span>${X}</header><div class="db"><div class="chat alto">${globos(c.mensajes)}</div><p class="m">Para contestarle, escribile desde los mensajes de la página de Facebook. Cuando lo hagas, el bot deja de responder en esa conversación.</p></div>${D()?`<footer><button class="btn" data-a="pausa" data-v="${id}" data-h="${c.humano?0:1}">${c.humano?'Que vuelva a contestar el bot':'Pausar el bot'}</button></footer>`:''}</section>`);const z=$('#ov .chat');z.scrollTop=z.scrollHeight}
function nuevaPersona(){abre(`<form class="dr" id="fu" autocomplete="off" role="dialog" aria-modal="true" aria-label="Nueva persona"><header><h2>Nueva persona</h2>${X}</header><div class="db"><label class="f">Nombre y apellido<input class="in" name="nombre" required></label><label class="f">Usuario para entrar<input class="in" name="usuario" required autocapitalize="none" autocomplete="off" spellcheck="false" placeholder="Ej. daniel.benitez"><small>Sin espacios ni acentos. También puede ser un correo.</small></label><label class="f">Contraseña inicial<input class="in" name="clave" type="password" minlength="8" required autocomplete="new-password"><small>Al menos 8 caracteres. Pedile que la cambie al entrar.</small></label><label class="f">Rol<select class="in" name="rol">${op([['vendedor','Vendedor'],['dueno','Dueño'],['bot','Bot (para Messenger)']],'vendedor')}</select></label></div><footer><button type="button" class="btn" data-a="cerrar">Cancelar</button><button class="btn pri">Crear</button></footer></form>`)}
function miClave(){abre(`<form class="dr" id="fk" role="dialog" aria-modal="true" aria-label="Cambiar contraseña"><header><h2>Cambiar contraseña</h2>${X}</header><div class="db"><label class="f">Contraseña actual<input class="in" name="actual" type="password" required autocomplete="current-password"></label><label class="f">Contraseña nueva<input class="in" name="nueva" type="password" minlength="8" required autocomplete="new-password"><small>Al menos 8 caracteres.</small></label><label class="f">Repetí la nueva<input class="in" name="otra" type="password" minlength="8" required autocomplete="new-password"></label></div><footer><button type="button" class="btn" data-a="cerrar">Cancelar</button><button class="btn pri">Guardar</button></footer></form>`)}
function vDraw(precio){const v=by($('#vv')?.value);if(!v)return;elegido=v.id;if(precio)$('#vp').value=v.precio?mil(v.precio):'';$('#vr').innerHTML=`${pic(v)}<h2>${esc(nom(v))}</h2><dl>${[['Entrega',$$(v.ent)],['18 cuotas de',$$(v.c18)],['36 cuotas de',$$(v.c36)],['Precio de lista',v.precio?$$(v.precio):'Sin cargar'],...(D()?[['Costo',costo(v.id)?$$(costo(v.id)):'Sin cargar']]:[])].map(([a,b])=>`<dt>${a}</dt><dd class="n">${b}</dd>`).join('')}</dl>`;
  grande(v).then(g=>{const im=$('#vr img');if(g&&im&&elegido===v.id)im.src=g})}

/* ================= Acciones ================= */
const INICIALES=[['fiorino','Fiorino','Endurance MT','Blanco',12300000,1482240,1081200,'base'],['strada','Strada','Freedom','Blanco',16950000,1482000,1081200,'base'],['toro','Toro','Freedom','Negro',23450000,1574160,1125880,'base'],['pulse','Pulse','Impetus 1.0 CVT','Blanco',22105000,1482240,1081200,'corte'],['cronos','Cronos','Drive 1.3 CVT','Gris',13300000,1574160,1125880,'corte'],['titano','Titano','Freedom Plus','Rojo',28500000,2273250,1651300,'corte']]
  .map(([id,modelo,version,color,ent,c18,c36,t])=>({id,cat:CATS[0],marca:'Fiat',modelo,version,color,anio:0,km:0,ent,c18,c36,precio:0,estado:'Disponible',pub:'Sin publicar',viejo:false,desc:'',img:`img/${id}.jpg`,[t]:`img/${id}-${t}.${t==='base'?'jpg':'webp'}`}));
const A={
  cerrar:cierra,pbini:()=>{PB={estado:estadoNuevo(),m:[],r:null};pDraw()},pbop:(b,x)=>pEnvia(b.textContent,x),
  chat:(b,x)=>verChat(x),
  pausa:async(b,x)=>{const h=b.dataset.h==='1';if(await hacer(b,()=>datos.pausarChat(x,h),h?'Bot en pausa para esta persona':'El bot vuelve a contestarle'))verChat(x)},
nuevo:()=>editor(),editar:(b,x)=>editor(by(x)),publicar:(b,x)=>publicar(by(x)),interesado,persona:nuevaPersona,clave:miClave,
  cat:(b,x)=>{F.cat=F.cat===x?'':x;draw()},
  todo:()=>{F.cat=F.est=F.q='';$('#q').value='';draw()},
  iniciales:b=>hacer(b,()=>datos.cargarIniciales(INICIALES),'Se cargaron los seis Fiat. Falta el precio de lista y el costo.'),
  borrar:async(b,x)=>{if(confirma(b,'¿Eliminar? Tocá de nuevo')&&await hacer(b,()=>datos.borrarVehiculo(x),'Vehículo eliminado'))cierra()},
  llamado:(b,x)=>{const l=S.interesados.find(l=>l.id===x);hacer(b,()=>datos.cambiarInteresado(x,{llamado:!l.llamado}))},
  borraint:(b,x)=>confirma(b,'¿Borrar?')&&hacer(b,()=>datos.borrarInteresado(x),'Interesado borrado'),
  anular:(b,x)=>confirma(b,'¿Anular?')&&hacer(b,()=>datos.anularVenta(S.ventas.find(s=>s.id===x)),'Venta anulada. El vehículo volvió al stock.'),
  zsel:(b,x)=>{Z.sel=new Set(x?stock().filter(v=>v.cat===x).map(v=>v.id):[]);zDraw()},
  zok:async b=>{const c=cambiosZ(),viejas=c.filter(({v,datos:d})=>conMarca(v,d).viejo).length;if(await hacer(b,()=>datos.cambiarVarios(c.map(({v,datos:d})=>({id:v.id,datos:conMarca(v,d)}))),`${c.length} ${c.length===1?'vehículo actualizado':'vehículos actualizados'}.${viejas?(viejas===1?' Quedó 1 publicación':` Quedaron ${viejas} publicaciones`)+' con el precio viejo.':''}`)){Z.val='';Z.sel=new Set;draw()}},
  uact:(b,x)=>{const u=S.usuarios.find(u=>u.id===x);hacer(b,()=>datos.cambiarUsuario(x,{activo:!u.activo}),u.activo?`${u.nombre} ya no puede entrar`:`${u.nombre} puede entrar de nuevo`)},
  copiar:()=>navigator.clipboard?.writeText($('#txt').value).then(()=>toast('Texto copiado'),()=>{$('#txt').select();toast('Seleccionado: copialo con Ctrl + C')}),
  bajar:()=>$('#ov canvas').toBlob(o=>{if(!o)return toast('No pude generar la placa');const a=document.createElement('a');a.href=URL.createObjectURL(o);a.download=`Placa ${nom(tmp)}.jpg`.replace(/[^\p{L}\d ._-]/gu,'');a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)},'image/jpeg',.93),
  lista:async(b,x)=>{const v=by(x),t=$('#txt').value,d={pub:b.dataset.p,viejo:false,desc:t===desc(tmp)?'':t};if(D())for(const k of['ent','c18','c36'])if(tmp[k]!==v[k])d[k]=tmp[k];if(await hacer(b,()=>datos.cambiarVehiculo(x,d),d.pub==='Publicado'?'Marcada como publicada':'Publicación preparada'))cierra()}
};
document.addEventListener('click',e=>{if(e.target.id==='ov')return cierra();const b=e.target.closest('[data-a]');if(b)A[b.dataset.a]?.(b,b.dataset.v)});
document.addEventListener('input',e=>{const t=e.target,k=t.dataset.t,z=t.dataset.z;
  if('m' in t.dataset){const n=t.value.replace(/\D/g,'');t.value=n?mil(n):''}
  if(k){tmp[k]=num(t.value);placa($('#ov canvas'),tmp);$('#txt').value=desc(tmp)}
  if(z){Z[z]=t.value;zDraw()}});
document.addEventListener('change',async e=>{const t=e.target,c=t.dataset.c,x=t.dataset.v;
  if(c==='est'){F.est=t.value;t.blur();draw()}
  if(c==='estado'){if(t.value==='Vendido'){elegido=x;t.blur();location.hash='venta';return}const v=t.value;t.blur();if(!await hacer(null,()=>datos.cambiarVehiculo(x,{estado:v}),'Estado actualizado'))draw()}
  if(c==='zc'){t.checked?Z.sel.add(x):Z.sel.delete(x);zDraw()}
  if(c==='asig'){const v=t.value;t.blur();if(!await hacer(null,()=>datos.asignarInteresado(x,v),v?`Asignado a ${persona(v)}`:'Quedó sin asignar'))draw()}
  if(c==='urol'){const v=t.value;t.blur();if(!await hacer(null,()=>datos.cambiarUsuario(x,{rol:v}),'Rol actualizado'))draw()}
  if(c==='costo'){pendiente=true;hacer(null,()=>datos.guardarCosto(x,num(t.value)),'Costo guardado')}
  if(t.id==='vv')vDraw(true);
  if(t.id==='foto'&&t.files[0]){try{nueva=await achicar(t.files[0]);if($('#fp'))$('#fp').innerHTML=`<span class="pic big"><img src="${nueva.grande}" alt="Foto elegida"></span>`}catch(er){nueva=null;t.value='';toast(queError(er),6000)}}});
document.addEventListener('submit',async e=>{e.preventDefault();const f=e.target,b=f.querySelector('.pri'),d=Object.fromEntries(new FormData(f));
  if(f.id==='fl')return ingresar();
  if(f.id==='fe'){const v=by(f.dataset.v),c=num(d.costo);delete d.costo;for(const k of['anio','km','ent','c18','c36','precio'])d[k]=num(d[k]);for(const k of['marca','modelo','version','color'])d[k]=d[k].trim();
    const x=v?conMarca(v,d):{...d,pub:'Sin publicar',viejo:false,desc:''};
    if(await hacer(b,()=>datos.guardarVehiculo(v?.id,x,c,nueva),'Vehículo guardado')){cierra();if(ruta()!=='inventario'&&!v)location.hash='inventario'}}
  if(f.id==='fp2'){const t=d.t.trim();if(t){f.reset();pEnvia(t)}return}
  if(f.id==='fb'){d.activo=f.activo.checked;d.puntos={};for(const q of PREGUNTAS){d.puntos[q.k]=Math.max(0,+d['p_'+q.k]||0);delete d['p_'+q.k]}if(!Object.values(d.puntos).some(Boolean))return toast('Al menos una pregunta tiene que sumar puntos.',6000);for(const k in d)if(typeof d[k]==='string')d[k]=d[k].trim();await hacer(b,()=>datos.guardarBot(d),'Cambios guardados');return}
  if(f.id==='fi'){const r=[...f.querySelectorAll('[name=r]:checked')].map(x=>x.value);delete d.r;if(await hacer(b,()=>datos.agregarInteresado({...d,nombre:d.nombre.trim(),respuestas:r,llamado:false,vendedor:D()?'':S.yo.uid}),'Interesado guardado'))cierra()}
  if(f.id==='fu'){d.usuario=d.usuario.trim().toLowerCase();if(!/^[a-z0-9._-]+(@[a-z0-9.-]+\.[a-z]{2,})?$/.test(d.usuario))return toast('El usuario solo puede tener letras sin acento, números, puntos y guiones.',6000);if(await hacer(b,()=>datos.crearUsuario({...d,nombre:d.nombre.trim()}),`${d.nombre.trim()} ya puede entrar`))cierra()}
  if(f.id==='fk'){if(d.nueva!==d.otra)return toast('Las dos contraseñas nuevas no coinciden.',6000);if(await hacer(b,()=>datos.cambiarClave(d.actual,d.nueva),'Contraseña cambiada'))cierra()}
  if(f.id==='fv'){const v=by(d.vehiculo);if(!v)return toast('Ese vehículo ya no está en stock.',6000);if(!num(d.precio))return toast('Falta el precio de venta.',6000);
    if(await hacer(b,()=>datos.registrarVenta({...d,cliente:d.cliente.trim(),precio:num(d.precio),auto:nom(v)+(v.km?` ${v.anio||''}`:''),vendedorNombre:persona(d.vendedor)}),'Venta registrada')){elegido='';location.hash='ventas'}}});
$('#q').addEventListener('input',e=>{F.q=e.target.value.trim();F.cat=F.est='';if(ruta()!=='inventario')location.hash='inventario';else draw()});
$('#menu').onclick=()=>$('#side').classList.add('open');$('#scrim').onclick=()=>$('#side').classList.remove('open');
addEventListener('keydown',e=>{if(e.key==='Escape'){$('#side').classList.remove('open');if(!$('#ov').hidden)cierra()}});
addEventListener('hashchange',()=>draw(1));

/* ================= Ingreso ================= */
const ojo=v=>{$('#cl').type=v?'text':'password';$('#ver').setAttribute('aria-pressed',v)};$('#ver').onclick=()=>ojo($('#cl').type==='password');
const guarda=x=>{try{if(x===undefined)return localStorage.getItem('figo-usuario')||'';x?localStorage.setItem('figo-usuario',x):localStorage.removeItem('figo-usuario')}catch{return''}},recu=()=>{$('#us').value=guarda();$('#rec').checked=!!$('#us').value};recu();
const mal=t=>{$('#mal').textContent=t||'';$('#mal').hidden=!t};
const boton=(t,no)=>{$('#ent').textContent=t;$('#ent').disabled=no};
async function ingresar(){mal();boton('INGRESANDO…',true);const u=$('#us').value.trim();
  try{await datos.entrar(u,$('#cl').value);guarda($('#rec').checked?u:'');$('#cl').value='';ojo(false)}
  catch(e){console.error(e);mal(queError(e).replace(' y no se guardó',''));boton('INGRESAR',false);$('#cl').select()}}
function limpiar(){cortar?.();cortarPerfil?.();cortar=cortarPerfil=null;S=VACIO();Z.sel=new Set;Z.val='';F.cat=F.est=F.q=elegido='';$('#q').value='';cierra()}
$('#salir').onclick=()=>datos.salir();
async function sinAcceso(t){await datos.salir();mal(t)}
const falla=(e,n)=>{console.error(n,e);if(S.yo)toast(e.code==='permission-denied'?'Falta publicar en Firebase la última versión de las reglas.':queError(e),8000)};
datos.alCambiarSesion(uid=>{limpiar();draw();
  if(!uid){recu();boton('INGRESAR',false);return}
  boton('INGRESANDO…',true);
  cortarPerfil=datos.escucharPerfil(uid,p=>{
    if(!p)return sinAcceso('Tu usuario todavía no tiene acceso al sistema. Pedíselo al dueño.');
    if(p.rol==='bot')return sinAcceso('Ese usuario es del bot y no puede entrar al sistema.');
    if(!p.activo)return sinAcceso('Tu usuario ya no tiene acceso. Consultá con el dueño.');
    const nuevo=!S.yo||S.yo.rol!==p.rol;S.yo=p;
    if(nuevo){cortar?.();S={...VACIO(),yo:p};cortar=datos.escuchar(p,(n,filas)=>{S[n]=filas;S.listo.add(n);refresca()},falla);if(!location.hash)location.hash='resumen';draw(1)}else refresca();
  },e=>sinAcceso(e.code==='permission-denied'?'Falta publicar las reglas de Firestore, o tu usuario no tiene permiso.':queError(e)))});
