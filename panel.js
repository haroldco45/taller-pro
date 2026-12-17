// Panel del taller · Taller Pro (Vibras Positivas HM)
'use strict';
let CLAVE = (() => { try { return localStorage.getItem('tp-clave') || ''; } catch { return ''; } })();
let CFG = null, REP = [], VISTA = 'tablero';
const ACTIVOS = ['recibido', 'diagnostico', 'cotizado', 'aprobado', 'reparacion', 'repuestos', 'listo'];

/* ================= Sesión ================= */
async function req(ruta, body) {
  try { return await api(ruta, { clave: CLAVE, body }); }
  catch (e) { if (e.status === 401) { salir(); } throw e; }
}
async function entrar(clave) {
  const r = await api('admin/login', { body: { clave } });
  CLAVE = clave; try { localStorage.setItem('tp-clave', clave); } catch {}
  return r;
}
function salir() { CLAVE = ''; try { localStorage.removeItem('tp-clave'); } catch {} $('#app').classList.add('oculto'); $('#login').classList.remove('oculto'); }
async function iniciar() {
  $('#login').classList.add('oculto'); $('#app').classList.remove('oculto');
  const r = await req('admin/config'); CFG = r.config;
  pintarMarca(); relojColombia($('#reloj'));
  ir(VISTA);
}
function pintarMarca() {
  const partes = CFG.nombre.trim().split(/\s+/); const ult = partes.length > 1 ? partes.pop() : '';
  $('#marca').innerHTML = esc(partes.join(' ').toUpperCase()) + (ult ? ' <b>' + esc(ult.toUpperCase()) + '</b>' : '');
  document.title = t('Tablero') + ' · ' + CFG.nombre;
}
$('#f-login').addEventListener('submit', async (e) => {
  e.preventDefault();
  try { await entrar($('#clave').value.trim()); await iniciar(); }
  catch (err) { aviso(err.message === 'clave_corta' ? t('Crea la clave del taller (mínimo 4 caracteres)') : t('Clave incorrecta'), 'error'); }
});
$$('#pestanas button').forEach((b) => b.addEventListener('click', () => ir(b.dataset.v)));
function ir(v) {
  VISTA = v;
  $$('#pestanas button').forEach((b) => b.classList.toggle('activa', b.dataset.v === v));
  const f = { tablero, ordenes, vehiculos, citas, inventario, recordatorios, reportes, ajustes }[v];
  $('#vista').innerHTML = `<div class="vacio">${t('Cargando…')}</div>`;
  f().catch((e) => { $('#vista').innerHTML = `<div class="vacio">${esc(e.message)}</div>`; });
  scrollTo(0, 0);
}
const mecNombre = (id) => (CFG.mecanicos.find((m) => m.id === id) || {}).nombre || '';
const vehTxt = (v) => [v?.marca, v?.modelo, v?.anio].filter(Boolean).join(' ');
const placaHtml = (p, tipo) => `<span class="placa ${tipo === 'moto' ? 'moto' : ''}">${esc(p)}</span>`;
const chipEstado = (e) => { const i = estadoInfo(e); return `<span class="chip" style="background:${i.color}22;color:${i.color}">${esc(i.nombre)}</span>`; };
const linkCliente = (o) => `${location.origin}/orden.html?id=${encodeURIComponent(o.id)}&t=${encodeURIComponent(o.token)}`;
function animarNumero(el, valor, dinero) {
  const ini = performance.now(), dur = 900;
  const paso = (ahora) => { const p = Math.min(1, (ahora - ini) / dur), v = Math.round(valor * (1 - Math.pow(1 - p, 3))); el.textContent = dinero ? plata(v) : v.toLocaleString('es-CO'); if (p < 1) requestAnimationFrame(paso); };
  requestAnimationFrame(paso);
}
function kpi(titulo, valor, color, dinero) { return `<div class="kpi" style="--c:${color}"><small>${t(titulo)}</small><b data-num="${valor}" data-din="${dinero ? 1 : ''}">0</b></div>`; }
function animarKpis(raiz = document) { $$('[data-num]', raiz).forEach((el) => animarNumero(el, Number(el.dataset.num), !!el.dataset.din)); }

/* ================= Tablero ================= */
async function tablero() {
  const d = await req('admin/tablero');
  const porEstado = Object.fromEntries(ACTIVOS.map((e) => [e, []]));
  d.activas.forEach((o) => porEstado[o.estado] && porEstado[o.estado].push(o));
  const hoy = d.ahora.fecha;
  $('#vista').innerHTML = `
    <div class="banner-panel" data-fondo="panel">
      <div><span class="etiqueta">${esc(CFG.ciudad)}</span><h2>${esc(CFG.nombre)}</h2><span class="suave">${d.activas.length} ${t('En el taller').toLowerCase()}</span></div>
    </div>
    ${!d.hayDatos ? `<div class="tarjeta" style="margin-bottom:16px;display:flex;gap:12px;align-items:center;flex-wrap:wrap"><span>${t('Sin datos todavía')}.</span><button class="btn-p btn-s" onclick="cargarDemo()">${t('Cargar datos de demostración')}</button><button class="btn-l btn-s" onclick="ir('ajustes')">${t('Ajustes')}</button></div>` : ''}
    <div class="kpis">
      ${kpi('En el taller', d.activas.length, 'var(--naranja)')}
      ${kpi('Ingresaron hoy', d.ingresadosHoy, 'var(--azul)')}
      ${kpi('Entregados hoy', d.entregadosHoy, 'var(--verde)')}
      ${kpi('Cobrado hoy', d.cobradoHoy, 'var(--verde)', true)}
      ${kpi('Por cobrar', d.porCobrar, 'var(--amarillo)', true)}
      ${kpi('Mantenimientos por avisar', d.recordatorios, '#b18cf2')}
    </div>
    <div class="tablero">
      ${ACTIVOS.map((e) => { const i = estadoInfo(e); return `<div class="columna" style="--c:${i.color}"><h4>${esc(i.nombre)} <span class="chip" style="background:${i.color}22;color:${i.color}">${porEstado[e].length}</span></h4>
        ${porEstado[e].map((o) => `<div class="ot" onclick="abrirOrden('${o.id}')">
          <div class="top">${placaHtml(o.placa, o.vehiculo?.tipo)}<span class="cod">${esc(o.codigo)}</span></div>
          <div style="font-weight:600">${esc(vehTxt(o.vehiculo))}</div>
          <div class="suave" style="font-size:13px">${esc(o.cliente.nombre)}${o.mecanicoId ? ' · ' + esc(mecNombre(o.mecanicoId).split(' ')[0]) : ''}</div>
          <div class="suave" style="font-size:12.5px;margin-top:4px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${esc(o.motivo)}</div>
          <div class="top" style="margin:8px 0 0"><b>${plata(o.total)}</b>${o.prometido && o.prometido.slice(0, 10) < hoy && e !== 'listo' ? `<span class="tarde">${t('Entrega prometida')} ${fechaCorta(o.prometido.slice(0, 10))}</span>` : o.aprobacion === 'pendiente' ? `<span class="suave" style="font-size:12px">${t('Pendiente de aprobación')}</span>` : o.aprobacion === 'rechazada' ? `<span class="tarde">${t('No aprobada por el cliente')}</span>` : ''}</div>
        </div>`).join('') || `<div class="suave" style="font-size:13px;padding:6px">—</div>`}
      </div>`; }).join('')}
    </div>
    <div class="doble" style="margin-top:16px">
      <div class="tarjeta"><h3 style="font-size:24px">${t('Citas de hoy y mañana')}</h3>
        ${d.citas.length ? d.citas.map((c) => `<div class="renglon" style="margin-bottom:6px" onclick="ir('citas')"><div><b>${c.fecha === hoy ? t('Hoy') : t('Mañana')} ${esc(c.hora)}</b> · ${esc(c.nombre)} ${c.placa ? placaHtml(c.placa) : ''}<br><span class="suave">${esc(c.servicio)}</span></div><span class="chip" style="background:var(--panel2)">${t(c.estado === 'confirmada' ? 'Confirmada' : c.estado === 'solicitada' ? 'Solicitada' : c.estado === 'cumplida' ? 'Cumplida' : 'No vino')}</span></div>`).join('') : `<p class="suave">${t('No hay registros.')}</p>`}
      </div>
      <div class="tarjeta"><h3 style="font-size:24px">${t('Repuestos bajos')}</h3>
        ${d.bajos.length ? d.bajos.map((r) => `<div class="renglon" style="margin-bottom:6px" onclick="ir('inventario')"><span>${esc(r.nombre)}</span><span class="bajo">${r.stock} / ${r.minimo}</span></div>`).join('') : `<p class="suave">${t('No hay registros.')}</p>`}
      </div>
    </div>`;
  ponerFotos(); animarKpis();
}
async function cargarDemo() {
  try { await req('admin/demo', {}); CFG = (await req('admin/config')).config; aviso(t('Guardado')); ir('tablero'); }
  catch (e) { aviso(e.message, 'error'); }
}

