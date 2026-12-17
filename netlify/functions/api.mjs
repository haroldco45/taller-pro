// API de Taller Pro — Netlify Functions + Netlify Blobs
// Vibras Positivas HM · Caucasia, Antioquia
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

export const config = { path: '/api/*' };

/* ================= Almacenamiento ================= */
// El store se abre en cada petición (el token de Blobs vence).
async function abrirStore() {
  if (process.env.LOCAL_BLOBS) return storeLocal(process.env.LOCAL_BLOBS);
  const { getStore } = await import('@netlify/blobs');
  return getStore({ name: 'taller-pro', consistency: 'strong' });
}
function storeLocal(dir) {
  const f = (k) => path.join(dir, encodeURIComponent(k) + '.json');
  return {
    async get(k) { try { return JSON.parse(await fs.readFile(f(k), 'utf8')); } catch { return null; } },
    async setJSON(k, v) { await fs.mkdir(dir, { recursive: true }); await fs.writeFile(f(k), JSON.stringify(v)); },
    async delete(k) { try { await fs.unlink(f(k)); } catch {} },
    async list({ prefix = '' } = {}) {
      await fs.mkdir(dir, { recursive: true });
      const blobs = (await fs.readdir(dir)).map((n) => decodeURIComponent(n.replace(/\.json$/, '')))
        .filter((k) => k.startsWith(prefix)).map((key) => ({ key }));
      return { blobs };
    },
  };
}
const leer = (s, k) => s.get(k, { type: 'json' });
async function leerTodos(s, prefix) {
  const { blobs } = await s.list({ prefix });
  return (await Promise.all(blobs.map((b) => leer(s, b.key)))).filter(Boolean);
}

