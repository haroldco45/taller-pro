// Página pública del taller
'use strict';
let CFG = null;

function pintarTaller() {
  if (!CFG) return;
  const partes = CFG.nombre.trim().split(/\s+/);
  const ult = partes.length > 1 ? partes.pop() : '';
  $('#titulo-hero').innerHTML = esc(partes.join(' ')) + (ult ? ' <span>' + esc(ult) + '</span>' : '');
  $('#marca').innerHTML = esc(partes.join(' ').toUpperCase()) + (ult ? ' <b>' + esc(ult.toUpperCase()) + '</b>' : '');
  $('#eslogan').textContent = CFG.eslogan;
  $('#ciudad-hero').textContent = CFG.ciudad;
  document.title = CFG.nombre + ' · ' + t('Mecánica de confianza');
  $('#pie-nombre').textContent = CFG.nombre;
  $('#k-dir').textContent = [CFG.direccion, CFG.ciudad].filter(Boolean).join(' · ');
  $('#k-horario').textContent = CFG.horario;
  $('#k-wa').textContent = CFG.whatsapp ? CFG.whatsapp : (CFG.telefono || '—');
  const nom = (s) => (LANG === 'en' && s.nombreEn ? s.nombreEn : s.nombre);
  $('#lista-servicios').innerHTML = CFG.servicios.map((s, i) => `
    <a class="servicio aparece" href="#cita" data-serv="${esc(s.nombre)}" style="transition-delay:${(i % 4) * 90}ms">
      <img data-foto="${esc(s.foto || 'servicio' + (i % 8))}" alt="${esc(nom(s))}" loading="lazy">
      <div class="info"><h3>${esc(nom(s))}</h3>${s.precio != null && CFG.mostrarPrecios ? `<span class="precio">${t('Desde')} ${plata(s.precio)}</span>` : ''}</div>
    </a>`).join('');
  $('#a-servicio').innerHTML = CFG.servicios.map((s) => `<option value="${esc(s.nombre)}">${esc(nom(s))}</option>`).join('') + `<option value="Otro">${t('Otro')}</option>`;
  const textos = CFG.servicios.map(nom);
  $('#cinta').innerHTML = [...textos, ...textos].map((x) => `<span>${esc(x)}</span>`).join('');
  if (CFG.whatsapp) {
    const wa = $('#wa-flotante');
    wa.href = linkWa(CFG.whatsapp, LANG === 'en' ? `Hello ${CFG.nombre}, I need help with my vehicle.` : `Hola ${CFG.nombre}, necesito ayuda con mi vehículo.`);
    wa.classList.remove('oculto');
  }
  $$('#lista-servicios .servicio').forEach((a) => a.addEventListener('click', () => { $('#a-servicio').value = a.dataset.serv; }));
  ponerFotos(); observar();
}

/* Diapositivas del inicio */
function diapositivas() {
  const d = $$('.hero .diapo'), p = $$('#puntos i');
  let i = 0;
  setInterval(() => {
    d[i].classList.remove('activa'); p[i].classList.remove('activo');
    i = (i + 1) % d.length;
    d[i].classList.add('activa'); p[i].classList.add('activo');
  }, 6000);
}

/* Aparecer al hacer scroll */
let io;
function observar() {
  io = io || new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('visto'); io.unobserve(e.target); } }), { threshold: .12 });
  $$('.aparece:not(.visto)').forEach((el) => io.observe(el));
}

window.addEventListener('scroll', () => $('#barra').classList.toggle('solida', scrollY > 40), { passive: true });

$('#consulta').addEventListener('submit', async (e) => {
  e.preventDefault();
  const b = e.submitter; b.disabled = true;
  try {
    const qs = new URLSearchParams({ placa: $('#c-placa').value, codigo: $('#c-codigo').value, cel4: $('#c-cel4').value });
    const r = await api('consulta?' + qs);
    location.href = `orden.html?id=${encodeURIComponent(r.id)}&t=${encodeURIComponent(r.t)}`;
  } catch { aviso(t('No encontramos esa orden. Revisa la placa, el número y los 4 dígitos.'), 'error'); }
  b.disabled = false;
});

$('#cita').addEventListener('submit', async (e) => {
  e.preventDefault();
  const b = e.submitter; b.disabled = true;
  try {
    await api('cita', { body: { nombre: $('#a-nombre').value, celular: $('#a-cel').value, placa: $('#a-placa').value, servicio: $('#a-servicio').value, fecha: $('#a-fecha').value, hora: $('#a-hora').value, nota: $('#a-nota').value } });
    aviso(t('Cita solicitada. Te confirmamos por WhatsApp.'));
    if (CFG && CFG.whatsapp) {
      const msg = `Hola ${CFG.nombre}, acabo de pedir cita para el ${fechaLarga($('#a-fecha').value)} a las ${$('#a-hora').value}. Placa: ${$('#a-placa').value.toUpperCase()}. Servicio: ${$('#a-servicio').value}. Soy ${$('#a-nombre').value}.`;
      setTimeout(() => window.open(linkWa(CFG.whatsapp, msg), '_blank'), 900);
    }
    e.target.reset(); $('#a-fecha').value = sumarDias(hoyCol(), 1); $('#a-hora').value = '08:00';
  } catch (err) { aviso(err.message, 'error'); }
  b.disabled = false;
});

document.addEventListener('idioma', pintarTaller);
$('#anio').textContent = hoyCol().slice(0, 4);
$('#a-fecha').min = hoyCol(); $('#a-fecha').value = sumarDias(hoyCol(), 1);
traducirDom(); ponerFotos(); diapositivas(); observar();
api('config').then((r) => { CFG = r.config; pintarTaller(); }).catch(() => {});