/* ================= Órdenes ================= */
let FILTRO = { q: '', estado: 'activas', desde: sumarDias(hoyCol(), -60), hasta: hoyCol() };
async function ordenes() {
  $('#vista').innerHTML = `
    <div class="barra-filtros">
      <div><label data-t>Buscar</label><input id="f-q" value="${esc(FILTRO.q)}" placeholder="ABC123, nombre, marca…"></div>
      <div><label data-t>Estado</label><select id="f-estado"><option value="activas">${t('Activas')}</option><option value="">${t('Todas')}</option>${ESTADOS.map(([id]) => `<option value="${id}">${esc(estadoInfo(id).nombre)}</option>`).join('')}</select></div>
      <div><label>${t('Desde ')}</label><input type="date" id="f-desde" value="${FILTRO.desde}"></div>
      <div><label data-t>Hasta</label><input type="date" id="f-hasta" value="${FILTRO.hasta}"></div>
      <button class="btn-l" id="f-csv">CSV</button>
      <button class="btn-p" onclick="abrirOrden()">${t('Nueva orden')}</button>
    </div>
    <div id="lista-ordenes" class="envoltura-tabla"></div>`;
  traducirDom($('#vista'));
  $('#f-estado').value = FILTRO.estado;
  let tm;
  const recargar = async () => {
    FILTRO = { q: $('#f-q').value, estado: $('#f-estado').value, desde: $('#f-desde').value, hasta: $('#f-hasta').value };
    const d = await req('admin/ordenes?' + new URLSearchParams(FILTRO));
    window._ords = d.ordenes;
    $('#lista-ordenes').innerHTML = d.ordenes.length ? `<table class="tabla"><thead><tr><th>${t('Orden')}</th><th>${t('Placa')}</th><th>${t('Vehículo')}</th><th>${t('Cliente')}</th><th>${t('Estado')}</th><th>${t('Fecha')}</th><th class="n">${t('Total')}</th><th class="n">${t('Saldo')}</th></tr></thead><tbody>
      ${d.ordenes.map((o) => `<tr class="renglon-t" style="cursor:pointer" onclick="abrirOrden('${o.id}')"><td><b>${esc(o.codigo)}</b></td><td>${placaHtml(o.placa, o.vehiculo?.tipo)}</td><td>${esc(vehTxt(o.vehiculo))}</td><td>${esc(o.cliente.nombre)}</td><td>${chipEstado(o.estado)}</td><td>${fechaCorta(o.fecha)}</td><td class="n">${plata(o.total)}</td><td class="n" style="color:${o.saldo > 0 ? 'var(--naranja2)' : 'inherit'}">${plata(o.saldo)}</td></tr>`).join('')}
      </tbody></table>` : `<div class="vacio">${t('No hay registros.')}</div>`;
  };
  ['f-estado', 'f-desde', 'f-hasta'].forEach((id) => $('#' + id).addEventListener('change', recargar));
  $('#f-q').addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(recargar, 350); });
  $('#f-csv').onclick = () => {
    const filas = [['Orden', 'Fecha', 'Estado', 'Placa', 'Marca', 'Modelo', 'Cliente', 'Celular', 'Total', 'Pagado', 'Saldo']].concat((window._ords || []).map((o) => [o.codigo, o.fecha, estadoInfo(o.estado).nombre, o.placa, o.vehiculo?.marca, o.vehiculo?.modelo, o.cliente.nombre, o.cliente.celular, o.total, o.pagado, o.saldo]));
    descargar('ordenes-' + hoyCol() + '.csv', '\ufeff' + filas.map((f) => f.map((x) => `"${String(x ?? '').replace(/"/g, '""')}"`).join(';')).join('\n'), 'text/csv');
  };
  await recargar();
}
function descargar(nombre, contenido, tipo) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([contenido], { type: tipo })); a.download = nombre; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/* ================= Editor de la orden ================= */
let OT = null; // orden en edición
let firmaHecha = false;
async function abrirOrden(id, pre = {}) {
  if (!REP.length) REP = (await req('admin/repuestos')).repuestos;
  if (id) { const r = await req('admin/orden?id=' + encodeURIComponent(id)); OT = r.orden; }
  else {
    OT = { id: '', estado: 'recibido', placa: pre.placa || '', vehiculo: { tipo: 'carro', marca: '', modelo: '', anio: '', color: '', vin: '' }, cliente: { nombre: pre.nombre || '', celular: pre.celular || '', documento: '', email: '', direccion: '' }, km: '', combustible: 50, motivo: pre.motivo || '', diagnostico: '', recomendaciones: '', notaInterna: '', observaciones: '', inventario: {}, mecanicoId: '', prometido: '', items: [], descuento: 0, pagos: [], fotos: 0, ivaPct: CFG.ivaPct, historial: [], proximoMant: null, garantiaDias: CFG.garantiaDias, citaKey: pre.citaKey };
  }
  firmaHecha = false;
  const c = document.createElement('div'); c.className = 'cajon'; c.id = 'cajon';
  c.innerHTML = `<div class="hoja" id="hoja"></div>`;
  c.addEventListener('click', (e) => { if (e.target === c) cerrarOrden(); });
  $('#cajon')?.remove(); document.body.appendChild(c);
  pintarOrden();
  if (!id && pre.placa) buscarPlaca();
}
function cerrarOrden() { $('#cajon')?.remove(); if (VISTA === 'tablero' || VISTA === 'ordenes') ir(VISTA); }

function pintarOrden() {
  const o = OT, v = o.vehiculo, e = estadoInfo(o.estado), nueva = !o.id;
  const mecOpts = `<option value="">—</option>` + CFG.mecanicos.filter((m) => m.activo !== false || m.id === o.mecanicoId).map((m) => `<option value="${m.id}" ${m.id === o.mecanicoId ? 'selected' : ''}>${esc(m.nombre)}</option>`).join('');
  $('#hoja').innerHTML = `
  <div class="hoja-cab">
    <button class="btn-l btn-s" onclick="cerrarOrden()">${t('Cerrar')}</button>
    <b style="font:800 24px 'Barlow Condensed',sans-serif">${nueva ? t('Nueva orden') : esc(o.codigo)}</b>
    ${nueva ? '' : chipEstado(o.estado)}
    <span style="margin-left:auto;display:flex;gap:8px;flex-wrap:wrap">
      ${nueva ? '' : `<button class="btn-l btn-s" onclick="imprimirOrden()">${t('Imprimir orden')}</button>`}
      <button class="btn-p btn-s" onclick="guardarOrden()">${t('Guardar orden')}</button>
    </span>
  </div>
  <div class="hoja-cuerpo">
    ${nueva ? '' : `<div class="bloque"><h3><span class="num">0</span>${t('Estado')}</h3>
      <div class="estados-botones">${ESTADOS.filter(([id]) => id !== 'anulado').map(([id]) => { const i = estadoInfo(id); return `<button style="--c:${i.color}" class="${id === o.estado ? 'actual' : ''}" onclick="moverEstado('${id}')">${esc(i.nombre)}</button>`; }).join('')}</div>
      ${o.aprobacion ? `<p style="margin:12px 0 0">${o.aprobacion.estado === 'pendiente' ? `<span class="chip" style="background:#b18cf222;color:#b18cf2">${t('Pendiente de aprobación')}</span>` : o.aprobacion.estado === 'aprobada' ? `<span class="chip" style="background:#19c29f22;color:var(--verde)">${t('Aprobada por el cliente')} · ${fechaHora(o.aprobacion.fecha)}</span>` : `<span class="chip" style="background:#e5484d22;color:#ff8b8e">${t('No aprobada por el cliente')}${o.aprobacion.nota ? ': ' + esc(o.aprobacion.nota) : ''}</span>`}</p>` : ''}
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px">
        <a class="btn btn-wa btn-s" target="_blank" rel="noopener" href="${linkWa(o.cliente.celular, mensajeEstado(o))}">${t('Enviar por WhatsApp')}</a>
        <button class="btn-l btn-s" onclick="pedirAprobacion()">${t('Pedir aprobación')}</button>
        <button class="btn-l btn-s" onclick="copiar(linkCliente(OT))">${t('Copiar enlace')}</button>
        <a class="btn btn-l btn-s" target="_blank" href="${linkCliente(o)}">${t('Vista previa')}</a>
        <button class="btn-r btn-s" onclick="anularOrden()">${t('Anular orden')}</button>
      </div>
      <details style="margin-top:12px"><summary class="suave" style="cursor:pointer">${t('Historial')} (${o.historial.length})</summary><ul class="historial" style="margin-top:10px">${o.historial.slice().reverse().map((h) => `<li><b>${esc(estadoInfo(h.estado).nombre)}</b> <span class="suave" style="font-size:13px">${fechaHora(h.fecha)}</span>${h.nota ? ` · <span class="suave">${esc(h.nota)}</span>` : ''}</li>`).join('')}</ul></details>
    </div>`}

    <div class="bloque"><h3><span class="num">1</span>${t('Vehículo')} · ${t('Cliente')}</h3>
      <div class="fila">
        <div class="campo"><label>${t('Placa')}</label><input id="o-placa" value="${esc(o.placa)}" maxlength="8" style="text-transform:uppercase;font-weight:700;letter-spacing:2px" ${nueva ? '' : 'readonly'}></div>
        <div class="campo"><label>${t('Tipo')}</label><select id="o-tipo">${Object.entries(TIPOS).map(([k, n]) => `<option value="${k}" ${k === v.tipo ? 'selected' : ''}>${t(n)}</option>`).join('')}</select></div>
        <div class="campo"><label>${t('Marca')}</label><input id="o-marca" value="${esc(v.marca)}" list="marcas"></div>
        <div class="campo"><label>${t('Modelo')}</label><input id="o-modelo" value="${esc(v.modelo)}"></div>
        <div class="campo"><label>${t('Año')}</label><input id="o-anio" value="${esc(v.anio)}" inputmode="numeric" maxlength="4"></div>
        <div class="campo"><label>${t('Color')}</label><input id="o-color" value="${esc(v.color)}"></div>
        <div class="campo"><label>${t('VIN / chasis')}</label><input id="o-vin" value="${esc(v.vin)}"></div>
      </div>
      <div id="hoja-vida"></div>
      <div class="fila">
        <div class="campo"><label>${t('Nombre completo')}</label><input id="o-nombre" value="${esc(o.cliente.nombre)}"></div>
        <div class="campo"><label>${t('Celular')}</label><input id="o-cel" value="${esc(o.cliente.celular)}" inputmode="tel"></div>
        <div class="campo"><label>${t('Documento')}</label><input id="o-doc" value="${esc(o.cliente.documento)}"></div>
        <div class="campo"><label>${t('Correo')}</label><input id="o-email" value="${esc(o.cliente.email)}" type="email"></div>
        <div class="campo"><label>${t('Dirección')}</label><input id="o-dir" value="${esc(o.cliente.direccion)}"></div>
      </div>
      <datalist id="marcas">${['Chevrolet', 'Renault', 'Mazda', 'Kia', 'Hyundai', 'Toyota', 'Nissan', 'Volkswagen', 'Ford', 'Suzuki', 'Mitsubishi', 'Honda', 'Yamaha', 'AKT', 'Bajaj', 'TVS', 'Auteco', 'Hero', 'BMW', 'Mercedes-Benz', 'Jeep', 'Dodge', 'Fiat', 'Peugeot', 'Citroën', 'BYD', 'JAC', 'Foton', 'International', 'Hino', 'Isuzu', 'Kenworth'].map((m) => `<option value="${m}">`).join('')}</datalist>
    </div>

    <div class="bloque"><h3><span class="num">2</span>${t('Ingreso')}</h3>
      <div class="fila">
        <div class="campo"><label>${t('Kilometraje')}</label><input id="o-km" value="${esc(o.km)}" inputmode="numeric"></div>
        <div class="campo"><label>${t('Combustible')}</label><div class="combustible"><input type="range" id="o-comb" min="0" max="100" step="5" value="${o.combustible ?? 50}"><span class="medidor"><i id="o-comb-i" style="width:${o.combustible ?? 50}%"></i></span><b id="o-comb-t">${o.combustible ?? 50}%</b></div></div>
      </div>
      <label>${t('Inventario de ingreso')}</label>
      <div class="checks" style="margin-bottom:14px">${INVENTARIO.map(([k, n]) => `<label class="check"><input type="checkbox" data-inv="${k}" ${o.inventario[k] ? 'checked' : ''}>${t(n)}</label>`).join('')}</div>
      <div class="campo"><label>${t('Observaciones del ingreso (golpes, rayones)')}</label><textarea id="o-obs">${esc(o.observaciones)}</textarea></div>
      <label>${t('Fotos del ingreso')}</label>
      <div class="fotos" id="o-fotos" style="margin-bottom:10px"></div>
      <label class="btn btn-l btn-s" style="display:inline-flex;text-transform:none;letter-spacing:0;color:var(--texto)">${t('Agregar foto')}<input type="file" accept="image/*" capture="environment" multiple id="o-foto-in" hidden></label>
      <div class="firma-caja" style="margin-top:16px"><label>${t('Firma del cliente')} ${o.tieneFirma ? `<span class="chip" style="background:#19c29f22;color:var(--verde);text-transform:none">${t('Firmado por el cliente')}</span>` : ''}</label>
        ${o.tieneFirma ? `<img src="/api/foto?id=${encodeURIComponent(o.id)}&t=${o.token}&i=firma" style="background:#f6f7f9;border-radius:10px;max-height:120px">` : `<canvas id="firma"></canvas><button class="btn-l btn-s" style="margin-top:6px" onclick="limpiarFirma()">${t('Limpiar')}</button>`}
      </div>
    </div>

    <div class="bloque"><h3><span class="num">3</span>${t('Diagnóstico')}</h3>
      <div class="campo"><label>${t('Motivo de ingreso')}</label><textarea id="o-motivo">${esc(o.motivo)}</textarea></div>
      <div class="campo"><label>${t('Diagnóstico del técnico')}</label><textarea id="o-diag">${esc(o.diagnostico)}</textarea></div>
      <div class="campo"><label>${t('Recomendaciones')}</label><textarea id="o-recom" style="min-height:60px">${esc(o.recomendaciones)}</textarea></div>
      <div class="campo"><label>${t('Nota interna (no la ve el cliente)')}</label><textarea id="o-interna" style="min-height:50px">${esc(o.notaInterna)}</textarea></div>
      <div class="fila">
        <div class="campo"><label>${t('Mecánico responsable')}</label><select id="o-mec">${mecOpts}</select></div>
        <div class="campo"><label>${t('Entrega prometida')}</label><input type="datetime-local" id="o-prom" value="${esc(o.prometido && o.prometido.length === 10 ? o.prometido + 'T17:00' : o.prometido)}"></div>
      </div>
    </div>

    <div class="bloque"><h3><span class="num">4</span>${t('Trabajo')}</h3>
      <div class="envoltura-tabla"><table class="tabla items-ed" id="o-items"></table></div>
      <div class="agregar">
        <select id="a-cat" style="flex:1 1 220px"><option value="">${t('Servicio del catálogo')}…</option>${CFG.servicios.map((s, i) => `<option value="${i}">${esc(LANG === 'en' && s.nombreEn ? s.nombreEn : s.nombre)} · ${plata(s.precio)}</option>`).join('')}</select>
        <div class="rel" style="flex:1 1 240px"><input id="a-rep" placeholder="${esc(t('Repuesto del inventario'))}…" autocomplete="off"><div class="sugerencias oculto" id="a-sug"></div></div>
        <button class="btn-l" onclick="escanear(agregarPorCodigo)">${t('Escanear código')}</button>
        <button class="btn-l" onclick="agregarItem({tipo:'servicio',desc:'',cant:1,precio:0})">+ ${t('Mano de obra')}</button>
        <button class="btn-l" onclick="agregarItem({tipo:'repuesto',desc:'',cant:1,precio:0})">+ ${t('Repuestos')}</button>
      </div>
    </div>

    <div class="bloque"><h3><span class="num">5</span>${t('Cobro')}</h3>
      <div class="doble">
        <div>
          <div class="fila"><div class="campo"><label>${t('Descuento')}</label><input id="o-desc" value="${o.descuento || 0}" inputmode="numeric"></div><div class="campo"><label>${t('IVA %')}</label><input value="${o.ivaPct}" readonly></div></div>
          <div class="totales" id="o-totales"></div>
        </div>
        <div>
          <label>${t('Pagos')}</label><div id="o-pagos"></div>
          ${nueva ? `<p class="suave" style="font-size:13px">${t('Guardar orden')} → ${t('Registrar pago')}</p>` : `<div class="fila" style="margin-top:10px"><div class="campo"><label>${t('Valor')}</label><input id="p-valor" inputmode="numeric"></div><div class="campo"><label>${t('Medio')}</label><select id="p-medio">${Object.entries(MEDIOS).map(([k, n]) => `<option value="${k}">${t(n)}</option>`).join('')}</select></div></div>
          <div class="campo"><input id="p-nota" placeholder="${esc(t('Nota (opcional)'))}"></div><button class="btn-v btn-s" onclick="registrarPago()">${t('Registrar pago')}</button>`}
        </div>
      </div>
    </div>

    <div class="bloque"><h3><span class="num">6</span>${t('Próximo mantenimiento')} · ${t('Garantía')}</h3>
      <div class="fila">
        <div class="campo"><label>${t('Próx. mantenimiento (fecha)')}</label><input type="date" id="o-pm-fecha" value="${esc(o.proximoMant?.fecha || '')}"></div>
        <div class="campo"><label>${t('Próx. mantenimiento (km)')}</label><input id="o-pm-km" value="${esc(o.proximoMant?.km || '')}" inputmode="numeric"></div>
        <div class="campo"><label>${t('Qué toca hacer')}</label><input id="o-pm-nota" value="${esc(o.proximoMant?.nota || '')}"></div>
        <div class="campo"><label>${t('Días de garantía')}</label><input id="o-gar" value="${esc(o.garantiaDias ?? CFG.garantiaDias)}" inputmode="numeric"></div>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap">${[[90, 5000, 'Cambio de aceite'], [180, 10000, 'Mantenimiento general'], [365, 20000, 'Revisión de frenos y suspensión']].map(([d, k, n]) => `<button class="btn-l btn-s" onclick="sugerirMant(${d},${k},'${n}')">+${d} ${t('días')} / +${k.toLocaleString('es-CO')} km</button>`).join('')}</div>
    </div>
    <div style="display:flex;justify-content:flex-end;gap:10px;padding-bottom:40px"><button class="btn-l" onclick="cerrarOrden()">${t('Cerrar')}</button><button class="btn-p" onclick="guardarOrden()">${t('Guardar orden')}</button></div>
  </div>`;
  // Eventos
  $('#o-comb').addEventListener('input', (ev) => { $('#o-comb-i').style.width = ev.target.value + '%'; $('#o-comb-t').textContent = ev.target.value + '%'; });
  if (!o.id) $('#o-placa').addEventListener('change', buscarPlaca);
  else verHojaVida(o.placa);
  $('#o-desc').addEventListener('input', () => { OT.descuento = Number($('#o-desc').value.replace(/\D/g, '')) || 0; pintarTotales(); });
  $('#a-cat').addEventListener('change', (ev) => { const s = CFG.servicios[ev.target.value]; if (s) agregarItem({ tipo: 'servicio', desc: s.nombre, cant: 1, precio: s.precio, mecanicoId: $('#o-mec').value }); ev.target.value = ''; });
  $('#a-rep').addEventListener('input', sugerirRepuestos);
  $('#a-rep').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); agregarPorCodigo(ev.target.value); } });
  document.addEventListener('click', (ev) => { if (!ev.target.closest('.rel')) $('#a-sug')?.classList.add('oculto'); });
  $('#o-foto-in').addEventListener('change', subirFotos);
  if ($('#firma')) prepararFirma($('#firma'));
  pintarItems(); pintarPagos(); pintarFotos();
}

