// Taller Pro · funciones comunes (Vibras Positivas HM)
'use strict';
const REPO_RAW = 'https://raw.githubusercontent.com/haroldco45/taller-pro/main/';
const TZ = 'America/Bogota';

/* ---------- Idioma (español / inglés) ---------- */
const EN = {
  'Agendar cita': 'Book a visit', 'Consultar mi vehículo': 'Track my vehicle', 'Servicios': 'Services', 'Cómo funciona': 'How it works',
  'Contacto': 'Contact', 'Acceso del taller': 'Workshop login', 'Escribir por WhatsApp': 'Chat on WhatsApp', 'Desde': 'From',
  'Recibimos tu vehículo': 'We receive your vehicle', 'Te enviamos fotos del ingreso y el inventario firmado.': 'You get photos of the check-in and a signed inventory.',
  'Diagnóstico y cotización': 'Diagnosis and quote', 'Apruebas la cotización desde tu celular, sin llamadas.': 'Approve the quote from your phone, no calls needed.',
  'Reparación en vivo': 'Live repair status', 'Sigues el estado de tu vehículo en tiempo real con tu enlace.': 'Follow your vehicle status in real time with your link.',
  'Entrega con garantía': 'Delivery with warranty', 'Recibes el detalle de todo lo hecho y te avisamos el próximo mantenimiento.': 'You get the full detail of the work and a reminder for your next service.',
  'Placa': 'Plate', 'Número de orden': 'Order number', 'Últimos 4 dígitos de tu celular': 'Last 4 digits of your phone', 'Consultar': 'Track',
  'Nombre completo': 'Full name', 'Celular': 'Mobile', 'Servicio': 'Service', 'Fecha': 'Date', 'Hora': 'Time', 'Nota (opcional)': 'Note (optional)',
  'Solicitar cita': 'Request visit', 'No encontramos esa orden. Revisa la placa, el número y los 4 dígitos.': 'We could not find that order. Check plate, number and the 4 digits.',
  'Cita solicitada. Te confirmamos por WhatsApp.': 'Visit requested. We will confirm on WhatsApp.', 'Horario': 'Opening hours', 'Dirección': 'Address',
  'Fotos': 'Photos', 'Créditos de las fotos': 'Photo credits', 'Hecho por Vibras Positivas HM': 'Made by Vibras Positivas HM',
  'Tu vehículo, en vivo': 'Your vehicle, live', 'Escribe los datos que te dimos al recibir tu vehículo.': 'Enter the details we gave you when we received your vehicle.',
  'Pide tu turno y te esperamos con todo listo.': 'Request a slot and we will be ready for you.', 'Mecánica de confianza': 'Trusted mechanics',
  // Estados
  'Recibido': 'Received', 'Diagnóstico': 'Diagnosis', 'Cotizado': 'Quoted', 'Aprobado': 'Approved', 'En reparación': 'In repair',
  'Esperando repuestos': 'Waiting for parts', 'Listo para entregar': 'Ready for pickup', 'Entregado': 'Delivered', 'Anulado': 'Cancelled',
  // Portal de la orden
  'Estado de tu vehículo': 'Your vehicle status', 'Orden': 'Order', 'Vehículo': 'Vehicle', 'Kilometraje': 'Mileage', 'Combustible': 'Fuel',
  'Motivo de ingreso': 'Reason for visit', 'Recomendaciones': 'Recommendations', 'Trabajos y repuestos': 'Work and parts',
  'Mano de obra': 'Labor', 'Repuestos': 'Parts', 'Descuento': 'Discount', 'IVA': 'VAT', 'Total': 'Total', 'Abonado': 'Paid', 'Saldo': 'Balance',
  'Aprobar cotización': 'Approve quote', 'No aprobar': 'Decline', 'Tu cotización está lista. ¿La apruebas?': 'Your quote is ready. Do you approve it?',
  'Cotización aprobada. Gracias, ya seguimos con el trabajo.': 'Quote approved. Thank you, we will continue the work.',
  'Le avisamos al taller que no aprobaste la cotización.': 'We told the workshop you did not approve the quote.',
  'Fotos del ingreso': 'Check-in photos', 'Inventario de ingreso': 'Check-in inventory', 'Historial': 'History', 'Próximo mantenimiento': 'Next service',
  'Garantía': 'Warranty', 'días': 'days', 'Imprimir': 'Print', 'Entrega estimada': 'Estimated delivery', 'Pagos': 'Payments', 'Mecánico': 'Mechanic',
  'Cargando…': 'Loading…', 'Enlace no válido o vencido.': 'Invalid or expired link.', 'Motivo (opcional)': 'Reason (optional)',
  'Escribir al taller': 'Message the workshop', 'Firmado por el cliente': 'Signed by the customer', 'Diagnóstico del técnico': 'Technician diagnosis',
  // Inventario
  'Llanta de repuesto': 'Spare tire', 'Gato': 'Jack', 'Herramienta': 'Tools', 'Radio': 'Radio', 'Documentos': 'Documents', 'Tapetes': 'Floor mats',
  'Copas': 'Hubcaps', 'Antena': 'Antenna', 'Extintor': 'Extinguisher', 'Botiquín': 'First aid kit', 'Casco': 'Helmet', 'Espejos': 'Mirrors',
  // Panel
  'Tablero': 'Dashboard', 'Órdenes': 'Orders', 'Vehículos': 'Vehicles', 'Citas': 'Appointments', 'Inventario': 'Inventory', 'Recordatorios': 'Reminders',
  'Reportes': 'Reports', 'Ajustes': 'Settings', 'Salir': 'Log out', 'Nueva orden': 'New order', 'Entrar': 'Log in', 'Clave del taller': 'Workshop password',
  'Crea la clave del taller (mínimo 4 caracteres)': 'Create the workshop password (at least 4 characters)', 'Clave incorrecta': 'Wrong password',
  'En el taller': 'In the shop', 'Cobrado hoy': 'Collected today', 'Por cobrar': 'Receivable', 'Ingresaron hoy': 'Checked in today', 'Entregados hoy': 'Delivered today',
  'Repuestos bajos': 'Low stock', 'Citas de hoy y mañana': 'Appointments today and tomorrow', 'Mantenimientos por avisar': 'Services to remind',
  'Guardar': 'Save', 'Cancelar': 'Cancel', 'Cerrar': 'Close', 'Buscar': 'Search', 'Agregar': 'Add', 'Borrar': 'Delete', 'Editar': 'Edit',
  'Cliente': 'Customer', 'Documento': 'ID number', 'Correo': 'Email', 'Marca': 'Make', 'Modelo': 'Model', 'Año': 'Year', 'Color': 'Color', 'Tipo': 'Type',
  'Carro': 'Car', 'Moto': 'Motorcycle', 'Camioneta': 'Pickup / SUV', 'Camión': 'Truck', 'Otro': 'Other', 'VIN / chasis': 'VIN / chassis',
  'Ingreso': 'Check-in', 'Trabajo': 'Work', 'Cobro': 'Billing', 'Observaciones del ingreso (golpes, rayones)': 'Check-in notes (dents, scratches)',
  'Agregar foto': 'Add photo', 'Firma del cliente': 'Customer signature', 'Limpiar': 'Clear', 'Diagnóstico del técnico ': 'Technician diagnosis',
  'Nota interna (no la ve el cliente)': 'Internal note (hidden from customer)', 'Mecánico responsable': 'Lead mechanic', 'Entrega prometida': 'Promised delivery',
  'Servicio del catálogo': 'Catalog service', 'Repuesto del inventario': 'Part from inventory', 'Línea libre': 'Free line', 'Escanear código': 'Scan barcode',
  'Descripción': 'Description', 'Cant.': 'Qty', 'Precio': 'Price', 'Costo': 'Cost', 'Subtotal': 'Subtotal', 'Registrar pago': 'Record payment',
  'Valor': 'Amount', 'Medio': 'Method', 'Efectivo': 'Cash', 'Transferencia': 'Bank transfer', 'Tarjeta': 'Card', 'Estado': 'Status',
  'Enviar por WhatsApp': 'Send on WhatsApp', 'Enlace del cliente': 'Customer link', 'Copiar enlace': 'Copy link', 'Enlace copiado': 'Link copied',
  'Pedir aprobación': 'Ask for approval', 'Anular orden': 'Void order', 'Guardado': 'Saved', 'Hoja de vida': 'Vehicle record',
  'Sin datos todavía': 'No data yet', 'Cargar datos de demostración': 'Load demo data', 'Hoy': 'Today', 'Mañana': 'Tomorrow',
  'Desde ': 'From ', 'Hasta': 'To', 'Ver': 'View', 'Stock': 'Stock', 'Mínimo': 'Minimum', 'Código': 'Code', 'Ubicación': 'Location',
  'Nuevo repuesto': 'New part', 'Entrada de mercancía': 'Stock in', 'Ajuste por conteo': 'Count adjustment', 'Movimientos': 'Movements',
  'Nueva cita': 'New appointment', 'Confirmada': 'Confirmed', 'Solicitada': 'Requested', 'Cumplida': 'Done', 'Cancelada': 'Cancelled', 'No vino': 'No-show',
  'Crear orden': 'Create order', 'Avisar por WhatsApp': 'Remind on WhatsApp', 'Marcar avisado': 'Mark as reminded',
  'Liquidación de mecánicos': 'Mechanic payroll', 'Comisión': 'Commission', 'A pagar': 'To pay', 'Facturado': 'Billed', 'Cobrado': 'Collected',
  'Utilidad en repuestos': 'Parts profit', 'Días promedio en taller': 'Average days in shop', 'Servicios más vendidos': 'Top services',
  'Repuestos más vendidos': 'Top parts', 'Marcas atendidas': 'Makes served', 'Cobros por día': 'Collections per day', 'Medios de pago': 'Payment methods',
  'Datos del taller': 'Workshop details', 'Mecánicos': 'Mechanics', 'Catálogo de servicios': 'Service catalog', 'Seguridad y copias': 'Security and backups',
  'Descargar copia': 'Download backup', 'Restaurar copia': 'Restore backup', 'Cambiar clave': 'Change password', 'Nombre': 'Name', 'Eslogan': 'Tagline',
  'NIT': 'Tax ID', 'Teléfono': 'Phone', 'Ciudad': 'City', 'Prefijo de órdenes': 'Order prefix', 'IVA %': 'VAT %', 'Días de garantía': 'Warranty days',
  'Mostrar precios en la página pública': 'Show prices on the public page', 'Condiciones impresas en la orden': 'Terms printed on the order',
  'Activo': 'Active', 'Nombre en inglés': 'English name', 'Imprimir orden': 'Print order', 'Página pública': 'Public page',
  'Órdenes activas': 'Active orders', 'Todas': 'All', 'Activas': 'Active', 'No hay registros.': 'No records.', 'Avisar': 'Notify',
  'Cámara no disponible en este navegador. Escribe el código o usa un lector USB.': 'Camera scanning is not available in this browser. Type the code or use a USB reader.',
  'Apunta al código de barras': 'Point at the barcode', 'Código no encontrado en inventario': 'Code not found in inventory',
  'Recibido por': 'Received by', 'Firma': 'Signature', 'Condiciones': 'Terms', 'Total a pagar': 'Total due', 'Vista previa': 'Preview',
  'Próx. mantenimiento (fecha)': 'Next service (date)', 'Próx. mantenimiento (km)': 'Next service (km)', 'Qué toca hacer': 'What is due',
  'Borrar todos los datos': 'Delete all data', 'Incluir fotos': 'Include photos', 'Período': 'Period', 'Este mes': 'This month', 'Mes pasado': 'Last month',
  'Últimos 7 días': 'Last 7 days', 'Órdenes cerradas': 'Closed orders', 'Órdenes recibidas': 'Orders received', 'Pendiente de aprobación': 'Waiting for approval',
  'Aprobada por el cliente': 'Approved by customer', 'No aprobada por el cliente': 'Declined by customer', 'Agregar al trabajo': 'Add to work',
  'Mover a': 'Move to', 'Visitas': 'Visits', 'Última visita': 'Last visit', 'Propietario': 'Owner', 'Notas del vehículo': 'Vehicle notes',
  'sin stock': 'out of stock', 'Detalle': 'Detail', 'Abono': 'Down payment', 'Guardar orden': 'Save order', 'Abrir': 'Open',
};
let LANG = (() => { try { return localStorage.getItem('tp-lang') || 'es'; } catch { return 'es'; } })();
if (LANG !== 'en') LANG = 'es';
function t(s) { return LANG === 'en' ? (EN[s] || s) : s; }
function traducirDom(raiz = document) {
  raiz.querySelectorAll('[data-t]').forEach((el) => {
    if (!el.dataset.es) el.dataset.es = el.textContent.trim();
    el.textContent = t(el.dataset.es);
  });
  raiz.querySelectorAll('[data-tp]').forEach((el) => {
    if (!el.dataset.esp) el.dataset.esp = el.getAttribute('placeholder') || '';
    el.setAttribute('placeholder', t(el.dataset.esp));
  });
  document.documentElement.lang = LANG;
  document.querySelectorAll('.btn-idioma').forEach((b) => (b.textContent = LANG === 'es' ? 'English' : 'Español'));
}
function cambiarIdioma() {
  LANG = LANG === 'es' ? 'en' : 'es';
  try { localStorage.setItem('tp-lang', LANG); } catch {}
  traducirDom();
  document.dispatchEvent(new Event('idioma'));
}

