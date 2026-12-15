/* Simulador de la unidad 4: memoria caché (correspondencia directa / asociativa de 2 vías, write-through /
 * write-back), con tres experimentos guiados y un modo libre. */
(function () {
  'use strict';
  if (typeof document === 'undefined') return;

  var CSS = [
    '.sm{border:1px solid var(--line);border-radius:10px;background:var(--panel);padding:.8rem .95rem;margin:1rem 0}',
    '.sm *{box-sizing:border-box}',
    '.sm .fila{display:flex;flex-wrap:wrap;gap:.45rem .8rem;align-items:center;margin:.45rem 0}',
    '.sm label.l{font-size:.86rem;color:var(--muted);display:flex;align-items:center;gap:.35rem}',
    '.sm select,.sm input[type=text]{font:inherit;font-size:.9rem;border:1px solid var(--line);border-radius:7px;background:var(--bg);color:var(--ink);padding:.25rem .45rem;max-width:100%}',
    '.sm input.h{width:5.2rem;font-family:ui-monospace,Menlo,Consolas,monospace;font-weight:700;text-align:center;text-transform:uppercase}',
    '.sm input.bad{border-color:var(--warn);box-shadow:0 0 0 2px var(--warn)}',
    '.sm button.b{appearance:none;border:1px solid var(--line);background:var(--bg);color:var(--ink);border-radius:8px;height:34px;padding:0 .8rem;font:inherit;font-size:.88rem;cursor:pointer}',
    '.sm button.b:hover:not(:disabled){border-color:var(--accent);color:var(--accent)}',
    '.sm button.b.prim{background:var(--accent);border-color:var(--accent);color:var(--on-accent)}',
    '.sm button.b:disabled{opacity:.45;cursor:not-allowed}',
    '.sm .tw2{overflow-x:auto}',
    '.sm table{border-collapse:collapse;font-size:.86rem;width:100%}',
    '.sm th,.sm td{border:1px solid var(--line);padding:.22rem .4rem;text-align:center;white-space:nowrap}',
    '.sm th{color:var(--muted);font-weight:650}',
    '.sm .m{font-family:ui-monospace,Menlo,Consolas,monospace}',
    '.sm td.hit{background:var(--accent-soft);box-shadow:inset 0 0 0 2px var(--ok)}',
    '.sm td.miss{background:var(--warn-soft);box-shadow:inset 0 0 0 2px var(--warn)}',
    '.sm .res{margin:.5rem 0;padding:.45rem .7rem;border-radius:8px;border-left:4px solid var(--line);background:var(--bg);font-size:.92rem;min-height:2.3rem}',
    '.sm .res.hit{border-left-color:var(--ok)}',
    '.sm .res.miss{border-left-color:var(--warn)}',
    '.sm .que{margin:.5rem 0;font-size:.93rem}',
    '.sm .fin{margin:.6rem 0 0;padding:.5rem .7rem;border-radius:8px;background:var(--note-soft);font-size:.92rem}',
    '.sm .nums{display:flex;flex-wrap:wrap;gap:.35rem 1.2rem;font-size:.9rem;margin:.4rem 0}',
    '.sm .nums b{font-family:ui-monospace,Menlo,Consolas,monospace}',
    '.sm .cola{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:.82rem;display:flex;flex-wrap:wrap;gap:.25rem;margin:.3rem 0}',
    '.sm .cola span{border:1px solid var(--line);border-radius:5px;padding:.05rem .35rem;color:var(--muted)}',
    '.sm .cola span.sig{border-color:var(--accent);color:var(--accent);font-weight:700}',
    '.sm .cola span.hecho{opacity:.45}',
    '@media print{.sm .fila,.sm button{display:none}}'
  ].join('\n');

  function inyectar() {
    if (document.getElementById('sm-css')) return;
    var s = document.createElement('style'); s.id = 'sm-css'; s.textContent = CSS; document.head.appendChild(s);
  }
  function h(tag, props, kids) {
    var e = document.createElement(tag);
    if (props) Object.keys(props).forEach(function (k) {
      var v = props[k];
      if (k === 'text') e.textContent = v;
      else if (k === 'html') e.innerHTML = v;
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
      else if (v !== false && v !== null && v !== undefined) e.setAttribute(k, v);
    });
    (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function hex(n) { var s = n.toString(16).toUpperCase(); while (s.length < 4) s = '0' + s; return s; }

  /* ====================================================== memoria caché */
  var T_HIT = 2, T_MISS = 50, BLOQUE = 64, TOTAL = 4;
  var EXPERIMENTOS = {
    cerca: { nombre: '1. Leer datos cercanos', s: ['R0200', 'R0202', 'R0204', 'R0206', 'R0240', 'R0242', 'R0200'], opcion: null,
      que: 'Se leen datos que están juntos y al final se vuelve a leer el primero.',
      fin: function () { return 'Solo el primer acceso a cada bloque fue miss. Los datos vecinos ya habían venido con el bloque (proximidad espacial) y el primero seguía guardado cuando se volvió a pedir (proximidad temporal).'; } },
    choque: { nombre: '2. Dos bloques que chocan', s: ['R0000', 'R0100', 'R0002', 'R0102', 'R0004', 'R0104'], opcion: 'org',
      que: 'Se alterna entre una instrucción (0000, 0002…) y un dato (0100, 0102…) cuyos bloques van a la misma posición.',
      fin: function (org) { return org === 1 ? 'Todos miss: cada bloque pisa al otro y la caché no sirve. Cambiá la organización a asociativa de 2 vías y repetí.' : 'Solo 2 misses: la instrucción quedó en la vía A y el dato en la vía B, así que ya no se pisan.'; } },
    escribir: { nombre: '3. Escribir', s: ['R0400', 'W0400', 'W0402', 'W0404', 'W0406', 'R0500'], opcion: 'pol',
      que: 'Se escribe cuatro veces en un bloque y después se lee otro que ocupa su posición. Mirá cuántas veces se escribe la memoria.',
      fin: function (org, pol) { return pol === 'wt' ? 'La memoria se escribió 4 veces, una por cada escritura. Cambiá a write-back y repetí.' : 'La memoria se escribió 1 sola vez: recién cuando hubo que sacar el bloque con cambios.'; } },
    libre: { nombre: 'Libre', s: [], opcion: 'libre',
      que: 'Escribí una dirección en hexadecimal (hasta 4 cifras), elegí leer o escribir y tocá «Acceder».', fin: null }
  };

  function etiqueta(n) { var s = n.toString(16).toUpperCase(); return (s.length < 2 ? '0' : '') + s + 'h'; }

  function crearCache(host) {
    inyectar();
    var org = 1, politica = 'wt', exp = 'cerca', vias, cont, pos, reloj, ultimo;
    function reiniciar() {
      var sets = TOTAL / org;
      vias = [];
      for (var v = 0; v < org; v++) { vias.push([]); for (var i = 0; i < sets; i++) vias[v].push(null); }
      cont = { hits: 0, misses: 0, leidos: 0, escritos: 0, tiempo: 0 };
      pos = 0; reloj = 0; ultimo = null;
    }
    function rango(bloque) { return hex(bloque * BLOQUE) + '–' + hex(bloque * BLOQUE + BLOQUE - 1); }
    function acceder(tipo, dir) {
      var sets = TOTAL / org, bloque = Math.floor(dir / BLOQUE), set = bloque % sets, tag = Math.floor(bloque / sets);
      reloj++;
      var via = -1, i;
      for (i = 0; i < org; i++) if (vias[i][set] && vias[i][set].bloque === bloque) via = i;
      var hit = via >= 0, txt = [], expulsado = null;
      if (hit) { cont.hits++; cont.tiempo += T_HIT; }
      else {
        cont.misses++; cont.tiempo += T_MISS; cont.leidos++;
        for (i = 0; i < org; i++) if (!vias[i][set]) { via = i; break; }
        if (via < 0) { via = 0; for (i = 1; i < org; i++) if (vias[i][set].uso < vias[via][set].uso) via = i; }
        expulsado = vias[via][set];
        if (expulsado && expulsado.sucio) { cont.escritos++; txt.push('El bloque que sale tenía cambios: primero se guarda en memoria.'); }
        vias[via][set] = { bloque: bloque, tag: tag, sucio: false, uso: reloj };
      }
      var linea = vias[via][set];
      linea.uso = reloj;
      if (tipo === 'W') {
        if (politica === 'wt') { cont.escritos++; txt.push('Write-through: se escribe la caché y también la memoria.'); }
        else { linea.sucio = true; txt.push('Se escribe solo la caché; el bloque queda marcado con cambios.'); }
      }
      var donde = 'posición ' + set + (org > 1 ? ', vía ' + (via ? 'B' : 'A') : '');
      var cab = (tipo === 'W' ? 'Escribir ' : 'Leer ') + hex(dir) + ' → ';
      if (hit) txt.unshift(cab + 'HIT. Ya estaba en la ' + donde + ' (bloque ' + rango(bloque) + ').');
      else txt.unshift(cab + 'MISS. No estaba: se trae el bloque ' + rango(bloque) + ' a la ' + donde + (expulsado ? ', pisando al bloque ' + rango(expulsado.bloque) + '.' : '.'));
      ultimo = { set: set, via: via, hit: hit, txt: txt.join(' ') };
    }

    var box = h('div', { class: 'sm' });
    host.innerHTML = ''; host.appendChild(box);
    function paso() { var a = EXPERIMENTOS[exp].s[pos++]; acceder(a.charAt(0), parseInt(a.slice(1), 16)); }
    function elegir(k) { exp = k; org = 1; politica = 'wt'; reiniciar(); render(); }
    function selector(etiqueta, valor, opciones, cambiar) {
      var sel = h('select', { onchange: function () { cambiar(sel.value); reiniciar(); render(); } },
        opciones.map(function (o) { return h('option', { value: o[0], text: o[1] }); }));
      sel.value = valor;
      return h('label', { class: 'l' }, [etiqueta, sel]);
    }
    function render() {
      var e = EXPERIMENTOS[exp], sets = TOTAL / org, libre = exp === 'libre';
      box.innerHTML = '';
      box.appendChild(h('div', { class: 'fila' }, Object.keys(EXPERIMENTOS).map(function (k) {
        return h('button', { class: 'b' + (k === exp ? ' prim' : ''), type: 'button', 'aria-pressed': String(k === exp), text: EXPERIMENTOS[k].nombre, onclick: function () { elegir(k); } });
      })));
      box.appendChild(h('p', { class: 'que', text: e.que }));
      var opciones = [];
      if (e.opcion === 'org' || libre) opciones.push(selector('Organización', String(org), [['1', 'Correspondencia directa'], ['2', 'Asociativa de 2 vías']], function (v) { org = +v; }));
      if (e.opcion === 'pol' || libre) opciones.push(selector('Escritura', politica, [['wt', 'Write-through'], ['wb', 'Write-back (al reemplazar)']], function (v) { politica = v; }));
      if (opciones.length) box.appendChild(h('div', { class: 'fila' }, opciones));

      if (libre) {
        var inTipo = h('select', { 'aria-label': 'Operación' }, [h('option', { value: 'R', text: 'Leer' }), h('option', { value: 'W', text: 'Escribir' })]);
        var inDir = h('input', { type: 'text', class: 'h', maxlength: '4', placeholder: '5000', 'aria-label': 'Dirección en hexadecimal' });
        var manual = function () {
          var t = inDir.value.trim();
          if (!/^[0-9a-fA-F]{1,4}$/.test(t)) { inDir.classList.add('bad'); return; }
          acceder(inTipo.value, parseInt(t, 16)); render();
        };
        inDir.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') manual(); });
        box.appendChild(h('div', { class: 'fila' }, [inTipo, inDir,
          h('button', { class: 'b', type: 'button', text: 'Acceder', onclick: manual }),
          h('button', { class: 'b', type: 'button', text: '↻ Vaciar la caché', onclick: function () { reiniciar(); render(); } })]));
      } else {
        box.appendChild(h('div', { class: 'cola' }, e.s.map(function (a, i) {
          return h('span', { class: i < pos ? 'hecho' : i === pos ? 'sig' : '', text: (a.charAt(0) === 'W' ? 'escribir ' : 'leer ') + a.slice(1) });
        })));
        var terminado = pos >= e.s.length ? 'disabled' : false;
        box.appendChild(h('div', { class: 'fila' }, [
          h('button', { class: 'b prim', type: 'button', text: 'Siguiente acceso ▶', disabled: terminado, onclick: function () { paso(); render(); } }),
          h('button', { class: 'b', type: 'button', text: 'Ejecutar todo', disabled: terminado, onclick: function () { while (pos < e.s.length) paso(); render(); } }),
          h('button', { class: 'b', type: 'button', text: '↻ Reiniciar', onclick: function () { reiniciar(); render(); } })]));
      }

      box.appendChild(h('div', { class: 'res' + (ultimo ? (ultimo.hit ? ' hit' : ' miss') : ''), text: ultimo ? ultimo.txt : 'La caché está vacía.' }));
      var th = '<tr><th>Posición</th>';
      for (var v = 0; v < org; v++) th += '<th>' + (org > 1 ? 'Vía ' + (v ? 'B' : 'A') + ': ' : '') + 'etiqueta</th><th>bloque guardado</th>' + (politica === 'wb' ? '<th>cambios</th>' : '');
      var filas = '';
      for (var s = 0; s < sets; s++) {
        filas += '<tr><td class="m">' + s + '</td>';
        for (v = 0; v < org; v++) {
          var l = vias[v][s], cl = ultimo && ultimo.set === s && ultimo.via === v ? (ultimo.hit ? ' hit' : ' miss') : '';
          filas += '<td class="m' + cl + '">' + (l ? etiqueta(l.tag) : '—') + '</td><td class="m' + cl + '">' + (l ? rango(l.bloque) : 'vacía') + '</td>' +
            (politica === 'wb' ? '<td class="m' + cl + '">' + (l && l.sucio ? 'sí' : 'no') + '</td>' : '');
        }
        filas += '</tr>';
      }
      box.appendChild(h('div', { class: 'tw2', html: '<table>' + th + '</tr>' + filas + '</table>' }));
      var n = cont.hits + cont.misses;
      box.appendChild(h('div', { class: 'nums', html:
        '<span>Hits: <b>' + cont.hits + '</b></span><span>Misses: <b>' + cont.misses + '</b></span>' +
        (exp === 'escribir' || libre ? '<span>Escrituras en memoria: <b>' + cont.escritos + '</b></span>' : '') +
        '<span>Tiempo: <b>' + cont.tiempo + ' ns</b> (sin caché: ' + n * T_MISS + ' ns)</span>' }));
      if (e.fin && pos >= e.s.length) box.appendChild(h('div', { class: 'fin', text: e.fin(org, politica) }));
    }
    reiniciar(); render();
    return { _estado: function () { return { cont: cont, vias: vias, pos: pos }; }, _acceder: function (t, d) { acceder(t, d); render(); },
      _config: function (o, p, k) { org = o; politica = p; exp = k; reiniciar(); render(); } };
  }

  var instancias = { cache: [] };
  function iniciar() {
    var i, hs = document.querySelectorAll('.simulador[data-tipo="sim-cache"]');
    for (i = 0; i < hs.length; i++) instancias.cache.push(crearCache(hs[i]));
  }
  window.__simuladoresMemoria = { instancias: instancias };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