function leerFormulario() {
  const o = OT;
  if (!o.id) o.placa = $('#o-placa').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  o.vehiculo = { tipo: $('#o-tipo').value, marca: $('#o-marca').value, modelo: $('#o-modelo').value, anio: $('#o-anio').value, color: $('#o-color').value, vin: $('#o-vin').value };
  o.cliente = { nombre: $('#o-nombre').value, celular: $('#o-cel').value, documento: $('#o-doc').value, email: $('#o-email').value, direccion: $('#o-dir').value };
  o.km = $('#o-km').value.replace(/\D/g, ''); o.combustible = Number($('#o-comb').value);
  o.inventario = {}; $$('[data-inv]').forEach((c) => (o.inventario[c.dataset.inv] = c.checked));
  o.observaciones = $('#o-obs').value; o.motivo = $('#o-motivo').value; o.diagnostico = $('#o-diag').value; o.recomendaciones = $('#o-recom').value; o.notaInterna = $('#o-interna').value;
  o.mecanicoId = $('#o-mec').value; o.prometido = $('#o-prom').value;
  o.descuento = Number($('#o-desc').value.replace(/\D/g, '')) || 0;
  o.proximoMant = { fecha: $('#o-pm-fecha').value, km: $('#o-pm-km').value.replace(/\D/g, ''), nota: $('#o-pm-nota').value };
  o.garantiaDias = $('#o-gar').value;
  if (firmaHecha && $('#firma')) o.firma = $('#firma').toDataURL('image/png');
  return o;
}
const ERR = { placa_invalida: 'Placa', nombre_invalido: 'Nombre completo', celular_invalido: 'Celular' };
async function guardarOrden(extra = {}) {
  const o = leerFormulario();
  try {
    const r = await req('admin/orden', { orden: o, ...extra });
    const cita = o.citaKey;
    OT = r.orden;
    if (cita) { try { const cs = (await req('admin/citas?desde=' + cita.split('/')[1] + '&hasta=' + cita.split('/')[1])).citas.find((c) => c.key === cita); if (cs) await req('admin/cita', { cita: { ...cs, estado: 'cumplida', ordenId: OT.id } }); } catch {} }
    REP = (await req('admin/repuestos')).repuestos;
    firmaHecha = false; pintarOrden(); aviso(t('Guardado') + ' · ' + OT.codigo);
    return true;
  } catch (e) { aviso(ERR[e.message] ? (LANG === 'en' ? 'Check: ' : 'Revisa: ') + t(ERR[e.message]) : e.message, 'error'); return false; }
}
async function moverEstado(estado) {
  if (estado === OT.estado) return;
  if (await guardarOrden({ estado })) {
    if (OT.cliente.celular && confirm(t('Enviar por WhatsApp') + '?')) window.open(linkWa(OT.cliente.celular, mensajeEstado(OT)), '_blank');
  }
}
async function pedirAprobacion() {
  if (!OT.items.length) { aviso(t('Trabajos y repuestos') + ': 0', 'error'); return; }
  if (await guardarOrden({ pedirAprobacion: true })) window.open(linkWa(OT.cliente.celular, mensajeEstado(OT)), '_blank');
}
async function anularOrden() {
  const m = prompt(t('Anular orden') + ' ' + OT.codigo + ' — ' + t('Motivo (opcional)'));
  if (m === null) return;
  await req('admin/orden-anular', { id: OT.id, motivo: m });
  aviso(t('Anulado')); cerrarOrden();
}
function sugerirMant(dias, km, nota) {
  $('#o-pm-fecha').value = sumarDias(hoyCol(), dias);
  const kmAct = Number($('#o-km').value.replace(/\D/g, '')) || 0;
  if (kmAct) $('#o-pm-km').value = kmAct + km;
  $('#o-pm-nota').value = nota;
}
function copiar(txt) { navigator.clipboard?.writeText(txt).then(() => aviso(t('Enlace copiado'))).catch(() => prompt('', txt)); }

function totalesOT() {
  const it = OT.items;
  const mano = it.filter((i) => i.tipo === 'servicio').reduce((a, i) => a + i.cant * i.precio, 0);
  const rep = it.filter((i) => i.tipo !== 'servicio').reduce((a, i) => a + i.cant * i.precio, 0);
  const sub = mano + rep, desc = Math.min(sub, OT.descuento || 0), base = sub - desc, iva = Math.round(base * (OT.ivaPct || 0) / 100);
  const pagado = (OT.pagos || []).reduce((a, p) => a + p.valor, 0);
  return { mano, rep, desc, iva, total: base + iva, pagado, saldo: base + iva - pagado };
}
function mensajeEstado(o) {
  const n = (o.cliente.nombre || '').split(' ')[0], veh = `${vehTxt(o.vehiculo)} ${o.placa}`.trim(), link = o.id ? linkCliente(o) : '', T = totalesOT();
  const es = {
    recibido: `Hola ${n}, en ${CFG.nombre} recibimos tu ${veh}. Orden ${o.codigo}. Aquí ves fotos, inventario y el estado en vivo: ${link}`,
    diagnostico: `Hola ${n}, estamos haciendo el diagnóstico de tu ${veh} (orden ${o.codigo}). Te avisamos apenas tengamos la cotización: ${link}`,
    cotizado: `Hola ${n}, la cotización de tu ${veh} está lista por ${plata(T.total)}. Revísala y apruébala aquí: ${link}`,
    aprobado: `Hola ${n}, gracias por aprobar. Empezamos el trabajo de tu ${veh}. Síguelo aquí: ${link}`,
    reparacion: `Hola ${n}, ya estamos trabajando en tu ${veh}. Síguelo en vivo: ${link}`,
    repuestos: `Hola ${n}, tu ${veh} está esperando repuestos. Te avisamos apenas lleguen: ${link}`,
    listo: `Hola ${n}, tu ${veh} está listo para entregar. Total ${plata(T.total)}${T.pagado ? ', saldo ' + plata(T.saldo) : ''}. Horario: ${CFG.horario}. Detalle: ${link}`,
    entregado: `Gracias por confiar en ${CFG.nombre}, ${n}. Tu ${veh} tiene ${o.garantiaDias || CFG.garantiaDias} días de garantía.${o.proximoMant?.fecha ? ' Próximo mantenimiento: ' + fechaLarga(o.proximoMant.fecha) + (o.proximoMant.km ? ' o ' + Number(o.proximoMant.km).toLocaleString('es-CO') + ' km' : '') + '.' : ''} Detalle: ${link}`,
  };
  const en = {
    recibido: `Hi ${n}, ${CFG.nombre} received your ${veh}. Order ${o.codigo}. See photos, inventory and live status here: ${link}`,
    diagnostico: `Hi ${n}, we are diagnosing your ${veh} (order ${o.codigo}). We will send the quote soon: ${link}`,
    cotizado: `Hi ${n}, the quote for your ${veh} is ready: ${plata(T.total)}. Review and approve it here: ${link}`,
    aprobado: `Hi ${n}, thanks for approving. We started working on your ${veh}: ${link}`,
    reparacion: `Hi ${n}, we are working on your ${veh}. Follow it live: ${link}`,
    repuestos: `Hi ${n}, your ${veh} is waiting for parts. We will let you know when they arrive: ${link}`,
    listo: `Hi ${n}, your ${veh} is ready for pickup. Total ${plata(T.total)}${T.pagado ? ', balance ' + plata(T.saldo) : ''}. Hours: ${CFG.horario}. Details: ${link}`,
    entregado: `Thank you for trusting ${CFG.nombre}, ${n}. Your ${veh} has a ${o.garantiaDias || CFG.garantiaDias}-day warranty. Details: ${link}`,
  };
  return (LANG === 'en' ? en : es)[o.estado] || link;
}

