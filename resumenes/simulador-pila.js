/* Simulador de la pila: CALL, RET, PUSH, POP, INT e IRET paso a paso (modo de 16 bits, como el DEBUG de la cátedra).
 * Cada instrucción se descompone en los pasos que describe el profesor (decrementar SP, guardar, saltar…) y se ejecuta de a uno.
 * Registros de 16 bits; la pila crece hacia las direcciones bajas y SP apunta a la cima. Los valores de 2 bytes se guardan con
 * el byte bajo primero (en la dirección más baja). Un byte que nunca se escribió vale «··» (no determinado). */
(function () {
  'use strict';
  if (typeof document === 'undefined') return;

  var CSS = [
    '.sp{margin:.9rem 0}',
    '.sp *{box-sizing:border-box}',
    '.sp .sp-grid{display:grid;grid-template-columns:minmax(210px,1fr) minmax(190px,.8fr) minmax(250px,1.3fr);gap:.8rem;align-items:start}',
    '@media (max-width:860px){.sp .sp-grid{grid-template-columns:1fr}}',
    '.sp .sp-card{border:1px solid var(--line);border-radius:10px;background:var(--panel);padding:.7rem .85rem}',
    '.sp h5.sp-h{margin:0 0 .45rem;font-size:.95rem;color:var(--accent)}',
    '.sp table.sp-reg{width:100%;border-collapse:collapse;font-size:.9rem}',
    '.sp table.sp-reg td{padding:.18rem .3rem;border-bottom:1px solid var(--line)}',
    '.sp table.sp-reg td:first-child{color:var(--muted);width:3.2rem}',
    '.sp .v{font-family:ui-monospace,Menlo,Consolas,monospace;font-weight:700}',
    '.sp .v.x{color:var(--muted)}',
    '.sp .nuevo{background:#fff1a8;color:#222;border-radius:3px;padding:0 .2rem}',
    '.sp input.h{width:4.6rem;font-family:ui-monospace,Menlo,Consolas,monospace;font-weight:700;text-align:center;border:1px solid var(--line);border-radius:6px;background:var(--bg);color:var(--ink);padding:.15rem .2rem;text-transform:uppercase}',
    '.sp input.h.bad{border-color:var(--warn);box-shadow:0 0 0 2px var(--warn)}',
    '.sp select{font:inherit;font-size:.9rem;border:1px solid var(--line);border-radius:6px;background:var(--bg);color:var(--ink);padding:.25rem .4rem;max-width:100%}',
    '.sp .sp-pila{display:grid;grid-template-columns:3.6rem 3rem 1fr;gap:0;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:.88rem}',
    '.sp .sp-pila>div{padding:.12rem .35rem;border-bottom:1px solid var(--line)}',
    '.sp .sp-pila .a{color:var(--muted)}',
    '.sp .sp-pila .b{text-align:center;font-weight:700;border-left:1px solid var(--line);border-right:1px solid var(--line)}',
    '.sp .sp-pila .b.x{color:var(--muted);font-weight:400}',
    '.sp .sp-pila .f{color:var(--accent);font-weight:700}',
    '.sp .sp-pila .cima{background:var(--accent-soft)}',
    '.sp .fila{display:flex;flex-wrap:wrap;gap:.45rem .7rem;align-items:center;margin:.4rem 0}',
    '.sp label.l{font-size:.86rem;color:var(--muted);display:flex;align-items:center;gap:.3rem}',
    '.sp button.b{appearance:none;border:1px solid var(--line);background:var(--bg);color:var(--ink);border-radius:8px;height:34px;padding:0 .8rem;font:inherit;font-size:.88rem;cursor:pointer}',
    '.sp button.b:hover:not(:disabled){border-color:var(--accent);color:var(--accent)}',
    '.sp button.b.prim{background:var(--accent);border-color:var(--accent);color:var(--on-accent)}',
    '.sp button.b:disabled{opacity:.45;cursor:not-allowed}',
    '.sp ol.ops{margin:.4rem 0 0;padding-left:1.3rem;font-size:.9rem}',
    '.sp ol.ops li{margin:.2rem 0;color:var(--muted)}',
    '.sp ol.ops li.hecho{color:var(--ink)}',
    '.sp ol.ops li.sig{color:var(--ink);font-weight:700;background:var(--accent-soft);border-radius:4px;padding:.05rem .3rem;margin-left:-.3rem}',
    '.sp .msg{margin:.5rem 0 0;font-size:.9rem;padding:.4rem .6rem;border-left:4px solid var(--warn);background:var(--warn-soft);border-radius:6px}',
    '.sp .hist{font-size:.85rem;color:var(--muted);margin:.5rem 0 0;max-height:7.5rem;overflow:auto;padding-left:1.2rem}',
    '.sp .nota{font-size:.84rem;color:var(--muted);margin:.4rem 0 0}',
    '@media print{.sp .fila,.sp button{display:none}}'
  ].join('\n');

  function inyectar() {
    if (document.getElementById('sp-css')) return;
    var s = document.createElement('style'); s.id = 'sp-css'; s.textContent = CSS; document.head.appendChild(s);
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
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function hex(n, d) { if (n === null || n === undefined) return new Array((d || 4) + 1).join('?'); var s = (n >>> 0).toString(16).toUpperCase(); while (s.length < (d || 4)) s = '0' + s; return s; }
  function w16(n) { return n === null ? null : ((n % 65536) + 65536) % 65536; }
  function ok16(s) { return /^[0-9a-fA-F]{1,4}$/.test((s || '').trim()); }

  var REGS = ['AX', 'CX', 'DX', 'DS'];
  var INICIAL = { IP: 0x1003, CS: 0x0792, SS: 0x0792, SP: 0x00FD, AX: 0xFFFF, CX: 0x0001, DX: 0x0002, DS: 0x0792, RE: 0x7202 };

  function crear(host) {
    inyectar();
    var R, pila, guardado, vect, ops, opsHechos, cambios, hist, ventana, msg, instrTxt, instrActual;

    function reiniciar() {
      R = {}; Object.keys(INICIAL).forEach(function (k) { R[k] = INICIAL[k]; });
      pila = {}; pila[0x00FD] = 0; pila[0x00FE] = 0;
      guardado = {};          // qué dejó CALL, PUSH o INT en cada posición y todavía no se sacó
      vect = {}; vect[0x60] = { ip: 0x2000, cs: 0x1000 }; vect[0x21] = { ip: 0x14A0, cs: 0xF000 };
      ops = []; opsHechos = 0; cambios = {}; hist = []; ventana = 0x00F0; msg = ''; instrTxt = ''; instrActual = null;
    }
    function leerByte(a) { a = w16(a); return Object.prototype.hasOwnProperty.call(pila, a) ? pila[a] : null; }
    function leerW(a) { var l = leerByte(a), hi = leerByte(a + 1); return (l === null || hi === null) ? null : (hi * 256 + l); }
    function escribirW(a, v) {
      cambios['m' + w16(a)] = 1; cambios['m' + w16(a + 1)] = 1;
      if (v === null) { delete pila[w16(a)]; delete pila[w16(a + 1)]; return; }
      pila[w16(a)] = v & 255; pila[w16(a + 1)] = (v >> 8) & 255;
    }
    function leerVect(n, off) {
      var e = vect[n]; if (!e) return 0;       // sin configurar: 0000, como el vector vacío de la clase
      return off === 0 ? e.ip : e.cs;
    }

    /* ---- microoperaciones de cada instrucción (las que describe el profesor) ---- */
    function setReg(k, v) { R[k] = v; cambios[k] = 1; }
    function spMenos2() { return { t: 'SP ← SP − 2 (se hace lugar en la pila)', f: function () { setReg('SP', w16(R.SP - 2)); } }; }
    function spMas2() { return { t: 'SP ← SP + 2 (la cima sube: el dato sacado queda libre)', f: function () { delete guardado[R.SP]; setReg('SP', w16(R.SP + 2)); } }; }
    function fase(n) { return { t: 'Fase de pedido: el IP se incrementa en ' + n + ' (la instrucción ocupa ' + n + ' byte' + (n > 1 ? 's' : '') + ') y apunta a la próxima', f: function () { setReg('IP', R.IP === null ? null : w16(R.IP + n)); } }; }
    function guardar(nom, get, marca) { return { t: '[SP] ← ' + nom + ' (primero el byte bajo, después el alto)', f: function () { escribirW(R.SP, get()); guardado[R.SP] = marca; } }; }
    /* El procesador no controla qué hay en la pila: solo avisamos cuando lo que se saca no lo dejó la instrucción que corresponde. */
    function revisar(instr, origen) {
      var g = guardado[R.SP], v = leerW(R.SP);
      if (g && (!origen || g.indexOf(origen) === 0)) return;
      if (g) msg = 'En ' + hex(R.SP) + ' no está lo que ' + instr + ' espera, sino ' + g + '. El procesador no lo distingue y lo usa igual.';
      else msg = 'En ' + hex(R.SP) + ' no hay nada guardado por CALL, PUSH o INT. ' + instr + ' toma igual lo que encuentre' +
        (v === null ? ': en la máquina real sería un valor cualquiera (acá «????», no determinado).' : ' (' + hex(v) + ').');
    }

    function armar(tipo, arg) {
      var o = [];
      if (tipo === 'CALL') {
        var dest = arg, pedido = w16(R.IP + 3), da = w16(dest - pedido);
        instrTxt = 'CALL ' + hex(dest);
        var salto = R.IP === null ? 'Salto a ' + hex(dest) + ' (el IP anterior estaba indeterminado)'
          : 'Salto relativo: dato asociado = destino − IP = ' + hex(dest) + ' − ' + hex(pedido) + ' = ' + hex(da) + '; IP ← IP + dato asociado = ' + hex(dest);
        o.push(fase(3), spMenos2(), guardar('IP', function () { return R.IP; }, 'retorno de CALL'),
          { t: salto, f: function () { setReg('IP', dest); } });
      } else if (tipo === 'RET') {
        instrTxt = 'RET';
        o.push(fase(1), { t: 'IP ← [SP] (se direcciona la memoria con SP y lo que entrega va al IP)', f: function () { revisar('RET', 'retorno de CALL'); setReg('IP', leerW(R.SP)); } }, spMas2());
      } else if (tipo === 'PUSH') {
        instrTxt = 'PUSH ' + arg;
        o.push(fase(1), spMenos2(), guardar(arg, function () { return R[arg]; }, arg + ' de PUSH'));
      } else if (tipo === 'POP') {
        instrTxt = 'POP ' + arg;
        o.push(fase(1), { t: arg + ' ← [SP]', f: function () { revisar(instrTxt, ''); setReg(arg, leerW(R.SP)); } }, spMas2());
      } else if (tipo === 'INT') {
        var n = arg & 255;
        instrTxt = 'INT ' + hex(n, 2);
        o.push(fase(2), spMenos2(), guardar('RE (registro de estado)', function () { return R.RE; }, 'RE de INT'),
          spMenos2(), guardar('CS', function () { return R.CS; }, 'CS de INT'),
          spMenos2(), guardar('IP', function () { return R.IP; }, 'IP de INT'),
          { t: 'Se busca el vector: ' + hex(n, 2) + ' × 4 = ' + hex(n * 4) + ' → IP ← [' + hex(n * 4) + '], CS ← [' + hex(n * 4 + 2) + ']', f: function () { setReg('IP', leerVect(n, 0)); setReg('CS', leerVect(n, 1)); } },
          { t: 'Flag I ← 0 (interrupciones por hardware deshabilitadas mientras corre la rutina)', f: function () { setReg('RE', R.RE === null ? null : (R.RE & ~0x0200)); } });
      } else if (tipo === 'IRET') {
        instrTxt = 'IRET';
        o.push(fase(1), { t: 'IP ← [SP]', f: function () { revisar('IRET', 'IP de INT'); setReg('IP', leerW(R.SP)); } }, spMas2(),
          { t: 'CS ← [SP]', f: function () { setReg('CS', leerW(R.SP)); } }, spMas2(),
          { t: 'RE ← [SP] (se recuperan los flags originales)', f: function () { setReg('RE', leerW(R.SP)); } }, spMas2(),
          { t: 'Flag I ← 1 (interrupciones habilitadas otra vez)', f: function () { setReg('RE', R.RE === null ? null : (R.RE | 0x0200)); } });
      }
      msg = '';
      return o;
    }

    function paso() {
      if (opsHechos >= ops.length) return;
      cambios = {};
      ops[opsHechos].f(); opsHechos++;
      if (opsHechos === ops.length) {
        hist.unshift(instrTxt + ' → IP = ' + hex(R.IP) + ', SP = ' + hex(R.SP));
        instrActual = null;
      }
    }
    function ajustarVentana() {
      if (R.SP < ventana || R.SP > ventana + 15) ventana = Math.max(0, R.SP & 0xFFF0);
    }

    /* ------------------------------------------------------------- interfaz */
    var root = h('div', { class: 'sp' }), regsBox = h('div', { class: 'sp-card' }), pilaBox = h('div', { class: 'sp-card' }), instBox = h('div', { class: 'sp-card' });
    root.appendChild(h('div', { class: 'sp-grid' }, [regsBox, pilaBox, instBox]));
    host.innerHTML = ''; host.appendChild(root);

    var selTipo, selReg, argIn, btnCargar, btnPaso, btnTodo, btnReset;

    function vspan(val, clave, dig) {
      var cls = 'v' + (val === null ? ' x' : '') + (cambios[clave] ? ' nuevo' : '');
      return '<span class="' + cls + '">' + hex(val, dig) + '</span>';
    }
    function dibujar() {
      ajustarVentana();
      /* registros */
      regsBox.innerHTML = '';
      regsBox.appendChild(h('h5', { class: 'sp-h', text: 'Registros' }));
      var t = '<table class="sp-reg">' +
        '<tr><td>IP</td><td>' + vspan(R.IP, 'IP') + '</td></tr>' +
        '<tr><td>CS</td><td>' + vspan(R.CS, 'CS') + '</td></tr>' +
        '<tr><td>SS:SP</td><td>' + hex(R.SS) + ':' + vspan(R.SP, 'SP') + '</td></tr>' +
        '<tr><td>RE</td><td>' + vspan(R.RE, 'RE') + (R.RE === null ? '' : ' &nbsp; <span class="v">I = ' + ((R.RE >> 9) & 1) + '</span> <span style="color:var(--muted)">(' + (((R.RE >> 9) & 1) ? 'enable' : 'disable') + ')</span>') + '</td></tr>' +
        '</table>';
      regsBox.appendChild(h('div', { html: t }));
      var tab = h('table', { class: 'sp-reg' });
      REGS.forEach(function (k) {
        var inp = h('input', { type: 'text', class: 'h', maxlength: '4', value: hex(R[k]), 'aria-label': k,
          onchange: function () { if (ok16(inp.value)) { R[k] = parseInt(inp.value, 16); inp.classList.remove('bad'); cambios = {}; render(); } else inp.classList.add('bad'); } });
        if (cambios[k]) inp.style.background = '#fff1a8', inp.style.color = '#222';
        tab.appendChild(h('tr', null, [h('td', { text: k }), h('td', null, [inp])]));
      });
      regsBox.appendChild(tab);
      regsBox.appendChild(h('p', { class: 'nota', text: 'AX, CX, DX y DS se pueden editar (en hexadecimal) para probar PUSH y POP. Registros de 16 bits.' }));
      /* pila */
      pilaBox.innerHTML = '';
      pilaBox.appendChild(h('h5', { class: 'sp-h', text: 'Pila (segmento ' + hex(R.SS) + ')' }));
      var g = h('div', { class: 'sp-pila' });
      for (var i = 0; i < 16; i++) {
        var a = ventana + i, b = leerByte(a), esCima = a === R.SP;
        var cl = esCima ? ' cima' : '';
        g.appendChild(h('div', { class: 'a' + cl, text: hex(a) }));
        g.appendChild(h('div', { class: 'b' + (b === null ? ' x' : '') + cl + (cambios['m' + a] ? ' nuevo' : ''), text: b === null ? '··' : hex(b, 2) }));
        g.appendChild(h('div', { class: 'f' + cl, text: [esCima ? '◀ SP' : '', guardado[a] || ''].filter(Boolean).join(' · ') }));
      }
      pilaBox.appendChild(g);
      pilaBox.appendChild(h('p', { class: 'nota', text: 'Las direcciones crecen hacia abajo; la pila crece hacia arriba (SP baja). Una palabra de 2 bytes se guarda con el byte bajo primero.' }));
      /* instrucción */
      instBox.innerHTML = '';
      instBox.appendChild(h('h5', { class: 'sp-h', text: 'Instrucción' }));
      var puedeCargar = opsHechos >= ops.length;
      selTipo = h('select', { 'aria-label': 'Instrucción', disabled: puedeCargar ? false : 'disabled', onchange: function () { instBox._tipo = selTipo.value; render(); } },
        ['CALL', 'RET', 'PUSH', 'POP', 'INT', 'IRET'].map(function (x) { return h('option', { value: x, text: x }); }));
      selTipo.value = instBox._tipo || 'CALL';
      var tipo = selTipo.value;
      selReg = h('select', { 'aria-label': 'Registro', disabled: puedeCargar ? false : 'disabled' }, REGS.map(function (x) { return h('option', { value: x, text: x }); }));
      argIn = h('input', { type: 'text', class: 'h', maxlength: '4', value: tipo === 'INT' ? '60' : '2000', disabled: puedeCargar ? false : 'disabled', 'aria-label': 'Operando' });
      var fila = [h('label', { class: 'l' }, ['Ejecutar:', selTipo])];
      if (tipo === 'CALL') fila.push(h('label', { class: 'l' }, ['destino (hex)', argIn]));
      if (tipo === 'INT') fila.push(h('label', { class: 'l' }, ['número (hex)', argIn]));
      if (tipo === 'PUSH' || tipo === 'POP') fila.push(h('label', { class: 'l' }, ['registro', selReg]));
      instBox.appendChild(h('div', { class: 'fila' }, fila));
      btnCargar = h('button', { class: 'b prim', type: 'button', text: 'Preparar la instrucción', disabled: puedeCargar ? false : 'disabled', onclick: function () {
        var arg = tipo === 'PUSH' || tipo === 'POP' ? selReg.value : argIn.value;
        if ((tipo === 'CALL' || tipo === 'INT') && !ok16(arg)) { argIn.classList.add('bad'); return; }
        instBox._tipo = tipo; cambios = {}; ops = armar(tipo, tipo === 'CALL' || tipo === 'INT' ? parseInt(arg, 16) : arg); opsHechos = 0; msg = ''; render();
      } });
      btnPaso = h('button', { class: 'b', type: 'button', text: 'Siguiente paso ▶', disabled: opsHechos >= ops.length ? 'disabled' : false, onclick: function () { paso(); render(); } });
      btnTodo = h('button', { class: 'b', type: 'button', text: 'Completar la instrucción', disabled: opsHechos >= ops.length ? 'disabled' : false, onclick: function () { cambios = {}; var acum = {}; while (opsHechos < ops.length) { paso(); Object.keys(cambios).forEach(function (k) { acum[k] = 1; }); } cambios = acum; render(); } });
      btnReset = h('button', { class: 'b', type: 'button', text: '↻ Reiniciar', onclick: function () { reiniciar(); render(); } });
      instBox.appendChild(h('div', { class: 'fila' }, [btnCargar, btnPaso, btnTodo, btnReset]));
      if (ops.length) {
        instBox.appendChild(h('p', { class: 'nota', html: 'Instrucción en ejecución: <span class="v">' + esc(instrTxt) + '</span> (IP = ' + hex(R.IP) + ')' }));
        var ol = h('ol', { class: 'ops' });
        ops.forEach(function (o, i) { ol.appendChild(h('li', { class: i < opsHechos ? 'hecho' : (i === opsHechos ? 'sig' : ''), text: o.t })); });
        instBox.appendChild(ol);
      } else {
        instBox.appendChild(h('p', { class: 'nota', text: 'Elegí una instrucción y tocá «Preparar»: se muestran los pasos que hace el procesador por dentro y los ejecutás de a uno.' }));
      }
      if (msg) instBox.appendChild(h('div', { class: 'msg', text: msg }));
      if (hist.length) {
        instBox.appendChild(h('p', { class: 'nota', text: 'Ya ejecutadas (la última primero):' }));
        instBox.appendChild(h('ol', { class: 'hist' }, hist.map(function (x) { return h('li', { text: x }); })));
      }
    }
    function render() { dibujar(); }

    reiniciar(); render();
    return { _estado: function () { return { R: R, pila: pila, ops: ops.length, hechos: opsHechos, hist: hist }; }, _armar: function (t, a) { ops = armar(t, a); opsHechos = 0; render(); }, _paso: function () { paso(); render(); } };
  }

  var instancias = [];
  function iniciar() {
    var hs = document.querySelectorAll('.simulador[data-tipo="simulador-pila"]');
    for (var i = 0; i < hs.length; i++) instancias.push(crear(hs[i]));
  }
  window.__simuladorPila = { instancias: instancias };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