/* ================= Hora de Colombia (UTC-5, sin horario de verano) ================= */
function ahoraCol() {
  const d = new Date(Date.now() - 5 * 3600e3);
  return { fecha: d.toISOString().slice(0, 10), hora: d.toISOString().slice(11, 16), iso: new Date().toISOString() };
}
const fechaCol = (iso) => new Date(new Date(iso).getTime() - 5 * 3600e3).toISOString().slice(0, 10);
const sumarDias = (f, n) => { const d = new Date(f + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const fechaOk = (f) => /^\d{4}-\d{2}-\d{2}$/.test(f || '');
const limpiarCel = (c) => String(c || '').replace(/\D/g, '').slice(-10);
const limpiarPlaca = (p) => String(p || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
const txt = (v, n = 200) => String(v ?? '').trim().slice(0, n);
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const nuevoId = () => Date.now().toString(36) + crypto.randomBytes(3).toString('hex');

/* ================= Configuración ================= */
const ESTADOS = ['recibido', 'diagnostico', 'cotizado', 'aprobado', 'reparacion', 'repuestos', 'listo', 'entregado', 'anulado'];
const CONFIG_BASE = {
  nombre: 'Taller Pro',
  eslogan: 'Tu vehículo en buenas manos',
  nit: '',
  whatsapp: '',
  telefono: '',
  email: '',
  direccion: '',
  ciudad: 'Caucasia, Antioquia',
  horario: 'Lunes a sábado · 7:30 a. m. a 6:00 p. m.',
  prefijo: 'OT',
  ivaPct: 0,
  garantiaDias: 30,
  mostrarPrecios: true,
  terminos: 'El taller no responde por objetos de valor no declarados en el inventario de ingreso. Vehículos no reclamados 30 días después de avisar que están listos pagarán parqueadero. La garantía cubre la mano de obra del trabajo realizado.',
  mecanicos: [],
  servicios: [
    { id: 'aceite', nombre: 'Cambio de aceite y filtro', nombreEn: 'Oil and filter change', precio: 35000, foto: 'aceite' },
    { id: 'frenos', nombre: 'Mantenimiento de frenos', nombreEn: 'Brake service', precio: 80000, foto: 'frenos' },
    { id: 'escaner', nombre: 'Diagnóstico con escáner', nombreEn: 'Scanner diagnostics', precio: 50000, foto: 'escaner' },
    { id: 'suspension', nombre: 'Suspensión y dirección', nombreEn: 'Suspension and steering', precio: 90000, foto: 'suspension' },
    { id: 'electrico', nombre: 'Sistema eléctrico y batería', nombreEn: 'Electrical system and battery', precio: 45000, foto: 'electrico' },
    { id: 'motor', nombre: 'Reparación de motor', nombreEn: 'Engine repair', precio: 250000, foto: 'motor' },
    { id: 'sincronizacion', nombre: 'Sincronización', nombreEn: 'Engine tune-up', precio: 120000, foto: 'sincronizacion' },
    { id: 'motos', nombre: 'Mantenimiento de motos', nombreEn: 'Motorcycle service', precio: 60000, foto: 'motos' },
  ],
};
async function cargarConfig(s) {
  const c = (await leer(s, 'config')) || {};
  return { ...CONFIG_BASE, ...c, servicios: c.servicios || CONFIG_BASE.servicios, mecanicos: c.mecanicos || [] };
}
function configPublica(c) {
  const { claveHash, claveSal, mecanicos, ...r } = c;
  if (!r.mostrarPrecios) r.servicios = r.servicios.map(({ precio, ...x }) => x);
  return r;
}

/* ================= Seguridad ================= */
const hash = (clave, sal) => crypto.createHash('sha256').update(sal + '|' + clave).digest('hex');
function esMaestra(clave) {
  const m = (process.env.CLAVE_MAESTRA || '').trim();
  if (!m || !clave || m.length < 4) return false;
  return crypto.timingSafeEqual(Buffer.from(hash(clave, 'm')), Buffer.from(hash(m, 'm')));
}
function claveValida(cfg, clave) {
  if (esMaestra(clave)) return true;
  if (!cfg.claveHash || !clave) return false;
  const a = Buffer.from(hash(clave, cfg.claveSal)), b = Buffer.from(cfg.claveHash);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
const tokenOk = (o, t) => {
  if (!o || !o.token || !t) return false;
  const a = Buffer.from(String(t)), b = Buffer.from(o.token);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

/* ================= Cálculos de una orden ================= */
function totales(o) {
  const items = o.items || [];
  const mano = items.filter((i) => i.tipo === 'servicio').reduce((a, i) => a + num(i.cant) * num(i.precio), 0);
  const rep = items.filter((i) => i.tipo !== 'servicio').reduce((a, i) => a + num(i.cant) * num(i.precio), 0);
  const costoRep = items.filter((i) => i.tipo !== 'servicio').reduce((a, i) => a + num(i.cant) * num(i.costo), 0);
  const sub = mano + rep;
  const desc = Math.min(sub, Math.max(0, num(o.descuento)));
  const base = sub - desc;
  const iva = Math.round(base * num(o.ivaPct) / 100);
  const total = base + iva;
  const pagado = (o.pagos || []).reduce((a, p) => a + num(p.valor), 0);
  return { mano, rep, costoRep, sub, desc, base, iva, total, pagado, saldo: total - pagado };
}
function resumenOrden(o) {
  const t = totales(o);
  return {
    id: o.id, numero: o.numero, codigo: o.codigo, estado: o.estado, creado: o.creado, fecha: o.fecha, cerrado: o.cerrado || null,
    entregado: o.entregado || null, placa: o.placa, vehiculo: o.vehiculo, cliente: { nombre: o.cliente?.nombre, celular: o.cliente?.celular },
    motivo: o.motivo, mecanicoId: o.mecanicoId || '', prometido: o.prometido || '', aprobacion: o.aprobacion?.estado || '',
    total: t.total, pagado: t.pagado, saldo: t.saldo, fotos: o.fotos || 0, token: o.token, km: o.km,
  };
}
function ordenPublica(o, cfg) {
  const t = totales(o);
  const mec = cfg.mecanicos.find((m) => m.id === o.mecanicoId);
  return {
    id: o.id, codigo: o.codigo, estado: o.estado, creado: o.creado, fecha: o.fecha, prometido: o.prometido || '', entregado: o.entregado || null,
    placa: o.placa, vehiculo: o.vehiculo, km: o.km, combustible: o.combustible, cliente: { nombre: o.cliente?.nombre },
    motivo: o.motivo, diagnostico: o.diagnostico || '', recomendaciones: o.recomendaciones || '', inventario: o.inventario || {},
    items: (o.items || []).map((i) => ({ tipo: i.tipo, desc: i.desc, cant: i.cant, precio: i.precio })),
    totales: { mano: t.mano, rep: t.rep, desc: t.desc, iva: t.iva, ivaPct: o.ivaPct, total: t.total, pagado: t.pagado, saldo: t.saldo },
    pagos: (o.pagos || []).map((p) => ({ fecha: p.fecha, valor: p.valor, medio: p.medio })),
    historial: (o.historial || []).map((h) => ({ fecha: h.fecha, estado: h.estado, nota: h.publica ? h.nota : '' })),
    aprobacion: o.aprobacion || null, fotos: o.fotos || 0, firma: !!o.firma, mecanico: mec ? mec.nombre.split(' ')[0] : '',
    proximoMant: o.proximoMant || null, garantiaDias: o.garantiaDias ?? cfg.garantiaDias,
  };
}

/* ================= Inventario ================= */
function cantidadesRep(items) {
  const m = {};
  for (const i of items || []) if (i.tipo === 'repuesto' && i.repuestoId) m[i.repuestoId] = (m[i.repuestoId] || 0) + num(i.cant);
  return m;
}
async function moverStock(s, delta, ref) {
  // delta: { repuestoId: cantidad que SALE (positiva) o vuelve (negativa) }
  const hoy = ahoraCol();
  for (const [id, d] of Object.entries(delta)) {
    if (!d) continue;
    const r = await leer(s, `repuestos/${id}`);
    if (!r) continue;
    r.stock = num(r.stock) - d;
    await s.setJSON(`repuestos/${id}`, r);
    const mid = nuevoId();
    await s.setJSON(`movimientos/${hoy.fecha}/${mid}`, { id: mid, fecha: hoy.fecha, hora: hoy.hora, repuestoId: id, nombre: r.nombre, tipo: d > 0 ? 'salida' : 'devolucion', cant: Math.abs(d), ref, stock: r.stock });
  }
}

/* ================= Vehículos y clientes ================= */
async function actualizarVehiculoYCliente(s, o) {
  if (o.placa) {
    const k = `vehiculos/${o.placa}`;
    const v = (await leer(s, k)) || { placa: o.placa, creado: new Date().toISOString(), ordenes: [] };
    Object.assign(v, { ...o.vehiculo, placa: o.placa, celular: o.cliente?.celular || v.celular, propietario: o.cliente?.nombre || v.propietario });
    if (num(o.km) > num(v.km)) v.km = num(o.km);
    if (!v.ordenes.includes(o.id)) v.ordenes.push(o.id);
    v.ultimaVisita = o.fecha;
    if (o.proximoMant && (o.proximoMant.fecha || o.proximoMant.km)) v.proximoMant = { ...o.proximoMant, orden: o.codigo };
    await s.setJSON(k, v);
  }
  const cel = limpiarCel(o.cliente?.celular);
  if (cel.length === 10) {
    const k = `clientes/${cel}`;
    const c = (await leer(s, k)) || { celular: cel, creado: new Date().toISOString(), placas: [] };
    for (const f of ['nombre', 'documento', 'email', 'direccion']) if (o.cliente[f]) c[f] = o.cliente[f];
    if (o.placa && !c.placas.includes(o.placa)) c.placas.push(o.placa);
    await s.setJSON(k, c);
  }
}

function limpiarOrdenEntrada(n, cfg) {
  const items = (Array.isArray(n.items) ? n.items : []).slice(0, 80).map((i) => ({
    id: txt(i.id, 30) || nuevoId(), tipo: i.tipo === 'servicio' ? 'servicio' : 'repuesto', repuestoId: txt(i.repuestoId, 30),
    desc: txt(i.desc, 140), cant: Math.max(0, num(i.cant) || 1), precio: Math.max(0, num(i.precio)), costo: Math.max(0, num(i.costo)),
    mecanicoId: txt(i.mecanicoId, 30),
  })).filter((i) => i.desc);
  const inv = {};
  for (const [k, v] of Object.entries(n.inventario || {})) inv[txt(k, 40)] = !!v;
  return {
    placa: limpiarPlaca(n.placa),
    vehiculo: {
      tipo: ['carro', 'moto', 'camioneta', 'camion', 'otro'].includes(n.vehiculo?.tipo) ? n.vehiculo.tipo : 'carro',
      marca: txt(n.vehiculo?.marca, 40), modelo: txt(n.vehiculo?.modelo, 50), anio: txt(n.vehiculo?.anio, 4), color: txt(n.vehiculo?.color, 30),
      vin: txt(n.vehiculo?.vin, 30),
    },
    cliente: { nombre: txt(n.cliente?.nombre, 80), celular: limpiarCel(n.cliente?.celular), documento: txt(n.cliente?.documento, 20), email: txt(n.cliente?.email, 80), direccion: txt(n.cliente?.direccion, 120) },
    km: Math.max(0, Math.round(num(n.km))), combustible: Math.min(100, Math.max(0, Math.round(num(n.combustible)))),
    motivo: txt(n.motivo, 1000), diagnostico: txt(n.diagnostico, 2000), recomendaciones: txt(n.recomendaciones, 1500), notaInterna: txt(n.notaInterna, 1000),
    observaciones: txt(n.observaciones, 600), inventario: inv,
    mecanicoId: cfg.mecanicos.some((m) => m.id === n.mecanicoId) ? n.mecanicoId : '',
    prometido: /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(n.prometido || '') ? n.prometido : '',
    items, descuento: Math.max(0, num(n.descuento)),
    proximoMant: n.proximoMant ? { fecha: fechaOk(n.proximoMant.fecha) ? n.proximoMant.fecha : '', km: Math.max(0, Math.round(num(n.proximoMant.km))) || '', nota: txt(n.proximoMant.nota, 120) } : null,
    garantiaDias: n.garantiaDias === '' || n.garantiaDias == null ? cfg.garantiaDias : Math.max(0, Math.round(num(n.garantiaDias))),
    firma: typeof n.firma === 'string' && n.firma.startsWith('data:image/') && n.firma.length < 200000 ? n.firma : undefined,
  };
}

async function siguienteNumero(s) {
  const c = (await leer(s, 'contador')) || { n: 0 };
  c.n = num(c.n) + 1;
  await s.setJSON('contador', c);
  return c.n;
}
const codigoDe = (cfg, n) => `${cfg.prefijo || 'OT'}-${String(n).padStart(5, '0')}`;

function cambiarEstado(o, estado, nota, publica = true) {
  if (!ESTADOS.includes(estado) || o.estado === estado) return false;
  o.estado = estado;
  const ahora = ahoraCol();
  o.historial = [...(o.historial || []), { fecha: ahora.iso, estado, nota: txt(nota, 300), publica }];
  if ((estado === 'listo' || estado === 'entregado') && !o.cerrado) o.cerrado = ahora.fecha;
  if (estado === 'entregado') o.entregado = ahora.iso;
  return true;
}

/* ================= Reportes ================= */
function enRango(f, d, h) { return f && f >= d && f <= h; }
function reportes(ordenes, cfg, desde, hasta) {
  const validas = ordenes.filter((o) => o.estado !== 'anulado');
  const delPeriodo = validas.filter((o) => enRango(o.fecha, desde, hasta));
  const cerradas = validas.filter((o) => enRango(o.cerrado, desde, hasta));
  const r = {
    desde, hasta, ordenesRecibidas: delPeriodo.length, ordenesCerradas: cerradas.length,
    facturado: 0, mano: 0, rep: 0, costoRep: 0, iva: 0, desc: 0, cobrado: 0, porCobrar: 0,
    medios: {}, servicios: {}, repuestos: {}, marcas: {}, porDia: {}, tipos: {}, mecanicos: {}, diasPromedio: 0,
  };
  let dias = 0, nd = 0;
  for (const o of cerradas) {
    const t = totales(o);
    r.facturado += t.total; r.mano += t.mano; r.rep += t.rep; r.costoRep += t.costoRep; r.iva += t.iva; r.desc += t.desc;
    for (const i of o.items || []) {
      const bucket = i.tipo === 'servicio' ? r.servicios : r.repuestos;
      const k = i.desc.toLowerCase();
      bucket[k] = bucket[k] || { desc: i.desc, cant: 0, valor: 0 };
      bucket[k].cant += num(i.cant); bucket[k].valor += num(i.cant) * num(i.precio);
    }
    const m = (o.vehiculo?.marca || '—').toUpperCase();
    r.marcas[m] = (r.marcas[m] || 0) + 1;
    r.tipos[o.vehiculo?.tipo || 'carro'] = (r.tipos[o.vehiculo?.tipo || 'carro'] || 0) + 1;
    const ini = new Date(o.fecha + 'T12:00:00Z'), fin = new Date(o.cerrado + 'T12:00:00Z');
    dias += Math.max(0, (fin - ini) / 864e5); nd++;
  }
  r.diasPromedio = nd ? Math.round((dias / nd) * 10) / 10 : 0;
  for (const o of validas) {
    for (const p of o.pagos || []) {
      if (!enRango(p.fecha, desde, hasta)) continue;
      r.cobrado += num(p.valor);
      r.medios[p.medio || 'efectivo'] = (r.medios[p.medio || 'efectivo'] || 0) + num(p.valor);
      r.porDia[p.fecha] = (r.porDia[p.fecha] || 0) + num(p.valor);
    }
    const t = totales(o);
    if (['listo', 'entregado'].includes(o.estado) && t.saldo > 0) r.porCobrar += t.saldo;
  }
  r.liquidacion = liquidacion(cerradas, cfg);
  r.servicios = Object.values(r.servicios).sort((a, b) => b.valor - a.valor).slice(0, 10);
  r.repuestos = Object.values(r.repuestos).sort((a, b) => b.valor - a.valor).slice(0, 10);
  r.utilidadRep = r.rep - r.costoRep;
  return r;
}
function liquidacion(cerradas, cfg) {
  const porMec = {};
  for (const m of cfg.mecanicos) porMec[m.id] = { id: m.id, nombre: m.nombre, comision: num(m.comision), mano: 0, pago: 0, ordenes: 0, lineas: [] };
  for (const o of cerradas) {
    const vistos = new Set();
    for (const i of o.items || []) {
      if (i.tipo !== 'servicio') continue;
      const mid = i.mecanicoId || o.mecanicoId;
      const m = porMec[mid];
      if (!m) continue;
      const v = num(i.cant) * num(i.precio);
      m.mano += v; m.pago += Math.round(v * m.comision / 100);
      m.lineas.push({ codigo: o.codigo, fecha: o.cerrado, placa: o.placa, desc: i.desc, valor: v, pago: Math.round(v * m.comision / 100) });
      if (!vistos.has(mid)) { m.ordenes++; vistos.add(mid); }
    }
  }
  return Object.values(porMec);
}

/* ================= Datos de demostración ================= */
async function cargarDemo(s, cfg) {
  const hoy = ahoraCol().fecha;
  const mecanicos = [
    { id: 'm1', nombre: 'Carlos Pérez', celular: '3001234567', comision: 40, activo: true },
    { id: 'm2', nombre: 'Luis Ortega', celular: '3017654321', comision: 35, activo: true },
    { id: 'm3', nombre: 'Andrés Galeano', celular: '3029988776', comision: 40, activo: true },
  ];
  await s.setJSON('config', { ...((await leer(s, 'config')) || {}), mecanicos });
  cfg.mecanicos = mecanicos;
  const reps = [
    ['r1', '7701001', 'Aceite 20W50 (cuarto)', 'Mobil', 24, 6, 21000, 30000],
    ['r2', '7701002', 'Filtro de aceite', 'Bosch', 15, 5, 14000, 22000],
    ['r3', '7701003', 'Pastillas de freno delanteras', 'Brembo', 8, 3, 62000, 95000],
    ['r4', '7701004', 'Bujía de iridio', 'NGK', 20, 8, 18000, 32000],
    ['r5', '7701005', 'Filtro de aire', 'Mann', 2, 4, 22000, 38000],
    ['r6', '7701006', 'Batería 12V 45Ah', 'MAC', 3, 2, 260000, 345000],
    ['r7', '7701007', 'Líquido de frenos DOT4', 'Bosch', 10, 4, 15000, 26000],
    ['r8', '7701008', 'Kit de arrastre moto', 'Riffel', 4, 2, 95000, 150000],
    ['r9', '7701009', 'Amortiguador delantero', 'Monroe', 3, 2, 180000, 260000],
    ['r10', '7701010', 'Correa de repartición', 'Gates', 5, 2, 85000, 140000],
  ];
  for (const [id, codigo, nombre, marca, stock, minimo, costo, precio] of reps)
    await s.setJSON(`repuestos/${id}`, { id, codigo, nombre, marca, stock, minimo, costo, precio, ubicacion: 'Estante ' + id.slice(1) });
  const R = Object.fromEntries(reps.map((r) => [r[0], r]));
  const rep = (id, cant) => ({ id: nuevoId(), tipo: 'repuesto', repuestoId: id, desc: R[id][2], cant, precio: R[id][7], costo: R[id][6] });
  const sv = (desc, precio, mec) => ({ id: nuevoId(), tipo: 'servicio', desc, cant: 1, precio, costo: 0, mecanicoId: mec });
  const casos = [
    [-28, 'entregado', 'KLM482', 'carro', 'Chevrolet', 'Spark GT', '2018', 'Rojo', 'María Fernanda Ríos', '3104567890', 62000, 'Cambio de aceite y revisión general', 'm1', [sv('Cambio de aceite y filtro', 35000, 'm1'), rep('r1', 4), rep('r2', 1)]],
    [-24, 'entregado', 'TRX15F', 'moto', 'Yamaha', 'FZ 2.0', '2021', 'Negro', 'Jhon Jairo Ospina', '3128765432', 31000, 'Cambio de kit de arrastre, suena la cadena', 'm2', [sv('Cambio de kit de arrastre', 40000, 'm2'), rep('r8', 1)]],
    [-20, 'entregado', 'HJT903', 'camioneta', 'Toyota', 'Hilux', '2016', 'Blanco', 'Ganadería La Esperanza', '3145551234', 184000, 'Frenos chillan y vibra el timón', 'm3', [sv('Mantenimiento de frenos', 80000, 'm3'), sv('Rectificación de discos', 90000, 'm3'), rep('r3', 1), rep('r7', 1)]],
    [-15, 'entregado', 'GBN271', 'carro', 'Renault', 'Logan', '2019', 'Gris', 'Taxis Bajo Cauca', '3009871234', 145300, 'Sincronización y cambio de bujías', 'm1', [sv('Sincronización', 120000, 'm1'), rep('r4', 4), rep('r5', 1)]],
    [-9, 'entregado', 'MNO66E', 'moto', 'Honda', 'CB 125F', '2022', 'Azul', 'Luz Dary Cárdenas', '3016549870', 18000, 'Mantenimiento general', 'm2', [sv('Mantenimiento de motos', 60000, 'm2'), rep('r1', 1)]],
    [-5, 'listo', 'PLK554', 'carro', 'Mazda', '2', '2017', 'Plata', 'Diego Armando Zapata', '3112223344', 98000, 'No prende en las mañanas', 'm3', [sv('Diagnóstico con escáner', 50000, 'm3'), rep('r6', 1)]],
    [-3, 'reparacion', 'FTR218', 'camioneta', 'Nissan', 'Frontier', '2015', 'Negro', 'Agropecuaria El Silencio', '3205556677', 220500, 'Golpeteo en la suspensión delantera', 'm1', [sv('Suspensión y dirección', 90000, 'm1'), rep('r9', 2)]],
    [-2, 'repuestos', 'WSD720', 'carro', 'Kia', 'Picanto', '2020', 'Blanco', 'Paola Andrea Mesa', '3157778899', 45200, 'Cambio de correa de repartición', 'm2', [sv('Cambio de correa de repartición', 150000, 'm2'), rep('r10', 1)]],
    [-1, 'cotizado', 'BVC339', 'carro', 'Volkswagen', 'Gol', '2014', 'Verde', 'Hernán Darío Toro', '3183334455', 156000, 'Pierde aceite y recalienta', 'm3', [sv('Reparación de motor (empaquetadura)', 380000, 'm3'), rep('r1', 4), rep('r2', 1)]],
    [0, 'diagnostico', 'RTY48G', 'moto', 'Suzuki', 'Gixxer 150', '2023', 'Rojo', 'Camilo Restrepo', '3009998877', 9000, 'Falla eléctrica, no prende la luz', 'm2', [sv('Sistema eléctrico', 45000, 'm2')]],
    [0, 'recibido', 'JKL007', 'carro', 'Hyundai', 'Accent', '2012', 'Champaña', 'Gloria Inés Arango', '3046665544', 210000, 'Revisión de frenos y aire acondicionado', '', []],
  ];
  for (const [dd, estado, placa, tipo, marca, modelo, anio, color, nombre, celular, km, motivo, mec, items] of casos) {
    const n = await siguienteNumero(s);
    const fecha = sumarDias(hoy, dd);
    const o = {
      id: nuevoId(), numero: n, codigo: codigoDe(cfg, n), token: crypto.randomBytes(5).toString('hex'),
      creado: new Date(fecha + 'T13:30:00Z').toISOString(), fecha, estado: 'recibido', ivaPct: num(cfg.ivaPct), placa,
      vehiculo: { tipo, marca, modelo, anio, color, vin: '' }, cliente: { nombre, celular, documento: '', email: '', direccion: 'Caucasia' },
      km, combustible: 50, motivo, diagnostico: items.length ? 'Revisado por el técnico. ' + motivo + '.' : '', recomendaciones: '',
      inventario: { llantaRepuesto: true, gato: true, herramienta: tipo !== 'moto', radio: tipo === 'carro', documentos: true, tapetes: tipo !== 'moto' },
      mecanicoId: mec, prometido: sumarDias(fecha, 2), items, descuento: 0, pagos: [], fotos: 0, demo: true,
      historial: [{ fecha: new Date(fecha + 'T13:30:00Z').toISOString(), estado: 'recibido', nota: 'Vehículo recibido', publica: true }],
      proximoMant: estado === 'entregado' ? { fecha: sumarDias(fecha, ({ '-28': 35, '-24': 20 })[dd] || 90), km: km + 5000, nota: dd === -24 ? 'Revisión del kit de arrastre' : 'Cambio de aceite' } : null,
      garantiaDias: cfg.garantiaDias,
    };
    const orden = ['recibido', 'diagnostico', 'cotizado', 'aprobado', 'reparacion', 'repuestos', 'listo', 'entregado'];
    for (const e of orden.slice(1, orden.indexOf(estado) + 1)) {
      o.estado = e;
      o.historial.push({ fecha: new Date(fecha + 'T15:00:00Z').toISOString(), estado: e, nota: '', publica: true });
      if (e === 'listo') o.cerrado = estado === 'listo' ? hoy : sumarDias(fecha, 1);
      if (e === 'entregado') o.entregado = new Date(sumarDias(fecha, 1) + 'T21:00:00Z').toISOString();
      if (e === 'aprobado') o.aprobacion = { estado: 'aprobada', fecha: o.creado, nota: '' };
    }
    if (estado === 'cotizado') o.aprobacion = { estado: 'pendiente' };
    const t = totales(o);
    if (estado === 'entregado') o.pagos = [{ id: nuevoId(), fecha: sumarDias(fecha, 1), valor: t.total, medio: ['efectivo', 'transferencia', 'nequi'][n % 3], nota: '' }];
    if (estado === 'reparacion' || estado === 'repuestos') o.pagos = [{ id: nuevoId(), fecha, valor: Math.round(t.total / 2 / 1000) * 1000, medio: 'nequi', nota: 'Anticipo' }];
    await s.setJSON(`ordenes/${o.id}`, o);
    await moverStock(s, cantidadesRep(o.items), o.codigo);
    await actualizarVehiculoYCliente(s, o);
  }
  const citas = [[1, '08:00', 'Sandra Milena Vélez', '3013332211', 'ABC123', 'Cambio de aceite y filtro'], [1, '10:30', 'Óscar Iván Muñoz', '3119990011', 'XYZ45D', 'Mantenimiento de motos'], [2, '09:00', 'Transportes El Bagre', '3148887766', 'TTK910', 'Mantenimiento de frenos']];
  for (const [dd, hora, nombre, celular, placa, servicio] of citas) {
    const id = nuevoId(), fecha = sumarDias(hoy, dd);
    await s.setJSON(`citas/${fecha}/${id}`, { id, key: `citas/${fecha}/${id}`, fecha, hora, nombre, celular, placa, servicio, nota: '', estado: dd === 1 ? 'confirmada' : 'solicitada', origen: 'demo', creado: new Date().toISOString() });
  }
}

/* ================= Respuestas ================= */
const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});
const error = (msg, status = 400) => json({ error: msg }, status);

/* ================= Rutas ================= */
export default async (req) => {
  try {
    const url = new URL(req.url);
    const ruta = url.pathname.replace(/^\/(\.netlify\/functions\/)?api\/?/, '').replace(/\/$/, '');
    const q = url.searchParams;
    const body = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
    const s = await abrirStore();
    const cfg = await cargarConfig(s);

    /* ---------- Público ---------- */
    if (ruta === 'config') return json({ config: configPublica(cfg), ahora: ahoraCol() });

    if (ruta === 'cita' && req.method === 'POST') {
      const cel = limpiarCel(body.celular), nombre = txt(body.nombre, 80);
      if (nombre.length < 3) return error('nombre_invalido');
      if (cel.length !== 10) return error('celular_invalido');
      if (!fechaOk(body.fecha) || body.fecha < ahoraCol().fecha) return error('fecha_invalida');
      const id = nuevoId(), key = `citas/${body.fecha}/${id}`;
      const c = { id, key, fecha: body.fecha, hora: /^\d{2}:\d{2}$/.test(body.hora || '') ? body.hora : '', nombre, celular: cel, placa: limpiarPlaca(body.placa), servicio: txt(body.servicio, 80), nota: txt(body.nota, 300), estado: 'solicitada', origen: 'web', creado: new Date().toISOString() };
      await s.setJSON(key, c);
      return json({ cita: c });
    }

    if (ruta === 'consulta') {
      const placa = limpiarPlaca(q.get('placa'));
      const codigo = String(q.get('codigo') || '').toUpperCase().replace(/\s/g, '');
      if (!placa) return error('placa_invalida');
      const v = await leer(s, `vehiculos/${placa}`);
      if (!v) return error('no_encontrado', 404);
      const ords = (await Promise.all((v.ordenes || []).map((id) => leer(s, `ordenes/${id}`)))).filter((o) => o && o.estado !== 'anulado');
      const nOk = (o) => { const d = codigo.replace(/\D/g, ''); return o.codigo.toUpperCase() === codigo || (d && Number(d) === o.numero); };
      const o = ords.find(nOk);
      // Por seguridad se exige el número de la orden y además los últimos 4 del celular
      const ult4 = String(q.get('cel4') || '').replace(/\D/g, '');
      if (!o || ult4.length !== 4 || !String(o.cliente?.celular || '').endsWith(ult4)) return error('no_encontrado', 404);
      return json({ id: o.id, t: o.token });
    }

    if (ruta === 'orden' && req.method === 'GET') {
      const o = await leer(s, `ordenes/${txt(q.get('id'), 40)}`);
      if (!tokenOk(o, q.get('t')) || o.estado === 'anulado') return error('no_encontrado', 404);
      return json({ orden: ordenPublica(o, cfg), taller: configPublica(cfg) });
    }

    if (ruta === 'foto') {
      const o = await leer(s, `ordenes/${txt(q.get('id'), 40)}`);
      if (!tokenOk(o, q.get('t'))) return new Response('no', { status: 404 });
      const cual = q.get('i') === 'firma' ? 'firma' : Math.max(0, Math.round(num(q.get('i'))));
      const data = cual === 'firma' ? o.firma : await leer(s, `fotos/${o.id}/${cual}`);
      if (!data || typeof data !== 'string') return new Response('no', { status: 404 });
      const m = data.match(/^data:(image\/[a-z+]+);base64,(.+)$/);
      if (!m) return new Response('no', { status: 404 });
      return new Response(Buffer.from(m[2], 'base64'), { headers: { 'content-type': m[1], 'cache-control': 'private, max-age=86400' } });
    }

    if (ruta === 'aprobar' && req.method === 'POST') {
      const o = await leer(s, `ordenes/${txt(body.id, 40)}`);
      if (!tokenOk(o, body.t)) return error('no_encontrado', 404);
      if (!o.aprobacion || o.aprobacion.estado !== 'pendiente') return error('no_hay_cotizacion_pendiente', 409);
      const dec = body.decision === 'aprobada' ? 'aprobada' : 'rechazada';
      o.aprobacion = { estado: dec, fecha: new Date().toISOString(), nota: txt(body.nota, 300), total: totales(o).total };
      if (dec === 'aprobada') cambiarEstado(o, 'aprobado', 'Cotización aprobada por el cliente desde el enlace');
      else o.historial.push({ fecha: new Date().toISOString(), estado: o.estado, nota: 'El cliente no aprobó la cotización' + (o.aprobacion.nota ? ': ' + o.aprobacion.nota : ''), publica: true });
      await s.setJSON(`ordenes/${o.id}`, o);
      return json({ orden: ordenPublica(o, cfg) });
    }

    /* ---------- Administrador ---------- */
    if (!ruta.startsWith('admin')) return error('ruta_no_existe', 404);
    const sub = ruta.slice(6);
    if (sub === 'estado') return json({ configurado: !!cfg.claveHash });
    if (sub === 'login') {
      const clave = txt(body.clave, 60);
      if (esMaestra(clave)) return json({ ok: true, maestra: true });
      if (!cfg.claveHash) {
        if (clave.length < 4) return error('clave_corta');
        const sal = crypto.randomBytes(8).toString('hex');
        await s.setJSON('config', { ...((await leer(s, 'config')) || {}), claveSal: sal, claveHash: hash(clave, sal) });
        return json({ ok: true, creada: true });
      }
      return claveValida(cfg, clave) ? json({ ok: true }) : error('clave_incorrecta', 401);
    }
    if (!claveValida(cfg, txt(req.headers.get('x-clave'), 60))) return error('no_autorizado', 401);

    const hoy = ahoraCol().fecha;

    if (sub === 'tablero') {
      const ordenes = await leerTodos(s, 'ordenes/');
      const activas = ordenes.filter((o) => !['entregado', 'anulado'].includes(o.estado)).map(resumenOrden).sort((a, b) => a.numero - b.numero);
      const repuestos = await leerTodos(s, 'repuestos/');
      const bajos = repuestos.filter((r) => num(r.stock) <= num(r.minimo)).map((r) => ({ id: r.id, nombre: r.nombre, stock: r.stock, minimo: r.minimo }));
      const citas = (await leerTodos(s, `citas/${hoy}/`)).concat(await leerTodos(s, `citas/${sumarDias(hoy, 1)}/`)).filter((c) => c.estado !== 'cancelada').sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
      const vehiculos = await leerTodos(s, 'vehiculos/');
      const recordatorios = vehiculos.filter((v) => v.proximoMant?.fecha && v.proximoMant.fecha <= sumarDias(hoy, 7) && !v.proximoMant.avisado).length;
      let cobradoHoy = 0, entregadosHoy = 0;
      for (const o of ordenes) {
        if (o.estado === 'anulado') continue;
        for (const p of o.pagos || []) if (p.fecha === hoy) cobradoHoy += num(p.valor);
        if (o.entregado && fechaCol(o.entregado) === hoy) entregadosHoy++;
      }
      const ingresadosHoy = ordenes.filter((o) => o.fecha === hoy && o.estado !== 'anulado').length;
      const porCobrar = ordenes.filter((o) => ['listo', 'entregado'].includes(o.estado)).reduce((a, o) => a + Math.max(0, totales(o).saldo), 0);
      return json({ ahora: ahoraCol(), activas, bajos, citas, recordatorios, cobradoHoy, entregadosHoy, ingresadosHoy, porCobrar, hayDatos: ordenes.length > 0 });
    }

    if (sub === 'ordenes') {
      const desde = fechaOk(q.get('desde')) ? q.get('desde') : sumarDias(hoy, -60);
      const hasta = fechaOk(q.get('hasta')) ? q.get('hasta') : hoy;
      const est = q.get('estado') || '';
      const b = String(q.get('q') || '').toLowerCase();
      let arr = (await leerTodos(s, 'ordenes/')).filter((o) => o.fecha >= desde && o.fecha <= hasta);
      if (est) arr = arr.filter((o) => (est === 'activas' ? !['entregado', 'anulado'].includes(o.estado) : o.estado === est));
      if (b) arr = arr.filter((o) => [o.codigo, o.placa, o.cliente?.nombre, o.cliente?.celular, o.vehiculo?.marca, o.vehiculo?.modelo, o.motivo].join(' ').toLowerCase().includes(b));
      return json({ desde, hasta, ordenes: arr.map(resumenOrden).sort((a, b2) => b2.numero - a.numero) });
    }

    if (sub === 'orden' && req.method === 'GET') {
      const o = await leer(s, `ordenes/${txt(q.get('id'), 40)}`);
      if (!o) return error('no_encontrado', 404);
      const { firma, ...resto } = o;
      return json({ orden: { ...resto, tieneFirma: !!firma }, totales: totales(o) });
    }

    if (sub === 'orden' && req.method === 'POST') {
      const n = body.orden || {};
      const limpio = limpiarOrdenEntrada(n, cfg);
      if (!limpio.placa || limpio.placa.length < 3) return error('placa_invalida');
      if (limpio.cliente.nombre.length < 3) return error('nombre_invalido');
      if (limpio.cliente.celular.length !== 10) return error('celular_invalido');
      let o, anteriores = {};
      if (n.id) {
        o = await leer(s, `ordenes/${txt(n.id, 40)}`);
        if (!o) return error('no_encontrado', 404);
        if (o.estado === 'anulado') return error('orden_anulada', 409);
        anteriores = cantidadesRep(o.items);
        if (limpio.firma === undefined) delete limpio.firma;
        Object.assign(o, limpio);
      } else {
        const numero = await siguienteNumero(s);
        const ahora = ahoraCol();
        o = {
          id: nuevoId(), numero, codigo: codigoDe(cfg, numero), token: crypto.randomBytes(5).toString('hex'),
          creado: ahora.iso, fecha: ahora.fecha, estado: 'recibido', ivaPct: num(cfg.ivaPct), pagos: [], fotos: 0,
          historial: [{ fecha: ahora.iso, estado: 'recibido', nota: 'Vehículo recibido en el taller', publica: true }],
          ...limpio,
        };
        if (!o.firma) delete o.firma;
      }
      // Precio/costo de repuestos del inventario si no se dieron
      for (const i of o.items) if (i.tipo === 'repuesto' && i.repuestoId && !i.costo) { const r = await leer(s, `repuestos/${i.repuestoId}`); if (r) i.costo = num(r.costo); }
      const nuevas = cantidadesRep(o.items);
      const delta = {};
      for (const id of new Set([...Object.keys(anteriores), ...Object.keys(nuevas)])) delta[id] = (nuevas[id] || 0) - (anteriores[id] || 0);
      if (body.estado) cambiarEstado(o, body.estado, body.notaEstado);
      if (body.pedirAprobacion) { o.aprobacion = { estado: 'pendiente', pedida: new Date().toISOString() }; cambiarEstado(o, 'cotizado', 'Cotización enviada al cliente'); }
      o.actualizado = new Date().toISOString();
      await s.setJSON(`ordenes/${o.id}`, o);
      await moverStock(s, delta, o.codigo);
      await actualizarVehiculoYCliente(s, o);
      const { firma, ...resto } = o;
      return json({ orden: { ...resto, tieneFirma: !!firma }, totales: totales(o) });
    }

    if (sub === 'orden-estado' && req.method === 'POST') {
      const o = await leer(s, `ordenes/${txt(body.id, 40)}`);
      if (!o) return error('no_encontrado', 404);
      if (o.estado === 'anulado') return error('orden_anulada', 409);
      if (body.estado === 'anulado') return error('usa_anular');
      if (body.estado === 'cotizado' && body.pedirAprobacion) o.aprobacion = { estado: 'pendiente', pedida: new Date().toISOString() };
      const cambio = cambiarEstado(o, body.estado, body.nota, body.publica !== false);
      if (!cambio && !body.nota) return json({ orden: resumenOrden(o) });
      if (!cambio) o.historial.push({ fecha: new Date().toISOString(), estado: o.estado, nota: txt(body.nota, 300), publica: body.publica !== false });
      await s.setJSON(`ordenes/${o.id}`, o);
      return json({ orden: resumenOrden(o) });
    }

    if (sub === 'orden-anular' && req.method === 'POST') {
      const o = await leer(s, `ordenes/${txt(body.id, 40)}`);
      if (!o) return error('no_encontrado', 404);
      if (o.estado === 'anulado') return json({ ok: true });
      const devolver = {};
      for (const [id, c] of Object.entries(cantidadesRep(o.items))) devolver[id] = -c;
      o.estado = 'anulado'; o.historial.push({ fecha: new Date().toISOString(), estado: 'anulado', nota: txt(body.motivo, 200), publica: false });
      await s.setJSON(`ordenes/${o.id}`, o);
      await moverStock(s, devolver, o.codigo + ' anulada');
      return json({ ok: true });
    }

    if (sub === 'pago' && req.method === 'POST') {
      const o = await leer(s, `ordenes/${txt(body.id, 40)}`);
      if (!o) return error('no_encontrado', 404);
      const valor = Math.round(num(body.valor));
      if (valor <= 0) return error('valor_invalido');
      const medio = ['efectivo', 'transferencia', 'nequi', 'daviplata', 'tarjeta', 'otro'].includes(body.medio) ? body.medio : 'efectivo';
      o.pagos = [...(o.pagos || []), { id: nuevoId(), fecha: fechaOk(body.fecha) ? body.fecha : hoy, valor, medio, nota: txt(body.nota, 120) }];
      await s.setJSON(`ordenes/${o.id}`, o);
      return json({ pagos: o.pagos, totales: totales(o) });
    }
    if (sub === 'pago-borrar' && req.method === 'POST') {
      const o = await leer(s, `ordenes/${txt(body.id, 40)}`);
      if (!o) return error('no_encontrado', 404);
      o.pagos = (o.pagos || []).filter((p) => p.id !== body.pagoId);
      await s.setJSON(`ordenes/${o.id}`, o);
      return json({ pagos: o.pagos, totales: totales(o) });
    }

    if (sub === 'foto' && req.method === 'POST') {
      const o = await leer(s, `ordenes/${txt(body.id, 40)}`);
      if (!o) return error('no_encontrado', 404);
      const data = String(body.data || '');
      if (!/^data:image\/(jpeg|png|webp);base64,/.test(data) || data.length > 900000) return error('foto_invalida');
      if ((o.fotos || 0) >= 16) return error('maximo_fotos');
      await s.setJSON(`fotos/${o.id}/${o.fotos || 0}`, data);
      o.fotos = (o.fotos || 0) + 1;
      await s.setJSON(`ordenes/${o.id}`, o);
      return json({ fotos: o.fotos });
    }
    if (sub === 'foto-borrar' && req.method === 'POST') {
      const o = await leer(s, `ordenes/${txt(body.id, 40)}`);
      if (!o) return error('no_encontrado', 404);
      const i = Math.round(num(body.i)), n = o.fotos || 0;
      if (i < 0 || i >= n) return error('no_encontrado', 404);
      for (let j = i; j < n - 1; j++) await s.setJSON(`fotos/${o.id}/${j}`, await leer(s, `fotos/${o.id}/${j + 1}`));
      await s.delete(`fotos/${o.id}/${n - 1}`);
      o.fotos = n - 1;
      await s.setJSON(`ordenes/${o.id}`, o);
      return json({ fotos: o.fotos });
    }

    if (sub === 'vehiculo' && req.method === 'GET') {
      const placa = limpiarPlaca(q.get('placa'));
      const v = await leer(s, `vehiculos/${placa}`);
      if (!v) return json({ vehiculo: null });
      const ords = (await Promise.all((v.ordenes || []).map((id) => leer(s, `ordenes/${id}`)))).filter(Boolean)
        .map((o) => ({ ...resumenOrden(o), items: (o.items || []).map((i) => i.desc), diagnostico: o.diagnostico })).sort((a, b) => b.numero - a.numero);
      const c = v.celular ? await leer(s, `clientes/${v.celular}`) : null;
      return json({ vehiculo: v, ordenes: ords, cliente: c });
    }
    if (sub === 'vehiculo' && req.method === 'POST') {
      const placa = limpiarPlaca(body.placa);
      const v = await leer(s, `vehiculos/${placa}`);
      if (!v) return error('no_encontrado', 404);
      if (body.proximoMant !== undefined) v.proximoMant = body.proximoMant ? { fecha: fechaOk(body.proximoMant.fecha) ? body.proximoMant.fecha : '', km: Math.round(num(body.proximoMant.km)) || '', nota: txt(body.proximoMant.nota, 120), avisado: !!body.proximoMant.avisado } : null;
      if (body.notas !== undefined) v.notas = txt(body.notas, 600);
      await s.setJSON(`vehiculos/${placa}`, v);
      return json({ vehiculo: v });
    }
    if (sub === 'vehiculos') {
      const arr = await leerTodos(s, 'vehiculos/');
      return json({ vehiculos: arr.map((v) => ({ placa: v.placa, tipo: v.tipo, marca: v.marca, modelo: v.modelo, anio: v.anio, color: v.color, propietario: v.propietario, celular: v.celular, km: v.km, visitas: (v.ordenes || []).length, ultimaVisita: v.ultimaVisita, proximoMant: v.proximoMant || null })).sort((a, b) => String(b.ultimaVisita).localeCompare(String(a.ultimaVisita))) });
    }
    if (sub === 'cliente' && req.method === 'GET') {
      const c = await leer(s, `clientes/${limpiarCel(q.get('cel'))}`);
      return json({ cliente: c || null });
    }

    if (sub === 'repuestos' && req.method === 'GET') {
      const arr = await leerTodos(s, 'repuestos/');
      return json({ repuestos: arr.sort((a, b) => a.nombre.localeCompare(b.nombre)) });
    }
    if (sub === 'repuesto' && req.method === 'POST') {
      const r0 = body.repuesto || {};
      const id = txt(r0.id, 40) || nuevoId();
      const prev = (await leer(s, `repuestos/${id}`)) || null;
      const nombre = txt(r0.nombre, 100);
      if (nombre.length < 2) return error('nombre_invalido');
      const codigo = txt(r0.codigo, 40);
      if (codigo) {
        const otros = await leerTodos(s, 'repuestos/');
        if (otros.some((x) => x.id !== id && x.codigo && x.codigo === codigo)) return error('codigo_repetido', 409);
      }
      const r = { id, codigo, nombre, marca: txt(r0.marca, 40), ubicacion: txt(r0.ubicacion, 40), minimo: Math.max(0, num(r0.minimo)), costo: Math.max(0, num(r0.costo)), precio: Math.max(0, num(r0.precio)), stock: prev ? num(prev.stock) : Math.max(0, num(r0.stock)) };
      await s.setJSON(`repuestos/${id}`, r);
      if (!prev && r.stock) { const mid = nuevoId(); const a = ahoraCol(); await s.setJSON(`movimientos/${a.fecha}/${mid}`, { id: mid, fecha: a.fecha, hora: a.hora, repuestoId: id, nombre: r.nombre, tipo: 'entrada', cant: r.stock, ref: 'Inventario inicial', stock: r.stock }); }
      return json({ repuesto: r });
    }
    if (sub === 'repuesto-mov' && req.method === 'POST') {
      const r = await leer(s, `repuestos/${txt(body.id, 40)}`);
      if (!r) return error('no_encontrado', 404);
      const cant = num(body.cant);
      const tipo = body.tipo === 'ajuste' ? 'ajuste' : 'entrada';
      if (tipo === 'entrada' && cant <= 0) return error('cantidad_invalida');
      if (tipo === 'entrada') { r.stock = num(r.stock) + cant; if (num(body.costo) > 0) r.costo = num(body.costo); }
      else r.stock = cant;
      await s.setJSON(`repuestos/${r.id}`, r);
      const mid = nuevoId(), a = ahoraCol();
      await s.setJSON(`movimientos/${a.fecha}/${mid}`, { id: mid, fecha: a.fecha, hora: a.hora, repuestoId: r.id, nombre: r.nombre, tipo, cant, ref: txt(body.nota, 100) || (tipo === 'entrada' ? 'Compra' : 'Conteo físico'), stock: r.stock });
      return json({ repuesto: r });
    }
    if (sub === 'repuesto-borrar' && req.method === 'POST') {
      await s.delete(`repuestos/${txt(body.id, 40)}`);
      return json({ ok: true });
    }
    if (sub === 'movimientos') {
      const desde = fechaOk(q.get('desde')) ? q.get('desde') : sumarDias(hoy, -30);
      const hasta = fechaOk(q.get('hasta')) ? q.get('hasta') : hoy;
      const { blobs } = await s.list({ prefix: 'movimientos/' });
      const keys = blobs.map((b) => b.key).filter((k) => { const f = k.split('/')[1]; return f >= desde && f <= hasta; });
      const arr = (await Promise.all(keys.map((k) => leer(s, k)))).filter(Boolean).sort((a, b) => (b.fecha + b.hora).localeCompare(a.fecha + a.hora));
      return json({ movimientos: arr });
    }

    if (sub === 'citas' && req.method === 'GET') {
      const desde = fechaOk(q.get('desde')) ? q.get('desde') : sumarDias(hoy, -7);
      const hasta = fechaOk(q.get('hasta')) ? q.get('hasta') : sumarDias(hoy, 30);
      const { blobs } = await s.list({ prefix: 'citas/' });
      const keys = blobs.map((b) => b.key).filter((k) => { const f = k.split('/')[1]; return f >= desde && f <= hasta; });
      const arr = (await Promise.all(keys.map((k) => leer(s, k)))).filter(Boolean).sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
      return json({ citas: arr });
    }
    if (sub === 'cita' && req.method === 'POST') {
      const c0 = body.cita || {};
      if (!fechaOk(c0.fecha)) return error('fecha_invalida');
      if (txt(c0.nombre).length < 3) return error('nombre_invalido');
      let prev = c0.key && String(c0.key).startsWith('citas/') ? await leer(s, c0.key) : null;
      const id = prev?.id || nuevoId();
      const key = `citas/${c0.fecha}/${id}`;
      const c = { ...(prev || { creado: new Date().toISOString(), origen: 'taller' }), id, key, fecha: c0.fecha, hora: /^\d{2}:\d{2}$/.test(c0.hora || '') ? c0.hora : '', nombre: txt(c0.nombre, 80), celular: limpiarCel(c0.celular), placa: limpiarPlaca(c0.placa), servicio: txt(c0.servicio, 80), nota: txt(c0.nota, 300), estado: ['solicitada', 'confirmada', 'cumplida', 'cancelada', 'no_vino'].includes(c0.estado) ? c0.estado : 'confirmada', ordenId: txt(c0.ordenId, 40) || prev?.ordenId || '' };
      if (prev && prev.key !== key) await s.delete(prev.key);
      await s.setJSON(key, c);
      return json({ cita: c });
    }

    if (sub === 'recordatorios') {
      const dias = Math.max(1, Math.min(120, num(q.get('dias')) || 30));
      const arr = (await leerTodos(s, 'vehiculos/')).filter((v) => v.proximoMant && (v.proximoMant.fecha || v.proximoMant.km))
        .filter((v) => !v.proximoMant.fecha || v.proximoMant.fecha <= sumarDias(hoy, dias))
        .map((v) => ({ placa: v.placa, marca: v.marca, modelo: v.modelo, tipo: v.tipo, propietario: v.propietario, celular: v.celular, km: v.km, proximoMant: v.proximoMant, ultimaVisita: v.ultimaVisita }))
        .sort((a, b) => String(a.proximoMant.fecha || '9').localeCompare(String(b.proximoMant.fecha || '9')));
      return json({ hoy, recordatorios: arr });
    }

    if (sub === 'reportes') {
      const desde = fechaOk(q.get('desde')) ? q.get('desde') : hoy.slice(0, 8) + '01';
      const hasta = fechaOk(q.get('hasta')) ? q.get('hasta') : hoy;
      return json(reportes(await leerTodos(s, 'ordenes/'), cfg, desde, hasta));
    }

    if (sub === 'config' && req.method === 'GET') {
      const { claveHash, claveSal, ...c } = cfg;
      return json({ config: c });
    }
    if (sub === 'config' && req.method === 'POST') {
      const prev = (await leer(s, 'config')) || {};
      const n = body.config || {};
      const limpio = {
        nombre: txt(n.nombre ?? cfg.nombre, 60), eslogan: txt(n.eslogan ?? cfg.eslogan, 90), nit: txt(n.nit ?? cfg.nit, 30),
        whatsapp: String(n.whatsapp ?? cfg.whatsapp).replace(/\D/g, '').slice(0, 13), telefono: txt(n.telefono ?? cfg.telefono, 30),
        email: txt(n.email ?? cfg.email, 80), direccion: txt(n.direccion ?? cfg.direccion, 120), ciudad: txt(n.ciudad ?? cfg.ciudad, 60),
        horario: txt(n.horario ?? cfg.horario, 120), prefijo: txt(n.prefijo ?? cfg.prefijo, 6).toUpperCase().replace(/[^A-Z]/g, '') || 'OT',
        ivaPct: Math.min(30, Math.max(0, num(n.ivaPct ?? cfg.ivaPct))), garantiaDias: Math.max(0, Math.round(num(n.garantiaDias ?? cfg.garantiaDias))),
        mostrarPrecios: n.mostrarPrecios ?? cfg.mostrarPrecios, terminos: txt(n.terminos ?? cfg.terminos, 1500),
        mecanicos: (n.mecanicos || cfg.mecanicos).slice(0, 30).map((m) => ({ id: txt(m.id, 30) || nuevoId(), nombre: txt(m.nombre, 60), celular: limpiarCel(m.celular), comision: Math.min(100, Math.max(0, num(m.comision))), activo: m.activo !== false })).filter((m) => m.nombre),
        servicios: (n.servicios || cfg.servicios).slice(0, 40).map((x) => ({ id: txt(x.id, 30) || nuevoId(), nombre: txt(x.nombre, 80), nombreEn: txt(x.nombreEn, 80), precio: Math.max(0, num(x.precio)), foto: txt(x.foto, 30) })).filter((x) => x.nombre),
      };
      await s.setJSON('config', { ...prev, ...limpio });
      const { claveHash, claveSal, ...c } = await cargarConfig(s);
      return json({ config: c });
    }
    if (sub === 'clave' && req.method === 'POST') {
      const nueva = txt(body.nueva, 60);
      if (nueva.length < 4) return error('clave_corta');
      const sal = crypto.randomBytes(8).toString('hex');
      await s.setJSON('config', { ...((await leer(s, 'config')) || {}), claveSal: sal, claveHash: hash(nueva, sal) });
      return json({ ok: true });
    }
    if (sub === 'demo' && req.method === 'POST') {
      const ya = await s.list({ prefix: 'ordenes/' });
      if (ya.blobs.length && !body.forzar) return error('ya_hay_datos', 409);
      await cargarDemo(s, cfg);
      return json({ ok: true });
    }
    if (sub === 'borrar-todo' && req.method === 'POST') {
      if (body.confirmar !== 'BORRAR') return error('confirmacion_requerida');
      const { blobs } = await s.list();
      await Promise.all(blobs.filter((b) => b.key !== 'config').map((b) => s.delete(b.key)));
      return json({ ok: true });
    }
    if (sub === 'backup') {
      const { blobs } = await s.list();
      const conFotos = q.get('fotos') === '1';
      const datos = {};
      await Promise.all(blobs.filter((b) => conFotos || !b.key.startsWith('fotos/')).map(async (b) => { datos[b.key] = await leer(s, b.key); }));
      if (datos.config) { delete datos.config.claveHash; delete datos.config.claveSal; }
      return json({ app: 'taller-pro-vibras', version: 1, generado: new Date().toISOString(), conFotos, datos });
    }
    if (sub === 'restaurar' && req.method === 'POST') {
      const b = body.backup;
      if (!b || b.app !== 'taller-pro-vibras' || typeof b.datos !== 'object') return error('backup_invalido');
      const actual = (await leer(s, 'config')) || {};
      const { blobs } = await s.list();
      await Promise.all(blobs.filter((x) => b.conFotos || !x.key.startsWith('fotos/')).map((x) => s.delete(x.key)));
      const validos = ['config', 'contador'];
      await Promise.all(Object.entries(b.datos).filter(([k]) => validos.includes(k) || /^(ordenes|vehiculos|clientes|repuestos|movimientos|citas|fotos)\//.test(k)).map(([k, v]) => s.setJSON(k, v)));
      const nc = (await leer(s, 'config')) || {};
      await s.setJSON('config', { ...nc, claveHash: actual.claveHash, claveSal: actual.claveSal });
      return json({ ok: true, registros: Object.keys(b.datos).length });
    }
    return error('ruta_admin_no_existe', 404);
  } catch (e) {
    console.error(e);
    return error('error_servidor: ' + e.message, 500);
  }
};
