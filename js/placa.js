// Generador de placas: dibuja la publicación con los datos y la foto del vehículo.
import { leerFoto } from './datos.js';
import { nom, $$ } from './util.js';

const IM={},im=s=>IM[s]??=new Promise(ok=>{const i=new Image;i.onload=()=>ok(i);i.onerror=()=>ok(null);i.src=s});
const FT=Promise.all([700,800].map(w=>document.fonts.load(`${w} 40px Montserrat`))).catch(()=>0);

// Foto grande: la cargada por el usuario (en Firestore) o la que viene con la app.
const FG={};
export const grande=v=>v.foto?FG[v.id+v.foto]??=leerFoto(v.id).catch(()=>{delete FG[v.id+v.foto];return v.mini}):Promise.resolve(v.corte||v.img||null);

export async function placa(c,v){const base=v.foto?null:v.base,tk=c._t=(c._t||0)+1,[b,l,a]=await Promise.all([im(base||'img/fondo.jpg'),im('img/logo.png'),base?null:grande(v).then(f=>f?im(f):null),FT]);if(c._t!==tk)return;
const g=c.getContext('2d'),W=c.width/1080,F=(w,s)=>g.font=`${w} ${s}px Montserrat,sans-serif`,fit=(x,w,s,m)=>{F(w,s);while(g.measureText(x).width>m&&s>18)F(w,--s)};g.setTransform(W,0,0,W,0,0);g.textBaseline='middle';
if(b)g.drawImage(b,0,0,1080,1350);if(a){const k=Math.min(940/a.width,560/a.height),w=a.width*k,h=a.height*k;g.drawImage(a,540-w/2,1215-h,w,h)}else if(!base){g.textAlign='center';F(700,44);g.fillStyle='#fff';g.fillText('Falta cargar la foto',540,960)}
let q=g.createLinearGradient(0,0,860,0);q.addColorStop(0,'#A3A3A8');q.addColorStop(.35,'#5B4A4C');q.addColorStop(1,'#6E1014');g.fillStyle=q;g.beginPath();g.roundRect(-60,256,926,118,59);g.fill();
g.textAlign='center';g.fillStyle='#fff';const tt=(nom(v)+(v.km?' '+v.anio:'')).toUpperCase();fit(tt,800,50,760);g.fillText(tt,425,317);
g.fillStyle='#8E0B12';g.strokeStyle='#fff';g.lineWidth=7;g.lineJoin='round';g.beginPath();g.moveTo(56,380);g.lineTo(494,380);g.arcTo(526,380,526,412,32);g.lineTo(526,648);g.arcTo(526,680,480,680,30);g.lineTo(503,752);g.lineTo(372,680);g.lineTo(56,680);g.arcTo(24,680,24,648,32);g.lineTo(24,412);g.arcTo(24,380,56,380,32);g.closePath();g.fill();g.stroke();
g.fillStyle='#fff';F(700,34);g.fillText('ENTREGA',275,424);fit($$(v.ent),800,68,460);g.fillText($$(v.ent),275,486);F(700,30);g.fillText('Y CUOTAS',275,548);fit('36 de $ 1.000.000',800,38,440);g.fillText('18 de '+$$(v.c18),275,594);g.fillText('36 de '+$$(v.c36),275,642);
g.save();g.beginPath();g.arc(178,130,113,0,7);g.fillStyle='#fff';g.fill();g.clip();if(l)g.drawImage(l,70,22,216,216);g.restore();
q=g.createLinearGradient(36,0,1040,0);q.addColorStop(0,'#5E0E12');q.addColorStop(.6,'#7F1318');q.addColorStop(1,'#8A8A90');g.fillStyle=q;g.beginPath();g.roundRect(32,1218,1012,112,56);g.fill();g.fillStyle='#fff';F(700,36);g.textAlign='left';g.fillText('WhatsApp 362 4225655',84,1275);g.textAlign='right';F(700,32);g.fillText('Av. Hernandarias 963',992,1275)}
