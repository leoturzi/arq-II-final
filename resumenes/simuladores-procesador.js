/* simuladores-procesador.js
 * Simuladores interactivos de memorias, registros y datapath para el resumen de Arquitectura de Computadoras II.
 * Se activan sobre <div class="simulador" data-tipo="..."></div> dentro de los fragmentos:
 *   data-tipo="sim-sram"      -> memoria SRAM de 4 posiciones de 4 bits (escritura, lectura y tristate).
 *   data-tipo="sim-rom"       -> la misma memoria con contenido fijo y sin circuito de escritura.
 *   data-tipo="sim-registro"  -> lazo UAL -> registro con D-latch (inestable) o maestro-esclavo (data-modo="me").
 *   data-tipo="sim-datapath"  -> registros A, B y X, registro 0000, memoria, buses X, Y y W y la UAL.
 * `resumen.py armar` incluye automáticamente todos los *.js que haya junto al HTML de salida.
 */
(function () {
  'use strict';

  /* ================================================================ estilos */
  var CSS = [
    '.sp-panel{border:1px solid var(--line);border-radius:8px;background:var(--panel);padding:.6rem .6rem .5rem}',
    '.sp-ctrl{display:flex;flex-wrap:wrap;gap:.45rem .9rem;align-items:center;margin:0 0 .5rem}',
    '.sp-fila{display:flex;flex-wrap:wrap;gap:.35rem;align-items:center;margin:.2rem 0}',
    '.sp-lbl{font-weight:650;font-size:.9rem;min-width:8.2rem}',
    '.sp-seg{display:inline-flex;flex-wrap:wrap;gap:.3rem}',
    '.sp-sw,.sp-opt{appearance:none;border:2px solid var(--line);background:var(--bg);color:var(--ink);border-radius:999px;',
    '  font:inherit;font-weight:700;cursor:pointer}',
    '.sp-sw{height:36px;padding:0 .95rem;min-width:5.5rem}',
    '.sp-opt{height:32px;padding:0 .75rem;font-size:.88rem}',
    '.sp-sw[aria-pressed="true"],.sp-opt[aria-pressed="true"]{background:var(--accent);border-color:var(--accent);color:var(--on-accent)}',
    '.sp-sw:hover,.sp-opt:hover{border-color:var(--accent)}',
    '.sp-sw:focus-visible,.sp-opt:focus-visible{outline:2px solid var(--accent);outline-offset:2px}',
    '.sp-btn{appearance:none;border:1px solid var(--line);background:var(--bg);color:var(--ink);border-radius:8px;height:34px;',
    '  padding:0 .85rem;font:inherit;font-size:.9rem;cursor:pointer}',
    '.sp-btn:hover{border-color:var(--accent);color:var(--accent)}',
    '.sp-btn.primario{background:var(--accent);border-color:var(--accent);color:var(--on-accent)}',
    '.sp-btn.primario:hover{filter:brightness(1.08);color:var(--on-accent)}',
    '.sp-circ{overflow-x:auto;border:1px solid var(--line);border-radius:8px;background:var(--panel);padding:.4rem}',
    '.sp-estado{margin:.5rem 0 0;font-weight:600}',
    '.sp-nota{margin:.25rem 0 0;color:var(--muted);font-size:.88rem}',
    '.sp-hist{margin:.4rem 0 0;font-size:.9rem}',
    '.sp-hist code{white-space:normal}',
    '.sp-c{display:block;margin:0 auto;height:auto;font-family:inherit;color:inherit}',
    '.sp-c text{fill:currentColor;font-size:13px}',
    '.sp-c .et{font-weight:700}',
    '.sp-c .nom{font-size:11px;fill:var(--muted)}',
    '.sp-c .pin{font-size:9px;fill:var(--muted)}',
    '.sp-c .val{font-size:15px;font-weight:700}',
    '.sp-c .val.u{fill:var(--muted)}',
    '.sp-c .bval{font-size:12px;font-weight:700;fill:var(--accent)}',
    '.sp-c .alerta{font-size:14px;font-weight:800;fill:var(--warn);letter-spacing:.05em}',
    '.sp-c .cable{fill:none;stroke:currentColor;stroke-width:1.6;stroke-linejoin:round}',
    '.sp-c .cable.w1{stroke:var(--accent);stroke-width:2.6}',
    '.sp-c .cable.w0{stroke:var(--muted)}',
    '.sp-c .cable.wn{stroke:var(--muted);stroke-dasharray:4 3}',
    '.sp-c .bus{fill:none;stroke:var(--muted);stroke-width:4;stroke-linejoin:round;stroke-linecap:round;opacity:.75}',
    '.sp-c .bus.on{stroke:var(--accent);opacity:1}',
    '.sp-c .bus.mal{stroke:var(--warn);opacity:1;stroke-dasharray:9 5}',
    '.sp-c .cuerpo{fill:var(--accent-soft);stroke:currentColor;stroke-width:1.6;stroke-linejoin:round}',
    '.sp-c .caja{fill:var(--bg);stroke:currentColor;stroke-width:1.6}',
    '.sp-c .caja.fija{stroke-dasharray:4 3}',
    '.sp-c .caja.cop{fill:var(--note-soft);stroke:var(--note);stroke-width:2.2}',
    '.sp-c .caja.dest{stroke:var(--accent);stroke-width:2.6;stroke-dasharray:6 3}',
    '.sp-c .fila-sel{fill:var(--accent-soft);opacity:.55}',
    '.sp-c .fila-sel.esc{fill:var(--note-soft);opacity:.9}',
    '.sp-c .tri{fill:var(--bg);stroke:var(--muted);stroke-width:1.6;stroke-linejoin:round}',
    '.sp-c .tri.on{fill:var(--accent-soft);stroke:var(--accent);stroke-width:2.2}',
    '.sp-c .dot{fill:currentColor}',
    '.sp-c .burb{fill:var(--panel);stroke:currentColor;stroke-width:1.6}',
    '.sp-c .vb{font-size:11px;font-weight:700;fill:var(--muted)}',
    '.sp-c .vb.v1{fill:var(--accent)}',
    '@media print{.sp-ctrl,.sp-btn{display:none}}'
  ].join('\n');

  function inyectarCss() {
    if (document.getElementById('sp-estilos')) return;
    var s = document.createElement('style');
    s.id = 'sp-estilos';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  /* ============================================================ utilidades */
  function h(tag, props, kids) {
    var e = document.createElement(tag);
    if (props) Object.keys(props).forEach(function (k) {
      var v = props[k];
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v;
      else if (k === 'html') e.innerHTML = v;
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v);
    });
    (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  /* Lógica de tres valores: null = «todavía no se sabe» (basura, sin conexión). */
  function y3(a, b) { if (a === 0 || b === 0) return 0; if (a === null || b === null) return null; return 1; }
  function o3(a, b) { if (a === 1 || b === 1) return 1; if (a === null || b === null) return null; return 0; }
  function bin4(v) { if (v === null || v === undefined) return '????'; var s = ''; for (var k = 3; k >= 0; k--) s += (v >> k) & 1; return s; }
  function bitsTxt(a) { return a.map(function (b) { return b === null ? '?' : b; }).join(''); }

  function p2(q) { return q[0].toFixed(1) + ',' + q[1].toFixed(1); }
  function cls(v) { return v === null ? 'wn' : (v ? 'w1' : 'w0'); }
  /* Cable con color según su valor: W(valor, [x,y], [x,y], ...) */
  function W(v) {
    var p = Array.prototype.slice.call(arguments, 1);
    return '<path class="cable ' + cls(v) + '" d="M' + p.map(p2).join(' L') + '"/>';
  }
  /* Bus (varios bits) dibujado grueso: B('on'|'mal'|'', [x,y], ...) */
  function B(c) {
    var p = Array.prototype.slice.call(arguments, 1);
    return '<path class="bus' + (c ? ' ' + c : '') + '" d="M' + p.map(p2).join(' L') + '"/>';
  }
  function P(x, y) { return '<circle class="dot" cx="' + x + '" cy="' + y + '" r="3"/>'; }
  function T(x, y, t, c, anchor) {
    return '<text x="' + x + '" y="' + y + '" text-anchor="' + (anchor || 'middle') + '"' + (c ? ' class="' + c + '"' : '') + '>' + t + '</text>';
  }
  function VB(x, y, v) { return '<text x="' + x + '" y="' + y + '" text-anchor="middle" class="vb' + (v === 1 ? ' v1' : '') + '">' + (v === null ? '?' : v) + '</text>'; }
  /* AND horizontal: esquina superior izquierda (x, y), ancho w, alto g. */
  function AND(x, y, w, g) {
    var r = g / 2;
    return {
      svg: '<path class="cuerpo" d="M' + x + ',' + y + ' H' + (x + w - r) + ' A' + r + ',' + r + ' 0 0 1 ' + (x + w - r) + ',' + (y + g) + ' H' + x + ' Z"/>',
      ins: [[x, y + g / 4], [x, y + 3 * g / 4]], out: [x + w, y + g / 2]
    };
  }
  /* OR vertical (apunta hacia abajo): esquina (x, y), ancho w, alto g. Devuelve la y del borde superior en cada x. */
  function ORV(x, y, w, g) {
    var c = 8;
    return {
      svg: '<path class="cuerpo" d="M' + x + ',' + y + ' Q' + (x + w / 2) + ',' + (y + 2 * c) + ' ' + (x + w) + ',' + y +
           ' Q' + (x + w) + ',' + (y + g * 0.6) + ' ' + (x + w / 2) + ',' + (y + g) + ' Q' + x + ',' + (y + g * 0.6) + ' ' + x + ',' + y + ' Z"/>',
      top: function (xi) { var t = (xi - x) / w; return y + 2 * t * (1 - t) * 2 * c; },
      out: [x + w / 2, y + g]
    };
  }
  function interruptor(texto, onclick) {
    return h('button', { class: 'sp-sw', type: 'button', 'aria-pressed': 'false', onclick: onclick, text: texto });
  }
  function marcar(b, on, texto) { b.setAttribute('aria-pressed', on ? 'true' : 'false'); if (texto) b.textContent = texto; }
  /* Botonera de opciones excluyentes. opciones: [[valor, rótulo], ...] */
  function segmentado(opciones, get, set, alCambiar) {
    var cont = h('div', { class: 'sp-seg', role: 'group' });
    var bs = opciones.map(function (o) {
      var b = h('button', { type: 'button', class: 'sp-opt', 'data-v': o[0], text: o[1], onclick: function () { set(o[0]); alCambiar(); } });
      cont.appendChild(b);
      return b;
    });
    return { el: cont, sync: function () { bs.forEach(function (b) { marcar(b, b.getAttribute('data-v') === get()); }); } };
  }

  /* ===================================================== memoria SRAM / ROM */
  var ROM_DATOS = [[1, 1, 0, 1], [0, 1, 1, 0], [0, 0, 1, 1], [1, 0, 0, 0]];  // como en la lámina del video 17

  function simuladorMemoria(host, rom) {
    var A1 = 0, A0 = 0, LE = 1, din = [1, 0, 1, 0], mem, s;
    var COLX = [270, 405, 540, 675], ROWY = [140, 240, 340, 440], YB = [30, 44, 58, 72];
    var XT = [790, 808, 826, 844], XU = [872, 880, 888, 896], ORY = 530;

    function vaciar() { mem = [0, 1, 2, 3].map(function (r) { return rom ? ROM_DATOS[r].slice() : [null, null, null, null]; }); }
    function calcular() {
      var addr = A1 * 2 + A0, nLE = 1 - LE;
      var dec = [0, 1, 2, 3].map(function (r) { return r === addr ? 1 : 0; });
      if (!rom && nLE) mem[addr] = din.slice();                 // con L/E = 0 la fila direccionada copia el bus
      var rd = mem.map(function (f, r) { return f.map(function (q) { return y3(q, dec[r]); }); });
      var orv = [0, 1, 2, 3].map(function (c) { var v = 0; for (var r = 0; r < 4; r++) v = o3(v, rd[r][c]); return v; });
      var bus = [0, 1, 2, 3].map(function (c) { return LE ? orv[c] : (rom ? null : din[c]); });
      s = { addr: addr, nLE: nLE, dec: dec, rd: rd, orv: orv, bus: bus, wclk: dec.map(function (d) { return d & nLE; }) };
    }

    function dibujar() {
      var o = [];
      // fila direccionada
      for (var r = 0; r < 4; r++) if (s.dec[r]) {
        o.push('<rect class="fila-sel' + (!rom && s.nLE ? ' esc' : '') + '" x="' + (COLX[0] - 28) + '" y="' + (ROWY[r] - 10) + '" width="' +
               (COLX[3] + 128 - COLX[0]) + '" height="76" rx="6"/>');
      }
      // bus de datos
      o.push(T(200, 16, 'bus de datos', 'nom', 'start'));
      for (var c = 0; c < 4; c++) {
        o.push(W(s.bus[c], [200, YB[c]], [XT[c], YB[c]]));
        o.push(T(178, YB[c] + 4, 'D' + (3 - c), 'nom', 'end'), VB(190, YB[c] + 4, s.bus[c]));
      }
      // L/E y su distribución a las tristate
      o.push(T(8, 94, 'L/E', 'et', 'start'), VB(48, 94, LE));
      o.push(W(LE, [8, 100], [XT[3] + 6, 100]));
      for (c = 0; c < 4; c++) o.push(W(LE, [XT[c] + 6, 100], [XT[c] + 6, YB[c] + 3]), P(XT[c] + 6, 100));
      if (!rom) {
        o.push(P(150, 100), '<path class="cuerpo" d="M143,104 L157,104 L150,116 Z"/><circle class="burb" cx="150" cy="120" r="4"/>');
        o.push(W(s.nLE, [150, 124], [150, ROWY[3] + 52]), VB(162, 132, s.nLE));
      }
      // decodificador
      o.push('<rect class="caja" x="40" y="' + (ROWY[0] - 8) + '" width="78" height="' + (ROWY[3] - ROWY[0] + 74) + '" rx="6"/>');
      o.push(T(79, ROWY[0] - 13, 'decodificador', 'nom'));
      o.push(T(8, 282, 'A1', 'et', 'start'), VB(30, 282, A1), W(A1, [8, 288], [40, 288]));
      o.push(T(8, 322, 'A0', 'et', 'start'), VB(30, 322, A0), W(A0, [8, 328], [40, 328]));
      for (r = 0; r < 4; r++) {
        var y = ROWY[r], g = AND(76, y + 30, 30, 20);
        o.push(g.svg, T(60, y + 44, ['00', '01', '10', '11'][r], 'nom'));
        o.push(W(s.dec[r], g.out, [118, y + 40]));
        if (rom) {
          o.push(W(s.dec[r], [118, y + 40], [140, y + 40], [140, y + 58], [COLX[3] + 54, y + 58]));
        } else {
          var wa = AND(160, y + 34, 32, 24);
          o.push(W(s.dec[r], [118, y + 40], wa.ins[0]), P(140, y + 40));
          o.push(W(s.dec[r], [140, y + 40], [140, y + 58], [COLX[3] + 54, y + 58]));
          o.push(W(s.nLE, [150, y + 52], wa.ins[1])); if (r < 3) o.push(P(150, y + 52));
          o.push(wa.svg, W(s.wclk[r], wa.out, [COLX[3] - 8, y + 46]));
        }
        o.push(VB(128, y + 35, s.dec[r]));
      }
      // celdas
      for (r = 0; r < 4; r++) for (c = 0; c < 4; c++) {
        var x = COLX[c], yy = ROWY[r], q = mem[r][c];
        if (!rom) {
          o.push(W(s.bus[c], [x - 16, yy + 9], [x, yy + 9])); if (r < 3) o.push(P(x - 16, yy + 9));
          o.push(W(s.wclk[r], [x - 8, yy + 46], [x - 8, yy + 25], [x, yy + 25])); if (c < 3) o.push(P(x - 8, yy + 46));
        }
        var copia = !rom && s.wclk[r] === 1;
        o.push('<rect class="caja' + (rom ? ' fija' : '') + (copia ? ' cop' : '') + '" x="' + x + '" y="' + yy + '" width="46" height="34" rx="3"/>');
        o.push(T(x + 23, yy + 23, q === null ? '?' : q, 'val' + (q === null ? ' u' : '')));
        if (!rom) {
          o.push(T(x + 3, yy + 11, 'D', 'pin', 'start'), T(x + 43, yy + 11, 'Q', 'pin', 'end'));
          o.push('<path class="cable" d="M' + x + ',' + (yy + 21) + ' L' + (x + 5) + ',' + (yy + 25) + ' L' + x + ',' + (yy + 29) + '"/>');
        } else {
          o.push(T(x + 23, yy + 32, 'fijo', 'pin'));
        }
        var ra = AND(x + 60, yy + 3, 24, 24), xv = x + 96 + 6 * r;
        o.push(W(q, [x + 46, yy + 9], ra.ins[0]));
        o.push(W(s.dec[r], [x + 54, yy + 58], [x + 54, yy + 21], ra.ins[1])); if (c < 3) o.push(P(x + 54, yy + 58));
        o.push(ra.svg);
        o.push(W(s.rd[r][c], ra.out, [xv, yy + 15], [xv, ORY + 6]));
      }
      if (!rom) for (c = 0; c < 4; c++) o.push(W(s.bus[c], [COLX[c] - 16, YB[c]], [COLX[c] - 16, ROWY[3] + 9]), P(COLX[c] - 16, YB[c]));
      // OR por columna, retorno al bus y tristate
      for (c = 0; c < 4; c++) {
        var og = ORV(COLX[c] + 90, ORY, 30, 34);
        o.push(og.svg);
        for (r = 0; r < 4; r++) { var xi = COLX[c] + 96 + 6 * r; o.push(W(s.rd[r][c], [xi, ORY + 6], [xi, og.top(xi)])); }
        var yr = 580 + 9 * c;
        o.push(W(s.orv[c], og.out, [og.out[0], yr], [XU[c], yr], [XU[c], YB[c]], [XT[c] + 12, YB[c]]));
        o.push(VB(og.out[0] + 9, og.out[1] + 12, s.orv[c]));
        o.push('<path class="tri' + (LE ? ' on' : '') + '" d="M' + XT[c] + ',' + YB[c] + ' L' + (XT[c] + 12) + ',' + (YB[c] - 6) + ' L' + (XT[c] + 12) + ',' + (YB[c] + 6) + ' Z"/>');
      }
      o.push(T(COLX[0] + 105, ORY - 6, 'OR', 'nom'), T(XT[0] + 20, 118, 'tristate', 'nom'));
      if (!rom) o.push(T(204, ROWY[0] + 72, 'AND', 'nom'));
      o.push(T(COLX[0] + 72, ROWY[0] - 14, 'AND', 'nom'));
      var aria = rom ? 'Memoria ROM de 4 posiciones de 4 bits con decodificador, AND y OR de lectura y tristate'
                     : 'Memoria SRAM de 4 posiciones de 4 bits: decodificador, circuito de escritura con L/E, circuito de lectura con AND y OR, y tristate hacia el bus de datos';
      return '<svg class="sp-c" viewBox="0 0 910 620" role="img" aria-label="' + aria + '" style="width:100%;min-width:680px;max-width:900px">' + o.join('') + '</svg>';
    }

    var cont = h('div', { class: 'sp-circ' });
    var estado = h('p', { class: 'sp-estado', 'aria-live': 'polite' });
    var bA1 = interruptor('', function () { A1 = 1 - A1; actualizar(); });
    var bA0 = interruptor('', function () { A0 = 1 - A0; actualizar(); });
    var bLE = interruptor('', function () { LE = 1 - LE; actualizar(); });
    var bD = [0, 1, 2, 3].map(function (c) { return interruptor('', function () { din[c] = 1 - din[c]; actualizar(); }); });
    var bR = h('button', { class: 'sp-btn', type: 'button', text: rom ? '↻ Reiniciar' : '↻ Vaciar memoria', onclick: function () { A1 = 0; A0 = 0; LE = 1; din = [1, 0, 1, 0]; vaciar(); actualizar(); } });

    function actualizar() {
      calcular();
      marcar(bA1, A1, 'A1 = ' + A1); marcar(bA0, A0, 'A0 = ' + A0);
      marcar(bLE, !LE, LE ? 'L/E = 1 (lectura)' : 'L/E = 0 (escritura)');
      bD.forEach(function (b, c) { marcar(b, din[c], 'D' + (3 - c) + ' = ' + din[c]); });
      cont.innerHTML = dibujar();
      var dir = '' + A1 + A0, dato = bitsTxt(s.bus), t;
      if (rom) {
        t = LE ? 'Lectura de la posición ' + dir + ': el decodificador pone en 1 solo esa línea; las AND de esa fila dejan pasar los valores fijos y las demás dan 0; las OR los juntan y las tristate (L/E = 1) los ponen en el bus de datos: ' + dato + '.'
               : 'L/E = 0: las tristate quedan sin conexión y la ROM no pone nada en el bus de datos, para no chocar con lo que ponga el procesador. En una ROM no se puede escribir: el contenido quedó fijo al fabricarla.';
      } else if (LE) {
        t = 'Lectura de la posición ' + dir + ': con L/E = 1 el inversor da 0 y todas las filas retienen. Las AND de lectura de la fila ' + dir +
            ' dejan pasar sus Q, las OR los juntan y las tristate los ponen en el bus de datos: ' + dato + '.' +
            (dato.indexOf('?') >= 0 ? ' Esa posición todavía no se escribió: contiene basura (?).' : '');
      } else {
        t = 'Escritura en la posición ' + dir + ': con L/E = 0 el inversor da 1, la AND de la fila ' + dir + ' pone en 1 el clock de sus cuatro D-latch y copian el dato del bus (' +
            dato + '). Las tristate están sin conexión, así el circuito de lectura no choca con el dato del procesador. Volvé L/E a 1 para que quede retenido.';
      }
      estado.textContent = t;
    }

    vaciar();
    var filas = [h('div', { class: 'sp-ctrl' }, [h('span', { class: 'sp-lbl', text: 'Dirección' }), bA1, bA0, bLE, bR])];
    if (!rom) filas.push(h('div', { class: 'sp-ctrl' }, [h('span', { class: 'sp-lbl', text: 'Dato del procesador' })].concat(bD)));
    host.innerHTML = '';
    host.appendChild(h('div', { class: 'sp-panel' }, filas.concat([cont, estado, h('p', {
      class: 'sp-nota',
      text: 'Los cables en naranja valen 1; los grises, 0; los punteados, «?» (basura o sin conexión). ' +
            (rom ? 'Cada celda tiene un valor fijo: la AND recibe un 1 directo o invertido. ' :
                   'Las celdas con borde resaltado están copiando (L/E = 0). Probá escribir en dos posiciones distintas y después leerlas. ') +
            'El dato del bus de datos se ve a la izquierda (D3 a D0).'
    })])));
    actualizar();
    return { _estado: function () { return { A1: A1, A0: A0, LE: LE, din: din.slice(), mem: mem.map(function (f) { return f.slice(); }), bus: s.bus.slice() }; } };
  }

  /* ============================================== registro realimentado por la UAL */
  function simuladorRegistro(host) {
    var MEM = 1, modo = host.getAttribute('data-modo') === 'me' ? 'me' : 'latch';
    var CLK, Q, M, S, timer = null, rastro, flancos;

    function parar() { if (timer) { clearInterval(timer); timer = null; } }
    function reiniciar() { parar(); CLK = 0; Q = 4; S = 4; M = (S + MEM) & 15; rastro = []; flancos = 0; }
    function tick() { Q = (Q + MEM) & 15; rastro.push(Q); if (rastro.length > 24) rastro.shift(); pintar(); }
    function cambiarClock() {
      CLK = 1 - CLK;
      if (modo === 'latch') {
        if (CLK) { rastro = []; tick(); timer = setInterval(tick, 700); } else parar();
      } else if (CLK) { S = M; flancos++; rastro.push(S); if (rastro.length > 12) rastro.shift(); }   // flanco de subida: el esclavo copia
      else M = (S + MEM) & 15;                                                                         // clock 0: el maestro copia D
      pintar();
    }

    function celdas(x, y, v, c, rotulo) {
      var o = ['<rect class="caja' + (c ? ' cop' : '') + '" x="' + x + '" y="' + y + '" width="160" height="36" rx="3"/>'];
      var b = bin4(v);
      for (var k = 0; k < 4; k++) {
        if (k) o.push('<path class="cable" d="M' + (x + 40 * k) + ',' + y + ' V' + (y + 36) + '"/>');
        o.push(T(x + 20 + 40 * k, y + 24, b[k], 'val'));
      }
      o.push(T(x + 170, y + 16, rotulo, 'nom', 'start'), T(x + 170, y + 30, c ? 'copia' : 'retiene', 'nom', 'start'));
      return o.join('');
    }

    function dibujar() {
      var o = [], me = modo === 'me', salida = me ? S : Q, d = (salida + MEM) & 15;
      var inestable = !me && CLK === 1, base = me ? 222 : 190;
      // UAL
      o.push('<path class="cuerpo" d="M300,60 L352,60 L362,74 L372,60 L424,60 L396,112 L328,112 Z"/>');
      o.push(T(362, 96, '+', 'et'), T(362, 108, 'UAL', 'nom'));
      // memoria -> entrada izquierda
      o.push(B('', [326, 20], [326, 60]), T(318, 16, 'del bus de datos (memoria)', 'nom', 'end'), T(318, 34, bin4(MEM), 'bval', 'end'));
      // salida del registro -> entrada derecha (realimentación)
      o.push(B(inestable ? 'mal' : 'on', [210, base], [210, 268], [470, 268], [470, 40], [398, 40], [398, 60]));
      o.push(T(478, 160, 'Q = ' + bin4(salida), 'bval', 'start'));
      // salida de la UAL -> entrada D del registro
      o.push(B(inestable ? 'mal' : 'on', [362, 112], [362, 132], [210, 132], [210, 150]));
      o.push(T(222, 126, 'D = ' + bin4(d), 'bval', 'start'));
      // registro
      if (me) {
        o.push(celdas(130, 150, M, CLK === 0, 'maestros'), celdas(130, 186, S, CLK === 1, 'esclavos'));
        o.push(W(CLK, [16, 190], [70, 190]), P(70, 190), W(CLK, [70, 190], [70, 168], [118, 168]), '<circle class="burb" cx="123" cy="168" r="4"/>');
        o.push(W(CLK, [127, 168], [130, 168]), W(CLK, [70, 190], [70, 204], [130, 204]), T(94, 160, 'negado', 'nom'));
      } else {
        o.push(celdas(130, 150, Q, CLK === 1, 'D-latch'));
        o.push(W(CLK, [16, 182], [130, 182]));
      }
      o.push(T(16, 176, 'clock', 'et', 'start'), VB(56, 176, CLK));
      if (inestable) o.push(T(340, 300, 'INESTABLE', 'alerta'));
      var aria = 'Registro de 4 bits ' + (me ? 'con flip-flops maestro-esclavo' : 'con flip-flops D-latch') + ' cuya salida vuelve a la UAL y cuya entrada es la salida de la UAL';
      return '<svg class="sp-c" viewBox="0 0 600 320" role="img" aria-label="' + aria + '" style="width:100%;min-width:480px;max-width:640px">' + o.join('') + '</svg>';
    }

    var cont = h('div', { class: 'sp-circ' });
    var estado = h('p', { class: 'sp-estado', 'aria-live': 'polite' });
    var hist = h('p', { class: 'sp-hist' });
    var bC = interruptor('', cambiarClock);
    var seg = segmentado([['latch', 'Flip-flops D-latch'], ['me', 'Flip-flops maestro-esclavo']],
      function () { return modo; }, function (v) { modo = v; reiniciar(); }, function () { pintar(); });
    var bR = h('button', { class: 'sp-btn', type: 'button', text: '↻ Reiniciar', onclick: function () { reiniciar(); pintar(); } });

    function pintar() {
      seg.sync();
      marcar(bC, CLK, 'clock = ' + CLK);
      cont.innerHTML = dibujar();
      var t;
      if (modo === 'latch') {
        if (CLK) t = 'Clock = 1: el registro copia D en Q, ese Q vuelve a la UAL, que le vuelve a sumar 0001, y el nuevo valor también se copia… No para: el circuito es inestable. Poné el clock en 0 y fijate qué queda retenido.';
        else if (rastro.length) t = 'Clock = 0: el registro retiene ' + bin4(Q) + ', el valor que justo había cuando bajó el clock: no se puede saber de antemano cuál va a ser.';
        else t = 'Clock = 0: el registro retiene 0100. La UAL suma 0100 + 0001 y en la entrada D ya está 0101, pero no entra. Poné el clock en 1 para guardar la suma.';
        hist.innerHTML = rastro.length ? 'Valores que pasaron por Q mientras el clock estuvo en 1: <code>' + rastro.map(bin4).join(' → ') + '</code>' : '';
      } else {
        if (CLK) t = 'Clock = 1: los maestros retienen ' + bin4(M) + ' y los esclavos lo copian: el registro vale ' + bin4(S) + '. La UAL ya da ' + bin4((S + MEM) & 15) + ', pero no entra porque los maestros están reteniendo.';
        else t = 'Clock = 0: los maestros copian la salida de la UAL (' + bin4(M) + ') y los esclavos retienen ' + bin4(S) + ': el registro vale ' + bin4(S) + '.';
        hist.innerHTML = flancos ? 'Valor del registro después de cada flanco de subida (' + flancos + '): <code>' + rastro.map(bin4).join(' → ') + '</code> — suma una sola vez por ciclo.' : '';
      }
      estado.textContent = t;
    }

    reiniciar();
    host.innerHTML = '';
    host.appendChild(h('div', { class: 'sp-panel' }, [
      h('div', { class: 'sp-ctrl' }, [seg.el]),
      h('div', { class: 'sp-ctrl' }, [bC, bR]),
      cont, estado, hist,
      h('p', { class: 'sp-nota', text: 'La memoria entrega siempre 0001 a la UAL, que suma. Las filas con borde resaltado están copiando; las demás, reteniendo. Cambiá el clock de a uno y compará los dos tipos de flip-flop.' })
    ]));
    pintar();
    return { _estado: function () { return { modo: modo, CLK: CLK, Q: Q, M: M, S: S, rastro: rastro.slice() }; }, _parar: parar };
  }

  /* ================================================================= datapath */
  function simuladorDatapath(host) {
    var MEMV = 2, reg, selX, selY, op, dest, hist, ultimo;
    var NOMBRES = { A: 'A', B: 'B', X: 'X', CERO: '0000', MEM: 'memoria', '-': 'ninguno' };
    var REGX = { A: 250, B: 410, X: 570 };

    function reiniciar() { reg = { A: 3, B: 5, X: 6 }; selX = 'A'; selY = 'CERO'; op = '+'; dest = 'B'; hist = []; ultimo = null; }
    function valor(src) {
      if (src === 'A' || src === 'B' || src === 'X') return reg[src];
      if (src === 'CERO') return 0;
      if (src === 'MEM') return MEMV;
      return null;
    }
    function busW() {
      var x = valor(selX), y = valor(selY);
      if (x === null || y === null) return null;
      return op === '+' ? (x + y) & 15 : (x - y + 16) & 15;
    }
    function ciclo() {
      var w = busW();
      if (dest === '-') { ultimo = 'Ninguna línea de control de registro está en 1: el clock no llega a ningún registro y todos siguen reteniendo.'; pintar(); return; }
      if (w === null) { ultimo = 'Falta habilitar una fuente en ' + (valor(selX) === null ? 'el bus X' : 'el bus Y') + ': el bus W no tiene un valor estable para guardar.'; pintar(); return; }
      var antes = reg[dest];
      reg[dest] = w;
      hist.unshift(dest + ' ← ' + NOMBRES[selX] + ' ' + op + ' ' + NOMBRES[selY] + ' = ' + bin4(w));
      if (hist.length > 6) hist.pop();
      ultimo = 'Ciclo completo: durante el 0 del clock los datos llegaron a la UAL y se estabilizaron en el bus W (' + bin4(w) + ') mientras los maestros de ' + dest +
               ' copiaban; con el 1, los maestros retuvieron y los esclavos copiaron: ' + dest + ' pasó de ' + bin4(antes) + ' a ' + bin4(w) + '.' +
               ((selX === dest || selY === dest) ? ' Aunque ' + dest + ' también es fuente y su salida cambió, el nuevo valor no entra: los maestros estaban reteniendo.' : '');
      pintar();
    }

    function salidas(cx, yTop, nombre) {
      var o = [], onX = selX === nombre, onY = selY === nombre;
      o.push(B(onX || onY ? 'on' : '', [cx, yTop], [cx, 212]), P(cx, 212));
      o.push(B(onX ? 'on' : '', [cx, 212], [cx - 22, 212], [cx - 22, 228]), B(onX ? 'on' : '', [cx - 22, 240], [cx - 22, 300]), P(cx - 22, 300));
      o.push(B(onY ? 'on' : '', [cx, 212], [cx + 22, 212], [cx + 22, 228]), B(onY ? 'on' : '', [cx + 22, 240], [cx + 22, 325]), P(cx + 22, 325));
      o.push('<path class="tri' + (onX ? ' on' : '') + '" d="M' + (cx - 30) + ',228 L' + (cx - 14) + ',228 L' + (cx - 22) + ',241 Z"/>');
      o.push('<path class="tri' + (onY ? ' on' : '') + '" d="M' + (cx + 14) + ',228 L' + (cx + 30) + ',228 L' + (cx + 22) + ',241 Z"/>');
      o.push(T(cx - 34, 238, 'X', 'nom', 'end'), T(cx + 34, 238, 'Y', 'nom', 'start'));
      return o.join('');
    }

    function dibujar() {
      var o = [], w = busW(), vx = valor(selX), vy = valor(selY);
      // buses X e Y (abajo) hacia las entradas de la UAL
      o.push(B(vx !== null ? 'on' : '', [860, 300], [56, 300], [56, 24], [110, 24], [110, 44]));
      o.push(B(vy !== null ? 'on' : '', [860, 325], [36, 325], [36, 10], [190, 10], [190, 44]));
      o.push(T(66, 294, 'bus X = ' + bin4(vx), 'bval', 'start'), T(66, 342, 'bus Y = ' + bin4(vy), 'bval', 'start'));
      // UAL
      o.push('<path class="cuerpo" d="M80,44 L140,44 L150,58 L160,44 L220,44 L192,98 L108,98 Z"/>');
      o.push(T(150, 82, op === '+' ? '+' : '−', 'val'), T(150, 94, 'UAL', 'nom'), T(98, 40, 'X', 'nom', 'end'), T(202, 40, 'Y', 'nom', 'start'));
      // bus W -> entradas de los registros
      o.push(B(w !== null ? 'on' : '', [150, 98], [150, 120], [REGX.X + 45, 120]));
      o.push(T(160, 114, 'bus W = ' + bin4(w), 'bval', 'start'));
      // registros
      ['A', 'B', 'X'].forEach(function (n) {
        var x = REGX[n], cx = x + 45, esDest = dest === n;
        o.push(B(w !== null && esDest ? 'on' : '', [cx, 120], [cx, 150]), P(cx, 120));
        o.push('<rect class="caja' + (esDest ? ' dest' : '') + '" x="' + x + '" y="150" width="90" height="46" rx="4"/>');
        o.push(T(x + 6, 164, n, 'et', 'start'), T(cx, 186, bin4(reg[n]), 'val'));
        var g = AND(x - 44, 158, 28, 24), lc = esDest ? 1 : 0;
        o.push(g.svg, '<path class="cable" d="M' + p2([x - 58, g.ins[0][1]]) + ' L' + p2(g.ins[0]) + '"/>', W(lc, [x - 58, g.ins[1][1]], g.ins[1]), W(0, g.out, [x, 170]));
        o.push(T(x - 60, g.ins[0][1] + 4, 'ck', 'pin', 'end'), T(x - 60, g.ins[1][1] + 4, 'LC', 'pin', 'end'), VB(x - 50, g.ins[1][1] + 14, lc));
        o.push(salidas(cx, 196, n));
      });
      // registro 0000 y memoria
      o.push('<rect class="caja fija" x="690" y="160" width="60" height="36" rx="4"/>', T(720, 184, '0000', 'val'), T(720, 154, 'siempre 0', 'nom'));
      o.push(salidas(720, 196, 'CERO'));
      o.push('<rect class="caja" x="770" y="150" width="84" height="46" rx="4"/>', T(812, 166, 'memoria', 'nom'), T(812, 188, bin4(MEMV), 'val'));
      o.push(salidas(812, 196, 'MEM'));
      return '<svg class="sp-c" viewBox="0 0 870 350" role="img" aria-label="Datapath: registros A, B y X, registro 0000 y memoria conectados por tristate a los buses X e Y, que entran a la UAL; la salida de la UAL, el bus W, llega a todos los registros" style="width:100%;min-width:660px;max-width:900px">' + o.join('') + '</svg>';
    }

    var fuentes = [['A', 'A'], ['B', 'B'], ['X', 'X'], ['CERO', '0000'], ['MEM', 'memoria'], ['-', 'ninguno']];
    var sX = segmentado(fuentes, function () { return selX; }, function (v) { selX = v; ultimo = null; }, function () { pintar(); });
    var sY = segmentado(fuentes, function () { return selY; }, function (v) { selY = v; ultimo = null; }, function () { pintar(); });
    var sO = segmentado([['+', 'suma (+)'], ['-', 'resta (−)']], function () { return op; }, function (v) { op = v; ultimo = null; }, function () { pintar(); });
    var sD = segmentado([['A', 'A'], ['B', 'B'], ['X', 'X'], ['-', 'ninguno']], function () { return dest; }, function (v) { dest = v; ultimo = null; }, function () { pintar(); });
    function preset(t, x, y, o2, d) {
      return h('button', { class: 'sp-btn', type: 'button', text: t, onclick: function () { selX = x; selY = y; op = o2; dest = d; ultimo = null; pintar(); } });
    }
    var cont = h('div', { class: 'sp-circ' });
    var estado = h('p', { class: 'sp-estado', 'aria-live': 'polite' });
    var histEl = h('p', { class: 'sp-hist' });

    function pintar() {
      [sX, sY, sO, sD].forEach(function (g) { g.sync(); });
      cont.innerHTML = dibujar();
      var w = busW(), t;
      if (ultimo) t = ultimo;
      else if (w === null) t = 'Habilitá una fuente para cada bus: la UAL necesita un valor en el bus X y otro en el bus Y.';
      else t = 'Bus X: ' + NOMBRES[selX] + ' · bus Y: ' + NOMBRES[selY] + ' · la UAL ' + (op === '+' ? 'suma' : 'resta') + ' y en el bus W queda ' + bin4(w) + '. ' +
               (dest === '-' ? 'Ninguna línea de control de registro en 1: nada se guarda.' : 'Con la línea de control de ' + dest + ' en 1 durante un ciclo, ' + dest + ' va a guardar ' + bin4(w) + '.');
      estado.textContent = t;
      histEl.innerHTML = hist.length ? 'Últimas operaciones: <code>' + hist.join(' · ') + '</code>' : '';
    }

    reiniciar();
    host.innerHTML = '';
    host.appendChild(h('div', { class: 'sp-panel' }, [
      h('div', { class: 'sp-fila' }, [h('span', { class: 'sp-lbl', text: 'Al bus X' }), sX.el]),
      h('div', { class: 'sp-fila' }, [h('span', { class: 'sp-lbl', text: 'Al bus Y' }), sY.el]),
      h('div', { class: 'sp-fila' }, [h('span', { class: 'sp-lbl', text: 'Operación de la UAL' }), sO.el]),
      h('div', { class: 'sp-fila' }, [h('span', { class: 'sp-lbl', text: 'Guardar en (LC = 1)' }), sD.el]),
      h('div', { class: 'sp-fila' }, [h('span', { class: 'sp-lbl', text: 'Ejemplos' }),
        preset('Mover A a B (A + 0)', 'A', 'CERO', '+', 'B'), preset('A + B → B', 'A', 'B', '+', 'B'), preset('Memoria + A → A', 'MEM', 'A', '+', 'A')]),
      h('div', { class: 'sp-ctrl', style: 'margin-top:.45rem' }, [
        h('button', { class: 'sp-btn primario', type: 'button', text: '▶ Un ciclo de clock', onclick: ciclo }),
        h('button', { class: 'sp-btn', type: 'button', text: '↻ Reiniciar', onclick: function () { reiniciar(); pintar(); } })
      ]),
      cont, estado, histEl,
      h('p', { class: 'sp-nota', text: 'Las tristate y los buses en naranja están habilitados; el registro con borde punteado es el que tiene su línea de control (LC) en 1. Registros de 4 bits: el acarreo que no entra se descarta.' })
    ]));
    pintar();
    return { _estado: function () { return { reg: { A: reg.A, B: reg.B, X: reg.X }, selX: selX, selY: selY, op: op, dest: dest, w: busW() }; }, _ciclo: ciclo };
  }

  /* ===================================================================== inicio */
  var TIPOS = {
    'sim-sram': function (el) { return simuladorMemoria(el, false); },
    'sim-rom': function (el) { return simuladorMemoria(el, true); },
    'sim-registro': simuladorRegistro,
    'sim-datapath': simuladorDatapath
  };
  var instancias = [];
  function iniciar() {
    var hosts = document.querySelectorAll('.simulador[data-tipo^="sim-"]');
    if (!hosts.length) return;
    inyectarCss();
    Array.prototype.forEach.call(hosts, function (host) {
      var f = TIPOS[host.getAttribute('data-tipo')];
      if (f) instancias.push(f(host));
    });
  }
  window.__simuladoresProcesador = { instancias: instancias };
  iniciar();
})();
