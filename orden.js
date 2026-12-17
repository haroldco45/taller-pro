// Portal del cliente: estado de la orden en vivo
'use strict';
const P = new URLSearchParams(location.search);
const ID = P.get('id'), TK = P.get('t');
let O = null, TALLER = null;

const fotoOrden = (i) => `/api/foto?id=${encodeURIComponent(ID)}&t=${encodeURIComponent(TK)}&i=${i}`;

function pintar() {
  if (!O) return;
  const e = estadoInfo(O.estado);
  const pasos = ['recibido', 'diagnostico', 'cotizado', 'aprobado', 'reparacion', 'listo', 'entregado'];
  let idx = pasos.indexOf(O.estado === 'repuestos' ? 'reparacion' : O.estado);
  const T = O.totales, v = O.vehiculo || {};
  const partes = TALLER.nombre.trim().split(/\s+/); const ult = partes.length > 1 ? partes.pop() : '';
  $('#marca').innerHTML = esc(partes.join(' ').toUpperCase()) + (ult ? ' <b>' + esc(ult.toUpperCase()) + '</b>' : '');
  document.title = `${O.codigo} · ${TALLER.nombre}`;
  const fotoTipo = v.tipo === 'moto' ? 'motos' : 'hero2';
  const items = O.items.length ? `
    <table class="items"><thead><tr><th>${t('Descripción')}</th><th class="n">${t('Cant.')}</th><th class="n">${t('Valor')}</th></tr></thead><tbody>
    ${O.items.map((i) => `<tr><td><span class="suave" style="font-size:11px;text-transform:uppercase">${i.tipo === 'servicio' ? t('Mano de obra') : t('Repuestos')}</span><br>${esc(i.desc)}</td><td class="n">${i.cant}</td><td class="n">${plata(i.cant * i.precio)}</td></tr>`).join('')}
    </tbody></table>
    <div class="totales" style="margin-top:12px">
      <div><span>${t('Mano de obra')}</span><b>${plata(T.mano)}</b></div>
      <div><span>${t('Repuestos')}</span><b>${plata(T.rep)}</b></div>
      ${T.desc ? `<div><span>${t('Descuento')}</span><b>- ${plata(T.desc)}</b></div>` : ''}
      ${T.iva ? `<div><span>${t('IVA')} ${T.ivaPct}%</span><b>${plata(T.iva)}</b></div>` : ''}
      <div class="grande"><span>${t('Total')}</span><span>${plata(T.total)}</span></div>
      ${T.pagado ? `<div><span>${t('Abonado')}</span><b>${plata(T.pagado)}</b></div><div><span>${t('Saldo')}</span><b style="color:var(--naranja2)">${plata(T.saldo)}</b></div>` : ''}
    </div>` : `<p class="suave">${t('Sin datos todavía')}</p>`;
  const pendiente = O.aprobacion && O.aprobacion.estado === 'pendiente';
  const inv = INVENTARIO.filter(([k]) => O.inventario[k]).map(([, n]) => t(n));
  $('#app').innerHTML = `
  <section class="portal-hero" data-fondo="${fotoTipo}">
    <div class="contenedor">
      <span class="etiqueta">${t('Estado de tu vehículo')} · ${esc(O.codigo)}</span>
      <div class="estado-grande" style="color:${e.color}">${esc(e.nombre)}</div>
      <div class="linea-tiempo">${pasos.map((p, i) => `<i class="${O.estado === 'entregado' || i < idx ? 'ok' : i === idx ? 'actual' : ''}" title="${esc(estadoInfo(p).nombre)}"></i>`).join('')}</div>
      <div class="suave" style="display:flex;gap:16px;flex-wrap:wrap;font-size:14px">
        <span><span class="placa ${v.tipo === 'moto' ? 'moto' : ''}">${esc(O.placa)}</span> ${esc([v.marca, v.modelo, v.anio].filter(Boolean).join(' '))}</span>
        ${O.prometido && O.estado !== 'entregado' ? `<span>${t('Entrega estimada')}: <b style="color:#fff">${fechaLarga(O.prometido.slice(0, 10))}</b></span>` : ''}
        ${O.mecanico ? `<span>${t('Mecánico')}: <b style="color:#fff">${esc(O.mecanico)}</b></span>` : ''}
      </div>
    </div>
  </section>
  <main class="contenedor" style="display:grid;gap:14px;padding:10px 0 60px">
    ${pendiente ? `<div class="tarjeta caja-aprobar">
      <h3 style="font-size:28px">${t('Tu cotización está lista. ¿La apruebas?')}</h3>
      <div class="estado-grande" style="font-size:44px;color:var(--naranja2)">${plata(T.total)}</div>
      <div class="campo"><input id="nota-aprob" maxlength="300" placeholder="${esc(t('Motivo (opcional)'))}"></div>
      <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn-p" id="b-aprobar">${t('Aprobar cotización')}</button><button class="btn-r" id="b-rechazar">${t('No aprobar')}</button></div>
    </div>` : ''}
    <div class="doble">
      <div class="tarjeta">
        <h3 style="font-size:24px">${t('Motivo de ingreso')}</h3><p>${esc(O.motivo) || '—'}</p>
        ${O.diagnostico ? `<h3 style="font-size:24px;margin-top:14px">${t('Diagnóstico del técnico')}</h3><p style="white-space:pre-line">${esc(O.diagnostico)}</p>` : ''}
        ${O.recomendaciones ? `<h3 style="font-size:24px;margin-top:14px">${t('Recomendaciones')}</h3><p style="white-space:pre-line">${esc(O.recomendaciones)}</p>` : ''}
        <div class="fila suave" style="margin-top:12px;font-size:14px"><span>${t('Kilometraje')}: <b style="color:#fff">${Number(O.km || 0).toLocaleString('es-CO')} km</b></span><span>${t('Combustible')}: <b style="color:#fff">${O.combustible}%</b></span></div>
      </div>
      <div class="tarjeta"><h3 style="font-size:24px">${t('Trabajos y repuestos')}</h3>${items}</div>
    </div>
    ${O.fotos ? `<div class="tarjeta"><h3 style="font-size:24px">${t('Fotos del ingreso')}</h3><div class="fotos">${Array.from({ length: O.fotos }, (_, i) => `<img loading="lazy" src="${fotoOrden(i)}" alt="">`).join('')}</div></div>` : ''}
    <div class="doble">
      <div class="tarjeta"><h3 style="font-size:24px">${t('Historial')}</h3><ul class="historial">${O.historial.slice().reverse().map((h) => `<li><b>${esc(estadoInfo(h.estado).nombre)}</b> <span class="suave" style="font-size:13px">${fechaHora(h.fecha)}</span>${h.nota ? `<br><span class="suave">${esc(h.nota)}</span>` : ''}</li>`).join('')}</ul></div>
      <div class="tarjeta">
        ${inv.length ? `<h3 style="font-size:24px">${t('Inventario de ingreso')}</h3><p class="suave">${inv.map(esc).join(' · ')}</p>` : ''}
        ${O.firma ? `<p><span class="chip" style="background:rgba(25,194,159,.15);color:var(--verde)">${t('Firmado por el cliente')}</span></p>` : ''}
        ${O.proximoMant && (O.proximoMant.fecha || O.proximoMant.km) ? `<h3 style="font-size:24px;margin-top:10px">${t('Próximo mantenimiento')}</h3><p>${O.proximoMant.fecha ? fechaLarga(O.proximoMant.fecha) : ''} ${O.proximoMant.km ? '· ' + Number(O.proximoMant.km).toLocaleString('es-CO') + ' km' : ''}<br><span class="suave">${esc(O.proximoMant.nota || '')}</span></p>` : ''}
        ${O.garantiaDias ? `<p class="suave">${t('Garantía')}: ${O.garantiaDias} ${t('días')}</p>` : ''}
        ${O.pagos.length ? `<h3 style="font-size:24px;margin-top:10px">${t('Pagos')}</h3>${O.pagos.map((p) => `<div class="suave">${fechaCorta(p.fecha)} · ${t(MEDIOS[p.medio] || p.medio)} · <b style="color:#fff">${plata(p.valor)}</b></div>`).join('')}` : ''}
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px">
          ${TALLER.whatsapp ? `<a class="btn btn-wa" target="_blank" rel="noopener" href="${linkWa(TALLER.whatsapp, `Hola ${TALLER.nombre}, pregunto por mi vehículo placa ${O.placa}, orden ${O.codigo}.`)}">${t('Escribir al taller')}</a>` : ''}
          <button class="btn-l" onclick="imprimir()">${t('Imprimir')}</button>
        </div>
      </div>
    </div>
    <p class="suave" style="text-align:center;font-size:13px">${esc(TALLER.nombre)} · ${esc([TALLER.direccion, TALLER.ciudad].filter(Boolean).join(' · '))} · <a href="https://vibraspositivashm.netlify.app" target="_blank" rel="noopener">${t('Hecho por Vibras Positivas HM')}</a></p>
  </main>`;
  ponerFotos();
  $$('.fotos img').forEach((img) => img.addEventListener('click', () => { const d = document.createElement('div'); d.className = 'visor'; d.innerHTML = `<img src="${img.src}">`; d.onclick = () => d.remove(); document.body.appendChild(d); }));
  if (pendiente) { $('#b-aprobar').onclick = () => decidir('aprobada'); $('#b-rechazar').onclick = () => decidir('rechazada'); }
}

