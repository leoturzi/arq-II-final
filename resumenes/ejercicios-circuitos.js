/* ejercicios-circuitos.js
 * Ejercicios interactivos para el resumen de Arquitectura de Computadoras II.
 * Se activa sobre <div class="ejercicio" data-tipo="..."></div> dentro de los fragmentos:
 *   data-tipo="circuito-a-tabla"   -> dado un circuito (variantes de OR/AND/XOR), completar su tabla de verdad.
 *   data-tipo="tabla-a-circuito"   -> dado "Z vale 1 solo con ...", armar la tabla y el circuito (solo AND y OR).
 * `resumen.py armar` incluye automáticamente todos los *.js que haya junto al HTML de salida.
 */
(function () {
  'use strict';

  /* ================================================================ estilos */
  var CSS = [
    '.ejercicio{border:1px solid var(--line);border-radius:10px;background:var(--panel);padding:1rem 1.1rem;margin:1.2rem 0}',
    '.ejercicio .ej-titulo{margin:0 0 .3rem;font-weight:700;font-size:1.02rem;color:var(--accent)}',
    '.ejercicio .ej-enunciado{margin:.3rem 0 .8rem}',
    '.ejercicio .ej-sub{margin:1rem 0 .3rem;font-weight:650;font-size:.95rem}',
    '.ej-barra{display:flex;flex-wrap:wrap;gap:.5rem;margin:.9rem 0 .3rem;align-items:center}',
    '.ej-btn{appearance:none;border:1px solid var(--line);background:var(--bg);color:var(--ink);border-radius:8px;height:36px;',
    '  padding:0 .9rem;font:inherit;font-size:.9rem;cursor:pointer}',
    '.ej-btn:hover{border-color:var(--accent);color:var(--accent)}',
    '.ej-btn.primario{background:var(--accent);border-color:var(--accent);color:var(--on-accent)}',
    '.ej-btn.primario:hover{filter:brightness(1.08);color:var(--on-accent)}',
    '.ej-btn.chico{height:30px;font-size:.85rem;padding:0 .7rem}',
    '.ej-tabla{width:auto;min-width:240px}',
    '.ej-tabla th,.ej-tabla td{text-align:center;padding:.35rem .55rem;vertical-align:middle}',
    '.ej-tabla td.sep,.ej-tabla th.sep{border-left:2px solid var(--line)}',
    '.ej-tabla input{width:2.3rem;text-align:center;font:inherit;font-weight:700;padding:.25rem 0;border:1px solid var(--line);',
    '  border-radius:6px;background:var(--bg);color:var(--ink)}',
    '.ej-tabla input:focus{outline:2px solid var(--accent);outline-offset:1px}',
    '.ej-tabla input.add{background:var(--note-soft);border-color:var(--note);color:var(--note)}',
    '.ej-tabla input.fix{background:var(--warn-soft);border-color:var(--warn);color:var(--warn)}',
    '.ej-tabla input.bad{border-color:var(--warn);box-shadow:0 0 0 2px var(--warn)}',
    '.ej-tabla .vacia{color:var(--muted);font-size:.88rem;padding:.8rem}',
    '.ej-x{appearance:none;border:0;background:none;color:var(--muted);cursor:pointer;font-size:.95rem;padding:.2rem .4rem;border-radius:6px}',
    '.ej-x:hover{color:var(--warn);background:var(--warn-soft)}',
    '.ej-msg{display:none;margin:.6rem 0;padding:.6rem .85rem;border-radius:8px;border-left:4px solid var(--note);background:var(--note-soft)}',
    '.ej-msg.err{display:block;border-color:var(--warn);background:var(--warn-soft)}',
    '.ej-msg.ok{display:block;border-color:var(--ok);background:var(--bg)}',
    '.ej-msg.info{display:block}',
    '.ej-msg strong{display:block}',
    '.ej-msg ul{margin:.3rem 0 0 1.2rem;padding:0}',
    '.ej-leyenda{font-size:.85rem;color:var(--muted);margin:.3rem 0 0}',
    '.ej-leyenda .sw{display:inline-block;width:.9rem;height:.9rem;border-radius:3px;vertical-align:-2px;margin:0 .25rem 0 .6rem;border:1px solid}',
    '.ej-leyenda .sw.add{background:var(--note-soft);border-color:var(--note)}',
    '.ej-leyenda .sw.fix{background:var(--warn-soft);border-color:var(--warn)}',
    '.ej-expr{margin:.5rem 0 0;font-weight:600}',
    '.ej-expr[hidden]{display:none}',
    '.ej-circ{overflow-x:auto;border:1px solid var(--line);border-radius:8px;background:var(--panel);padding:.5rem}',
    '.ej-c{display:block;margin:0 auto;height:auto;font-family:inherit;color:inherit}',
    '.ej-c text{fill:currentColor;font-size:13px}',
    '.ej-c .et{font-weight:700}',
    '.ej-c .nom{font-size:11px;fill:var(--muted)}',
    '.ej-c .acc{fill:var(--accent);font-weight:700}',
    '.ej-c .cable{fill:none;stroke:currentColor;stroke-width:1.6;stroke-linejoin:round}',
    '.ej-c .cuerpo{fill:var(--accent-soft);stroke:currentColor;stroke-width:1.8;stroke-linejoin:round}',
    '.ej-c .xor2{fill:none;stroke:currentColor;stroke-width:1.8}',
    '.ej-c .dot{fill:currentColor}',
    '.ej-c .burb{fill:var(--panel);stroke:currentColor;stroke-width:1.6}',
    '.ej-c .burb.libre{stroke-dasharray:2 2;opacity:.6}',
    '.ej-c .golpe{fill:transparent;cursor:pointer}',
    '.ej-c [data-neg]:hover .burb{stroke:var(--accent);opacity:1}',
    '.ej-c [data-neg]:focus{outline:none}',
    '.ej-c [data-neg]:focus-visible .burb,.ej-c [data-del]:focus-visible circle{stroke:var(--accent);stroke-width:2.5}',
    '.ej-c .and.add .cuerpo{fill:var(--note-soft);stroke:var(--note)}',
    '.ej-c .and.fix .cuerpo{fill:var(--warn-soft);stroke:var(--warn)}',
    '.ej-c .and.bad .cuerpo{stroke:var(--warn);stroke-width:3;stroke-dasharray:5 3}',
    '.ej-c .del circle{fill:var(--bg);stroke:var(--line)}',
    '.ej-c .del text{font-size:11px;fill:var(--muted)}',
    '.ej-c [data-del]{cursor:pointer}',
    '.ej-c [data-del]:hover circle{stroke:var(--warn)}',
    '.ej-c [data-del]:hover text{fill:var(--warn)}',
    '.ej-c .tcel{fill:transparent;stroke:var(--line);stroke-dasharray:3 3}',
    '.ej-c .tcel.add{fill:var(--note-soft);stroke:var(--note);stroke-dasharray:none}',
    '.ej-c .tcel.fix{fill:var(--warn-soft);stroke:var(--warn);stroke-dasharray:none}',
    '.ej-c .tcel.bad{stroke:var(--warn);stroke-width:2.2;stroke-dasharray:none}',
    '.ej-c [data-cel]{cursor:pointer}',
    '.ej-c [data-cel]:hover .tcel{stroke:var(--accent);stroke-dasharray:none}',
    '.ej-c [data-cel]:focus{outline:none}',
    '.ej-c [data-cel]:focus-visible .tcel{stroke:var(--accent);stroke-width:2.5;stroke-dasharray:none}',
    '.ej-c .rej{stroke:var(--line);stroke-width:1;stroke-dasharray:2 4;fill:none}',
    '.ej-c .onda{fill:none;stroke:currentColor;stroke-width:2.2;stroke-linejoin:round}',
    '.ej-c .onda.acc{stroke:var(--accent)}',
    '.ej-c .desc{fill:none;stroke:var(--muted);stroke-width:1.5;stroke-dasharray:3 3}',
    '.ej-tabla td.fijo{font-weight:700}',
    '.simulador{margin:.9rem 0}',
    '.simulador .sim-panel{border:1px solid var(--line);border-radius:8px;background:var(--panel);padding:.6rem .5rem}',
    '.simulador .sim-ctrl{display:flex;flex-wrap:wrap;gap:.6rem;align-items:center;margin:0 0 .5rem}',
    '.simulador .sim-sw{appearance:none;border:2px solid var(--line);background:var(--bg);color:var(--ink);border-radius:999px;',
    '  height:38px;padding:0 1.1rem;font:inherit;font-weight:700;cursor:pointer;min-width:7.5rem}',
    '.simulador .sim-sw[aria-pressed="true"]{background:var(--accent);border-color:var(--accent);color:var(--on-accent)}',
    '.simulador .sim-sw:hover{border-color:var(--accent)}',
    '.simulador .sim-estado{margin:.5rem 0 0;font-weight:600}',
    '.simulador .sim-nota{margin:.2rem 0 0;color:var(--muted);font-size:.9rem}',
    '.ej-c .cable.w1{stroke:var(--accent);stroke-width:2.8}',
    '.ej-c .cable.w0{stroke:var(--muted)}',
    '.ej-c .cable.wn{stroke:var(--muted);stroke-dasharray:4 3}',
    '.ej-c .vb{font-size:12px;font-weight:700;fill:var(--muted)}',
    '.ej-c .vb.v1{fill:var(--accent)}',
    '@media print{.ejercicio,.simulador .sim-ctrl,.simulador .sim-hist{display:none}}'
  ].join('\n');

  function inyectarCss() {
    if (document.getElementById('ej-circuitos-estilos')) return;
    var s = document.createElement('style');
    s.id = 'ej-circuitos-estilos';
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
  function bits(i, n) { var s = []; for (var k = n - 1; k >= 0; k--) s.push((i >> k) & 1); return s; }
  function fmt(i, n) { return bits(i, n).join(''); }
  function lista(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1]; }
  function azar(n) { return Math.floor(Math.random() * n); }
  function plural(n, uno, varios) { return n + ' ' + (n === 1 ? uno : varios); }
  /* Frase con verbo concordado: se(2, 'agregó 1 fila', 'agregaron # filas') -> "Se agregaron 2 filas" */
  function se(n, uno, varios) { return 'Se ' + (n === 1 ? uno : varios).replace('#', n); }

  var OPS = {
    OR:  { sym: '+', f: function (a, b) { return a | b; } },
    AND: { sym: '·', f: function (a, b) { return a & b; } },
    XOR: { sym: '⊕', f: function (a, b) { return a ^ b; } }
  };

  function crearMsg() {
    var el = h('div', { class: 'ej-msg', role: 'status', 'aria-live': 'polite' });
    return {
      el: el,
      limpiar: function () { el.className = 'ej-msg'; el.innerHTML = ''; },
      mostrar: function (tipo, titulo, items) {
        el.className = 'ej-msg ' + tipo;
        el.innerHTML = '';
        el.appendChild(h('strong', { text: titulo }));
        if (items && items.length) el.appendChild(h('ul', null, items.map(function (t) { return h('li', { text: t }); })));
      }
    };
  }

  /* =========================================================== compuertas SVG */
  /* Devuelve el cuerpo SVG, los puertos de entrada (x, y) y la salida. (x, y) = esquina superior izquierda. */
  function compuerta(tipo, x, y, n, cls) {
    var H = 20 * n, W = 50, cb = 8 + H * 0.1, d, extra = '', px;
    if (tipo === 'AND') {
      var rx = Math.min(H / 2, 30);
      d = 'M' + x + ',' + y + ' H' + (x + W - rx) + ' A' + rx + ',' + (H / 2) + ' 0 0 1 ' + (x + W - rx) + ',' + (y + H) + ' H' + x + ' Z';
      px = function () { return x; };
    } else {
      d = 'M' + x + ',' + y + ' Q' + (x + W * 0.55) + ',' + y + ' ' + (x + W) + ',' + (y + H / 2) +
          ' Q' + (x + W * 0.55) + ',' + (y + H) + ' ' + x + ',' + (y + H) +
          ' Q' + (x + cb) + ',' + (y + H / 2) + ' ' + x + ',' + y + ' Z';
      var off = tipo === 'XOR' ? -7 : 0;
      if (tipo === 'XOR') extra = '<path class="xor2" d="M' + (x - 7) + ',' + y + ' Q' + (x - 7 + cb) + ',' + (y + H / 2) + ' ' + (x - 7) + ',' + (y + H) + '"/>';
      px = function (f) { return x + off + 2 * f * (1 - f) * cb; };
    }
    var ports = [];
    for (var i = 0; i < n; i++) { var f = (i + 0.5) / n; ports.push([px(f), y + H * f]); }
    return { svg: '<path class="cuerpo" d="' + d + '"/>' + extra, ports: ports, out: [x + W, y + H / 2], H: H };
  }
  function cable() {
    var p = Array.prototype.slice.call(arguments);
    return '<path class="cable" d="M' + p.map(function (q) { return q[0].toFixed(1) + ',' + q[1].toFixed(1); }).join(' L') + '"/>';
  }
  function punto(x, y) { return '<circle class="dot" cx="' + x + '" cy="' + y + '" r="3"/>'; }
  function texto(x, y, t, cls, anchor) {
    return '<text x="' + x + '" y="' + y + '" text-anchor="' + (anchor || 'middle') + '"' + (cls ? ' class="' + cls + '"' : '') + '>' + t + '</text>';
  }

  /* ======================================================= componente: tabla */
  /* cfg: { entradas:['A','B','C'], salidas:['X','Y','Z'], calc:function(bitsNum)->[valores] } */
  function crearTabla(cfg) {
    var ent = cfg.entradas, sal = cfg.salidas, N = ent.length, M = sal.length, total = 1 << N;
    var calc = cfg.calc, filas = [];
    var cuerpo = h('tbody');
    var cab = ent.concat(sal).map(function (n, i) { return h('th', { text: n, class: i === N ? 'sep' : '' }); });
    cab.push(h('th'));
    var tabla = h('table', { class: 'ej-tabla' }, [h('thead', null, [h('tr', null, cab)]), cuerpo]);
    var el = h('div');

    function nuevaFila() { var v = [], f = [], m = []; for (var i = 0; i < N + M; i++) { v.push(''); f.push(''); m.push(''); } return { v: v, f: f, m: m }; }

    function enfocarSiguiente(inp) {
      var todos = Array.prototype.slice.call(cuerpo.querySelectorAll('input'));
      var i = todos.indexOf(inp);
      if (i >= 0 && todos[i + 1]) { todos[i + 1].focus(); todos[i + 1].select(); }
    }

    function pintar() {
      cuerpo.innerHTML = '';
      if (!filas.length) {
        cuerpo.appendChild(h('tr', null, [h('td', { colspan: String(N + M + 1), class: 'vacia', text: 'Sin filas todavía: usá «Agregar fila» para escribir las combinaciones.' })]));
        return;
      }
      filas.forEach(function (fila, i) {
        var tds = [];
        for (var c = 0; c < N + M; c++) {
          (function (c) {
            var nombre = (c < N ? ent[c] : sal[c - N]);
            var inp = h('input', { type: 'text', maxlength: '1', inputmode: 'numeric', autocomplete: 'off', 'aria-label': 'Fila ' + (i + 1) + ', ' + nombre });
            inp.value = fila.v[c];
            if (fila.f[c]) inp.classList.add(fila.f[c]);
            if (fila.m[c]) inp.classList.add('bad');
            inp.addEventListener('input', function () {
              var v = inp.value.replace(/[^01]/g, '').slice(-1);
              inp.value = v;
              fila.v[c] = v; fila.f[c] = ''; fila.m[c] = '';
              inp.classList.remove('add', 'fix', 'bad');
              if (v !== '') enfocarSiguiente(inp);
              if (cfg.alCambiar) cfg.alCambiar();
            });
            inp.addEventListener('focus', function () { inp.select(); });
            tds.push(h('td', { class: c === N ? 'sep' : '' }, [inp]));
          })(c);
        }
        tds.push(h('td', null, [h('button', {
          class: 'ej-x', type: 'button', 'aria-label': 'Quitar fila ' + (i + 1), title: 'Quitar fila', text: '✕',
          onclick: function () { filas.splice(i, 1); pintar(); }
        })]));
        cuerpo.appendChild(h('tr', null, tds));
      });
    }

    function agregarFila() {
      filas.push(nuevaFila());
      pintar();
      var inps = cuerpo.querySelectorAll('tr:last-child input');
      if (inps.length) inps[0].focus();
    }

    el.appendChild(h('div', { class: 'tw' }, [tabla]));
    el.appendChild(h('div', { class: 'ej-barra' }, [h('button', { class: 'ej-btn chico', type: 'button', text: '＋ Agregar fila', onclick: agregarFila })]));
    pintar();

    function limpiarMarcas() { filas.forEach(function (f) { f.m = f.m.map(function () { return ''; }); }); }

    function validar() {
      limpiarMarcas();
      var incompletas = 0, repetidas = [], vacias = [], erroneas = [], vistos = {};
      filas.forEach(function (fila) {
        var abc = fila.v.slice(0, N), faltaAlguna = false;
        abc.forEach(function (b, c) { if (b === '') { fila.m[c] = 'bad'; faltaAlguna = true; } });
        if (faltaAlguna) { incompletas++; return; }
        var key = abc.join('');
        if (vistos[key]) { repetidas.push(key); for (var c = 0; c < N; c++) fila.m[c] = 'bad'; return; }
        vistos[key] = true;
        var esp = calc(abc.map(Number));
        for (var j = 0; j < M; j++) {
          var val = fila.v[N + j];
          if (val === '') { vacias.push(key + ' (' + sal[j] + ')'); fila.m[N + j] = 'bad'; }
          else if (val !== String(esp[j])) { erroneas.push(key + ' (' + sal[j] + ')'); fila.m[N + j] = 'bad'; }
        }
      });
      var faltan = [];
      for (var i = 0; i < total; i++) if (!vistos[fmt(i, N)]) faltan.push(fmt(i, N));
      var errores = [];
      if (faltan.length) errores.push('Faltan ' + faltan.length + ' de ' + total + ' combinaciones: ' + faltan.join(', ') + '.');
      if (incompletas) errores.push(plural(incompletas, 'fila tiene', 'filas tienen') + ' las entradas sin completar.');
      if (repetidas.length) errores.push('Combinaciones repetidas: ' + repetidas.join(', ') + '.');
      if (vacias.length) errores.push('Valores sin completar en: ' + vacias.join(', ') + '.');
      if (erroneas.length) errores.push('Valores incorrectos en: ' + erroneas.join(', ') + '.');
      pintar();
      return { ok: errores.length === 0, errores: errores, faltan: faltan.length };
    }

    function completar() {
      var mapa = {}, descartadas = 0;
      filas.forEach(function (fila) {
        var abc = fila.v.slice(0, N);
        if (abc.some(function (b) { return b === ''; })) { descartadas++; return; }
        var key = abc.join('');
        if (mapa[key]) { descartadas++; return; }
        mapa[key] = fila;
      });
      var agregadas = 0, corregidos = 0, rellenados = 0, nuevas = [];
      for (var i = 0; i < total; i++) {
        var key = fmt(i, N), esp = calc(bits(i, N)), fila = mapa[key];
        if (!fila) {
          fila = nuevaFila();
          bits(i, N).concat(esp).forEach(function (b, c) { fila.v[c] = String(b); fila.f[c] = 'add'; });
          agregadas++;
        } else {
          for (var j = 0; j < M; j++) {
            var val = fila.v[N + j];
            if (val === '') { fila.v[N + j] = String(esp[j]); fila.f[N + j] = 'add'; rellenados++; }
            else if (val !== String(esp[j])) { fila.v[N + j] = String(esp[j]); fila.f[N + j] = 'fix'; corregidos++; }
          }
          fila.m = fila.m.map(function () { return ''; });
        }
        nuevas.push(fila);
      }
      filas = nuevas;
      pintar();
      var lineas = [];
      if (agregadas) lineas.push(se(agregadas, 'agregó 1 fila completa', 'agregaron # filas completas') + ' (en azul).');
      if (rellenados) lineas.push(se(rellenados, 'completó 1 valor que estaba vacío', 'completaron # valores que estaban vacíos') + ' (en azul).');
      if (corregidos) lineas.push(se(corregidos, 'corrigió 1 valor que estaba mal', 'corrigieron # valores que estaban mal') + ' (en rojo).');
      if (descartadas) lineas.push(se(descartadas, 'quitó 1 fila', 'quitaron # filas') + ' con entradas incompletas o repetidas.');
      return { lineas: lineas, cambios: agregadas + rellenados + corregidos + descartadas };
    }

    return {
      el: el,
      validar: validar,
      completar: completar,
      agregarFila: agregarFila,
      reiniciar: function () { filas = []; pintar(); },
      setCalc: function (f) { calc = f; },
      _estado: function () { return filas; }
    };
  }

  /* =========================================== ejercicio 1: circuito -> tabla */
  /* v = { g1, g2, g3, ni: [[bool,bool] x3], no: [bool x3] }: ni = entradas negadas de cada compuerta, no = salida negada. */
  function nombreCompuerta(tipo, neg) { return neg ? 'N' + tipo : tipo; }
  function dibujarCircuitoA(v) {
    var o = [], BR = 8;   // BR: diámetro del círculo de negación
    var g = [compuerta(v.g1, 114, 30, 2), compuerta(v.g2, 120, 100, 2), compuerta(v.g3, 280, 55, 2)];
    /* punto donde termina el cable de una entrada: si está negada, se dibuja el círculo y el cable llega a su borde */
    function ent(k, i) {
      var p = g[k].ports[i];
      if (!v.ni[k][i]) return p;
      o.push('<circle class="burb" cx="' + (p[0] - BR / 2) + '" cy="' + p[1] + '" r="' + BR / 2 + '"/>');
      return [p[0] - BR, p[1]];
    }
    /* punto donde arranca el cable de una salida */
    function sal(k) {
      var p = g[k].out;
      if (!v.no[k]) return p;
      o.push('<circle class="burb" cx="' + (p[0] + BR / 2) + '" cy="' + p[1] + '" r="' + BR / 2 + '"/>');
      return [p[0] + BR, p[1]];
    }
    o.push(g[0].svg, g[1].svg, g[2].svg);
    var e = [[ent(0, 0), ent(0, 1)], [ent(1, 0), ent(1, 1)], [ent(2, 0), ent(2, 1)]], s = [sal(0), sal(1), sal(2)];
    o.push(texto(26, 44, 'A', 'et', 'end'), texto(26, 94, 'B', 'et', 'end'), texto(26, 134, 'C', 'et', 'end'));
    o.push(cable([30, 40], e[0][0]));
    o.push(cable([30, 90], [70, 90]), punto(70, 90));
    o.push(cable([70, 90], [70, e[0][1][1]], e[0][1]));
    o.push(cable([70, 90], [70, e[1][0][1]], e[1][0]));
    o.push(cable([30, 130], e[1][1]));
    var mx = 245;
    o.push(cable(s[0], [mx, s[0][1]], [mx, e[2][0][1]], e[2][0]));
    o.push(cable(s[1], [mx, s[1][1]], [mx, e[2][1][1]], e[2][1]));
    o.push(texto(s[0][0] + 12, s[0][1] - 5, 'X', 'acc'), texto(s[1][0] + 12, s[1][1] - 5, 'Y', 'acc'));
    o.push(cable(s[2], [s[2][0] + 26, s[2][1]]), texto(s[2][0] + 30, s[2][1] + 4, 'Z', 'et', 'start'));
    o.push(texto(139, 22, nombreCompuerta(v.g1, v.no[0]), 'nom'), texto(145, 156, nombreCompuerta(v.g2, v.no[1]), 'nom'), texto(305, 111, nombreCompuerta(v.g3, v.no[2]), 'nom'));
    return '<svg class="ej-c" viewBox="0 0 400 180" role="img" aria-label="Circuito con tres compuertas: dos de primer nivel que dan X e Y, y una final que da Z. Algunas entradas y salidas llevan un círculo de negación" ' +
           'style="width:100%;min-width:340px;max-width:520px">' + o.join('') + '</svg>';
  }

  function ejercicioCircuitoATabla(host) {
    var GATES1 = ['OR', 'AND', 'XOR'], GATES2 = ['XOR', 'OR', 'AND'], GATES3 = ['AND', 'OR'];
    var v = { g1: 'OR', g2: 'XOR', g3: 'AND', ni: [[false, false], [false, false], [false, false]], no: [false, false, false] };
    function clave(x) { return JSON.stringify(x); }
    function cantNeg(x) { return x.ni.reduce(function (t, p) { return t + p[0] + p[1]; }, 0) + x.no.reduce(function (t, n) { return t + n; }, 0); }
    /* Entre 1 y 4 negaciones repartidas al azar entre las 6 entradas de las compuertas y sus 3 salidas. */
    function nuevaVariante() {
      var prev = clave(v), x, n;
      do {
        x = { g1: GATES1[azar(3)], g2: GATES2[azar(3)], g3: GATES3[azar(2)],
              ni: [0, 1, 2].map(function () { return [azar(100) < 22, azar(100) < 22]; }),
              no: [0, 1, 2].map(function () { return azar(100) < 25; }) };
        n = cantNeg(x);
      } while (clave(x) === prev || n < 1 || n > 4);
      v = x;
    }
    function nx(neg, val) { return neg ? 1 - val : val; }
    function calc(b) {
      var X = nx(v.no[0], OPS[v.g1].f(nx(v.ni[0][0], b[0]), nx(v.ni[0][1], b[1])));
      var Y = nx(v.no[1], OPS[v.g2].f(nx(v.ni[1][0], b[1]), nx(v.ni[1][1], b[2])));
      var Z = nx(v.no[2], OPS[v.g3].f(nx(v.ni[2][0], X), nx(v.ni[2][1], Y)));
      return [X, Y, Z];
    }
    function expresion() {
      function t(neg, s) { return neg ? '¬' + s : s; }
      function g(k, a, b) { return t(v.no[k], '(' + t(v.ni[k][0], a) + ' ' + OPS[[v.g1, v.g2, v.g3][k]].sym + ' ' + t(v.ni[k][1], b) + ')'); }
      var X = g(0, 'A', 'B'), Y = g(1, 'B', 'C');
      return 'X = ' + X + ';  Y = ' + Y + ';  Z = ' + g(2, 'X', 'Y');
    }

    var circ = h('div', { class: 'ej-circ' });
    var tabla = crearTabla({ entradas: ['A', 'B', 'C'], salidas: ['X', 'Y', 'Z'], calc: function (b) { return calc(b); } });
    var msg = crearMsg();
    var expr = h('p', { class: 'ej-expr', hidden: '' });

    function ocultarExpr() { expr.hidden = true; }
    function mostrarExpr() { expr.textContent = 'Expresión del circuito: ' + expresion(); expr.hidden = false; }
    function pintarCircuito() { circ.innerHTML = dibujarCircuitoA(v); }

    var btnReg = h('button', { class: 'ej-btn', type: 'button', text: '↻ Regenerar', onclick: function () {
      nuevaVariante(); pintarCircuito(); tabla.reiniciar(); msg.limpiar(); ocultarExpr();
    } });
    var btnVal = h('button', { class: 'ej-btn primario', type: 'button', text: 'Validar', onclick: function () {
      var r = tabla.validar();
      if (r.ok) { msg.mostrar('ok', '¡Correcto! Están las 8 combinaciones y los valores de X, Y y Z son los del circuito.'); mostrarExpr(); }
      else msg.mostrar('err', 'La tabla todavía no está bien:', r.errores);
    } });
    var btnCom = h('button', { class: 'ej-btn', type: 'button', text: 'Completar', onclick: function () {
      var r = tabla.completar();
      if (r.cambios) msg.mostrar('info', 'Tabla completada. Azul = agregado, rojo = corregido.', r.lineas);
      else msg.mostrar('ok', 'No había nada que completar: la tabla ya estaba bien.');
      mostrarExpr();
    } });

    host.innerHTML = '';
    host.appendChild(h('p', { class: 'ej-titulo', text: 'Practicá: de circuito a tabla de verdad' }));
    host.appendChild(h('p', { class: 'ej-enunciado', text: 'Calculá X, Y y Z para cada combinación de A, B y C (un círculo en una entrada o en una salida significa que esa señal se niega). Agregá las filas que necesites (son 8, en cualquier orden) y escribí 0 o 1 en cada casilla.' }));
    host.appendChild(circ);
    host.appendChild(tabla.el);
    host.appendChild(h('div', { class: 'ej-barra' }, [btnReg, btnVal, btnCom]));
    host.appendChild(msg.el);
    host.appendChild(h('p', { class: 'ej-leyenda', html: 'Con «Completar»: <span class="sw add"></span>agregado <span class="sw fix"></span>corregido' }));
    host.appendChild(expr);
    pintarCircuito();
    return { _variante: function () { return v; }, tabla: tabla };
  }

  /* ========================================= componente: constructor de circuito */
  /* El usuario agrega compuertas AND de 3 entradas (A, B, C) y solo decide cuáles entradas van negadas.
     Todas las AND llegan a una OR final. cfg.destino() devuelve los minitérminos (0..7) en los que Z debe valer 1. */
  function crearCircuito(cfg) {
    var N = 3, nombres = ['A', 'B', 'C'];
    var ands = [];   // { neg:[bool,bool,bool], f:''|'add'|'fix', m:bool }
    var cont = h('div', { class: 'ej-circ' });
    var foco = null;

    function minitermino(a) { return parseInt(a.neg.map(function (n) { return n ? '0' : '1'; }).join(''), 2); }
    function negDe(idx) { return bits(idx, N).map(function (b) { return b === 0; }); }

    function dibujar() {
      var n = ands.length, o = [];
      var GY = 96, SP = 96, ANDX = 210, busX = [80, 102, 124], busY = [22, 42, 62];
      var altoAnds = n ? GY + (n - 1) * SP + 60 : GY;
      var alto = Math.max(150, altoAnds + 30);
      o.push(texto(20, 26, 'A', 'et', 'end'), texto(20, 46, 'B', 'et', 'end'), texto(20, 66, 'C', 'et', 'end'));
      for (var i = 0; i < N; i++) o.push(cable([24, busY[i]], [busX[i], busY[i]]), punto(busX[i], busY[i]));
      if (!n) {
        for (var q = 0; q < N; q++) o.push(cable([busX[q], busY[q]], [busX[q], busY[q] + 30]));
        o.push(texto(220, 70, 'Todavía no hay compuertas AND.', 'nom', 'start'));
        o.push(texto(220, 88, 'Usá «Agregar AND» para empezar.', 'nom', 'start'));
        return '<svg class="ej-c" viewBox="0 0 520 ' + alto + '" role="img" aria-label="Circuito vacío" style="width:100%;min-width:420px;max-width:620px">' + o.join('') + '</svg>';
      }
      var mid = (n - 1) / 2, maxD = 0, ys = [], dist = [];
      for (var k = 0; k < n; k++) { ys.push(GY + k * SP + 30); dist.push(Math.abs(k - mid)); if (dist[k] > maxD) maxD = dist[k]; }
      var cY = (ys[0] + ys[n - 1]) / 2;
      var orX = 274 + maxD * 14 + 30;
      var portsN = Math.max(2, n);
      var orG = compuerta('OR', orX, cY - 10 * portsN, portsN);
      // buses verticales
      var ultimoY = GY + (n - 1) * SP + 50;
      for (var b = 0; b < N; b++) o.push(cable([busX[b], busY[b]], [busX[b], ultimoY]));
      ands.forEach(function (a, k) {
        var y0 = GY + k * SP;
        var g = compuerta('AND', ANDX, y0, N);
        var cls = 'and' + (a.f ? ' ' + a.f : '') + (a.m ? ' bad' : '');
        o.push('<g class="' + cls + '">' + g.svg + '</g>');
        for (var i = 0; i < N; i++) {
          var py = g.ports[i][1], pxp = g.ports[i][0];
          o.push(punto(busX[i], py));
          if (a.neg[i]) {
            o.push(cable([busX[i], py], [pxp - 8, py]));
            o.push('<g data-neg="' + k + '-' + i + '" tabindex="0" role="button" aria-pressed="true" aria-label="AND ' + (k + 1) + ', entrada ' + nombres[i] + ': negada. Clic para quitar la negación">' +
                   '<title>Entrada ' + nombres[i] + ' negada (clic para cambiar)</title><circle class="burb" cx="' + (pxp - 4) + '" cy="' + py + '" r="4"/><circle class="golpe" cx="' + (pxp - 4) + '" cy="' + py + '" r="10"/></g>');
          } else {
            o.push(cable([busX[i], py], [pxp, py]));
            o.push('<g data-neg="' + k + '-' + i + '" tabindex="0" role="button" aria-pressed="false" aria-label="AND ' + (k + 1) + ', entrada ' + nombres[i] + ': directa. Clic para negarla">' +
                   '<title>Entrada ' + nombres[i] + ' directa (clic para negarla)</title><circle class="burb libre" cx="' + (pxp - 4) + '" cy="' + py + '" r="4"/><circle class="golpe" cx="' + (pxp - 4) + '" cy="' + py + '" r="10"/></g>');
          }
        }
        o.push(texto(ANDX, y0 - 8, 'AND ' + (k + 1), 'nom', 'start'));
        o.push('<g class="del" data-del="' + k + '" tabindex="0" role="button" aria-label="Quitar AND ' + (k + 1) + '"><title>Quitar esta AND</title>' +
               '<circle cx="' + (ANDX + 62) + '" cy="' + (y0 - 12) + '" r="8"/>' + texto(ANDX + 62, y0 - 8, '✕') + '</g>');
        // cable hasta la OR con curva escalonada para que no se pisen
        var xk = 274 + dist[k] * 14;
        var f = (k + 0.5) / portsN, pp = orG.ports[k] || orG.ports[0];
        o.push(cable([ANDX + 50, ys[k]], [xk, ys[k]], [xk, pp[1]], pp));
      });
      o.push(orG.svg, texto(orX + 25, cY - 10 * portsN - 8, 'OR', 'nom'));
      o.push(cable(orG.out, [orG.out[0] + 26, orG.out[1]]), texto(orG.out[0] + 30, orG.out[1] + 4, 'Z', 'et', 'start'));
      var ancho = orX + 50 + 70;
      return '<svg class="ej-c" viewBox="0 0 ' + ancho + ' ' + alto + '" role="img" aria-label="Circuito con ' + n + ' compuertas AND y una OR final" ' +
             'style="width:100%;min-width:' + Math.round(ancho * 0.85) + 'px;max-width:' + Math.round(ancho * 1.2) + 'px">' + o.join('') + '</svg>';
    }

    function pintar() {
      cont.innerHTML = dibujar();
      if (foco) {
        var e = cont.querySelector('[' + foco.attr + '="' + foco.val + '"]');
        if (e) e.focus();
      }
      foco = null;
    }

    function alActivar(e) {
      var neg = e.target.closest ? e.target.closest('[data-neg]') : null;
      if (neg) {
        var p = neg.getAttribute('data-neg').split('-'), a = ands[+p[0]];
        if (!a) return;
        a.neg[+p[1]] = !a.neg[+p[1]]; a.f = ''; a.m = false;
        foco = { attr: 'data-neg', val: neg.getAttribute('data-neg') };
        pintar();
        return;
      }
      var del = e.target.closest ? e.target.closest('[data-del]') : null;
      if (del) { ands.splice(+del.getAttribute('data-del'), 1); pintar(); }
    }
    cont.addEventListener('click', alActivar);
    cont.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); alActivar(e); }
    });

    function validar() {
      ands.forEach(function (a) { a.m = false; });
      var T = cfg.destino(), errores = [], extra = [], cubiertas = {};
      if (!ands.length) {
        pintar();
        return { ok: false, errores: ['El circuito todavía no tiene ninguna AND.'], extra: [] };
      }
      ands.forEach(function (a, k) {
        var idx = minitermino(a);
        if (T.indexOf(idx) < 0) { a.m = true; errores.push('La AND ' + (k + 1) + ' vale 1 con ABC = ' + fmt(idx, N) + ', y ahí Z debe valer 0.'); }
        else if (cubiertas[idx] !== undefined) { a.m = true; extra.push('La AND ' + (k + 1) + ' repite a la AND ' + (cubiertas[idx] + 1) + ': sobra.'); }
        else cubiertas[idx] = k;
      });
      var faltan = T.filter(function (i) { return cubiertas[i] === undefined; }).map(function (i) { return fmt(i, N); });
      if (faltan.length) errores.push('Faltan combinaciones por cubrir: ' + faltan.join(', ') + ' (ninguna AND vale 1 ahí, así que Z daría 0).');
      pintar();
      return { ok: errores.length === 0, errores: errores, extra: extra };
    }

    function completar() {
      var T = cfg.destino(), buenas = [], malas = [], usadas = {};
      ands.forEach(function (a) {
        var idx = minitermino(a);
        if (T.indexOf(idx) >= 0 && !usadas[idx]) { usadas[idx] = true; buenas.push(a); } else malas.push(a);
      });
      var faltan = T.filter(function (i) { return !usadas[i]; }), corregidas = 0, quitadas = 0, agregadas = 0;
      malas.forEach(function (a) {
        if (faltan.length) { a.neg = negDe(faltan.shift()); a.f = 'fix'; a.m = false; buenas.push(a); corregidas++; }
        else quitadas++;
      });
      faltan.forEach(function (idx) { buenas.push({ neg: negDe(idx), f: 'add', m: false }); agregadas++; });
      buenas.forEach(function (a) { a.m = false; });
      buenas.sort(function (a, b) { return minitermino(a) - minitermino(b); });
      ands = buenas;
      pintar();
      var lineas = [];
      if (agregadas) lineas.push(se(agregadas, 'agregó 1 AND', 'agregaron # AND') + ' (en azul).');
      if (corregidas) lineas.push(se(corregidas, 'corrigieron las negaciones de 1 AND', 'corrigieron las negaciones de # AND') + ' (en rojo).');
      if (quitadas) lineas.push(se(quitadas, 'quitó 1 AND que sobraba o estaba repetida', 'quitaron # AND que sobraban o estaban repetidas') + '.');
      return { lineas: lineas, cambios: agregadas + corregidas + quitadas };
    }

    function agregarAnd() { ands.push({ neg: [false, false, false], f: '', m: false }); pintar(); }

    pintar();
    return {
      el: cont, validar: validar, completar: completar, agregarAnd: agregarAnd,
      reiniciar: function () { ands = []; pintar(); },
      _estado: function () { return ands; }
    };
  }

  /* =========================================== ejercicio 2: tabla -> circuito */
  function ejercicioTablaACircuito(host) {
    var T = [2, 5, 6];   // 010, 101, 110: el ejemplo de la clase
    function nuevoDestino() {
      var prev = T.join(','), x;
      do {
        var cant = 2 + azar(3), pool = [0, 1, 2, 3, 4, 5, 6, 7], elegidos = [];
        for (var i = 0; i < cant; i++) elegidos.push(pool.splice(azar(pool.length), 1)[0]);
        x = elegidos.sort(function (a, b) { return a - b; });
      } while (x.join(',') === prev);
      T = x;
    }
    function calc(b) { return [T.indexOf(parseInt(b.join(''), 2)) >= 0 ? 1 : 0]; }
    function enunciado() { return 'Z debe valer 1 solo con ABC = ' + lista(T.map(function (i) { return fmt(i, 3); })) + '.'; }

    var texto1 = h('p', { class: 'ej-enunciado' });
    var tabla = crearTabla({ entradas: ['A', 'B', 'C'], salidas: ['Z'], calc: calc });
    var circ = crearCircuito({ destino: function () { return T; } });
    var msgT = crearMsg(), msgC = crearMsg();

    function pintarEnunciado() { texto1.innerHTML = ''; texto1.appendChild(h('strong', { text: enunciado() })); }

    var btnReg = h('button', { class: 'ej-btn', type: 'button', text: '↻ Regenerar', onclick: function () {
      nuevoDestino(); pintarEnunciado(); tabla.reiniciar(); circ.reiniciar(); msgT.limpiar(); msgC.limpiar();
    } });
    var btnVal = h('button', { class: 'ej-btn primario', type: 'button', text: 'Validar', onclick: function () {
      var rt = tabla.validar(), rc = circ.validar();
      if (rt.ok) msgT.mostrar('ok', 'Tabla correcta: están las 8 combinaciones con su valor de Z.');
      else msgT.mostrar('err', 'La tabla todavía no está bien:', rt.errores);
      if (rc.ok) msgC.mostrar('ok', '¡Circuito correcto! Z vale 1 exactamente en las combinaciones pedidas.', rc.extra);
      else msgC.mostrar('err', 'El circuito todavía no está bien:', rc.errores.concat(rc.extra));
    } });
    var btnCom = h('button', { class: 'ej-btn', type: 'button', text: 'Completar', onclick: function () {
      var rt = tabla.completar(), rc = circ.completar();
      if (rt.cambios) msgT.mostrar('info', 'Tabla completada. Azul = agregado, rojo = corregido.', rt.lineas);
      else msgT.mostrar('ok', 'La tabla ya estaba bien.');
      if (rc.cambios) msgC.mostrar('info', 'Circuito completado. Azul = AND agregada, rojo = AND corregida.', rc.lineas);
      else msgC.mostrar('ok', 'El circuito ya estaba bien.');
    } });

    host.innerHTML = '';
    host.appendChild(h('p', { class: 'ej-titulo', text: 'Practicá: de tabla de verdad a circuito' }));
    host.appendChild(texto1);
    host.appendChild(h('p', { class: 'ej-sub', text: '1. Armá la tabla de verdad' }));
    host.appendChild(tabla.el);
    host.appendChild(msgT.el);
    host.appendChild(h('p', { class: 'ej-sub', text: '2. Armá el circuito usando solo AND y OR' }));
    host.appendChild(h('p', { class: 'ej-leyenda', text: 'Cada AND tiene las entradas A, B y C: hacé clic en el círculo de una entrada para negarla (círculo continuo = negada). Todas las AND llegan a una OR final.' }));
    host.appendChild(h('div', { class: 'ej-barra' }, [h('button', { class: 'ej-btn chico', type: 'button', text: '＋ Agregar AND', onclick: circ.agregarAnd })]));
    host.appendChild(circ.el);
    host.appendChild(msgC.el);
    host.appendChild(h('div', { class: 'ej-barra' }, [btnReg, btnVal, btnCom]));
    host.appendChild(h('p', { class: 'ej-leyenda', html: 'Con «Completar»: <span class="sw add"></span>agregado <span class="sw fix"></span>corregido' }));
    pintarEnunciado();
    return { _destino: function () { return T; }, tabla: tabla, circuito: circ };
  }

  /* ========================================= ejercicio 3: secuencia del flip-flop RS */
  /* Se dan las entradas R y S paso a paso; hay que completar Q y Q negado. Nunca se usa R = S = 1 (el profesor no lo analiza). */
  function ejercicioSecuenciaRS(host) {
    var seq = [];            // [[r, s], ...]
    var filas = [];          // { v:['',''], f:['',''], m:['',''] }  -> Q, Q negado

    function estados(sec) {
      var q = null, out = [];
      sec.forEach(function (p) {
        if (p[0] === 1) q = 0; else if (p[1] === 1) q = 1;   // (0,0) mantiene
        out.push([q, 1 - q]);
      });
      return out;
    }
    function nueva() {
      var prev = seq.join('|'), sec, cambios;
      do {
        var n = 6 + azar(3);
        sec = [azar(2) ? [1, 0] : [0, 1]];
        for (var i = 1; i < n; i++) {
          var x = Math.random();
          sec.push(x < 0.4 ? [0, 0] : (x < 0.7 ? [1, 0] : [0, 1]));
        }
        var est = estados(sec); cambios = 0;
        for (var k = 1; k < est.length; k++) if (est[k][0] !== est[k - 1][0]) cambios++;
      } while (sec.join('|') === prev || cambios < 2 || !sec.some(function (p, k) { return k > 0 && p[0] === 0 && p[1] === 0; }));
      seq = sec;
      filas = sec.map(function () { return { v: ['', ''], f: ['', ''], m: ['', ''] }; });
    }

    var cuerpo = h('tbody');
    var tabla = h('table', { class: 'ej-tabla' }, [h('thead', null, [h('tr', null, [
      h('th', { text: 'Paso' }), h('th', { text: 'R' }), h('th', { text: 'S' }),
      h('th', { class: 'sep', text: 'Q' }), h('th', { html: '<span style="text-decoration:overline">Q</span>' })])]), cuerpo]);
    var msg = crearMsg();

    function pintar() {
      cuerpo.innerHTML = '';
      seq.forEach(function (p, i) {
        var tds = [h('td', { text: String(i + 1) }), h('td', { class: 'fijo', text: String(p[0]) }), h('td', { class: 'fijo', text: String(p[1]) })];
        [0, 1].forEach(function (c) {
          var inp = h('input', { type: 'text', maxlength: '1', inputmode: 'numeric', autocomplete: 'off', 'aria-label': 'Paso ' + (i + 1) + ', ' + (c ? 'Q negado' : 'Q') });
          inp.value = filas[i].v[c];
          if (filas[i].f[c]) inp.classList.add(filas[i].f[c]);
          if (filas[i].m[c]) inp.classList.add('bad');
          inp.addEventListener('input', function () {
            var v = inp.value.replace(/[^01]/g, '').slice(-1);
            inp.value = v; filas[i].v[c] = v; filas[i].f[c] = ''; filas[i].m[c] = '';
            inp.classList.remove('add', 'fix', 'bad');
            if (v !== '') {
              var todos = Array.prototype.slice.call(cuerpo.querySelectorAll('input')), k = todos.indexOf(inp);
              if (todos[k + 1]) { todos[k + 1].focus(); todos[k + 1].select(); }
            }
          });
          inp.addEventListener('focus', function () { inp.select(); });
          tds.push(h('td', { class: c === 0 ? 'sep' : '' }, [inp]));
        });
        cuerpo.appendChild(h('tr', null, tds));
      });
    }

    function validar() {
      var esp = estados(seq), vacias = [], malas = [], nom = ['Q', 'Q negado'];
      filas.forEach(function (fila, i) {
        fila.m = ['', ''];
        [0, 1].forEach(function (c) {
          if (fila.v[c] === '') { vacias.push('paso ' + (i + 1) + ' (' + nom[c] + ')'); fila.m[c] = 'bad'; }
          else if (fila.v[c] !== String(esp[i][c])) { malas.push('paso ' + (i + 1) + ' (' + nom[c] + ')'); fila.m[c] = 'bad'; }
        });
      });
      pintar();
      var errores = [];
      var pasosVacios = [];
      filas.forEach(function (fila, i) { if (fila.v[0] === '' || fila.v[1] === '') pasosVacios.push(i + 1); });
      if (vacias.length) errores.push('Faltan ' + vacias.length + ' valores por completar, en los pasos: ' + pasosVacios.join(', ') + '.');
      if (malas.length) errores.push('Valores incorrectos en: ' + malas.join(', ') + '.');
      return { ok: !errores.length, errores: errores };
    }
    function completar() {
      var esp = estados(seq), nuevas = 0, corr = 0;
      filas.forEach(function (fila, i) {
        fila.m = ['', ''];
        [0, 1].forEach(function (c) {
          var e = String(esp[i][c]);
          if (fila.v[c] === '') { fila.v[c] = e; fila.f[c] = 'add'; nuevas++; }
          else if (fila.v[c] !== e) { fila.v[c] = e; fila.f[c] = 'fix'; corr++; }
        });
      });
      pintar();
      var l = [];
      if (nuevas) l.push(se(nuevas, 'completó 1 valor que faltaba', 'completaron # valores que faltaban') + ' (en azul).');
      if (corr) l.push(se(corr, 'corrigió 1 valor que estaba mal', 'corrigieron # valores que estaban mal') + ' (en rojo).');
      return { lineas: l, cambios: nuevas + corr };
    }

    var btnReg = h('button', { class: 'ej-btn', type: 'button', text: '↻ Regenerar', onclick: function () { nueva(); pintar(); msg.limpiar(); } });
    var btnVal = h('button', { class: 'ej-btn primario', type: 'button', text: 'Validar', onclick: function () {
      var r = validar();
      if (r.ok) msg.mostrar('ok', '¡Correcto! Las salidas Q y Q negado de todos los pasos son las del flip-flop RS.');
      else msg.mostrar('err', 'La tabla todavía no está bien:', r.errores);
    } });
    var btnCom = h('button', { class: 'ej-btn', type: 'button', text: 'Completar', onclick: function () {
      var r = completar();
      if (r.cambios) msg.mostrar('info', 'Tabla completada. Azul = agregado, rojo = corregido.', r.lineas);
      else msg.mostrar('ok', 'No había nada que completar: la tabla ya estaba bien.');
    } });

    nueva();
    host.innerHTML = '';
    host.appendChild(h('p', { class: 'ej-titulo', text: 'Practicá: secuencia del flip-flop RS' }));
    host.appendChild(h('p', { class: 'ej-enunciado', text: 'Se aplican estas entradas, una detrás de otra, a un flip-flop RS hecho con dos NOR. En el paso 1 el circuito parte de un estado que todavía no se conoce. Completá Q y Q negado en cada paso (0 o 1). Las entradas nunca valen R = 1 y S = 1 a la vez.' }));
    host.appendChild(h('div', { class: 'tw' }, [tabla]));
    host.appendChild(h('div', { class: 'ej-barra' }, [btnReg, btnVal, btnCom]));
    host.appendChild(msg.el);
    host.appendChild(h('p', { class: 'ej-leyenda', html: 'Con «Completar»: <span class="sw add"></span>agregado <span class="sw fix"></span>corregido' }));
    pintar();
    return { _seq: function () { return seq; }, _estados: function () { return estados(seq); } };
  }

  /* ================================= ejercicio 4: diagramas de tiempo (latch y maestro-esclavo) */
  /* Instantes discretos. Latch: con clock = 1, Q = D; con clock = 0 retiene. Maestro-esclavo: el maestro copia con clock = 0
     y retiene con clock = 1; el esclavo copia al maestro con clock = 1 y retiene con clock = 0. null = todavía no se sabe. */
  function simularTiempos(clk, dd) {
    var q = null, m = null, qs = null, lat = [], me = [];
    for (var t = 0; t < clk.length; t++) {
      if (clk[t] === 1) q = dd[t];
      lat.push(q);
      if (clk[t] === 0) m = dd[t];
      if (clk[t] === 1) qs = m;
      me.push(qs);
    }
    return { lat: lat, me: me };
  }

  function ejercicioDiagramaTiempos(host) {
    var N = 20, X0 = 124, SL = 30, ALTO = 52;
    var clk = [], dd = [], esp = null;
    var usr = {};            // usr.lat / usr.me: ['', '0', '1']
    var flg = {}, mrc = {};
    var cont = h('div', { class: 'ej-circ' });
    var msg = crearMsg();
    var foco = null;

    function nuevo() {
      var ok = false, tries = 0;
      while (!ok && tries++ < 200) {
        clk = []; var v = azar(2);
        while (clk.length < N) { var run = 2 + azar(3); for (var i = 0; i < run && clk.length < N; i++) clk.push(v); v = 1 - v; }
        dd = [azar(2)];
        for (var k = 1; k < N; k++) {
          // D no cambia en el mismo instante en que cambia el clock: así se ve qué valor tenía justo antes de cada flanco
          var cambiaClock = clk[k] !== clk[k - 1];
          dd.push(!cambiaClock && Math.random() < 0.6 ? 1 - dd[k - 1] : dd[k - 1]);
        }
        esp = simularTiempos(clk, dd);
        var varia = false, difiere = false, sube = 0, distintos = 0;
        for (var t = 1; t < N; t++) {
          if (clk[t] === 1 && clk[t - 1] === 1 && dd[t] !== dd[t - 1]) varia = true;
          if (clk[t] === 1 && clk[t - 1] === 0) sube++;
        }
        for (var u = 0; u < N; u++) {
          if (esp.lat[u] !== null && esp.me[u] !== null && esp.lat[u] !== esp.me[u]) difiere = true;
          if (esp.lat[u] !== null && esp.lat[u] !== dd[u]) distintos++;   // instantes en que Q retiene un valor distinto de D
        }
        ok = varia && difiere && sube >= 3 && distintos >= 5;
      }
      ['lat', 'me'].forEach(function (c) {
        usr[c] = []; flg[c] = []; mrc[c] = [];
        for (var i = 0; i < N; i++) { usr[c].push(''); flg[c].push(''); mrc[c].push(''); }
      });
    }

    function ondaPath(vals, y0, y1) {
      var d = '', prev = null;
      for (var k = 0; k < vals.length; k++) {
        var v = vals[k], xa = X0 + k * SL, xb = xa + SL;
        if (v === null || v === '' || typeof v === 'undefined') { prev = null; continue; }
        var y = String(v) === '1' ? y0 : y1;
        if (prev === null) d += 'M' + xa + ',' + y;
        else if (prev !== String(v)) d += ' L' + xa + ',' + y;
        d += ' L' + xb + ',' + y;
        prev = String(v);
      }
      return d;
    }

    function dibujar() {
      var o = [], W = X0 + N * SL + 20, H = 28 + ALTO * 4 + 20;
      for (var k = 0; k <= N; k++) o.push('<path class="rej" d="M' + (X0 + k * SL) + ',16 V' + (H - 14) + '"/>');
      for (var j = 0; j < N; j++) o.push(texto(X0 + j * SL + SL / 2, 10, String(j + 1), 'nom'));
      function rotulo(y0, y1, t, acc) { o.push('<text x="' + (X0 - 10) + '" y="' + ((y0 + y1) / 2 + 4) + '" text-anchor="end" class="et' + (acc ? ' acc' : '') + '">' + t + '</text>'); }
      var r = [[30, 54], [30 + ALTO, 54 + ALTO], [30 + ALTO * 2, 54 + ALTO * 2], [30 + ALTO * 3, 54 + ALTO * 3]];
      rotulo(r[0][0], r[0][1], 'clock'); o.push('<path class="onda" d="' + ondaPath(clk, r[0][0], r[0][1]) + '"/>');
      rotulo(r[1][0], r[1][1], 'D'); o.push('<path class="onda" d="' + ondaPath(dd, r[1][0], r[1][1]) + '"/>');
      [['lat', 'Q latch', 2], ['me', 'Q maestro-esclavo', 3]].forEach(function (f) {
        var key = f[0], y0 = r[f[2]][0], y1 = r[f[2]][1], e = esp[key];
        rotulo(y0, y1, f[1], true);
        for (var k = 0; k < N; k++) {
          var x = X0 + k * SL;
          if (e[k] === null) {
            o.push('<path class="desc" d="M' + x + ',' + ((y0 + y1) / 2) + ' H' + (x + SL) + '"/>');
            if (k === 0 || e[k - 1] !== null) o.push(texto(x + SL / 2, (y0 + y1) / 2 - 6, '?', 'nom'));
            continue;
          }
          var cls = 'tcel' + (flg[key][k] ? ' ' + flg[key][k] : '') + (mrc[key][k] ? ' bad' : '');
          o.push('<rect class="' + cls + '" x="' + (x + 1) + '" y="' + (y0 - 4) + '" width="' + (SL - 2) + '" height="' + (y1 - y0 + 8) + '" rx="3"/>');
        }
        o.push('<path class="onda acc" d="' + ondaPath(usr[key], y0, y1) + '"/>');
        for (var k2 = 0; k2 < N; k2++) {
          if (e[k2] === null) continue;
          var x2 = X0 + k2 * SL;
          o.push('<g data-cel="' + key + '-' + k2 + '" tabindex="0" role="button" aria-label="' + f[1] + ', instante ' + (k2 + 1) + ': ' + (usr[key][k2] === '' ? 'vacío' : usr[key][k2]) + '. Clic para cambiar">' +
                 '<title>' + f[1] + ', instante ' + (k2 + 1) + ' (clic: 1, 0, vacío)</title>' +
                 '<rect class="golpe" x="' + x2 + '" y="' + (y0 - 4) + '" width="' + SL + '" height="' + (y1 - y0 + 8) + '"/></g>');
        }
      });
      return '<svg class="ej-c" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Diagrama de tiempo con las señales clock y D, y las filas de salida por completar" ' +
             'style="width:100%;min-width:560px;max-width:' + Math.round(W * 1.2) + 'px">' + o.join('') + '</svg>';
    }

    function pintar() {
      cont.innerHTML = dibujar();
      if (foco) { var e = cont.querySelector('[data-cel="' + foco + '"]'); if (e) e.focus(); }
      foco = null;
    }
    function alActivar(e) {
      var c = e.target.closest ? e.target.closest('[data-cel]') : null;
      if (!c) return;
      var p = c.getAttribute('data-cel').split('-'), key = p[0], k = +p[1];
      var sig = { '': '1', '1': '0', '0': '' };
      usr[key][k] = sig[usr[key][k]]; flg[key][k] = ''; mrc[key][k] = '';
      foco = c.getAttribute('data-cel');
      pintar();
    }
    cont.addEventListener('click', alActivar);
    cont.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); alActivar(e); } });

    var NOM = { lat: 'Q del latch', me: 'Q del maestro-esclavo' };
    function validar() {
      var errores = [];
      ['lat', 'me'].forEach(function (key) {
        var vac = [], mal = [];
        for (var k = 0; k < N; k++) {
          mrc[key][k] = '';
          if (esp[key][k] === null) continue;
          if (usr[key][k] === '') { vac.push(k + 1); mrc[key][k] = 'bad'; }
          else if (usr[key][k] !== String(esp[key][k])) { mal.push(k + 1); mrc[key][k] = 'bad'; }
        }
        if (vac.length) errores.push(NOM[key] + ': faltan ' + vac.length + ' instantes por completar (' + vac.join(', ') + ').');
        if (mal.length) errores.push(NOM[key] + ': valores incorrectos en los instantes ' + mal.join(', ') + '.');
      });
      pintar();
      return { ok: !errores.length, errores: errores };
    }
    function completar() {
      var add = 0, fix = 0;
      ['lat', 'me'].forEach(function (key) {
        for (var k = 0; k < N; k++) {
          mrc[key][k] = '';
          if (esp[key][k] === null) continue;
          var e = String(esp[key][k]);
          if (usr[key][k] === '') { usr[key][k] = e; flg[key][k] = 'add'; add++; }
          else if (usr[key][k] !== e) { usr[key][k] = e; flg[key][k] = 'fix'; fix++; }
        }
      });
      pintar();
      var l = [];
      if (add) l.push(se(add, 'completó 1 instante que faltaba', 'completaron # instantes que faltaban') + ' (en azul).');
      if (fix) l.push(se(fix, 'corrigió 1 instante que estaba mal', 'corrigieron # instantes que estaban mal') + ' (en rojo).');
      return { lineas: l, cambios: add + fix };
    }

    var btnReg = h('button', { class: 'ej-btn', type: 'button', text: '↻ Regenerar', onclick: function () { nuevo(); pintar(); msg.limpiar(); } });
    var btnVal = h('button', { class: 'ej-btn primario', type: 'button', text: 'Validar', onclick: function () {
      var r = validar();
      if (r.ok) msg.mostrar('ok', '¡Correcto! Las dos salidas están bien dibujadas.');
      else msg.mostrar('err', 'Los diagramas todavía no están bien:', r.errores);
    } });
    var btnCom = h('button', { class: 'ej-btn', type: 'button', text: 'Completar', onclick: function () {
      var r = completar();
      if (r.cambios) msg.mostrar('info', 'Diagramas completados. Azul = agregado, rojo = corregido.', r.lineas);
      else msg.mostrar('ok', 'No había nada que completar: los diagramas ya estaban bien.');
    } });

    nuevo();
    host.innerHTML = '';
    host.appendChild(h('p', { class: 'ej-titulo', text: 'Practicá: diagramas de tiempo del latch y del maestro-esclavo' }));
    host.appendChild(h('p', { class: 'ej-enunciado', text: 'Con las señales de D y de clock de abajo, dibujá la salida Q de un D-Latch y la de un flip-flop maestro-esclavo. Hacé clic en cada instante de las filas Q para poner 1, 0 o dejarlo vacío. Las líneas punteadas con «?» son instantes en los que todavía no se sabe qué retiene el circuito.' }));
    host.appendChild(cont);
    host.appendChild(h('div', { class: 'ej-barra' }, [btnReg, btnVal, btnCom]));
    host.appendChild(msg.el);
    host.appendChild(h('p', { class: 'ej-leyenda', html: 'Con «Completar»: <span class="sw add"></span>agregado <span class="sw fix"></span>corregido' }));
    pintar();
    return { _esp: function () { return esp; }, _clk: function () { return clk; }, _d: function () { return dd; } };
  }

  /* ============================================ simulador interactivo del D-Latch (circuito didáctico) */
  /* D y clock se cambian con botones. Q = (D · clock) + (Q anterior · clock negado). null = todavía no se sabe. */
  function simuladorLatch(host) {
    var D = 0, CLK = 0, Q = null, hist = [], MAX = 16;

    function y3(a, b) { if (a === 0 || b === 0) return 0; if (a === null || b === null) return null; return 1; }
    function o3(a, b) { if (a === 1 || b === 1) return 1; if (a === null || b === null) return null; return 0; }
    function nodos() {
      var nclk = 1 - CLK, a1 = D & CLK;
      return { nclk: nclk, a1: a1, a2: y3(Q, nclk), q: Q };
    }
    function paso() {                                  // un cambio de D o de clock: se recalcula Q con el Q anterior
      var nclk = 1 - CLK, a1 = D & CLK;
      Q = o3(a1, y3(Q, nclk));
    }
    function registrar() { hist.push({ c: CLK, d: D, q: Q }); if (hist.length > MAX) hist.shift(); }

    function cls(v) { return v === null ? 'wn' : (v ? 'w1' : 'w0'); }
    function cab(val) {
      var p = Array.prototype.slice.call(arguments, 1);
      return '<path class="cable ' + cls(val) + '" d="M' + p.map(function (q) { return q[0].toFixed(1) + ',' + q[1].toFixed(1); }).join(' L') + '"/>';
    }
    function vb(x, y, v) { return '<text x="' + x + '" y="' + y + '" text-anchor="middle" class="vb' + (v === 1 ? ' v1' : '') + '">' + (v === null ? '?' : v) + '</text>'; }

    function dibujarCircuito() {
      var n = nodos(), o = [];
      var A1 = compuerta('AND', 170, 30, 2), A2 = compuerta('AND', 170, 110, 2), OR = compuerta('OR', 290, 70, 2);
      o.push(texto(36, 44, 'D', 'et', 'end'), texto(36, 104, 'clock', 'et', 'end'));
      o.push(cab(D, [40, 40], A1.ports[0]));
      o.push(cab(CLK, [40, 100], [70, 100]));
      o.push(cab(CLK, [70, 140], [70, 60], A1.ports[1]));
      o.push(punto(70, 100));
      // NOT del clock
      o.push('<path class="cuerpo" d="M100,130 L126,140 L100,150 Z"/><circle class="burb" cx="130" cy="140" r="4"/>');
      o.push(cab(CLK, [70, 140], [100, 140]));
      o.push(cab(n.nclk, [134, 140], A2.ports[1]));
      o.push(A1.svg, A2.svg, OR.svg);
      o.push(cab(n.a1, A1.out, [250, A1.out[1]], [250, OR.ports[0][1]], OR.ports[0]));
      o.push(cab(n.a2, A2.out, [250, A2.out[1]], [250, OR.ports[1][1]], OR.ports[1]));
      o.push(cab(n.q, OR.out, [400, OR.out[1]]));
      o.push(cab(n.q, [375, OR.out[1]], [375, 195], [150, 195], [150, A2.ports[0][1]], A2.ports[0]));
      o.push(punto(375, OR.out[1]));
      o.push(texto(408, OR.out[1] + 4, 'Q', 'et', 'start'));
      o.push(texto(195, 22, 'AND', 'nom'), texto(195, 175, 'AND', 'nom'), texto(315, 62, 'OR', 'nom'));
      // valores
      o.push(vb(120, 33, D), vb(56, 93, CLK), vb(161, 133, n.nclk), vb(255, 44, n.a1), vb(255, 124, n.a2), vb(388, 82, n.q));
      return '<svg class="ej-c" viewBox="0 0 450 215" role="img" aria-label="D-Latch interactivo: los cables en naranja valen 1, los grises valen 0 y los punteados todavía no se sabe" ' +
             'style="width:100%;min-width:400px;max-width:540px">' + o.join('') + '</svg>';
    }

    function ondaH(vals, key, y0, y1) {
      var d = '', prev = null, X0 = 60, SL = 28, des = '';
      vals.forEach(function (h0, k) {
        var v = h0[key], xa = X0 + k * SL, xb = xa + SL;
        if (v === null) { des += '<path class="desc" d="M' + xa + ',' + ((y0 + y1) / 2) + ' H' + xb + '"/>'; prev = null; return; }
        var y = v === 1 ? y0 : y1;
        if (prev === null) d += 'M' + xa + ',' + y; else if (prev !== v) d += ' L' + xa + ',' + y;
        d += ' L' + xb + ',' + y; prev = v;
      });
      return des + '<path class="onda' + (key === 'q' ? ' acc' : '') + '" d="' + d + '"/>';
    }
    function dibujarHist() {
      var o = [], X0 = 60, SL = 28, H = 150;
      for (var k = 0; k <= MAX; k++) o.push('<path class="rej" d="M' + (X0 + k * SL) + ',6 V' + (H - 6) + '"/>');
      [['c', 'clock', 14], ['d', 'D', 62], ['q', 'Q', 110]].forEach(function (f) {
        o.push('<text x="' + (X0 - 8) + '" y="' + (f[2] + 16) + '" text-anchor="end" class="et' + (f[0] === 'q' ? ' acc' : '') + '">' + f[1] + '</text>');
        o.push(ondaH(hist, f[0], f[2], f[2] + 24));
      });
      return '<svg class="ej-c" viewBox="0 0 ' + (X0 + MAX * SL + 14) + ' ' + H + '" role="img" aria-label="Historial de clock, D y Q a medida que se cambian los interruptores" ' +
             'style="width:100%;min-width:440px;max-width:640px">' + o.join('') + '</svg>';
    }

    var cont = h('div', { class: 'ej-circ' });
    var histEl = h('div', { class: 'ej-circ sim-hist', style: 'margin-top:.5rem' });
    var estado = h('p', { class: 'sim-estado', 'aria-live': 'polite' });
    var bD = h('button', { class: 'sim-sw', type: 'button', 'aria-pressed': 'false', onclick: function () { D = 1 - D; paso(); registrar(); pintar(); } });
    var bC = h('button', { class: 'sim-sw', type: 'button', 'aria-pressed': 'false', onclick: function () { CLK = 1 - CLK; paso(); registrar(); pintar(); } });
    var bR = h('button', { class: 'ej-btn chico', type: 'button', text: '↻ Reiniciar', onclick: function () { D = 0; CLK = 0; Q = null; hist = []; paso(); registrar(); pintar(); } });

    function pintar() {
      bD.textContent = 'D = ' + D; bD.setAttribute('aria-pressed', D ? 'true' : 'false');
      bC.textContent = 'clock = ' + CLK; bC.setAttribute('aria-pressed', CLK ? 'true' : 'false');
      cont.innerHTML = dibujarCircuito();
      histEl.innerHTML = dibujarHist();
      var q = Q === null ? '?' : Q, t;
      if (CLK === 1) t = 'Clock = 1 → modo copia: Q sigue a D (Q = ' + q + '). Si cambiás D ahora, Q cambia con él.';
      else if (Q === null) t = 'Clock = 0 → modo retención, pero todavía no se sabe qué retiene el circuito (Q = ?). Poné el clock en 1 para que copie D.';
      else t = 'Clock = 0 → modo retención: Q mantiene el último valor copiado (Q = ' + q + '), aunque cambies D.';
      estado.textContent = t;
    }

    paso(); registrar();
    host.innerHTML = '';
    host.appendChild(h('div', { class: 'sim-panel' }, [
      h('div', { class: 'sim-ctrl' }, [bD, bC, bR]),
      cont, estado,
      h('p', { class: 'sim-nota', text: 'Los cables en naranja valen 1; los grises, 0; los punteados con «?» todavía no se sabe. Probá cambiar D con el clock en 1 y con el clock en 0.' }),
      histEl
    ]));
    host.appendChild(h('p', { style: 'font-size:.88rem;color:var(--muted);margin:.35rem 0 0', text: 'D-Latch (circuito didáctico): una AND deja pasar D cuando el clock vale 1; la otra AND, con el clock negado, deja pasar la salida Q reinyectada cuando el clock vale 0; la OR las junta.' }));
    pintar();
    return { _estado: function () { return { D: D, CLK: CLK, Q: Q }; }, _hist: function () { return hist; } };
  }

  /* ===================================================================== inicio */
  var TIPOS = {
    'simulador-latch': simuladorLatch,
    'circuito-a-tabla': ejercicioCircuitoATabla,
    'tabla-a-circuito': ejercicioTablaACircuito,
    'secuencia-rs': ejercicioSecuenciaRS,
    'diagrama-tiempos': ejercicioDiagramaTiempos
  };
  var instancias = [];

  function iniciar() {
    var hosts = document.querySelectorAll('.ejercicio[data-tipo], .simulador[data-tipo]');
    if (!hosts.length) return;
    inyectarCss();
    Array.prototype.forEach.call(hosts, function (host) {
      var f = TIPOS[host.getAttribute('data-tipo')];
      if (f) instancias.push(f(host));
    });
  }

  window.__ejerciciosCircuitos = { instancias: instancias, crearTabla: crearTabla, OPS: OPS, fmt: fmt };
  iniciar();
})();