/* Hoja de vida por placa */
async function buscarPlaca() {
  const placa = $('#o-placa').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  $('#o-placa').value = placa;
  if (placa.length < 3) return;
  const d = await req('admin/vehiculo?placa=' + placa);
  if (!d.vehiculo) { $('#hoja-vida').innerHTML = ''; return; }
  const v = d.vehiculo;
  const pon = (id, val) => { if (val && !$(id).value) $(id).value = val; };
  $('#o-tipo').value = v.tipo || 'carro';
  pon('#o-marca', v.marca); pon('#o-modelo', v.modelo); pon('#o-anio', v.anio); pon('#o-color', v.color); pon('#o-vin', v.vin);
  if (d.cliente) { pon('#o-nombre', d.cliente.nombre); pon('#o-cel', d.cliente.celular); pon('#o-doc', d.cliente.documento); pon('#o-email', d.cliente.email); pon('#o-dir', d.cliente.direccion); }
  pintarHojaVida(d);
}
async function verHojaVida(placa) { try { pintarHojaVida(await req('admin/vehiculo?placa=' + placa)); } catch {} }
function pintarHojaVida(d) {
  if (!d.vehiculo) return;
  const otras = d.ordenes.filter((x) => x.id !== OT.id);
  if (!otras.length) { $('#hoja-vida').innerHTML = ''; return; }
  $('#hoja-vida').innerHTML = `<details class="tarjeta" style="margin-bottom:14px;background:var(--panel2)" open><summary style="cursor:pointer;font-weight:700">${t('Hoja de vida')} · ${otras.length} ${t('Visitas').toLowerCase()} · ${Number(d.vehiculo.km || 0).toLocaleString('es-CO')} km</summary>
    ${d.vehiculo.notas ? `<p class="suave">${esc(d.vehiculo.notas)}</p>` : ''}
    ${otras.slice(0, 6).map((x) => `<div style="padding:8px 0;border-bottom:1px solid var(--linea);font-size:14px"><b>${esc(x.codigo)}</b> · ${fechaCorta(x.fecha)} · ${Number(x.km || 0).toLocaleString('es-CO')} km ${chipEstado(x.estado)}<br><span class="suave">${esc(x.items.join(', ') || x.motivo)}</span></div>`).join('')}</details>`;
}

/* Ítems del trabajo */
function agregarItem(i) { leerItems(); OT.items.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), cant: 1, costo: 0, mecanicoId: i.tipo === 'servicio' ? $('#o-mec')?.value || '' : '', ...i }); pintarItems(); }
function leerItems() {
  $$('#o-items tbody tr').forEach((tr) => {
    const it = OT.items.find((x) => x.id === tr.dataset.id); if (!it) return;
    it.desc = $('.i-desc', tr).value; it.cant = Math.max(0, Number($('.i-cant', tr).value) || 0); it.precio = Number($('.i-precio', tr).value.replace(/\D/g, '')) || 0;
    const m = $('.i-mec', tr); if (m) it.mecanicoId = m.value;
  });
}
function pintarItems() {
  const mec = (sel) => `<select class="i-mec"><option value="">—</option>${CFG.mecanicos.map((m) => `<option value="${m.id}" ${m.id === sel ? 'selected' : ''}>${esc(m.nombre.split(' ')[0])}</option>`).join('')}</select>`;
  $('#o-items').innerHTML = OT.items.length ? `<thead><tr><th>${t('Tipo')}</th><th>${t('Descripción')}</th><th style="width:70px">${t('Cant.')}</th><th style="width:120px">${t('Precio')}</th><th>${t('Mecánico')}</th><th class="n">${t('Subtotal')}</th><th></th></tr></thead><tbody>
    ${OT.items.map((i) => { const r = i.repuestoId ? REP.find((x) => x.id === i.repuestoId) : null; return `<tr data-id="${i.id}">
      <td><span class="tipo ${i.tipo}">${i.tipo === 'servicio' ? t('Mano de obra') : t('Repuestos')}</span></td>
      <td><input class="i-desc" value="${esc(i.desc)}">${r ? `<small class="suave">${esc(r.codigo || '')} · ${t('Stock')}: ${r.stock}</small>` : ''}</td>
      <td><input class="i-cant" value="${i.cant}" inputmode="decimal"></td>
      <td><input class="i-precio" value="${i.precio}" inputmode="numeric"></td>
      <td>${i.tipo === 'servicio' ? mec(i.mecanicoId) : ''}</td>
      <td class="n i-sub">${plata(i.cant * i.precio)}</td>
      <td><button class="btn-r btn-s" onclick="quitarItem('${i.id}')">${t('Borrar')}</button></td></tr>`; }).join('')}</tbody>` : `<tbody><tr><td class="suave">${t('No hay registros.')}</td></tr></tbody>`;
  $$('#o-items input').forEach((inp) => inp.addEventListener('input', () => { leerItems(); $$('#o-items tbody tr').forEach((tr) => { const it = OT.items.find((x) => x.id === tr.dataset.id); if (it) $('.i-sub', tr).textContent = plata(it.cant * it.precio); }); pintarTotales(); }));
  $$('#o-items select').forEach((s) => s.addEventListener('change', leerItems));
  pintarTotales();
}
function quitarItem(id) { leerItems(); OT.items = OT.items.filter((x) => x.id !== id); pintarItems(); }
function pintarTotales() {
  const T = totalesOT();
  $('#o-totales').innerHTML = `<div><span>${t('Mano de obra')}</span><b>${plata(T.mano)}</b></div><div><span>${t('Repuestos')}</span><b>${plata(T.rep)}</b></div>
    ${T.desc ? `<div><span>${t('Descuento')}</span><b>- ${plata(T.desc)}</b></div>` : ''}${T.iva ? `<div><span>${t('IVA')} ${OT.ivaPct}%</span><b>${plata(T.iva)}</b></div>` : ''}
    <div class="grande"><span>${t('Total')}</span><span>${plata(T.total)}</span></div>
    <div><span>${t('Abonado')}</span><b>${plata(T.pagado)}</b></div><div><span>${t('Saldo')}</span><b style="color:${T.saldo > 0 ? 'var(--naranja2)' : 'var(--verde)'}">${plata(T.saldo)}</b></div>`;
}
function sugerirRepuestos() {
  const q = $('#a-rep').value.toLowerCase().trim(), box = $('#a-sug');
  if (!q) { box.classList.add('oculto'); return; }
  const r = REP.filter((x) => [x.nombre, x.codigo, x.marca].join(' ').toLowerCase().includes(q)).slice(0, 12);
  box.innerHTML = r.map((x) => `<div onclick="agregarRepuesto('${x.id}')"><b>${esc(x.nombre)}</b> <span class="suave">${esc(x.marca || '')} · ${esc(x.codigo || '')}</span><br>${plata(x.precio)} · <span class="${x.stock <= 0 ? 'bajo' : x.stock <= x.minimo ? 'bajo' : 'suave'}">${t('Stock')}: ${x.stock}${x.stock <= 0 ? ' · ' + t('sin stock') : ''}</span></div>`).join('') || `<div class="suave">${t('No hay registros.')}</div>`;
  box.classList.remove('oculto');
}
function agregarRepuesto(id) {
  const r = REP.find((x) => x.id === id); if (!r) return;
  leerItems();
  const ya = OT.items.find((i) => i.repuestoId === id);
  if (ya) ya.cant += 1; else OT.items.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), tipo: 'repuesto', repuestoId: id, desc: r.nombre, cant: 1, precio: r.precio, costo: r.costo });
  $('#a-rep').value = ''; $('#a-sug').classList.add('oculto'); pintarItems();
}
function agregarPorCodigo(codigo) {
  codigo = String(codigo || '').trim();
  const r = REP.find((x) => x.codigo && x.codigo === codigo);
  if (r) agregarRepuesto(r.id); else if (codigo) aviso(t('Código no encontrado en inventario') + ': ' + codigo, 'error');
}

/* Pagos */
function pintarPagos() {
  $('#o-pagos').innerHTML = (OT.pagos || []).map((p) => `<div class="renglon" style="margin-bottom:6px;cursor:default"><span>${fechaCorta(p.fecha)} · ${t(MEDIOS[p.medio] || p.medio)}${p.nota ? ' · <span class="suave">' + esc(p.nota) + '</span>' : ''}</span><span><b>${plata(p.valor)}</b> <button class="btn-r btn-s" onclick="borrarPago('${p.id}')">${t('Borrar')}</button></span></div>`).join('') || `<p class="suave">—</p>`;
  if ($('#p-valor') && !$('#p-valor').value) { const s = totalesOT().saldo; if (s > 0) $('#p-valor').placeholder = String(s); }
}
async function registrarPago() {
  const valor = Number(($('#p-valor').value || $('#p-valor').placeholder).replace(/\D/g, ''));
  if (!valor) return;
  const r = await req('admin/pago', { id: OT.id, valor, medio: $('#p-medio').value, nota: $('#p-nota').value });
  OT.pagos = r.pagos; $('#p-valor').value = ''; $('#p-nota').value = ''; pintarPagos(); pintarTotales(); aviso(t('Guardado'));
}
async function borrarPago(pid) {
  if (!confirm(t('Borrar') + '?')) return;
  const r = await req('admin/pago-borrar', { id: OT.id, pagoId: pid }); OT.pagos = r.pagos; pintarPagos(); pintarTotales();
}