/* ---------- Estados ---------- */
const ESTADOS = [
  ['recibido', 'Recibido', '#7c8aa5'], ['diagnostico', 'Diagnóstico', '#5aa9e6'], ['cotizado', 'Cotizado', '#b18cf2'],
  ['aprobado', 'Aprobado', '#3cc6b8'], ['reparacion', 'En reparación', '#ff8a2a'], ['repuestos', 'Esperando repuestos', '#f2c14e'],
  ['listo', 'Listo para entregar', '#4cd07d'], ['entregado', 'Entregado', '#2e8b57'], ['anulado', 'Anulado', '#d64545'],
];
const estadoInfo = (e) => { const x = ESTADOS.find((s) => s[0] === e) || ESTADOS[0]; return { id: x[0], nombre: t(x[1]), color: x[2], paso: ESTADOS.findIndex((s) => s[0] === e) }; };
const TIPOS = { carro: 'Carro', moto: 'Moto', camioneta: 'Camioneta', camion: 'Camión', otro: 'Otro' };
const INVENTARIO = [['llantaRepuesto', 'Llanta de repuesto'], ['gato', 'Gato'], ['herramienta', 'Herramienta'], ['radio', 'Radio'], ['documentos', 'Documentos'], ['tapetes', 'Tapetes'], ['copas', 'Copas'], ['antena', 'Antena'], ['extintor', 'Extintor'], ['botiquin', 'Botiquín'], ['casco', 'Casco'], ['espejos', 'Espejos']];
const MEDIOS = { efectivo: 'Efectivo', transferencia: 'Transferencia', nequi: 'Nequi', daviplata: 'Daviplata', tarjeta: 'Tarjeta', otro: 'Otro' };

