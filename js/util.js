// Funciones chicas que usan todas las pantallas.
export const $=s=>document.querySelector(s);
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
export const num=x=>+String(x??'').replace(/\D/g,'')||0;
export const mil=n=>(+n||0).toLocaleString('es-AR');
export const $$=n=>'$ '+Math.round(+n||0).toLocaleString('es-AR');
export const sum=(a,f)=>a.reduce((x,y)=>x+f(y),0);
export const nom=v=>`${v.marca||''} ${v.modelo||''} ${v.version||''}`.replace(/\s+/g,' ').trim();
export const hoy=()=>{const d=new Date;return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
export const fecha=f=>String(f||'').split('-').reverse().join('/');
export const CAR='<svg viewBox="0 0 64 32" aria-hidden="true"><path d="M4 23v-6l9-3 8-8h20l9 9 9 2v6h-6M44 23H21M11 23H4"/><circle cx="16" cy="23" r="5"/><circle cx="49" cy="23" r="5"/></svg>';
export const IC={bot:'M5 8h14v11H5zM12 8V4M9 13h.01M15 13h.01M9 16h6M2 12v3M22 12v3',precios:'M4 4h8l8 8-8 8-8-8zM8 8h.01',usuarios:'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM9 12l2 2 4-4',resumen:'M4 13h6V4H4zM14 20h6v-9h-6zM14 4v4h6V4zM4 20h6v-3H4z',venta:'M3 5h18v14H3zM3 10h18M7 15h3',inventario:'M3 16v-4l3-1 3-5h7l3 5 2 1v4h-2M15 16H9M5 16H3M7 14a2 2 0 1 0 0 4 2 2 0 0 0 0-4M17 14a2 2 0 1 0 0 4 2 2 0 0 0 0-4',ventas:'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',interesados:'M4 5h16v11H9l-5 4zM8 9h8M8 12h5',clientes:'M9 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8M2 21a7 7 0 0 1 14 0M16 4a4 4 0 0 1 0 8M22 21a7 7 0 0 0-4-6',costos:'M4 20V10M10 20V4M16 20v-7M22 20H2',publicaciones:'M4 10v4h4l8 5V5l-8 5zM20 9v6'};