/* Fotos del ingreso */
function pintarFotos() {
  const o = OT;
  $('#o-fotos').innerHTML = Array.from({ length: o.fotos || 0 }, (_, i) => `<div class="rel"><img src="/api/foto?id=${encodeURIComponent(o.id)}&t=${o.token}&i=${i}&v=${o.fotos}" onclick="verFoto(this.src)"><button class="btn-r btn-s" style="position:absolute;top:4px;right:4px;padding:3px 7px" onclick="borrarFoto(${i})">x</button></div>`).join('');
}
function verFoto(src) { const d = document.createElement('div'); d.className = 'visor'; d.innerHTML = `<img src="${src}">`; d.onclick = () => d.remove(); document.body.appendChild(d); }
function comprimir(file, max = 1280, calidad = 0.72) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src); res(c.toDataURL('image/jpeg', calidad)); };
    img.onerror = rej; img.src = URL.createObjectURL(file);
  });
}
async function subirFotos(ev) {
  const files = [...ev.target.files]; ev.target.value = '';
  if (!files.length) return;
  if (!OT.id && !(await guardarOrden())) return;
  for (const f of files) {
    try { const data = await comprimir(f); const r = await req('admin/foto', { id: OT.id, data }); OT.fotos = r.fotos; pintarFotos(); }
    catch (e) { aviso(e.message, 'error'); }
  }
}
async function borrarFoto(i) { if (!confirm(t('Borrar') + '?')) return; const r = await req('admin/foto-borrar', { id: OT.id, i }); OT.fotos = r.fotos; pintarFotos(); }

/* Firma */
function prepararFirma(c) {
  const ctx = c.getContext('2d');
  const ajustar = () => { const r = c.getBoundingClientRect(); c.width = r.width * 2; c.height = r.height * 2; ctx.scale(2, 2); ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.strokeStyle = '#111'; };
  ajustar();
  let dib = false;
  const pos = (e) => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  c.addEventListener('pointerdown', (e) => { dib = true; c.setPointerCapture(e.pointerId); ctx.beginPath(); ctx.moveTo(...pos(e)); });
  c.addEventListener('pointermove', (e) => { if (!dib) return; ctx.lineTo(...pos(e)); ctx.stroke(); firmaHecha = true; });
  c.addEventListener('pointerup', () => (dib = false));
}
function limpiarFirma() { const c = $('#firma'); c.getContext('2d').clearRect(0, 0, c.width, c.height); firmaHecha = false; }

/* Imprimir la orden */
function imprimirOrden() {
  leerFormulario();
  const o = OT, v = o.vehiculo, T = totalesOT();
  const inv = INVENTARIO.map(([k, n]) => `${o.inventario[k] ? '[X]' : '[ ]'} ${t(n)}`).join(' &nbsp; ');
  $('#impresion').innerHTML = `
  <div class="cab"><div><h1>${esc(CFG.nombre)}</h1>${CFG.nit ? 'NIT ' + esc(CFG.nit) + '<br>' : ''}${esc([CFG.direccion, CFG.ciudad].filter(Boolean).join(' · '))}<br>${esc([CFG.whatsapp, CFG.telefono, CFG.email].filter(Boolean).join(' · '))}</div>
  <div style="text-align:right"><h1>${t('Orden')} ${esc(o.codigo)}</h1>${fechaHora(o.creado)}<br>${t('Estado')}: <b>${esc(estadoInfo(o.estado).nombre)}</b></div></div>
  <table><tr><th>${t('Placa')}</th><td><b>${esc(o.placa)}</b></td><th>${t('Vehículo')}</th><td>${esc(t(TIPOS[v.tipo]))} ${esc(vehTxt(v))} ${esc(v.color)}</td><th>${t('Kilometraje')}</th><td>${Number(o.km || 0).toLocaleString('es-CO')} km</td><th>${t('Combustible')}</th><td>${o.combustible}%</td></tr>
  <tr><th>${t('Cliente')}</th><td colspan="3">${esc(o.cliente.nombre)} ${o.cliente.documento ? '· ' + esc(o.cliente.documento) : ''}</td><th>${t('Celular')}</th><td>${esc(o.cliente.celular)}</td><th>${t('Mecánico')}</th><td>${esc(mecNombre(o.mecanicoId))}</td></tr></table>
  <p><b>${t('Inventario de ingreso')}:</b> ${inv}</p>
  ${o.observaciones ? `<p><b>${t('Observaciones del ingreso (golpes, rayones)')}:</b> ${esc(o.observaciones)}</p>` : ''}
  <p><b>${t('Motivo de ingreso')}:</b> ${esc(o.motivo)}</p>
  ${o.diagnostico ? `<p><b>${t('Diagnóstico')}:</b> ${esc(o.diagnostico)}</p>` : ''}
  <table><tr><th>${t('Tipo')}</th><th>${t('Descripción')}</th><th class="n">${t('Cant.')}</th><th class="n">${t('Precio')}</th><th class="n">${t('Subtotal')}</th></tr>
  ${o.items.map((i) => `<tr><td>${i.tipo === 'servicio' ? t('Mano de obra') : t('Repuestos')}</td><td>${esc(i.desc)}</td><td class="n">${i.cant}</td><td class="n">${plata(i.precio)}</td><td class="n">${plata(i.cant * i.precio)}</td></tr>`).join('')}
  <tr><td colspan="4" class="n">${t('Mano de obra')} / ${t('Repuestos')}</td><td class="n">${plata(T.mano)} / ${plata(T.rep)}</td></tr>
  ${T.desc ? `<tr><td colspan="4" class="n">${t('Descuento')}</td><td class="n">-${plata(T.desc)}</td></tr>` : ''}${T.iva ? `<tr><td colspan="4" class="n">${t('IVA')} ${o.ivaPct}%</td><td class="n">${plata(T.iva)}</td></tr>` : ''}
  <tr><th colspan="4" class="n">${t('Total')}</th><th class="n">${plata(T.total)}</th></tr><tr><td colspan="4" class="n">${t('Abonado')} / ${t('Saldo')}</td><td class="n">${plata(T.pagado)} / ${plata(T.saldo)}</td></tr></table>
  ${o.recomendaciones ? `<p><b>${t('Recomendaciones')}:</b> ${esc(o.recomendaciones)}</p>` : ''}
  ${o.proximoMant?.fecha || o.proximoMant?.km ? `<p><b>${t('Próximo mantenimiento')}:</b> ${o.proximoMant.fecha ? fechaLarga(o.proximoMant.fecha) : ''} ${o.proximoMant.km ? '· ' + Number(o.proximoMant.km).toLocaleString('es-CO') + ' km' : ''} ${esc(o.proximoMant.nota || '')}</p>` : ''}
  <p style="font-size:10px"><b>${t('Condiciones')}:</b> ${esc(CFG.terminos)} ${t('Garantía')}: ${esc(o.garantiaDias)} ${t('días')}.</p>
  <div class="firmas"><div>${o.tieneFirma ? `<img class="firma" src="/api/foto?id=${encodeURIComponent(o.id)}&t=${o.token}&i=firma"><br>` : '<br><br><br>'}${t('Firma del cliente')}</div><div><br><br><br>${t('Recibido por')} · ${esc(CFG.nombre)}</div></div>
  <p style="font-size:9px;text-align:center;margin-top:10px">${t('Hecho por Vibras Positivas HM')}</p>`;
  const imgs = $$('#impresion img');
  if (!imgs.length) return window.print();
  Promise.all(imgs.map((i) => (i.complete ? 1 : new Promise((r) => { i.onload = i.onerror = r; })))).then(() => window.print());
}

/* ================= Escáner de código de barras ================= */
async function escanear(alLeer) {
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="tarjeta"><h3 style="font-size:24px">${t('Escanear código')}</h3><video playsinline muted></video><p class="suave" id="esc-msg">${t('Apunta al código de barras')}</p><div class="fila"><input id="esc-manual" placeholder="${esc(t('Código'))}"><button class="btn-p" id="esc-ok">${t('Agregar')}</button></div><button class="btn-l" style="margin-top:10px;width:100%" id="esc-cerrar">${t('Cerrar')}</button></div>`;
  document.body.appendChild(m);
  let stream, vivo = true;
  const fin = (codigo) => { vivo = false; stream?.getTracks().forEach((tr) => tr.stop()); m.remove(); if (codigo) alLeer(codigo); };
  $('#esc-cerrar', m).onclick = () => fin();
  $('#esc-ok', m).onclick = () => fin($('#esc-manual', m).value);
  $('#esc-manual', m).addEventListener('keydown', (e) => { if (e.key === 'Enter') fin(e.target.value); });
  if (!('BarcodeDetector' in window) || !navigator.mediaDevices) { $('#esc-msg', m).textContent = t('Cámara no disponible en este navegador. Escribe el código o usa un lector USB.'); $('video', m).remove(); $('#esc-manual', m).focus(); return; }
  try {
    const det = new BarcodeDetector();
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    const vid = $('video', m); vid.srcObject = stream; await vid.play();
    const ciclo = async () => { if (!vivo) return; try { const r = await det.detect(vid); if (r.length) { navigator.vibrate?.(80); return fin(r[0].rawValue); } } catch {} requestAnimationFrame(ciclo); };
    ciclo();
  } catch { $('#esc-msg', m).textContent = t('Cámara no disponible en este navegador. Escribe el código o usa un lector USB.'); }
}

/* ================= Vehículos ================= */
async function vehiculos() {
  const d = await req('admin/vehiculos');
  $('#vista').innerHTML = `<div class="barra-filtros"><div><label>${t('Buscar')}</label><input id="v-q" placeholder="ABC123, Mazda, nombre…"></div></div><div id="v-lista" class="envoltura-tabla"></div>`;
  const pinta = () => {
    const q = $('#v-q').value.toLowerCase();
    const arr = d.vehiculos.filter((v) => [v.placa, v.marca, v.modelo, v.propietario, v.celular].join(' ').toLowerCase().includes(q));
    $('#v-lista').innerHTML = arr.length ? `<table class="tabla"><thead><tr><th>${t('Placa')}</th><th>${t('Vehículo')}</th><th>${t('Propietario')}</th><th>${t('Celular')}</th><th class="n">${t('Kilometraje')}</th><th class="n">${t('Visitas')}</th><th>${t('Última visita')}</th><th>${t('Próximo mantenimiento')}</th></tr></thead><tbody>
      ${arr.map((v) => `<tr style="cursor:pointer" onclick="fichaVehiculo('${v.placa}')"><td>${placaHtml(v.placa, v.tipo)}</td><td>${esc(vehTxt(v))}</td><td>${esc(v.propietario || '')}</td><td>${esc(v.celular || '')}</td><td class="n">${Number(v.km || 0).toLocaleString('es-CO')}</td><td class="n">${v.visitas}</td><td>${fechaCorta(v.ultimaVisita)}</td><td>${v.proximoMant?.fecha ? fechaCorta(v.proximoMant.fecha) : ''}</td></tr>`).join('')}</tbody></table>` : `<div class="vacio">${t('No hay registros.')}</div>`;
  };
  $('#v-q').addEventListener('input', pinta); pinta();
}
async function fichaVehiculo(placa) {
  const d = await req('admin/vehiculo?placa=' + placa), v = d.vehiculo;
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="tarjeta" style="width:min(680px,100%)">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><h3 style="font-size:30px;margin:0">${placaHtml(v.placa, v.tipo)} ${esc(vehTxt(v))}</h3><button class="btn-l btn-s" data-cerrar>${t('Cerrar')}</button></div>
    <p class="suave">${esc(t(TIPOS[v.tipo] || 'Otro'))} · ${esc(v.color || '')} · ${Number(v.km || 0).toLocaleString('es-CO')} km · ${esc(v.propietario || '')} ${esc(v.celular || '')}</p>
    <div class="fila"><div class="campo"><label>${t('Próx. mantenimiento (fecha)')}</label><input type="date" id="fv-f" value="${esc(v.proximoMant?.fecha || '')}"></div><div class="campo"><label>${t('Próx. mantenimiento (km)')}</label><input id="fv-k" value="${esc(v.proximoMant?.km || '')}"></div><div class="campo"><label>${t('Qué toca hacer')}</label><input id="fv-n" value="${esc(v.proximoMant?.nota || '')}"></div></div>
    <div class="campo"><label>${t('Notas del vehículo')}</label><textarea id="fv-notas">${esc(v.notas || '')}</textarea></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn-p btn-s" id="fv-g">${t('Guardar')}</button><button class="btn-l btn-s" id="fv-o">${t('Nueva orden')}</button>${v.celular ? `<a class="btn btn-wa btn-s" target="_blank" rel="noopener" href="${linkWa(v.celular, `Hola ${(v.propietario || '').split(' ')[0]}, te saludamos de ${CFG.nombre}.`)}">WhatsApp</a>` : ''}</div>
    <h3 style="font-size:22px;margin-top:18px">${t('Hoja de vida')}</h3>
    ${d.ordenes.map((x) => `<div class="renglon" style="margin-bottom:6px" data-o="${x.id}"><div><b>${esc(x.codigo)}</b> · ${fechaCorta(x.fecha)} · ${Number(x.km || 0).toLocaleString('es-CO')} km<br><span class="suave" style="font-size:13px">${esc(x.items.join(', ') || x.motivo)}</span></div><div class="derecha">${chipEstado(x.estado)}<br><b>${plata(x.total)}</b></div></div>`).join('')}
  </div>`;
  document.body.appendChild(m);
  m.addEventListener('click', (e) => { if (e.target === m || e.target.dataset.cerrar !== undefined) m.remove(); const o = e.target.closest('[data-o]'); if (o) { m.remove(); abrirOrden(o.dataset.o); } });
  $('#fv-g', m).onclick = async () => { await req('admin/vehiculo', { placa: v.placa, notas: $('#fv-notas', m).value, proximoMant: { fecha: $('#fv-f', m).value, km: $('#fv-k', m).value, nota: $('#fv-n', m).value } }); aviso(t('Guardado')); m.remove(); if (VISTA === 'vehiculos' || VISTA === 'recordatorios') ir(VISTA); };
  $('#fv-o', m).onclick = () => { m.remove(); abrirOrden(null, { placa: v.placa }); };
}