/* ---------- Formatos (hora real de Colombia) ---------- */
const plata = (n) => '$' + Math.round(Number(n) || 0).toLocaleString('es-CO');
const loc = () => (LANG === 'en' ? 'en-US' : 'es-CO');
function fechaLarga(f) { if (!f) return ''; const d = f.length === 10 ? new Date(f + 'T12:00:00-05:00') : new Date(f); return d.toLocaleDateString(loc(), { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }); }
function fechaCorta(f) { if (!f) return ''; const d = f.length === 10 ? new Date(f + 'T12:00:00-05:00') : new Date(f); return d.toLocaleDateString(loc(), { timeZone: TZ, day: 'numeric', month: 'short' }); }
function fechaHora(iso) { if (!iso) return ''; return new Date(iso).toLocaleString(loc(), { timeZone: TZ, day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }); }
function hoyCol() { return new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10); }
function sumarDias(f, n) { const d = new Date(f + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* ---------- Fotos reales: desde GitHub (robot) con respaldo a la copia local ---------- */
function fotoUrl(clave) { return REPO_RAW + 'img/' + clave + '.jpg'; }
function ponerFotos(raiz = document) {
  raiz.querySelectorAll('img[data-foto]').forEach((img) => {
    if (img.dataset.listo) return; img.dataset.listo = 1;
    const local = 'img/' + img.dataset.foto + '.jpg';
    img.onerror = () => { if (img.src.indexOf(REPO_RAW) === 0) img.src = local; else img.classList.add('sin-foto'); };
    img.src = fotoUrl(img.dataset.foto);
  });
  raiz.querySelectorAll('[data-fondo]').forEach((el) => {
    if (el.dataset.listo) return; el.dataset.listo = 1;
    const clave = el.dataset.fondo, prueba = new Image();
    prueba.onload = () => (el.style.backgroundImage = `url("${prueba.src}")`);
    prueba.onerror = () => { if (prueba.src.indexOf(REPO_RAW) === 0) prueba.src = 'img/' + clave + '.jpg'; };
    prueba.src = fotoUrl(clave);
  });
}

/* ---------- API ---------- */
async function api(ruta, opciones = {}) {
  const o = { method: opciones.body ? 'POST' : 'GET', headers: { 'content-type': 'application/json' } };
  if (opciones.clave) o.headers['x-clave'] = opciones.clave;
  if (opciones.body) o.body = JSON.stringify(opciones.body);
  const r = await fetch('/api/' + ruta, o);
  const d = await r.json().catch(() => ({ error: 'respuesta_invalida' }));
  if (!r.ok) { const e = new Error(d.error || 'error'); e.status = r.status; throw e; }
  return d;
}

/* ---------- WhatsApp ---------- */
function linkWa(cel, texto) {
  let n = String(cel || '').replace(/\D/g, '');
  if (n.length === 10) n = '57' + n;
  return 'https://wa.me/' + n + '?text=' + encodeURIComponent(texto);
}

/* ---------- Avisos ---------- */
function aviso(msg, tipo = 'ok') {
  let c = $('#avisos');
  if (!c) { c = document.createElement('div'); c.id = 'avisos'; document.body.appendChild(c); }
  const d = document.createElement('div');
  d.className = 'aviso ' + tipo; d.textContent = msg; c.appendChild(d);
  setTimeout(() => d.classList.add('fuera'), 3200); setTimeout(() => d.remove(), 3800);
}

/* ---------- Reloj de Colombia ---------- */
function relojColombia(el) {
  const pinta = () => { el.textContent = new Date().toLocaleString(loc(), { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }); };
  pinta(); setInterval(pinta, 30000);
}

if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