async function decidir(decision) {
  $$('#b-aprobar,#b-rechazar').forEach((b) => (b.disabled = true));
  try {
    const r = await api('aprobar', { body: { id: ID, t: TK, decision, nota: $('#nota-aprob').value } });
    O = r.orden; pintar();
    aviso(decision === 'aprobada' ? t('Cotización aprobada. Gracias, ya seguimos con el trabajo.') : t('Le avisamos al taller que no aprobaste la cotización.'));
  } catch (e) { aviso(e.message, 'error'); $$('#b-aprobar,#b-rechazar').forEach((b) => (b.disabled = false)); }
}

function imprimir() {
  const T = O.totales, v = O.vehiculo || {};
  $('#impresion').innerHTML = `
  <div class="cab"><div><h1>${esc(TALLER.nombre)}</h1>${esc(TALLER.nit ? 'NIT ' + TALLER.nit + ' · ' : '')}${esc([TALLER.direccion, TALLER.ciudad].filter(Boolean).join(' · '))}</div><div style="text-align:right"><h1>${esc(O.codigo)}</h1>${fechaLarga(O.fecha)}</div></div>
  <p><b>${t('Vehículo')}:</b> ${esc(O.placa)} · ${esc([v.marca, v.modelo, v.anio, v.color].filter(Boolean).join(' '))} · ${Number(O.km || 0).toLocaleString('es-CO')} km · <b>${t('Cliente')}:</b> ${esc(O.cliente.nombre)} · <b>${t('Estado')}:</b> ${esc(estadoInfo(O.estado).nombre)}</p>
  <p><b>${t('Motivo de ingreso')}:</b> ${esc(O.motivo)}</p>${O.diagnostico ? `<p><b>${t('Diagnóstico')}:</b> ${esc(O.diagnostico)}</p>` : ''}
  <table><tr><th>${t('Descripción')}</th><th class="n">${t('Cant.')}</th><th class="n">${t('Precio')}</th><th class="n">${t('Subtotal')}</th></tr>${O.items.map((i) => `<tr><td>${esc(i.desc)}</td><td class="n">${i.cant}</td><td class="n">${plata(i.precio)}</td><td class="n">${plata(i.cant * i.precio)}</td></tr>`).join('')}</table>
  <p class="n" style="text-align:right">${t('Mano de obra')}: ${plata(T.mano)} · ${t('Repuestos')}: ${plata(T.rep)}${T.desc ? ' · ' + t('Descuento') + ': -' + plata(T.desc) : ''}${T.iva ? ' · ' + t('IVA') + ': ' + plata(T.iva) : ''}<br><b style="font-size:16px">${t('Total')}: ${plata(T.total)}</b> · ${t('Abonado')}: ${plata(T.pagado)} · ${t('Saldo')}: ${plata(T.saldo)}</p>
  <p style="font-size:10px">${esc(TALLER.terminos || '')}</p>`;
  window.print();
}

async function cargar() {
  try { const r = await api(`orden?id=${encodeURIComponent(ID)}&t=${encodeURIComponent(TK)}`); O = r.orden; TALLER = r.taller; pintar(); }
  catch { if (!O) $('#app').innerHTML = `<div class="vacio" style="padding-top:140px">${t('Enlace no válido o vencido.')} <a href="index.html">${t('Consultar mi vehículo')}</a></div>`; }
}
document.addEventListener('idioma', pintar);
traducirDom();
if (ID && TK) { cargar(); setInterval(() => { if (!document.hidden && !(O && O.aprobacion && O.aprobacion.estado === 'pendiente')) cargar(); }, 60000); }
else $('#app').innerHTML = `<div class="vacio" style="padding-top:140px">${t('Enlace no válido o vencido.')}</div>`;