/* ================= Citas ================= */
async function citas() {
  const hoy = hoyCol();
  const d = await req(`admin/citas?desde=${sumarDias(hoy, -3)}&hasta=${sumarDias(hoy, 45)}`);
  const grupos = {};
  d.citas.forEach((c) => (grupos[c.fecha] = grupos[c.fecha] || []).push(c));
  const EST = { solicitada: ['Solicitada', '#b18cf2'], confirmada: ['Confirmada', 'var(--azul)'], cumplida: ['Cumplida', 'var(--verde)'], cancelada: ['Cancelada', 'var(--rojo)'], no_vino: ['No vino', 'var(--amarillo)'] };
  $('#vista').innerHTML = `<div class="barra-filtros"><span></span><button class="btn-p" onclick="editarCita()">${t('Nueva cita')}</button></div>
    ${Object.keys(grupos).sort().map((f) => `<h3 style="font-size:24px;margin-top:16px;text-transform:capitalize">${f === hoy ? t('Hoy') + ' · ' : ''}${fechaLarga(f)}</h3><div class="lista">
      ${grupos[f].map((c) => `<div class="renglon" style="cursor:default;opacity:${c.estado === 'cancelada' ? .55 : 1}">
        <div><b style="font:800 22px 'Barlow Condensed',sans-serif">${esc(c.hora || '--:--')}</b> · <b>${esc(c.nombre)}</b> ${c.placa ? placaHtml(c.placa) : ''} <span class="chip" style="background:var(--panel2);color:${EST[c.estado][1]}">${t(EST[c.estado][0])}</span><br><span class="suave">${esc(c.servicio)}${c.nota ? ' · ' + esc(c.nota) : ''} · ${esc(c.celular)}</span></div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end">
          ${c.estado === 'solicitada' ? `<button class="btn-v btn-s" onclick='estadoCita(${JSON.stringify(c.key)},"confirmada",true)'>${t('Confirmada')}</button>` : ''}
          ${['solicitada', 'confirmada'].includes(c.estado) ? `<button class="btn-p btn-s" onclick='citaAOrden(${JSON.stringify(c.key)})'>${t('Crear orden')}</button><button class="btn-l btn-s" onclick='estadoCita(${JSON.stringify(c.key)},"no_vino")'>${t('No vino')}</button><button class="btn-r btn-s" onclick='estadoCita(${JSON.stringify(c.key)},"cancelada")'>${t('Cancelar')}</button>` : ''}
          ${c.ordenId ? `<button class="btn-l btn-s" onclick="abrirOrden('${c.ordenId}')">${t('Orden')}</button>` : ''}
          <a class="btn btn-wa btn-s" target="_blank" rel="noopener" href="${linkWa(c.celular, `Hola ${c.nombre.split(' ')[0]}, te confirmamos tu cita en ${CFG.nombre} el ${fechaLarga(c.fecha)} a las ${c.hora}. ${CFG.direccion ? 'Dirección: ' + CFG.direccion + '.' : ''}`)}">WhatsApp</a>
          <button class="btn-l btn-s" onclick='editarCita(${JSON.stringify(c.key)})'>${t('Editar')}</button>
        </div></div>`).join('')}</div>`).join('') || `<div class="vacio">${t('No hay registros.')}</div>`}`;
  window._citas = d.citas;
}
async function estadoCita(key, estado, avisar) {
  const c = window._citas.find((x) => x.key === key);
  await req('admin/cita', { cita: { ...c, estado } });
  if (avisar) window.open(linkWa(c.celular, `Hola ${c.nombre.split(' ')[0]}, te confirmamos tu cita en ${CFG.nombre} el ${fechaLarga(c.fecha)} a las ${c.hora}.`), '_blank');
  ir('citas');
}
function citaAOrden(key) { const c = window._citas.find((x) => x.key === key); abrirOrden(null, { placa: c.placa, nombre: c.nombre, celular: c.celular, motivo: [c.servicio, c.nota].filter(Boolean).join(' · '), citaKey: key }); }
function editarCita(key) {
  const c = (key && window._citas.find((x) => x.key === key)) || { fecha: sumarDias(hoyCol(), 1), hora: '08:00', nombre: '', celular: '', placa: '', servicio: '', nota: '', estado: 'confirmada' };
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<form class="tarjeta"><h3 style="font-size:26px">${t(key ? 'Editar' : 'Nueva cita')}</h3>
    <div class="fila"><div class="campo"><label>${t('Fecha')}</label><input type="date" name="fecha" value="${c.fecha}" required></div><div class="campo"><label>${t('Hora')}</label><input type="time" name="hora" value="${c.hora}"></div></div>
    <div class="fila"><div class="campo"><label>${t('Nombre completo')}</label><input name="nombre" value="${esc(c.nombre)}" required></div><div class="campo"><label>${t('Celular')}</label><input name="celular" value="${esc(c.celular)}"></div></div>
    <div class="fila"><div class="campo"><label>${t('Placa')}</label><input name="placa" value="${esc(c.placa)}"></div><div class="campo"><label>${t('Servicio')}</label><input name="servicio" value="${esc(c.servicio)}" list="lista-serv"></div></div>
    <datalist id="lista-serv">${CFG.servicios.map((s) => `<option value="${esc(s.nombre)}">`).join('')}</datalist>
    <div class="campo"><label>${t('Nota (opcional)')}</label><input name="nota" value="${esc(c.nota)}"></div>
    <div style="display:flex;gap:8px;justify-content:flex-end"><button type="button" class="btn-l" data-cerrar>${t('Cancelar')}</button><button class="btn-p">${t('Guardar')}</button></div></form>`;
  document.body.appendChild(m);
  m.addEventListener('click', (e) => { if (e.target === m || e.target.dataset.cerrar !== undefined) m.remove(); });
  $('form', m).addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    try { await req('admin/cita', { cita: { ...c, ...f } }); m.remove(); aviso(t('Guardado')); ir('citas'); } catch (err) { aviso(err.message, 'error'); }
  });
}

/* ================= Inventario ================= */
async function inventario() {
  REP = (await req('admin/repuestos')).repuestos;
  const valor = REP.reduce((a, r) => a + Math.max(0, r.stock) * r.costo, 0), bajos = REP.filter((r) => r.stock <= r.minimo).length;
  $('#vista').innerHTML = `
    <div class="kpis">${kpi('Repuestos', REP.length, 'var(--azul)')}${kpi('Repuestos bajos', bajos, 'var(--rojo)')}<div class="kpi" style="--c:var(--verde)"><small>${t('Inventario')} (${t('Costo')})</small><b data-num="${valor}" data-din="1">0</b></div></div>
    <div class="barra-filtros"><div><label>${t('Buscar')}</label><input id="r-q" placeholder="${esc(t('Código'))}, ${esc(t('Nombre').toLowerCase())}…"></div>
      <button class="btn-l" onclick="escanear((c)=>{$('#r-q').value=c;$('#r-q').dispatchEvent(new Event('input'))})">${t('Escanear código')}</button>
      <button class="btn-l" onclick="verMovimientos()">${t('Movimientos')}</button>
      <button class="btn-p" onclick="editarRepuesto()">${t('Nuevo repuesto')}</button></div>
    <div id="r-lista" class="envoltura-tabla"></div>`;
  animarKpis();
  const pinta = () => {
    const q = $('#r-q').value.toLowerCase();
    const arr = REP.filter((r) => [r.nombre, r.codigo, r.marca, r.ubicacion].join(' ').toLowerCase().includes(q));
    $('#r-lista').innerHTML = arr.length ? `<table class="tabla"><thead><tr><th>${t('Código')}</th><th>${t('Nombre')}</th><th>${t('Marca')}</th><th>${t('Ubicación')}</th><th class="n">${t('Stock')}</th><th class="n">${t('Mínimo')}</th><th class="n">${t('Costo')}</th><th class="n">${t('Precio')}</th><th></th></tr></thead><tbody>
      ${arr.map((r) => `<tr><td>${esc(r.codigo)}</td><td><b>${esc(r.nombre)}</b></td><td>${esc(r.marca)}</td><td>${esc(r.ubicacion)}</td><td class="n ${r.stock <= r.minimo ? 'bajo' : ''}">${r.stock}</td><td class="n">${r.minimo}</td><td class="n">${plata(r.costo)}</td><td class="n">${plata(r.precio)}</td>
      <td style="white-space:nowrap"><button class="btn-v btn-s" onclick="movRepuesto('${r.id}','entrada')">+ ${t('Entrada de mercancía')}</button> <button class="btn-l btn-s" onclick="movRepuesto('${r.id}','ajuste')">${t('Ajuste por conteo')}</button> <button class="btn-l btn-s" onclick="editarRepuesto('${r.id}')">${t('Editar')}</button></td></tr>`).join('')}</tbody></table>` : `<div class="vacio">${t('No hay registros.')}</div>`;
  };
  $('#r-q').addEventListener('input', pinta); pinta();
}
function editarRepuesto(id) {
  const r = REP.find((x) => x.id === id) || { codigo: '', nombre: '', marca: '', ubicacion: '', stock: 0, minimo: 1, costo: 0, precio: 0 };
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<form class="tarjeta"><h3 style="font-size:26px">${t(id ? 'Editar' : 'Nuevo repuesto')}</h3>
    <div class="fila"><div class="campo"><label>${t('Código')}</label><div style="display:flex;gap:6px"><input name="codigo" value="${esc(r.codigo)}"><button type="button" class="btn-l btn-s" data-esc>${t('Escanear código')}</button></div></div></div>
    <div class="campo"><label>${t('Nombre')}</label><input name="nombre" value="${esc(r.nombre)}" required></div>
    <div class="fila"><div class="campo"><label>${t('Marca')}</label><input name="marca" value="${esc(r.marca)}"></div><div class="campo"><label>${t('Ubicación')}</label><input name="ubicacion" value="${esc(r.ubicacion)}"></div></div>
    <div class="fila">${id ? '' : `<div class="campo"><label>${t('Stock')}</label><input name="stock" value="${r.stock}" inputmode="decimal"></div>`}<div class="campo"><label>${t('Mínimo')}</label><input name="minimo" value="${r.minimo}" inputmode="decimal"></div><div class="campo"><label>${t('Costo')}</label><input name="costo" value="${r.costo}" inputmode="numeric"></div><div class="campo"><label>${t('Precio')}</label><input name="precio" value="${r.precio}" inputmode="numeric"></div></div>
    <div style="display:flex;gap:8px;justify-content:space-between">${id ? `<button type="button" class="btn-r" data-borrar>${t('Borrar')}</button>` : '<span></span>'}<span style="display:flex;gap:8px"><button type="button" class="btn-l" data-cerrar>${t('Cancelar')}</button><button class="btn-p">${t('Guardar')}</button></span></div></form>`;
  document.body.appendChild(m);
  m.addEventListener('click', async (e) => {
    if (e.target === m || e.target.dataset.cerrar !== undefined) m.remove();
    if (e.target.dataset.esc !== undefined) escanear((c) => ($('[name=codigo]', m).value = c));
    if (e.target.dataset.borrar !== undefined && confirm(t('Borrar') + ' ' + r.nombre + '?')) { await req('admin/repuesto-borrar', { id }); m.remove(); ir('inventario'); }
  });
  $('form', m).addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    try { await req('admin/repuesto', { repuesto: { ...r, ...f, id } }); m.remove(); aviso(t('Guardado')); ir('inventario'); } catch (err) { aviso(err.message, 'error'); }
  });
}
async function movRepuesto(id, tipo) {
  const r = REP.find((x) => x.id === id);
  const cant = prompt(`${t(tipo === 'entrada' ? 'Entrada de mercancía' : 'Ajuste por conteo')} · ${r.nombre} (${t('Stock')}: ${r.stock})\n${t('Cant.')}:`);
  if (cant === null || cant === '') return;
  const costo = tipo === 'entrada' ? prompt(t('Costo') + ' (' + plata(r.costo) + '):', r.costo) : 0;
  try { await req('admin/repuesto-mov', { id, tipo, cant: Number(cant), costo: Number(costo) || 0 }); aviso(t('Guardado')); ir('inventario'); } catch (e) { aviso(e.message, 'error'); }
}
async function verMovimientos() {
  const d = await req('admin/movimientos');
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="tarjeta" style="width:min(760px,100%)"><div style="display:flex;justify-content:space-between"><h3 style="font-size:26px">${t('Movimientos')}</h3><button class="btn-l btn-s" data-cerrar>${t('Cerrar')}</button></div>
    <div class="envoltura-tabla"><table class="tabla"><thead><tr><th>${t('Fecha')}</th><th>${t('Nombre')}</th><th>${t('Tipo')}</th><th class="n">${t('Cant.')}</th><th>${t('Detalle')}</th><th class="n">${t('Stock')}</th></tr></thead><tbody>
    ${d.movimientos.map((x) => `<tr><td>${fechaCorta(x.fecha)} ${esc(x.hora)}</td><td>${esc(x.nombre)}</td><td>${esc(x.tipo)}</td><td class="n">${x.cant}</td><td>${esc(x.ref)}</td><td class="n">${x.stock}</td></tr>`).join('')}</tbody></table></div></div>`;
  document.body.appendChild(m);
  m.addEventListener('click', (e) => { if (e.target === m || e.target.dataset.cerrar !== undefined) m.remove(); });
}

/* ================= Recordatorios ================= */
async function recordatorios() {
  const d = await req('admin/recordatorios?dias=30');
  $('#vista').innerHTML = `<div class="banner-panel" data-fondo="aceite" style="min-height:130px"><div><h2>${t('Recordatorios')}</h2><span class="suave">${t('Mantenimientos por avisar')}: ${d.recordatorios.filter((r) => !r.proximoMant.avisado).length}</span></div></div>
    <div class="lista">${d.recordatorios.map((v) => { const vencido = v.proximoMant.fecha && v.proximoMant.fecha < d.hoy; const msg = `Hola ${(v.propietario || '').split(' ')[0]}, te saludamos de ${CFG.nombre}. A tu ${vehTxt(v)} placa ${v.placa} le toca ${v.proximoMant.nota || 'mantenimiento'}${v.proximoMant.fecha ? ' el ' + fechaLarga(v.proximoMant.fecha) : ''}${v.proximoMant.km ? ' o a los ' + Number(v.proximoMant.km).toLocaleString('es-CO') + ' km' : ''}. ¿Te agendamos cita?`;
      return `<div class="renglon" style="cursor:default;opacity:${v.proximoMant.avisado ? .55 : 1}"><div>${placaHtml(v.placa, v.tipo)} <b>${esc(vehTxt(v))}</b> · ${esc(v.propietario || '')}<br><span class="${vencido ? 'bajo' : 'suave'}">${v.proximoMant.fecha ? fechaLarga(v.proximoMant.fecha) : ''} ${v.proximoMant.km ? '· ' + Number(v.proximoMant.km).toLocaleString('es-CO') + ' km' : ''} · ${esc(v.proximoMant.nota || '')}</span></div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end">${v.celular ? `<a class="btn btn-wa btn-s" target="_blank" rel="noopener" href="${linkWa(v.celular, msg)}" onclick='marcarAvisado(${JSON.stringify(v.placa)}, ${JSON.stringify(v.proximoMant)})'>${t('Avisar por WhatsApp')}</a>` : ''}<button class="btn-l btn-s" onclick="fichaVehiculo('${v.placa}')">${t('Ver')}</button></div></div>`; }).join('') || `<div class="vacio">${t('No hay registros.')}</div>`}</div>`;
  ponerFotos();
}
async function marcarAvisado(placa, pm) { try { await req('admin/vehiculo', { placa, proximoMant: { ...pm, avisado: true } }); setTimeout(() => ir('recordatorios'), 800); } catch {} }

/* ================= Reportes ================= */
let PERIODO = 'mes';
async function reportes() {
  const hoy = hoyCol();
  const rangos = { mes: [hoy.slice(0, 8) + '01', hoy], pasado: (() => { const d = new Date(hoy.slice(0, 8) + '01T12:00:00Z'); d.setUTCDate(0); const f = d.toISOString().slice(0, 10); return [f.slice(0, 8) + '01', f]; })(), semana: [sumarDias(hoy, -6), hoy] };
  const [desde, hasta] = PERIODO === 'otro' ? [window._rd || hoy, window._rh || hoy] : rangos[PERIODO];
  const r = await req(`admin/reportes?desde=${desde}&hasta=${hasta}`);
  const barras = (arr, campo = 'valor', etiqueta = 'desc') => { const max = Math.max(1, ...arr.map((x) => x[campo])); return arr.length ? `<div class="barras">${arr.map((x) => `<div class="b"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(x[etiqueta])}</span><i style="width:${(x[campo] / max) * 100}%"></i><b class="derecha">${campo === 'valor' ? plata(x[campo]) : x[campo]}</b></div>`).join('')}</div>` : `<p class="suave">${t('No hay registros.')}</p>`; };
  const dias = []; for (let f = desde; f <= hasta; f = sumarDias(f, 1)) dias.push(f);
  const maxD = Math.max(1, ...dias.map((f) => r.porDia[f] || 0));
  $('#vista').innerHTML = `
    <div class="barra-filtros"><div><label>${t('Período')}</label><select id="rp-p"><option value="mes">${t('Este mes')}</option><option value="pasado">${t('Mes pasado')}</option><option value="semana">${t('Últimos 7 días')}</option><option value="otro">…</option></select></div>
      <div><label>${t('Desde ')}</label><input type="date" id="rp-d" value="${desde}"></div><div><label>${t('Hasta')}</label><input type="date" id="rp-h" value="${hasta}"></div><button class="btn-l" onclick="$('#impresion').innerHTML = $('#vista').innerHTML; window.print()">${t('Imprimir')}</button></div>
    <div class="kpis">
      ${kpi('Facturado', r.facturado, 'var(--naranja)', true)}${kpi('Cobrado', r.cobrado, 'var(--verde)', true)}${kpi('Por cobrar', r.porCobrar, 'var(--amarillo)', true)}
      ${kpi('Mano de obra', r.mano, 'var(--azul)', true)}${kpi('Repuestos', r.rep, '#b18cf2', true)}${kpi('Utilidad en repuestos', r.utilidadRep, 'var(--verde)', true)}
      ${kpi('Órdenes cerradas', r.ordenesCerradas, 'var(--naranja)')}${kpi('Órdenes recibidas', r.ordenesRecibidas, 'var(--azul)')}<div class="kpi" style="--c:var(--suave)"><small>${t('Días promedio en taller')}</small><b>${r.diasPromedio}</b></div>
    </div>
    <div class="tarjeta" style="margin-bottom:14px"><h3 style="font-size:24px">${t('Cobros por día')}</h3><div class="grafica-dias">${dias.map((f) => `<i style="height:${((r.porDia[f] || 0) / maxD) * 100}%" title="${fechaCorta(f)} · ${plata(r.porDia[f] || 0)}"></i>`).join('')}</div><div class="suave" style="display:flex;justify-content:space-between;font-size:12px"><span>${fechaCorta(desde)}</span><span>${fechaCorta(hasta)}</span></div></div>
    <div class="doble">
      <div class="tarjeta"><h3 style="font-size:24px">${t('Servicios más vendidos')}</h3>${barras(r.servicios)}</div>
      <div class="tarjeta"><h3 style="font-size:24px">${t('Repuestos más vendidos')}</h3>${barras(r.repuestos)}</div>
      <div class="tarjeta"><h3 style="font-size:24px">${t('Marcas atendidas')}</h3>${barras(Object.entries(r.marcas).map(([desc, valor]) => ({ desc, cant: valor })).sort((a, b) => b.cant - a.cant).slice(0, 10), 'cant')}</div>
      <div class="tarjeta"><h3 style="font-size:24px">${t('Medios de pago')}</h3>${barras(Object.entries(r.medios).map(([k, valor]) => ({ desc: t(MEDIOS[k] || k), valor })))}</div>
    </div>
    <div class="tarjeta" style="margin-top:14px"><h3 style="font-size:24px">${t('Liquidación de mecánicos')}</h3>
      ${r.liquidacion.length ? `<table class="tabla"><thead><tr><th>${t('Mecánico')}</th><th class="n">${t('Órdenes')}</th><th class="n">${t('Mano de obra')}</th><th class="n">${t('Comisión')}</th><th class="n">${t('A pagar')}</th><th></th></tr></thead><tbody>
      ${r.liquidacion.map((m, i) => `<tr><td><b>${esc(m.nombre)}</b></td><td class="n">${m.ordenes}</td><td class="n">${plata(m.mano)}</td><td class="n">${m.comision}%</td><td class="n"><b>${plata(m.pago)}</b></td><td style="white-space:nowrap"><button class="btn-l btn-s" onclick="document.getElementById('liq-${i}').classList.toggle('oculto')">${t('Detalle')}</button> ${(CFG.mecanicos.find((x) => x.id === m.id) || {}).celular ? `<a class="btn btn-wa btn-s" target="_blank" rel="noopener" href="${linkWa(CFG.mecanicos.find((x) => x.id === m.id).celular, `Hola ${m.nombre.split(' ')[0]}, tu liquidación en ${CFG.nombre} del ${fechaCorta(desde)} al ${fechaCorta(hasta)}: ${m.ordenes} órdenes, mano de obra ${plata(m.mano)}, comisión ${m.comision}% = ${plata(m.pago)}.`)}">WhatsApp</a>` : ''}</td></tr>
      <tr id="liq-${i}" class="oculto"><td colspan="6">${m.lineas.map((l) => `<div class="suave" style="font-size:13px">${esc(l.codigo)} · ${fechaCorta(l.fecha)} · ${esc(l.placa)} · ${esc(l.desc)} · ${plata(l.valor)} → <b style="color:#fff">${plata(l.pago)}</b></div>`).join('') || '—'}</td></tr>`).join('')}</tbody></table>` : `<p class="suave">${t('Mecánicos')}: 0 · <a href="#" onclick="ir('ajustes');return false">${t('Ajustes')}</a></p>`}
    </div>`;
  $('#rp-p').value = PERIODO;
  $('#rp-p').addEventListener('change', (e) => { PERIODO = e.target.value; ir('reportes'); });
  ['rp-d', 'rp-h'].forEach((id) => $('#' + id).addEventListener('change', () => { PERIODO = 'otro'; window._rd = $('#rp-d').value; window._rh = $('#rp-h').value; ir('reportes'); }));
  animarKpis();
}

/* ================= Ajustes ================= */
const FOTOS_SERV = ['aceite', 'frenos', 'escaner', 'suspension', 'electrico', 'motor', 'sincronizacion', 'motos', 'llantas', 'lavado', 'pintura', 'aire'];
async function ajustes() {
  CFG = (await req('admin/config')).config;
  const c = CFG;
  const campo = (k, n, tipo = 'text') => `<div class="campo"><label>${t(n)}</label><input name="${k}" type="${tipo}" value="${esc(c[k] ?? '')}"></div>`;
  $('#vista').innerHTML = `
  <form id="aj-form">
    <div class="bloque"><h3>${t('Datos del taller')}</h3>
      <div class="fila">${campo('nombre', 'Nombre')}${campo('eslogan', 'Eslogan')}${campo('nit', 'NIT')}${campo('whatsapp', 'WhatsApp')}${campo('telefono', 'Teléfono')}${campo('email', 'Correo', 'email')}</div>
      <div class="fila">${campo('direccion', 'Dirección')}${campo('ciudad', 'Ciudad')}${campo('horario', 'Horario')}</div>
      <div class="fila">${campo('prefijo', 'Prefijo de órdenes')}${campo('ivaPct', 'IVA %', 'number')}${campo('garantiaDias', 'Días de garantía', 'number')}</div>
      <label class="check" style="max-width:420px;margin-bottom:14px"><input type="checkbox" name="mostrarPrecios" ${c.mostrarPrecios ? 'checked' : ''}>${t('Mostrar precios en la página pública')}</label>
      <div class="campo"><label>${t('Condiciones impresas en la orden')}</label><textarea name="terminos">${esc(c.terminos)}</textarea></div>
      <p class="suave" style="font-size:13px">IVA: 0 % ${LANG === 'en' ? 'if the shop is not VAT-registered; 19 % is the general rate in Colombia.' : 'si el taller no es responsable de IVA; 19 % es la tarifa general en Colombia.'}</p>
    </div>
    <div class="bloque"><h3>${t('Mecánicos')}</h3><div id="aj-mec"></div><button type="button" class="btn-l btn-s" id="aj-mec-mas">+ ${t('Agregar')}</button></div>
    <div class="bloque"><h3>${t('Catálogo de servicios')}</h3><div id="aj-serv"></div><button type="button" class="btn-l btn-s" id="aj-serv-mas">+ ${t('Agregar')}</button></div>
    <div style="position:sticky;bottom:10px;display:flex;justify-content:flex-end;margin-bottom:14px"><button class="btn-p">${t('Guardar')}</button></div>
  </form>
  <div class="bloque"><h3>${t('Página pública')}</h3>
    <div style="display:flex;gap:18px;flex-wrap:wrap;align-items:center"><div id="aj-qr" style="background:#fff;padding:10px;border-radius:10px"></div>
    <div><p><a href="${location.origin}/" target="_blank">${location.origin}/</a></p><button class="btn-l btn-s" onclick="copiar(location.origin + '/')">${t('Copiar enlace')}</button></div></div></div>
  <div class="bloque"><h3>${t('Seguridad y copias')}</h3>
    <div class="fila"><div class="campo"><label>${t('Cambiar clave')}</label><input type="password" id="aj-clave" autocomplete="new-password"></div><div class="campo" style="display:flex;align-items:end"><button class="btn-l" id="aj-clave-b">${t('Cambiar clave')}</button></div></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
      <label class="check" style="width:auto"><input type="checkbox" id="aj-fotos">${t('Incluir fotos')}</label>
      <button class="btn-v" id="aj-backup">${t('Descargar copia')}</button>
      <label class="btn btn-l" style="text-transform:none;letter-spacing:0;color:var(--texto);margin:0">${t('Restaurar copia')}<input type="file" accept=".json,application/json" id="aj-rest" hidden></label>
      <button class="btn-l" onclick="cargarDemoForzado()">${t('Cargar datos de demostración')}</button>
      <button class="btn-r" id="aj-borrar">${t('Borrar todos los datos')}</button>
    </div></div>`;
  const mecs = c.mecanicos.map((m) => ({ ...m })), servs = c.servicios.map((s) => ({ ...s }));
  const pintaMec = () => { $('#aj-mec').innerHTML = mecs.map((m, i) => `<div class="fila" data-i="${i}" style="align-items:end"><div class="campo"><label>${t('Nombre')}</label><input data-k="nombre" value="${esc(m.nombre)}"></div><div class="campo"><label>${t('Celular')}</label><input data-k="celular" value="${esc(m.celular || '')}"></div><div class="campo"><label>${t('Comisión')} %</label><input data-k="comision" value="${m.comision ?? 40}" inputmode="numeric"></div><div class="campo"><label class="check"><input type="checkbox" data-k="activo" ${m.activo !== false ? 'checked' : ''}>${t('Activo')}</label></div></div>`).join('') || `<p class="suave">${t('No hay registros.')}</p>`; };
  const pintaServ = () => { $('#aj-serv').innerHTML = servs.map((s, i) => `<div class="fila" data-i="${i}" style="align-items:end"><div class="campo"><label>${t('Nombre')}</label><input data-k="nombre" value="${esc(s.nombre)}"></div><div class="campo"><label>${t('Nombre en inglés')}</label><input data-k="nombreEn" value="${esc(s.nombreEn || '')}"></div><div class="campo"><label>${t('Precio')}</label><input data-k="precio" value="${s.precio}" inputmode="numeric"></div><div class="campo"><label>${t('Fotos')}</label><select data-k="foto">${FOTOS_SERV.map((f) => `<option ${f === s.foto ? 'selected' : ''}>${f}</option>`).join('')}</select></div><div class="campo"><button type="button" class="btn-r btn-s" data-quitar="${i}">${t('Borrar')}</button></div></div>`).join(''); };
  const leer = (cont, arr) => $$('[data-i]', cont).forEach((fila) => { const o = arr[fila.dataset.i]; $$('[data-k]', fila).forEach((inp) => (o[inp.dataset.k] = inp.type === 'checkbox' ? inp.checked : inp.value)); });
  pintaMec(); pintaServ();
  $('#aj-mec-mas').onclick = () => { leer($('#aj-mec'), mecs); mecs.push({ nombre: '', celular: '', comision: 40, activo: true }); pintaMec(); };
  $('#aj-serv-mas').onclick = () => { leer($('#aj-serv'), servs); servs.push({ nombre: '', nombreEn: '', precio: 0, foto: 'motor' }); pintaServ(); };
  $('#aj-serv').addEventListener('click', (e) => { if (e.target.dataset.quitar) { leer($('#aj-serv'), servs); servs.splice(Number(e.target.dataset.quitar), 1); pintaServ(); } });
  $('#aj-form').addEventListener('submit', async (e) => {
    e.preventDefault(); leer($('#aj-mec'), mecs); leer($('#aj-serv'), servs);
    const f = Object.fromEntries(new FormData(e.target)); f.mostrarPrecios = !!e.target.mostrarPrecios.checked;
    try { CFG = (await req('admin/config', { config: { ...f, mecanicos: mecs, servicios: servs } })).config; pintarMarca(); aviso(t('Guardado')); ajustes(); } catch (err) { aviso(err.message, 'error'); }
  });
  $('#aj-clave-b').onclick = async () => { const n = $('#aj-clave').value.trim(); if (n.length < 4) return aviso(t('Crea la clave del taller (mínimo 4 caracteres)'), 'error'); await req('admin/clave', { nueva: n }); CLAVE = n; try { localStorage.setItem('tp-clave', n); } catch {} $('#aj-clave').value = ''; aviso(t('Guardado')); };
  $('#aj-backup').onclick = async () => { const d = await req('admin/backup' + ($('#aj-fotos').checked ? '?fotos=1' : '')); descargar(`taller-pro-copia-${hoyCol()}.json`, JSON.stringify(d), 'application/json'); };
  $('#aj-rest').onchange = async (e) => { const f = e.target.files[0]; if (!f) return; if (!confirm(t('Restaurar copia') + '?')) return; try { const b = JSON.parse(await f.text()); const r = await req('admin/restaurar', { backup: b }); aviso(t('Guardado') + ' · ' + r.registros); CFG = (await req('admin/config')).config; pintarMarca(); } catch (err) { aviso(err.message, 'error'); } };
  $('#aj-borrar').onclick = async () => { const x = prompt(LANG === 'en' ? 'Type BORRAR to delete all orders, vehicles, parts and appointments' : 'Escribe BORRAR para eliminar órdenes, vehículos, repuestos y citas'); if (x !== 'BORRAR') return; await req('admin/borrar-todo', { confirmar: 'BORRAR' }); aviso(t('Guardado')); };
  const qr = () => { if (window.QRCode) new QRCode($('#aj-qr'), { text: location.origin + '/', width: 150, height: 150 }); else setTimeout(qr, 400); };
  qr();
}
async function cargarDemoForzado() { if (!confirm(t('Cargar datos de demostración') + '?')) return; try { await req('admin/demo', { forzar: true }); CFG = (await req('admin/config')).config; aviso(t('Guardado')); ir('tablero'); } catch (e) { aviso(e.message, 'error'); } }

/* ================= Arranque ================= */
document.addEventListener('idioma', () => { if (CFG && !$('#app').classList.contains('oculto')) { ir(VISTA); if (OT && $('#cajon')) { leerFormulario(); pintarOrden(); } } });
traducirDom(); ponerFotos();
(async () => {
  try { const e = await api('admin/estado'); if (!e.configurado) { $('#login-texto').dataset.es = 'Crea la clave del taller (mínimo 4 caracteres)'; traducirDom(); } } catch {}
  try { const r = await api('config'); const p = r.config.nombre.trim().split(/\s+/); const u = p.length > 1 ? p.pop() : ''; $('#marca-login').innerHTML = esc(p.join(' ').toUpperCase()) + (u ? ' <b>' + esc(u.toUpperCase()) + '</b>' : ''); } catch {}
  if (CLAVE) { try { await api('admin/login', { body: { clave: CLAVE } }); await iniciar(); } catch { salir(); } }
})();
