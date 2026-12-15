/* Modelo de procesador: motor de simulación por ciclos (hojas) + simulador interactivo paso a paso.
 *
 * El motor (parte 1) es una función pura: dado el estado al comenzar un ciclo, devuelve la «hoja» completa
 * (valores de maestros y esclavos de cada registro para Ck=0 y Ck=1, microcódigo, líneas, UAL, memoria) y el
 * estado con el que arranca el ciclo siguiente. La interfaz (parte 2) dibuja esos valores sobre el PNG del modelo.
 *
 * Reglas del modelo (las del profesor, videos 30 a 34, y el checklist de la cátedra):
 *  - Cada registro es un flip-flop maestro-esclavo de 4 bits. Con Ck=0 el maestro copia su entrada y el esclavo retiene;
 *    con Ck=1 el maestro retiene y el esclavo copia al maestro, pero solo si la línea de control del registro vale 1
 *    (el clock entra por una AND con esa línea). Con la línea en 0 el esclavo no cambia y el maestro sigue copiando.
 *  - El RL recibe el clock siempre, con la polaridad invertida: copia con Ck=1 y su esclavo copia con Ck=0.
 *  - La salida de un registro es su esclavo.
 *  - Nunca se infiere: si algo no está determinado se anota XXXX.
 */
(function (root) {
  'use strict';

  var XXXX = 'XXXX';

  /* ============================================================ PARTE 1: MOTOR */

  /* Orden de las 24 líneas que salen de la ROM de control (de izquierda a derecha en el PNG). */
  var CAMPOS = ['sub', 'HIP', 'CIP', 'CRDI', 'H0X', 'H0Y', 'CRI', 'HRIX', 'HRIY', 'HX1', 'HY1', 'CA', 'HAX', 'HAY', 'CRE', 'CB',
                'HBX', 'HBY', 'AM', 'LE', 'HX2', 'HY2', 'M', 'E'];
  function nombreLinea(c) { return c === 'sub' ? '-/+' : c === 'LE' ? 'L/E' : c; }

  /* ROM de control: 17 posiciones. [24 bits de líneas, 4 bits de «RL siguiente»]. En la posición 0001 la línea E vale 1 y el
     RL siguiente sale del código de operación del RI (los 4 bits de la ROM no se usan). Para RL = 1111 hay dos posiciones
     (15 y 16): se elige con el flag Z del RE (JNZ salta solo con Z = 0). */
  var ROM = [
    ['010110000000000000000000', '0001'],  //  0  pedido 1: RDI <- 0 + IP
    ['001000100000000000000001', null],    //  1  pedido 2: RI <- dato de memoria, IP <- IP+2, RL <- cod. op. del RI
    ['000101010000000000100010', '0011'],  //  2  ADD A,[dddd] ciclo 1: RDI <- dddd
    ['000000000011101000100010', '0000'],  //  3  ADD A,[dddd] ciclo 2: A <- A + [RDI]
    ['100000000001101001000010', '0000'],  //  4  SUB A,B
    ['000101010000000000100010', '0110'],  //  5  SUB A,[dddd] ciclo 1
    ['100000000011101000100010', '0000'],  //  6  SUB A,[dddd] ciclo 2
    ['000101010000000000100010', '1000'],  //  7  MOV A,[dddd] ciclo 1
    ['000001000101000000100010', '0000'],  //  8  MOV A,[dddd] ciclo 2
    ['000001010000000100000010', '0000'],  //  9  MOV B,cccc
    ['000101010000000000100010', '1011'],  // 10  MOV [dddd],A ciclo 1
    ['000000000000100000111010', '0000'],  // 11  MOV [dddd],A ciclo 2
    ['000101000000000010100010', '1101'],  // 12  SUB A,[B] ciclo 1: RDI <- B
    ['100000000011101000100010', '0000'],  // 13  SUB A,[B] ciclo 2
    ['000000000001101001000010', '0000'],  // 14  ADD A,B
    ['000000000000000000000010', '0000'],  // 15  JNZ con Z = 1: no salta
    ['011000010000000000000010', '0000']   // 16  JNZ con Z = 0: IP <- IP + dddd
  ];

  /* Cada instrucción empieza en la posición de ROM igual a su código de operación (salvo JNZ, 1111). */
  var INSTR = [
    { op: '0010', nombre: 'ADD A,[dddd]', modo: 'directo', filas: [2, 3] },
    { op: '0100', nombre: 'SUB A,B', modo: 'registro', filas: [4] },
    { op: '0101', nombre: 'SUB A,[dddd]', modo: 'directo', filas: [5, 6] },
    { op: '0111', nombre: 'MOV A,[dddd]', modo: 'directo', filas: [7, 8] },
    { op: '1001', nombre: 'MOV B,cccc', modo: 'inmediato', filas: [9] },
    { op: '1010', nombre: 'MOV [dddd],A', modo: 'directo', filas: [10, 11] },
    { op: '1100', nombre: 'SUB A,[B]', modo: 'indexado', filas: [12, 13] },
    { op: '1110', nombre: 'ADD A,B', modo: 'registro', filas: [14] },
    { op: '1111', nombre: 'JNZ dddd', modo: 'relativo', filas: [15, 16] }
  ];

  var REGS = ['A', 'B', 'IP', 'RDI', 'RE', 'RIop', 'RIdat'];                 // registros con línea de control propia
  var LINEA_C = { A: 'CA', B: 'CB', IP: 'CIP', RDI: 'CRDI', RE: 'CRE', RIop: 'CRI', RIdat: 'CRI' };

  function esX(v) { return v === null || v === undefined || /X/.test(v); }
  function val(v) { return esX(v) ? null : parseInt(v, 2); }
  function nib(n) { n = ((n % 16) + 16) % 16; return ('0000' + n.toString(2)).slice(-4); }
  function lineasDe(fila) {
    var L = {}, w = ROM[fila][0];
    CAMPOS.forEach(function (c, i) { L[c] = w.charAt(i) === '1' ? 1 : 0; });
    return L;
  }
  function activas(L) { return CAMPOS.filter(function (c) { return L[c]; }); }

  function buscarInstr(op) {
    for (var i = 0; i < INSTR.length; i++) if (INSTR[i].op === op) return INSTR[i];
    return null;
  }
  /* Instrucción en lenguaje mnemónico con sus operandos reales, ej. MOV A,[1101]. */
  function desensamblar(op, dato) {
    var ins = buscarInstr(op);
    if (!ins) return null;
    var d = esX(dato) ? 'dddd' : dato;
    return ins.nombre.replace('dddd', d).replace('cccc', d);
  }

  /* UAL de 4 bits. resta = 1: X - Y. Devuelve el resultado y los flags en el orden S Z V C. */
  function ual(x, y, resta) {
    if (esX(x) || esX(y)) return { w: XXXX, flags: XXXX };
    var a = val(x), b = val(y), r, c, v;
    if (!resta) {
      var s = a + b; r = s & 15; c = s > 15 ? 1 : 0;
      v = ((a >> 3) & 1) === ((b >> 3) & 1) && ((r >> 3) & 1) !== ((a >> 3) & 1) ? 1 : 0;
    } else {
      r = (a - b) & 15; c = a < b ? 1 : 0;
      v = ((a >> 3) & 1) !== ((b >> 3) & 1) && ((r >> 3) & 1) !== ((a >> 3) & 1) ? 1 : 0;
    }
    return { w: nib(r), flags: [(r >> 3) & 1, r === 0 ? 1 : 0, v, c].join('') };
  }

  /* Estado con el que arranca el programa: memoria cargada, IP apuntando a la primera instrucción, RL = 0000. */
  function estadoInicial(cfg) {
    cfg = cfg || {};
    var mem = [];
    for (var i = 0; i < 16; i++) mem.push(cfg.mem && cfg.mem[i] ? cfg.mem[i] : XXXX);
    var reg = {};
    REGS.forEach(function (r) { reg[r] = { S: XXXX }; });
    reg.IP.S = cfg.IP || '0000';
    if (cfg.A) reg.A.S = cfg.A;
    if (cfg.B) reg.B.S = cfg.B;
    if (cfg.RE) reg.RE.S = cfg.RE;
    return { n: 1, mem: mem, reg: reg, RL: '0000', prevAM: null, primera: true };
  }

  /* Simula un ciclo (una hoja). Devuelve { hoja, siguiente } o { error }. */
  function ciclo(est) {
    var r = est.reg, RL0 = est.RL, i;
    var Z = r.RE.S.charAt(1);
    var fila;
    if (esX(RL0)) return { error: 'El RL no está determinado (XXXX): no se puede elegir la posición de la ROM de control.' };
    var n = val(RL0);
    if (n < 15) fila = n;
    else if (Z !== '0' && Z !== '1') return { error: 'RL = 1111 (JNZ) y el flag Z todavía no está determinado: antes hay que ejecutar una resta o una suma que lo calcule.' };
    else fila = Z === '1' ? 15 : 16;
    var L = lineasDe(fila), sig = ROM[fila][1];
    var avisos = [];

    /* --- memoria direccionada desde el ciclo anterior (checklist, paso 7) --- */
    var dir0 = r.RDI.S, am = L.AM ? 1 : 0, rda, rdaMotivo;
    if (est.prevAM === null || est.prevAM === undefined) { rda = { hi: XXXX, lo: XXXX }; rdaMotivo = 'inicio'; }
    else if (esX(dir0)) { rda = { hi: XXXX, lo: XXXX }; rdaMotivo = 'dir'; }
    else if (est.prevAM !== am) { rda = { hi: XXXX, lo: XXXX }; rdaMotivo = 'cambioAM'; }
    else {
      var a0 = val(dir0);
      rda = { lo: est.mem[a0], hi: am === 0 ? est.mem[(a0 + 1) & 15] : XXXX };
      rdaMotivo = 'ok';
    }

    /* --- camino de datos: las líneas H eligen qué llega a X e Y --- */
    var fx = [], fy = [], Xv = null, Yv = null;
    if (L.H0X) { fx.push('H0X'); Xv = '0000'; }
    if (L.HAX) { fx.push('HAX'); Xv = r.A.S; }
    if (L.HBX) { fx.push('HBX'); Xv = r.B.S; }
    if (L.HRIX) { fx.push('HRIX'); Xv = r.RIdat.S; }
    if (L.HX1) { fx.push('HX1'); Xv = rda.lo; }
    if (L.H0Y) { fy.push('H0Y'); Yv = '0000'; }
    if (L.HAY) { fy.push('HAY'); Yv = r.A.S; }
    if (L.HBY) { fy.push('HBY'); Yv = r.B.S; }
    if (L.HIP) { fy.push('HIP'); Yv = r.IP.S; }
    if (L.HRIY) { fy.push('HRIY'); Yv = r.RIdat.S; }
    if (L.HY1) { fy.push('HY1'); Yv = rda.lo; }
    if (fx.length > 1) avisos.push('Hay más de una línea H hacia el bus X (' + fx.join(', ') + '): el valor queda indeterminado.');
    if (fy.length > 1) avisos.push('Hay más de una línea H hacia el bus Y (' + fy.join(', ') + '): el valor queda indeterminado.');
    var X = fx.length === 1 ? Xv : XXXX, Y = fy.length === 1 ? Yv : XXXX;
    var u = ual(X, Y, L.sub);
    var suma2 = esX(r.IP.S) ? XXXX : nib(val(r.IP.S) + 2);

    /* --- hoja: Ck=0 (maestros copian, esclavos retienen) y Ck=1 --- */
    var hoja = { n: est.n, primera: !!est.primera, fila: fila, RL0: RL0, L: L, sig: sig, palabra: ROM[fila][0], reg: {},
                 X: X, Y: Y, W: u.w, flags: u.flags, sub: L.sub, suma2: suma2, avisos: avisos,
                 fx: fx, fy: fy, rda: rda, rdaMotivo: rdaMotivo, am: am, prevAM: est.prevAM, dir0: dir0 };
    var entrada = { A: u.w, B: u.w, RDI: u.w, IP: L.M ? u.w : suma2, RE: u.flags, RIop: rda.lo, RIdat: rda.hi };
    REGS.forEach(function (k) {
      var C = L[LINEA_C[k]] ? 1 : 0, M0 = entrada[k], S0 = r[k].S;
      hoja.reg[k] = { M0: M0, S0: S0, M1: M0, S1: C ? M0 : S0, C: C };
    });

    /* RL: recibe el clock siempre, invertido. Su esclavo copia con Ck=0; su maestro copia con Ck=1. */
    var RIop1 = hoja.reg.RIop.S1;
    var siguienteRL = L.E ? RIop1 : sig;
    hoja.reg.RL = { M0: RL0, S0: RL0, M1: siguienteRL, S1: RL0, C: 1 };
    hoja.sigRL = siguienteRL;
    hoja.sigDesdeRI = !!L.E;

    /* --- memoria con Ck=1: se direcciona con el RDI ya actualizado; con L/E en 1 de la ROM se escribe en la segunda mitad --- */
    hoja.mem0 = est.mem.slice();
    hoja.dir1 = hoja.reg.RDI.S1;
    hoja.leMem0 = '1';                                  // en Ck=0 la memoria siempre está en lectura
    hoja.leMem1 = L.LE ? '0' : '1';                     // 1 = leer, 0 = escribir (la línea de la ROM entra invertida)
    hoja.escritura = null;
    var mem1 = est.mem.slice();
    if (L.LE) {
      var dato = L.HX2 ? X : L.HY2 ? Y : XXXX;
      if (esX(hoja.dir1)) avisos.push('Se escribe en memoria pero la dirección es XXXX.');
      else {
        mem1[val(hoja.dir1)] = dato;
        hoja.escritura = { dir: hoja.dir1, dato: dato };
      }
      if (!L.AM) avisos.push('L/E en 1 con AM = 0 (dos posiciones): el modelo no define ese caso.');
    }
    hoja.mem1 = mem1;

    /* --- etiqueta de la hoja --- */
    var rotulo, fase, detalle;
    if (fila === 0) { fase = 'pedido'; detalle = 'fase de pedido, ciclo 1 de 2'; }
    else if (fila === 1) { fase = 'pedido'; detalle = 'fase de pedido, ciclo 2 de 2'; }
    else {
      fase = 'ejecucion';
      var ins = null, idx = 0;
      INSTR.forEach(function (x) { var p = x.filas.indexOf(fila); if (p >= 0) { ins = x; idx = p; } });
      var tot = ins && ins.op !== '1111' ? ins.filas.length : 1, num = ins && ins.op !== '1111' ? idx + 1 : 1;
      detalle = 'fase de ejecución, ciclo ' + num + ' de ' + tot;
      hoja.instr = ins;
    }
    hoja.fase = fase; hoja.detalle = detalle;
    /* instrucción a la que pertenece: en pedido se lee de la memoria (donde apunta el IP); en ejecución, de la ROM */
    if (fase === 'pedido') {
      var ip = r.IP.S;
      if (!esX(ip)) {
        var a = val(ip), op = est.mem[a], dd = est.mem[(a + 1) & 15];
        hoja.instrTexto = esX(op) ? null : (desensamblar(op, dd) || ('código ' + op));
      }
    } else if (hoja.instr) {
      var d2 = r.RIdat.S;
      hoja.instrTexto = desensamblar(hoja.instr.op, d2);
    }

    /* --- estado para el ciclo siguiente --- */
    var sig2 = { n: est.n + 1, mem: mem1, reg: {}, RL: siguienteRL, prevAM: am, primera: false };
    REGS.forEach(function (k) { sig2.reg[k] = { S: hoja.reg[k].S1 }; });
    return { hoja: hoja, siguiente: sig2 };
  }

  /* Corre hasta max ciclos (o hasta un error). Devuelve la lista de hojas. */
  /* ¿Hay una instrucción del modelo en la dirección a la que apunta el IP? */
  function hayInstruccion(est) {
    var ip = est.reg.IP.S;
    if (esX(ip)) return false;
    return !!buscarInstr(est.mem[val(ip)]);
  }
  /* Corre hasta el último ciclo de la última instrucción del programa: cuando termina una instrucción y donde apunta
     el IP no hay otra instrucción, el programa terminó (checklist: «continuar hasta ejecutar el último ciclo de la
     última instrucción»). También se detiene ante un error o al llegar a max ciclos. */
  function correr(est, max) {
    var hojas = [], e = est, i;
    if (!hayInstruccion(est)) { hojas.error = 'En la dirección a la que apunta el IP no hay ninguna instrucción del modelo.'; return hojas; }
    for (i = 0; i < max; i++) {
      var r = ciclo(e);
      if (r.error) { hojas.error = r.error; break; }
      hojas.push(r.hoja); e = r.siguiente;
      if (r.hoja.fila >= 2 && r.hoja.sigRL === '0000' && !hayInstruccion(e)) {
        hojas.fin = 'Terminó el programa: era el último ciclo de la última instrucción (en la dirección ' + e.reg.IP.S + ', a la que apunta el IP, no hay otra instrucción).';
        break;
      }
    }
    if (!hojas.fin && !hojas.error && hojas.length >= max) hojas.fin = 'La simulación se corta a las ' + max + ' hojas (el programa parece no terminar, por ejemplo por un salto que se repite).';
    return hojas;
  }

  /* ====================================================== programas de ejemplo */
  function ensamblar(lineas) { /* [{op:'0111',dato:'1101'}, ...] -> memoria desde 0000 */
    var mem = [];
    lineas.forEach(function (l) { mem.push(l[0]); mem.push(l[1]); });
    return mem;
  }
  var PROGRAMA_PROFE = (function () {
    var m = ensamblar([['0111', '1101'], ['0101', '1110'], ['1001', '1110'], ['1100', '0000'], ['1111', '1100'], ['1010', '1111']]);
    while (m.length < 16) m.push(XXXX);
    m[13] = '0110'; m[14] = '0010';
    return m;
  })();

  function memCon(piezas) {            // [[direccion, valor], ...] sobre memoria vacía
    var m = [];
    for (var i = 0; i < 16; i++) m.push(XXXX);
    piezas.forEach(function (p) { m[p[0]] = p[1]; });
    return m;
  }
  /* Una instrucción sola, con datos de ejemplo y los registros que necesita ya cargados. */
  var EJEMPLOS = {
    '0111': { titulo: 'MOV A,[1101]', cfg: { mem: memCon([[0, '0111'], [1, '1101'], [13, '0110']]) } },
    '0101': { titulo: 'SUB A,[1101]', cfg: { mem: memCon([[0, '0101'], [1, '1101'], [13, '0010']]), A: '0110' } },
    '0010': { titulo: 'ADD A,[1101]', cfg: { mem: memCon([[0, '0010'], [1, '1101'], [13, '0011']]), A: '0010' } },
    '1010': { titulo: 'MOV [1111],A', cfg: { mem: memCon([[0, '1010'], [1, '1111']]), A: '0100' } },
    '1001': { titulo: 'MOV B,1110', cfg: { mem: memCon([[0, '1001'], [1, '1110']]) } },
    '0100': { titulo: 'SUB A,B', cfg: { mem: memCon([[0, '0100'], [1, '0000']]), A: '0110', B: '0010' } },
    '1110': { titulo: 'ADD A,B', cfg: { mem: memCon([[0, '1110'], [1, '0000']]), A: '0110', B: '0010' } },
    '1100': { titulo: 'SUB A,[B]', cfg: { mem: memCon([[0, '1100'], [1, '0000'], [14, '0010']]), A: '0110', B: '1110' } },
    '1111z0': { titulo: 'JNZ 0110 (salta: Z = 0)', cfg: { mem: memCon([[0, '1111'], [1, '1100']]), RE: '0000' } },
    '1111z1': { titulo: 'JNZ 0110 (no salta: Z = 1)', cfg: { mem: memCon([[0, '1111'], [1, '1100']]), RE: '0100' } }
  };

  var Motor = {
    XXXX: XXXX, CAMPOS: CAMPOS, ROM: ROM, INSTR: INSTR, REGS: REGS, LINEA_C: LINEA_C, EJEMPLOS: EJEMPLOS,
    PROGRAMA_PROFE: PROGRAMA_PROFE,
    nombreLinea: nombreLinea, lineasDe: lineasDe, activas: activas, ual: ual, esX: esX, val: val, nib: nib,
    desensamblar: desensamblar, buscarInstr: buscarInstr, estadoInicial: estadoInicial, ciclo: ciclo, correr: correr
  };
  root.ModeloProcesador = Motor;
  if (typeof module !== 'undefined' && module.exports) module.exports = Motor;
})(typeof window !== 'undefined' ? window : globalThis);

/* ============================================================ PARTE 2: INTERFAZ */
(function () {
  'use strict';
  if (typeof document === 'undefined') return;
  var M = window.ModeloProcesador, XXXX = M.XXXX;

  /* ------------------------------------------------------------- estilos */
  var CSS = [
    '.mp{margin:1rem 0}',
    '.mp *{box-sizing:border-box}',
    '.mp .mp-card{border:1px solid var(--line);border-radius:10px;background:var(--panel);padding:.8rem .95rem;margin:.7rem 0}',
    '.mp h5.mp-h{margin:0 0 .4rem;font-size:.98rem;color:var(--accent)}',
    '.mp details>summary{cursor:pointer;font-weight:700;color:var(--accent);list-style:revert}',
    '.mp .mp-fila{display:flex;flex-wrap:wrap;gap:.5rem .8rem;align-items:center;margin:.5rem 0}',
    '.mp label.mp-l{font-size:.88rem;color:var(--muted);display:flex;align-items:center;gap:.35rem}',
    '.mp select{max-width:100%;min-width:0;text-overflow:ellipsis}',
    '.mp .mp-card{min-width:0}',
    '.mp select,.mp input[type=text]{font:inherit;font-size:.92rem;border:1px solid var(--line);border-radius:7px;background:var(--bg);color:var(--ink);padding:.28rem .45rem}',
    '.mp input.bits{width:4.6rem;text-align:center;font-family:ui-monospace,Menlo,Consolas,monospace;font-weight:700;letter-spacing:.06em}',
    '.mp input.bits.bad{border-color:var(--warn);box-shadow:0 0 0 2px var(--warn)}',
    '.mp input.bits.ok{border-color:var(--ok);box-shadow:0 0 0 2px var(--ok)}',
    '.mp .mp-mem{display:grid;grid-template-columns:repeat(4,auto);gap:.35rem .8rem;justify-content:start;margin:.5rem 0}',
    '.mp .mp-mem label{display:flex;align-items:center;gap:.35rem;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:.85rem;color:var(--muted)}',
    '.mp .mp-listado{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:.84rem;margin:.4rem 0 0;padding:.45rem .6rem;border-radius:8px;background:var(--bg);border:1px solid var(--line);white-space:pre;overflow-x:auto}',
    '.mp button.mp-b{appearance:none;border:1px solid var(--line);background:var(--bg);color:var(--ink);border-radius:8px;height:36px;padding:0 .85rem;font:inherit;font-size:.9rem;cursor:pointer}',
    '.mp button.mp-b:hover:not(:disabled){border-color:var(--accent);color:var(--accent)}',
    '.mp button.mp-b.prim{background:var(--accent);border-color:var(--accent);color:var(--on-accent)}',
    '.mp button.mp-b.prim:hover:not(:disabled){filter:brightness(1.08);color:var(--on-accent)}',
    '.mp button.mp-b:disabled{opacity:.45;cursor:not-allowed}',
    '.mp .mp-etapas{display:flex;gap:.4rem;flex-wrap:wrap;margin:.2rem 0 .6rem}',
    '.mp .mp-et{flex:1 1 9rem;border:1px solid var(--line);border-radius:8px;padding:.35rem .6rem;font-size:.85rem;color:var(--muted);background:var(--bg);cursor:pointer;text-align:left}',
    '.mp .mp-et b{display:block;color:var(--ink);font-size:.9rem}',
    '.mp .mp-et.act{border-color:var(--accent);background:var(--accent-soft)}',
    '.mp .mp-et.act b{color:var(--accent)}',
    '.mp .mp-et.hecha{opacity:.75}',
    '.mp .mp-paso h5{margin:0 0 .35rem;font-size:1.02rem}',
    '.mp .mp-paso .n{display:inline-block;min-width:1.6rem;padding:0 .35rem;margin-right:.35rem;text-align:center;border-radius:999px;background:var(--accent);color:var(--on-accent);font-size:.82rem}',
    '.mp .mp-paso p{margin:.3rem 0}',
    '.mp .mp-paso ul{margin:.3rem 0 .3rem 1.2rem;padding:0}',
    '.mp .mp-paso li{margin:.12rem 0}',
    '.mp .mp-v{font-family:ui-monospace,Menlo,Consolas,monospace;font-weight:700;color:var(--accent);white-space:nowrap}',
    '.mp .mp-x{font-family:ui-monospace,Menlo,Consolas,monospace;font-weight:700;color:var(--muted)}',
    '.mp .mp-fin{margin:.6rem 0 0;padding:.5rem .75rem;border-left:4px solid var(--ok);background:var(--bg);border-radius:6px;font-weight:600}',
    '.mp .mp-avisos{margin:.4rem 0;padding:.45rem .7rem;border-left:4px solid var(--warn);background:var(--warn-soft);border-radius:6px;font-size:.9rem}',
    '.mp .mp-prac{margin:.6rem 0 .3rem;padding:.6rem .75rem;border-radius:8px;border:1px dashed var(--accent);background:var(--bg)}',
    '.mp .mp-prac .t{margin:0 0 .4rem;font-weight:650;font-size:.92rem}',
    '.mp .mp-campos{display:flex;flex-wrap:wrap;gap:.5rem .9rem}',
    '.mp .mp-chips{display:flex;flex-wrap:wrap;gap:.3rem;margin:.2rem 0}',
    '.mp .mp-chip{appearance:none;border:1px solid var(--line);background:var(--bg);color:var(--ink);border-radius:999px;padding:.12rem .55rem;font:inherit;font-size:.82rem;font-family:ui-monospace,Menlo,Consolas,monospace;cursor:pointer}',
    '.mp .mp-chip[aria-pressed=true]{background:var(--accent);border-color:var(--accent);color:var(--on-accent)}',
    '.mp .mp-chip.ok{box-shadow:0 0 0 2px var(--ok)}',
    '.mp .mp-chip.bad{box-shadow:0 0 0 2px var(--warn)}',
    '.mp .mp-msg{margin:.4rem 0 0;font-size:.9rem}',
    '.mp .mp-msg.ok{color:var(--ok)}',
    '.mp .mp-msg.err{color:var(--warn)}',
    '.mp .mp-nav{display:flex;flex-wrap:wrap;gap:.5rem;margin:.7rem 0 0;align-items:center}',
    '.mp .mp-nav .sp{flex:1}',
    '.mp .mp-contador{font-size:.85rem;color:var(--muted)}',
    '.mp .mp-diag{border:1px solid var(--line);border-radius:10px;background:#fff;overflow:auto}',
    '.mp .mp-diag.zoom{max-height:85vh}',
    '.mp .mp-diag.ajustado{overflow:hidden}',
    '.mp .mp-diag.ajustado svg{margin:0 auto;max-width:100%}',
    '.mp .mp-diag svg{display:block;height:auto;color:#111}',
    '.mp .mp-diag-barra{display:flex;gap:.4rem;margin:.3rem 0;align-items:center;flex-wrap:wrap}',
    '.mp{display:flex;flex-direction:column}',
    '.mp .mp-izq{display:contents}',
    '.mp .mp-prog{order:1}.mp .mp-barra{order:2}.mp .mp-paso{order:3}.mp .mp-diag-wrap{order:4}.mp .mp-tabla{order:5}',
    '.mp.full{position:fixed;inset:0;z-index:100;background:var(--bg);display:grid;grid-template-columns:minmax(320px,36%) 1fr;gap:.7rem;padding:.7rem;margin:0;overflow:hidden}',
    '.mp.full .mp-izq{display:block;overflow:auto;padding-right:.2rem}',
    '.mp.full .mp-diag-wrap{display:flex;flex-direction:column;min-height:0}',
    '.mp.full .mp-diag{flex:1;max-height:none;min-height:0}',
    '@media (max-width:760px){.mp.full{grid-template-columns:1fr;grid-template-rows:minmax(0,45%) 1fr}}',
    '.mp table.mp-t{width:100%;border-collapse:collapse;font-size:.88rem}',
    '.mp table.mp-t th,.mp table.mp-t td{border:1px solid var(--line);padding:.2rem .45rem;text-align:center}',
    '.mp table.mp-t td:first-child{text-align:left;font-weight:700}',
    '.mp .mp-leyenda{font-size:.84rem;color:var(--muted);margin:.3rem 0 0}',
    '.mp .mp-leyenda .sw{display:inline-block;width:.9rem;height:.9rem;border-radius:3px;vertical-align:-2px;margin:0 .25rem 0 .6rem;border:1px solid}',
    '@media print{.mp .mp-prog,.mp .mp-nav,.mp .mp-etapas{display:none}}'
  ].join('\n');
  function inyectarCss() {
    if (document.getElementById('mp-css')) return;
    var s = document.createElement('style'); s.id = 'mp-css'; s.textContent = CSS; document.head.appendChild(s);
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
  function v(x) { return M.esX(x) ? '<span class="mp-x">' + esc(x || XXXX) + '</span>' : '<span class="mp-v">' + esc(x) + '</span>'; }
  function lin(c) { return '<span class="mp-v">' + esc(M.nombreLinea(c)) + '</span>'; }

  /* ----------------------------------------------------------- geometría del PNG (887 x 1312) */
  var W_IMG = 887, H_IMG = 1312;
  var REGPOS = {      // x de las mitades Ck=0 y Ck=1, y superior; cada mitad mide 40 x 56
    A: { x: [71, 111], y: 708 }, B: { x: [190, 230], y: 707 }, IP: { x: [480, 520], y: 707 }, RDI: { x: [628, 668], y: 706 },
    RE: { x: [275, 317], y: 558 }, RL: { x: [521, 563], y: 436 }, RIop: { x: [639, 679], y: 295 }, RIdat: { x: [721, 762], y: 295 }
  };
  var ROM_FILAS = [[12, 25], [33, 46], [53, 65], [74, 86], [92, 105], [111, 124], [132, 145], [156, 168], [176, 188], [194, 207],
                   [212, 225], [234, 246], [255, 267], [272, 285], [292, 305], [310, 323], [331, 344]];
  var ETIQ_DIR = [15, 34.5, 53.5, 73.5, 93.5, 113.5, 132.5, 154, 173.5, 193.5, 213.5, 233.5, 254, 274, 294, 312.5];   // «0000»…«1111» del decodificador
  var BARRA_Y = 369;
  function bitX(k) { return 223.5 + 10.55 * k; }
  var TRI = { HAX: [85, 800], HAY: [135, 800], HBX: [205, 800], HBY: [255, 800], H0X: [295, 800], H0Y: [345, 800], HIP: [496, 800],
              HRIY: [743, 792], HRIX: [743, 813], HX2: [630, 843], HX1: [630, 860], HY2: [633, 908], HY1: [633, 927] };
  var MEM_X = 791, MEM_Y0 = 950;
  function memY(i) { return MEM_Y0 + 20 * i; }

  var SIGNIF = {
    sub: 'la UAL resta (X − Y); en 0 suma', HIP: 'el IP pasa al bus Y', CIP: 'el IP copiará el dato cuando entre el clock',
    CRDI: 'el RDI copiará el dato', H0X: '0000 pasa al bus X', H0Y: '0000 pasa al bus Y', CRI: 'el RI copiará lo que hay en RDA',
    HRIX: 'el dato asociado del RI pasa al bus X', HRIY: 'el dato asociado del RI pasa al bus Y',
    HX1: 'el dato que entrega la memoria (RDA) pasa al bus X', HY1: 'el dato que entrega la memoria (RDA) pasa al bus Y',
    CA: 'A copiará el dato', HAX: 'A pasa al bus X', HAY: 'A pasa al bus Y', CRE: 'el RE copiará los flags', CB: 'B copiará el dato',
    HBX: 'B pasa al bus X', HBY: 'B pasa al bus Y', AM: 'se direcciona una sola posición de memoria (en 0 serían dos)',
    LE: 'la memoria escribe en la segunda mitad del ciclo (Ck=1)', HX2: 'el bus X pasa al bus de datos (para escribir en memoria)',
    HY2: 'el bus Y pasa al bus de datos (para escribir en memoria)', M: 'el IP copia lo que viene por el bus W (en 0 copia IP+2)',
    E: 'el RL copia el código de operación del RI (en 0 copia el «RL siguiente» de la ROM)'
  };
  var NOM_REG = { A: 'A', B: 'B', IP: 'IP', RDI: 'RDI', RE: 'RE', RIop: 'RI (cód. op.)', RIdat: 'RI (dato)', RL: 'RL' };
  var ORDEN_REG = ['A', 'B', 'IP', 'RDI', 'RE', 'RIop', 'RIdat', 'RL'];

  /* ----------------------------------------------------------- pasos de una hoja */
  function listaNombres(arr) { return arr.map(lin).join(', '); }
  function regsConC(hj, valor) { return M.REGS.filter(function (k) { return hj.reg[k].C === valor; }); }
  function nombreRegs(ks) {
    var out = [], haveRI = false;
    ks.forEach(function (k) { if (k === 'RIop' || k === 'RIdat') { if (!haveRI) { out.push('RI'); haveRI = true; } } else out.push(k); });
    return out;
  }
  function pasos(hj) {
    var P = [], primera = hj.primera, L = hj.L, act = M.activas(L);
    function add(id, etapa, titulo, texto, claves, obj) { P.push({ id: id, etapa: etapa, titulo: titulo, texto: texto, claves: claves, objetivos: obj || [] }); }
    var todosS0 = M.REGS.map(function (k) { return k + '.S0'; });

    /* ---- etapa 1: el clock todavía no funciona ---- */
    var rot = 'Hoja ' + hj.n + ': <b>' + esc(hj.detalle) + '</b>' + (hj.instrTexto ? ' de la instrucción <span class="mp-v">' + esc(hj.instrTexto) + '</span>' : '') + '.';
    if (hj.fase === 'pedido' && !hj.instrTexto) rot += ' <b>Ojo:</b> en la dirección a la que apunta el IP (' + v(hj.reg.IP.S0) + ') no hay una instrucción cargada: el programa ya terminó y desde acá el procesador ejecuta lo que encuentre.';
    add('rotulo', 1, 'Poné un rótulo a la hoja', '<p>' + rot + ' Cada hoja representa un ciclo de clock; la fase de pedido ocupa dos ciclos y la fase de ejecución uno o dos, según la instrucción.</p>', ['rotulo']);
    add('mem', 1, 'Programa y datos en la memoria',
        '<p>Sin el programa cargado en la memoria no hay nada que ejecutar. ' + (primera ? 'Se transcriben las 16 posiciones (a la derecha del dibujo).' : 'La memoria no se borra entre un ciclo y otro: se transcribe igual que en la hoja anterior.') + ' Solo cambia cuando una instrucción escribe en ella.</p>', ['mem']);
    if (primera) {
      add('ip', 1, 'El IP apunta a la primera instrucción',
          '<p>El IP tiene que apuntar a la dirección de la primera instrucción: ' + v(hj.reg.IP.S0) + '. Se anota <b>antes de que arranque el clock</b>, así que va en la mitad <b>Ck=0</b>, y en el <b>esclavo</b> (parte de abajo), que es donde un registro guarda su contenido: lo que hay a su salida. Lo de Ck=1 será consecuencia de lo que pase en Ck=0.</p>',
          ['IP.S0'], [{ id: 'IP.S0', etiqueta: 'IP (esclavo, Ck=0)', esperado: hj.reg.IP.S0 }]);
      add('rl0', 1, 'El RL arranca en 0000',
          '<p>El modelo siempre arranca con el microcódigo <span class="mp-v">0000</span> (primer ciclo de la fase de pedido), no con la dirección del programa. Se anota 0000 en el maestro y en el esclavo del RL, mitad Ck=0. (No está dibujado el circuito de arranque: se supone que un pulsador fuerza 0000 y recién después deja entrar el clock.)</p>',
          ['RL.M0', 'RL.S0'], [{ id: 'RL.S0', etiqueta: 'RL', esperado: hj.RL0 }]);
      var otros = ['A', 'B', 'RDI', 'RE', 'RIop', 'RIdat'];
      var sinDato = otros.filter(function (k) { return M.esX(hj.reg[k].S0); });
      var conDato = otros.filter(function (k) { return !M.esX(hj.reg[k].S0); });
      var tOtros = '';
      if (conDato.length) tOtros += '<p>En este ejercicio ya traen un valor: ' + conDato.map(function (k) { return '<b>' + NOM_REG[k] + '</b> = ' + v(hj.reg[k].S0); }).join(', ') +
        '. Se anota en el <b>esclavo</b> de la mitad Ck=0, porque es lo que el registro tiene guardado (lo que está a su salida) antes de que arranque el clock.</p>';
      if (sinDato.length) tOtros += '<p>' + (conDato.length ? 'En el resto' : 'Al encender') + ' no se sabe qué hay: algo hay, pero no se sabe qué. Se anota <span class="mp-x">XXXX</span> en el esclavo de ' +
        nombreRegs(sinDato).map(function (x) { return '<b>' + x + '</b>'; }).join(', ') + '. Los XXXX se propagan: todo resultado que dependa de ellos también es XXXX.</p>';
      tOtros += '<p>R0 vale siempre 0000.</p>';
      add('otros', 1, conDato.length ? 'Los demás registros' : 'Los demás registros: XXXX', tOtros,
          ['A.S0', 'B.S0', 'RDI.S0', 'RE.S0', 'RIop.S0', 'RIdat.S0'],
          conDato.map(function (k) { return { id: k + '.S0', etiqueta: NOM_REG[k] + ' (esclavo, Ck=0)', esperado: hj.reg[k].S0 }; }));
    } else {
      add('esclavos', 1, 'Los esclavos conservan el último valor',
          '<p>Todos los registros (salvo el RL) inician el ciclo con sus esclavos reteniendo lo último que tenían al terminar la hoja anterior (esclavos de la mitad Ck=1). Se copian a los esclavos de Ck=0: es el mismo registro, un instante después.</p>' +
          '<p>Ahora: A = ' + v(hj.reg.A.S0) + ', B = ' + v(hj.reg.B.S0) + ', IP = ' + v(hj.reg.IP.S0) + ', RDI = ' + v(hj.reg.RDI.S0) + ', RE = ' + v(hj.reg.RE.S0) + ', RI = ' + v(hj.reg.RIop.S0) + ' ' + v(hj.reg.RIdat.S0) + '.</p>',
          ['A.S0', 'B.S0', 'IP.S0', 'RDI.S0', 'RE.S0', 'RIop.S0', 'RIdat.S0'],
          M.REGS.map(function (k) { return { id: k + '.S0', etiqueta: NOM_REG[k] + ' (esclavo, Ck=0)', esperado: hj.reg[k].S0 }; }));
      add('rl0', 1, 'El RL cambia solo',
          '<p>El RL es el único registro que recibe el clock siempre. Al pasar de Ck=1 a Ck=0, su maestro retiene lo que copió y su esclavo copia ese valor: el RL de esta hoja es el que se calculó al final de la anterior, ' + v(hj.RL0) + '.</p>',
          ['RL.M0', 'RL.S0'], [{ id: 'RL.S0', etiqueta: 'RL', esperado: hj.RL0 }]);
    }

    /* ---- etapa 2: Ck=0 ---- */
    var fila = hj.fila, extra = '';
    if (hj.RL0 === '1111') extra = ' Para <span class="mp-v">1111</span> hay dos posiciones: se elige con el flag Z del RE (Z = ' + esc(hj.reg.RE.S0.charAt(1)) + ' → ' + (fila === 16 ? 'Z = 0, el resultado no fue cero, <b>salta</b>' : 'Z = 1, el resultado fue cero, <b>no salta</b>') + ').';
    add('rom', 2, 'La salida del RL activa la ROM de control',
        '<p>El RL (' + v(hj.RL0) + ') entra al decodificador de la ROM de control y direcciona la posición <span class="mp-v">' + hj.RL0 + '</span>; su contenido aparece en las líneas.' + extra + '</p>', ['rom']);
    add('barra', 2, 'Se activa el microcódigo',
        '<p>Se copia el contenido de esa posición en la barra que está debajo de la ROM: cada bit queda bajo su línea de control (24 bits). Los 4 de la derecha son el «RL siguiente».' +
        (L.E ? ' En esta posición <b>E vale 1</b>: lo que irá al RL no sale de la ROM sino del código de operación del RI, por eso esos 4 bits no importan (XXXX).' : '') + '</p>' +
        '<p class="mp-v" style="font-size:.95rem">' + esc(hj.palabra.replace(/(.{4})/g, '$1 ').trim()) + (hj.sig ? '  |  ' + hj.sig : '  |  XXXX') + '</p>', ['barra']);
    var lis = act.map(function (c) { return '<li>' + lin(c) + ': ' + esc(SIGNIF[c]) + '</li>'; }).join('');
    add('lineas', 2, 'Marcá dónde valen 1 las líneas',
        '<p>Se marca dónde llega cada línea que vale 1 (las demás valen 0):</p><ul>' + (lis || '<li>Ninguna.</li>') + '</ul>', ['lineas'],
        [{ id: 'lineas', tipo: 'lineas', etiqueta: 'Líneas que valen 1', esperado: act }]);
    if (!primera) {
      var m = hj.rdaMotivo, t;
      if (m === 'ok') t = 'En el Ck=1 anterior el RDI (' + v(hj.dir0) + ') dejó direccionada la posición de memoria con el acceso de ' + (hj.am ? 'una posición' : 'dos posiciones') + '. Como AM no cambió, la memoria ya está entregando el dato: se anota en RDA. ' +
          (hj.am ? 'Con una sola posición se completa solo la mitad derecha (parte baja del bus); la izquierda queda XXXX porque no está determinada.' : 'Con dos posiciones, la primera (dirección a) va a la mitad derecha de RDA y la segunda (a+1) a la izquierda.');
      else if (m === 'cambioAM') t = 'En el ciclo anterior AM valía ' + hj.prevAM + ' y ahora vale ' + hj.am + ': al cambiar la forma de acceder a la memoria hay un transitorio y no se sabe qué entrega todavía. RDA queda en XXXX.';
      else t = 'El RDI todavía no tiene una dirección determinada, así que no se sabe qué entrega la memoria: RDA = XXXX.';
      add('rda', 2, 'Revisá si la memoria venía direccionada', '<p>' + t + '</p><p>RDA: izquierda ' + v(hj.rda.hi) + ', derecha ' + v(hj.rda.lo) + '.</p>', ['rda', 'mem.dir0'],
          [{ id: 'rda.hi', etiqueta: 'RDA izquierda', esperado: hj.rda.hi }, { id: 'rda.lo', etiqueta: 'RDA derecha', esperado: hj.rda.lo }]);
    } else {
      /* en la primera hoja RDA no está determinado */
    }
    var ht = (hj.fx.length || hj.fy.length) ? '<p>Primero las H: a la UAL llegan <b>X = ' + v(hj.X) + '</b>' + (hj.fx.length ? ' (por ' + listaNombres(hj.fx) + ')' : ' (ninguna H hacia X)') + ' e <b>Y = ' + v(hj.Y) + '</b>' + (hj.fy.length ? ' (por ' + listaNombres(hj.fy) + ')' : ' (ninguna H hacia Y)') + '.</p>' :
      '<p>No hay ninguna línea H en 1: no se sabe qué entra a la UAL (<span class="mp-x">XXXX</span> en X y en Y), y por lo tanto tampoco qué sale ni cuáles son los flags.</p>';
    var uaT = M.esX(hj.W) ? '' : '<p>' + lin('sub') + ' = ' + hj.sub + ': la UAL ' + (hj.sub ? 'resta' : 'suma') + '. W = ' + v(hj.X) + (hj.sub ? ' − ' : ' + ') + v(hj.Y) + ' = <b>' + v(hj.W) + '</b>. Flags S Z V C = ' + v(hj.flags) + ' (signo, cero, overflow, carry).</p>';
    var desb = '';
    if (!M.esX(hj.W) && !M.esX(hj.X) && !M.esX(hj.Y)) {
      var nx = parseInt(hj.X, 2), ny = parseInt(hj.Y, 2);
      if (!hj.sub && nx + ny > 15) desb += '<p>La suma da más de 4 bits: el 1 que se lleva no entra en el registro (queda en el flag C) y W se queda con los 4 bits de la derecha.</p>';
      if (hj.sub && nx < ny) desb += '<p>Como X es menor que Y, la resta «pide prestado» y el resultado en 4 bits da la vuelta.</p>';
    }
    if (!hj.L.M && !M.esX(hj.reg.IP.S0) && parseInt(hj.reg.IP.S0, 2) + 2 > 15) desb += '<p>IP + 2 = ' + v(hj.reg.IP.S0) + ' + 0010 pasa de 4 bits: el sumador se queda con los 4 bits de la derecha y da ' + v(hj.suma2) + ' (vuelve al principio de la memoria).</p>';
    var cT = desb + '<p>Después las C: todavía no copian nada, solo dicen quiénes lo harán cuando entre el clock (con Ck=1). El IP tiene su multiplexor: <b>M = ' + L.M + '</b> → ' + (L.M ? 'copia lo que viene por el bus W' : 'copia IP+2 = ' + v(hj.suma2)) + '. El RL: <b>E = ' + L.E + '</b> → ' + (L.E ? 'copiará el código de operación del RI' : 'copiará el «RL siguiente» de la ROM (' + v(hj.sig) + ')') + '.</p>' +
      '<p>Memoria: <b>AM = ' + hj.am + '</b> (' + (hj.am ? 'una posición' : 'dos posiciones') + '), L/E (en la memoria) = 1: durante Ck=0 siempre está en modo lectura.</p>';
    add('mov', 2, 'Movimientos de información', ht + uaT + cT, ['tab', 'sumador', 'muxM', 'muxE', 'memctl'],
        [{ id: 'X', etiqueta: 'X', esperado: hj.X }, { id: 'Y', etiqueta: 'Y', esperado: hj.Y }, { id: 'W', etiqueta: 'W (salida de la UAL)', esperado: hj.W },
         { id: 'flags', etiqueta: 'Flags S Z V C', esperado: hj.flags }, { id: 'suma2', etiqueta: 'IP + 2', esperado: hj.suma2 }]);
    add('maestros', 2, 'Maestros de todos los registros (Ck=0)',
        '<p>Con Ck=0 los <b>maestros copian lo que tienen en su entrada</b> (aunque su línea C valga 0) y los esclavos retienen. A, B y RDI copian W = ' + v(hj.W) + '; el RE copia los flags ' + v(hj.flags) + '; el IP copia ' + v(hj.reg.IP.M0) + '; el RI copia RDA (' + v(hj.reg.RIop.M0) + ' y ' + v(hj.reg.RIdat.M0) + '). El maestro del RL ya retenía ' + v(hj.RL0) + '.</p>' +
        '<p>Terminó la mitad Ck=0: <b>todos</b> los registros tienen maestro y esclavo.</p>',
        ['A.M0', 'B.M0', 'IP.M0', 'RDI.M0', 'RE.M0', 'RIop.M0', 'RIdat.M0'],
        M.REGS.map(function (k) { return { id: k + '.M0', etiqueta: NOM_REG[k] + ' (maestro, Ck=0)', esperado: hj.reg[k].M0 }; }));

    /* ---- etapa 3: Ck=1 ---- */
    add('rl1', 3, 'Primero, ¿qué cambia en el RL?',
        '<p>El RL siempre recibe el clock, invertido: con Ck=1 su <b>maestro copia</b> y su esclavo retiene. Como E = ' + L.E + ', el maestro copia ' + (L.E ? 'el código de operación del RI, que se actualizó en ese mismo instante: ' : 'el «RL siguiente» de la ROM: ') + v(hj.sigRL) + '. El esclavo sigue reteniendo ' + v(hj.RL0) + '.</p>',
        ['RL.M1', 'RL.S1'], [{ id: 'RL.M1', etiqueta: 'RL maestro (Ck=1)', esperado: hj.sigRL }]);
    add('mantienen', 3, 'Las líneas de control se mantienen',
        '<p>El esclavo del RL sigue valiendo ' + v(hj.RL0) + ', así que sigue direccionada la misma posición de la ROM: <b>las líneas siguen igual</b>, a la UAL llega la misma información y sale la misma. Por eso los valores X, Y, W y los flags no se anotan de nuevo.</p>', ['mant']);
    var c0 = regsConC(hj, 0), c1 = regsConC(hj, 1);
    add('sincambio', 3, 'Registros con la línea C en 0: sin cambio',
        '<p>' + (c0.length ? 'Los registros ' + nombreRegs(c0).map(function (x) { return '<span class="mp-v">' + x + '</span>'; }).join(', ') + ' tienen su línea de control en 0: al clock lo bloquea la AND, así que <b>no cambian</b>. El maestro sigue copiando y el esclavo sigue reteniendo: se repiten los valores de Ck=0.' : 'Todos los registros tienen su línea C en 1.') + '</p>',
        c0.reduce(function (a, k) { return a.concat([k + '.M1', k + '.S1']); }, []));
    var consec = [];
    if (c1.indexOf('RDI') >= 0) consec.push('El <b>RDI</b> pasa a valer ' + v(hj.reg.RDI.S1) + ': sale por el bus de direcciones y <b>direcciona la memoria</b> (' + (hj.am ? 'una posición' : 'dos posiciones') + ', en modo lectura). El dato recién aparecerá en RDA en el Ck=0 de la hoja siguiente.');
    if (c1.indexOf('IP') >= 0) consec.push('El <b>IP</b> pasa a valer ' + v(hj.reg.IP.S1) + '.');
    if (c1.indexOf('RIop') >= 0) consec.push('El <b>RI</b> pasa a valer ' + v(hj.reg.RIop.S1) + ' ' + v(hj.reg.RIdat.S1) + ': ahora esa es la instrucción actual' + (hj.fase === 'pedido' ? '; en el mismo instante el IP queda apuntando a la próxima.' : '.'));
    if (c1.indexOf('RE') >= 0) consec.push('El <b>RE</b> pasa a guardar los flags ' + v(hj.reg.RE.S1) + '.');
    if (c1.indexOf('A') >= 0) consec.push('<b>A</b> pasa a valer ' + v(hj.reg.A.S1) + '.');
    if (c1.indexOf('B') >= 0) consec.push('<b>B</b> pasa a valer ' + v(hj.reg.B.S1) + '.');
    if (hj.escritura) consec.push('Como <b>L/E</b> está en 1, en la segunda mitad del ciclo la memoria pasa a modo escritura y <b>guarda ' + v(hj.escritura.dato) + ' en la posición ' + v(hj.escritura.dir) + '</b> (el dato llega por el bus de datos).');
    add('cambios', 3, 'Registros con la línea C en 1: cambian',
        '<p>' + (c1.length ? 'En ' + nombreRegs(c1).map(function (x) { return '<span class="mp-v">' + x + '</span>'; }).join(', ') + ' el clock entra completo: con Ck=1 el <b>maestro pasa a retener</b> lo que copió y el <b>esclavo copia al maestro</b>. Registrá el cambio <b>y sus consecuencias</b>:' : 'Ningún registro (salvo el RL) tiene su línea C en 1: no hay cambios de esta clase.') + '</p>' +
        (consec.length ? '<ul><li>' + consec.join('</li><li>') + '</li></ul>' : '') +
        '<p>Con esto termina la hoja: todos los registros están completos para Ck=0 y para Ck=1. La hoja siguiente arranca copiando los esclavos de Ck=1.</p>',
        c1.reduce(function (a, k) { return a.concat([k + '.M1', k + '.S1']); }, []).concat(['mem.dir1', 'escritura', 'memctl1']),
        c1.map(function (k) { return { id: k + '.S1', etiqueta: NOM_REG[k] + ' (esclavo, Ck=1)', esperado: hj.reg[k].S1 }; }));
    return P;
  }

  /* ----------------------------------------------------------- dibujo del PNG con valores */
  var COL = { tinta: '#0b3d91', nuevo: '#fff1a8', activa: '#e8590c', dir0: '#1971c2', dir1: '#e8590c', gris: '#8a8f98' };
  function ajustar(txt, n) {
    var w = txt.split(' '), l = [], cur = '';
    w.forEach(function (p) { if ((cur + ' ' + p).trim().length > n) { l.push(cur.trim()); cur = p; } else cur += ' ' + p; });
    if (cur.trim()) l.push(cur.trim());
    return l;
  }

  function dibujar(hj, pasoIdx, pasosL, modo, validado) {
    var reveal = {};
    pasosL.forEach(function (p, i) { p.claves.forEach(function (k) { if (reveal[k] === undefined) reveal[k] = i; }); });
    function vis(k) {
      var r = reveal[k];
      if (r === undefined) return false;
      if (r < pasoIdx) return true;
      if (r === pasoIdx) return modo === 'resuelto' || validado;
      return false;
    }
    function nuevo(k) { return reveal[k] === pasoIdx && vis(k); }
    var o = [];
    o.push('<image href="' + window.__MODELO_PNG + '" x="0" y="0" width="' + W_IMG + '" height="' + H_IMG + '"/>');

    function valor(x, y, t, k, tam, anchor) {
      var xx = '', fill = M.esX(t) ? COL.gris : COL.tinta;
      var wd = (t ? t.length : 4) * (tam || 12) * 0.62 + 4;
      if (nuevo(k)) xx = '<rect x="' + (x - (anchor === 'start' ? 2 : wd / 2)) + '" y="' + (y - (tam || 12) * 0.85) + '" width="' + wd + '" height="' + ((tam || 12) * 1.25) + '" rx="3" fill="' + COL.nuevo + '"/>';
      return xx + '<text x="' + x + '" y="' + y + '" text-anchor="' + (anchor || 'middle') + '" font-size="' + (tam || 12) + '" font-weight="700" fill="' + fill + '" font-family="ui-monospace,Menlo,Consolas,monospace">' + esc(t) + '</text>';
    }

    /* marcos de los registros cuya línea C vale 1 */
    if (vis('lineas')) {
      M.REGS.forEach(function (k) {
        if (!hj.reg[k].C) return;
        var p = REGPOS[k];
        o.push('<rect x="' + (p.x[0] - 2) + '" y="' + (p.y - 2) + '" width="' + (p.x[1] + 40 - p.x[0] + 4) + '" height="60" rx="3" fill="none" stroke="' + COL.activa + '" stroke-width="3"/>');
      });
    }
    /* valores de los registros */
    ORDEN_REG.forEach(function (k) {
      var p = REGPOS[k], r = hj.reg[k];
      [['M0', 0, 16], ['S0', 0, 45], ['M1', 1, 16], ['S1', 1, 45]].forEach(function (q) {
        var key = k + '.' + q[0];
        if (!vis(key)) return;
        o.push(valor(p.x[q[1]] + 20, p.y + q[2] + 4, r[q[0]], key, 12));
      });
    });

    /* ROM: fila activa, dirección en el decodificador */
    if (vis('rom')) {
      var fb = ROM_FILAS[hj.fila];
      o.push('<rect x="218" y="' + (fb[0] - 2) + '" width="344" height="' + (fb[1] - fb[0] + 5) + '" fill="rgba(255,196,0,.28)" stroke="' + COL.activa + '" stroke-width="1.6"/>');
      var ei = Math.min(parseInt(hj.RL0, 2), 15), ey = ETIQ_DIR[ei];
      o.push('<rect x="151" y="' + (ey - 8) + '" width="36" height="16" rx="3" fill="none" stroke="' + COL.activa + '" stroke-width="2"/>');
    }
    /* barra de microcódigo */
    if (vis('barra')) {
      var bits = hj.palabra, fondo = nuevo('barra') ? '<rect x="217" y="360" width="344" height="18" fill="' + COL.nuevo + '"/>' : '';
      o.push(fondo);
      for (var b = 0; b < 24; b++) o.push('<text x="' + bitX(b) + '" y="' + (BARRA_Y + 4) + '" text-anchor="middle" font-size="12" font-weight="700" fill="' + (bits.charAt(b) === '1' ? COL.activa : COL.tinta) + '" font-family="ui-monospace,Menlo,Consolas,monospace">' + bits.charAt(b) + '</text>');
      o.push('<text x="539" y="' + (BARRA_Y + 4) + '" text-anchor="middle" font-size="12" font-weight="700" fill="' + (hj.sig ? COL.tinta : COL.gris) + '" font-family="ui-monospace,Menlo,Consolas,monospace">' + (hj.sig || XXXX) + '</text>');
    }
    /* líneas activas */
    if (vis('lineas')) {
      M.CAMPOS.forEach(function (c, k) {
        if (!hj.L[c]) return;
        var x = bitX(k), par = k % 2 === 0, tip = par ? 404 : 452;
        if (c === 'E') {
          o.push('<path d="M' + x + ',379 V398 H500" fill="none" stroke="' + COL.activa + '" stroke-width="2.6" opacity=".85"/>');
          return;
        }
        if (c === 'LE') { o.push('<path d="M' + x + ',379 V466" fill="none" stroke="' + COL.activa + '" stroke-width="2.6" opacity=".85"/><rect x="423" y="490" width="38" height="17" rx="3" fill="none" stroke="' + COL.activa + '" stroke-width="2"/>'); return; }
        o.push('<path d="M' + x + ',379 V' + tip + '" fill="none" stroke="' + COL.activa + '" stroke-width="2.6" opacity=".85"/>');
        o.push('<rect x="' + (x - 6.5) + '" y="' + (par ? 407 : 455) + '" width="13" height="' + (c.length > 3 ? 40 : 34) + '" rx="3" fill="rgba(232,89,12,.18)" stroke="' + COL.activa + '" stroke-width="1.4"/>');
      });
      Object.keys(TRI).forEach(function (c) {
        if (!hj.L[c]) return;
        o.push('<circle cx="' + TRI[c][0] + '" cy="' + TRI[c][1] + '" r="10" fill="rgba(232,89,12,.15)" stroke="' + COL.activa + '" stroke-width="2.4"/>');
      });
    }
    /* multiplexores */
    function aro(x, y, w) { return '<rect x="' + (x - w / 2) + '" y="' + (y - 9) + '" width="' + w + '" height="16" rx="3" fill="none" stroke="' + COL.activa + '" stroke-width="2.2"/>'; }
    if (vis('muxE')) o.push(aro(hj.L.E ? 586 : 541, 404, 28));
    if (vis('muxM')) o.push(aro(hj.L.M ? 505 : 538, 671, 28));
    /* UAL: valores que llegan a X y a Y y resultado a la salida (como lo anota el profesor) */
    if (vis('tab')) {
      o.push('<rect x="73" y="583" width="31" height="13" rx="2" fill="#fff"/><rect x="119" y="583" width="31" height="13" rx="2" fill="#fff"/>');
      o.push(valor(88.5, 593, hj.X, 'tab', 11), valor(134.5, 593, hj.Y, 'tab', 11));
      var cuenta = M.esX(hj.W) ? hj.W : hj.X + (hj.sub ? ' − ' : ' + ') + hj.Y + ' = ' + hj.W;
      o.push('<rect x="154" y="622" width="' + (cuenta.length * 6.9 + 6) + '" height="15" rx="3" fill="#fff"/>');
      o.push(valor(157, 633, cuenta, 'tab', 11, 'start'));
    }
    if (vis('sumador')) o.push('<rect x="505" y="824" width="62" height="15" rx="3" fill="#fff"/>', valor(510, 835, '+2 = ' + hj.suma2, 'sumador', 11, 'start'));

    /* memoria */
    if (vis('mem')) {
      var esc1 = vis('escritura') && hj.escritura ? parseInt(hj.escritura.dir, 2) : -1;
      for (var i = 0; i < 16; i++) {
        var t = i === esc1 ? hj.mem1[i] : hj.mem0[i];
        if (M.esX(t) && t === XXXX) continue;
        o.push(valor(MEM_X, memY(i) + 4, t, i === esc1 ? 'escritura' : 'mem', 12));
      }
    }
    function marcarMem(dir, cuantas, color) {
      if (M.esX(dir)) return;
      var a = parseInt(dir, 2);
      for (var j = 0; j < cuantas; j++) {
        var rr = (a + j) & 15;
        o.push('<rect x="698" y="' + (memY(rr) - 9) + '" width="120" height="19" fill="none" stroke="' + color + '" stroke-width="2.6" rx="2"/>');
      }
    }
    if (vis('mem.dir0') && hj.rdaMotivo !== 'inicio') marcarMem(hj.dir0, hj.prevAM === 0 ? 2 : 1, COL.dir0);
    if (vis('mem.dir1')) marcarMem(hj.dir1, hj.am === 0 ? 2 : 1, COL.dir1);
    /* RDA */
    if (vis('rda')) {
      o.push(valor(744, 903, hj.rda.hi, 'rda', 12), valor(792, 903, hj.rda.lo, 'rda', 12));
    } else if (hj.primera && vis('tab')) {
      o.push(valor(744, 903, XXXX, 'tab', 12), valor(792, 903, XXXX, 'tab', 12));
    }
    /* AM, L/E y dirección en el bus */
    if (vis('memctl')) {
      o.push(valor(677, 1119, String(hj.am), 'memctl', 13), valor(677, 1143, hj.leMem0, 'memctl', 13));
      if (!M.esX(hj.dir0) && !hj.primera) o.push(valor(626, 1088, hj.dir0, 'memctl', 12));
    }
    if (vis('memctl1')) {
      o.push(valor(677, 1143, hj.leMem1, 'memctl1', 13));
      o.push(valor(626, 1088, hj.dir1, 'memctl1', 12));
    }
    /* tablero con el camino de datos */
    var filas = [];
    if (vis('tab')) { filas.push(['X (bus X)', hj.X, 'tab']); filas.push(['Y (bus Y)', hj.Y, 'tab']); filas.push([hj.sub ? 'W = X − Y (bus W)' : 'W = X + Y (bus W)', hj.W, 'tab']); filas.push(['Flags S Z V C', hj.flags, 'tab']); }
    if (vis('sumador')) filas.push(['IP + 2', hj.suma2, 'sumador']);
    if (vis('muxM')) filas.push(['M → el IP copia', hj.L.M ? 'W' : 'IP+2', 'muxM']);
    if (vis('muxE')) filas.push(['E → el RL copia', hj.L.E ? 'RI.cód.op.' : 'ROM', 'muxE']);
    if (vis('memctl')) filas.push(['AM · L/E', hj.am + ' · 1', 'memctl']);
    if (vis('rl1')) filas.push(['RL siguiente', hj.sigRL, 'rl1']);
    var TY = 930, rl = [];
    if (vis('rotulo')) {
      rl.push('Hoja ' + hj.n + ' · ' + hj.detalle.charAt(0).toUpperCase() + hj.detalle.slice(1));
      if (hj.instrTexto) rl.push('Instrucción: ' + hj.instrTexto);
    }
    var alto = 20 + rl.length * 20 + (filas.length ? 26 + filas.length * 26 : 0) + 10;
    if (rl.length || filas.length) {
      o.push('<rect x="14" y="' + TY + '" width="520" height="' + alto + '" rx="8" fill="#fff" stroke="#9aa3b5" stroke-width="1.5"/>');
      if (rl.length && reveal.rotulo === pasoIdx) o.push('<rect x="20" y="' + (TY + 6) + '" width="508" height="' + (rl.length * 20 + 4) + '" rx="4" fill="' + COL.nuevo + '"/>');
      rl.forEach(function (t, i) { o.push('<text x="28" y="' + (TY + 24 + i * 20) + '" font-size="' + (i === 0 ? 16 : 14) + '" font-weight="700" fill="' + COL.tinta + '" font-family="system-ui,sans-serif">' + esc(t) + '</text>'); });
    }
    var y0 = TY + 24 + rl.length * 20 + 12;
    if (filas.length) o.push('<text x="28" y="' + (y0 - 2) + '" font-size="13" font-weight="700" fill="#555" font-family="system-ui,sans-serif">Camino de datos de esta hoja</text>');
    filas.forEach(function (f, i) {
      var y = y0 + 22 + i * 26;
      o.push('<text x="30" y="' + y + '" font-size="14" fill="#555" font-family="system-ui,sans-serif">' + esc(f[0]) + '</text>');
      o.push(valor(300, y, f[1], f[2], 15, 'start'));
    });
    return '<svg viewBox="0 0 ' + W_IMG + ' ' + H_IMG + '" role="img" aria-label="Modelo de procesador con los valores de la hoja ' + hj.n + '" xmlns="http://www.w3.org/2000/svg">' + o.join('') + '</svg>';
  }

  /* ----------------------------------------------------------- interfaz */
  function crearSimulador(host) {
    inyectarCss();
    var cfg = null, hojas = [], cur = 0, paso = 0, modo = 'resuelto', zoom = 1, validadoPaso = {}, entradas = {}, lineasSel = {};
    var root = h('div', { class: 'mp' });
    var progBox = h('details', { class: 'mp-card mp-prog' });
    var izq = h('div', { class: 'mp-izq' });
    var barra = h('div', { class: 'mp-card mp-barra' });
    var pasoBox = h('div', { class: 'mp-card mp-paso' });
    var diagWrap = h('div', { class: 'mp-diag-wrap' });
    var tablaBox = h('details', { class: 'mp-card mp-tabla' });
    izq.appendChild(progBox); izq.appendChild(barra); izq.appendChild(pasoBox); izq.appendChild(tablaBox);
    root.appendChild(izq); root.appendChild(diagWrap);
    host.innerHTML = ''; host.appendChild(root);

    /* ------- editor de programa ------- */
    var memIn = [], regIn = {}, selEj, selInstr, opIn, dirIn, msgProg = h('p', { class: 'mp-msg' }), listado = h('div', { class: 'mp-listado' });
    function cargarCfg(c) {
      for (var i = 0; i < 16; i++) memIn[i].value = M.esX(c.mem[i]) ? '' : c.mem[i];
      regIn.IP.value = c.IP || '0000'; regIn.A.value = c.A || ''; regIn.B.value = c.B || ''; regIn.RE.value = c.RE || '';
      actualizarListado();
    }
    function norm(s) { s = (s || '').trim().toUpperCase(); return s === '' ? XXXX : s; }
    function okBits(s) { return /^[01]{4}$/.test(s) || s === XXXX; }
    function leerCfg() {
      var mem = [], bad = [], i;
      for (i = 0; i < 16; i++) { var t = norm(memIn[i].value); memIn[i].classList.toggle('bad', !okBits(t)); if (!okBits(t)) bad.push('memoria ' + ('0000' + i.toString(2)).slice(-4)); mem.push(t); }
      var c = { mem: mem };
      ['IP', 'A', 'B', 'RE'].forEach(function (k) {
        var t = norm(regIn[k].value); if (k === 'IP' && regIn[k].value.trim() === '') t = '0000';
        regIn[k].classList.toggle('bad', !okBits(t)); if (!okBits(t)) bad.push(k); c[k] = t;
      });
      c.bad = bad; return c;
    }
    function actualizarListado() {
      var c = leerCfg(), ip = M.esX(c.IP) ? 0 : parseInt(c.IP, 2), lineas = [], n = 0;
      while (n < 8) {
        var a = (ip + 2 * n) & 15, op = c.mem[a], d = c.mem[(a + 1) & 15];
        if (M.esX(op)) break;
        var t = M.desensamblar(op, d);
        lineas.push(('0000' + a.toString(2)).slice(-4) + ': ' + op + ' ' + (M.esX(d) ? '····' : d) + '  ' + (t ? '→ ' + t : '→ (código sin instrucción)'));
        n++;
      }
      listado.textContent = lineas.length ? 'Se lee desde IP = ' + c.IP + ':\n' + lineas.join('\n') : 'No hay instrucción en la dirección a la que apunta el IP.';
    }
    var opciones = [h('option', { value: '', text: '— elegir ejemplo —' }), h('option', { value: 'profe', text: 'Programa completo del profesor (6 instrucciones)' })];
    Object.keys(M.EJEMPLOS).forEach(function (k) { opciones.push(h('option', { value: k, text: 'Una instrucción: ' + M.EJEMPLOS[k].titulo })); });
    selEj = h('select', { onchange: function () {
      var k = selEj.value; if (!k) return;
      var c = k === 'profe' ? { mem: M.PROGRAMA_PROFE } : M.EJEMPLOS[k].cfg;
      cargarCfg({ mem: c.mem, IP: c.IP || '0000', A: c.A, B: c.B, RE: c.RE }); msgProg.textContent = ''; ejecutar();
    } }, opciones);
    var grid = h('div', { class: 'mp-mem' });
    for (var i = 0; i < 16; i++) (function (i) {
      var inp = h('input', { type: 'text', class: 'bits', maxlength: '4', placeholder: 'XXXX', 'aria-label': 'Memoria ' + ('0000' + i.toString(2)).slice(-4), oninput: actualizarListado });
      memIn.push(inp); grid.appendChild(h('label', null, [('0000' + i.toString(2)).slice(-4), inp]));
    })(i);
    ['IP', 'A', 'B', 'RE'].forEach(function (k) { regIn[k] = h('input', { type: 'text', class: 'bits', maxlength: '4', placeholder: k === 'IP' ? '0000' : 'XXXX', oninput: actualizarListado }); });
    var selOpc = [];
    M.INSTR.forEach(function (x) { selOpc.push(h('option', { value: x.op, text: x.nombre + '  (' + x.op + ')' })); });
    /* «Agregar instrucción»: lo que se pide depende del modo de direccionamiento de la instrucción elegida */
    var OPERANDO = {
      '0010': { et: 'dirección del dato', valor: 'valor del dato (en esa dirección)' },
      '0101': { et: 'dirección del dato', valor: 'valor del dato (en esa dirección)' },
      '0111': { et: 'dirección del dato', valor: 'valor del dato (en esa dirección)' },
      '1010': { et: 'dirección donde se guarda A' },
      '1001': { et: 'constante que se carga en B' },
      '1111': { et: 'desplazamiento (se suma al IP)' },
      '0100': { nota: 'Modo registro: opera con A y B (cargalos arriba); el dato asociado no se usa y se escribe 0000.' },
      '1110': { nota: 'Modo registro: opera con A y B (cargalos arriba); el dato asociado no se usa y se escribe 0000.' },
      '1100': { nota: 'Modo indexado: la dirección del dato está en B (cargala arriba); el dato asociado no se usa y se escribe 0000.' }
    };
    selInstr = h('select', { onchange: function () { ajustarAgregar(); } }, selOpc);
    opIn = h('input', { type: 'text', class: 'bits', maxlength: '4', placeholder: '0000' });
    var valIn = h('input', { type: 'text', class: 'bits', maxlength: '4', placeholder: 'XXXX' });
    dirIn = h('input', { type: 'text', class: 'bits', maxlength: '4', placeholder: '0000', value: '0000' });
    var etOp = h('span'), etVal = h('span'), labOp = h('label', { class: 'mp-l' }, [etOp, opIn]), labVal = h('label', { class: 'mp-l' }, [etVal, valIn]);
    var notaAg = h('p', { class: 'mp-leyenda' });
    function ajustarAgregar() {
      var c = OPERANDO[selInstr.value] || {};
      labOp.style.display = c.et ? '' : 'none'; etOp.textContent = c.et || '';
      labVal.style.display = c.valor ? '' : 'none'; etVal.textContent = c.valor || '';
      notaAg.textContent = (c.nota ? c.nota + ' ' : '') + 'La instrucción ocupa dos posiciones: el código de operación va en la dirección indicada y el dato asociado en la siguiente.' +
        (c.valor ? ' Si completás el valor del dato, también se escribe en la memoria.' : '');
    }
    var bEscribir = h('button', { class: 'mp-b', type: 'button', text: 'Escribir en memoria', onclick: function () {
      var c = OPERANDO[selInstr.value] || {};
      var d = (dirIn.value || '0000').trim(), o = c.et ? ((opIn.value || '').trim() || '0000') : '0000', vv = c.valor ? (valIn.value || '').trim() : '';
      if (!/^[01]{4}$/.test(d) || !/^[01]{4}$/.test(o) || (vv && !/^[01]{4}$/.test(vv))) { msgProg.className = 'mp-msg err'; msgProg.textContent = 'Cada campo debe tener 4 bits (0 y 1).'; return; }
      var a = parseInt(d, 2), b2 = (a + 1) & 15;
      if (vv && (parseInt(o, 2) === a || parseInt(o, 2) === b2)) { msgProg.className = 'mp-msg err'; msgProg.textContent = 'La dirección del dato coincide con la de la instrucción: elegí otra.'; return; }
      memIn[a].value = selInstr.value; memIn[b2].value = o;
      if (vv) memIn[parseInt(o, 2)].value = vv;
      msgProg.className = 'mp-msg ok'; msgProg.textContent = 'Escrito: ' + M.desensamblar(selInstr.value, o) + ' en ' + d + (vv ? ' y el dato ' + vv + ' en ' + o : '') + '.';
      actualizarListado();
    } });
    var bEjecutar = h('button', { class: 'mp-b prim', type: 'button', text: 'Ejecutar este programa desde el principio', onclick: function () { ejecutar(); progBox.open = false; } });
    progBox.appendChild(h('summary', { text: '1 · Programa, datos y estado inicial (editable)' }));
    var bVaciar = h('button', { class: 'mp-b', type: 'button', text: '🗑 Vaciar memoria', title: 'Deja las 16 posiciones en blanco (XXXX)', onclick: function () {
      for (var i = 0; i < 16; i++) { memIn[i].value = ''; memIn[i].classList.remove('bad'); }
      selEj.value = ''; msgProg.className = 'mp-msg'; msgProg.textContent = 'Memoria vacía: cargá el programa y tocá «Ejecutar este programa desde el principio».';
      actualizarListado();
    } });
    progBox.appendChild(h('div', { class: 'mp-fila' }, [h('label', { class: 'mp-l' }, ['Cargar:', selEj]), bVaciar]));
    progBox.appendChild(h('p', { class: 'mp-leyenda', text: 'Memoria (16 posiciones de 4 bits; en blanco = XXXX, no determinado). Cada instrucción ocupa dos posiciones: código de operación y dato asociado.' }));
    progBox.appendChild(grid);
    progBox.appendChild(h('div', { class: 'mp-fila' }, [
      h('label', { class: 'mp-l' }, ['IP', regIn.IP]), h('label', { class: 'mp-l' }, ['A', regIn.A]), h('label', { class: 'mp-l' }, ['B', regIn.B]),
      h('label', { class: 'mp-l' }, ['RE (S Z V C)', regIn.RE])
    ]));
    progBox.appendChild(h('div', { class: 'mp-fila' }, [h('label', { class: 'mp-l' }, ['Agregar instrucción:', selInstr]), h('label', { class: 'mp-l' }, ['en la dirección', dirIn]), labOp, labVal, bEscribir]));
    progBox.appendChild(notaAg);
    ajustarAgregar();
    progBox.appendChild(listado);
    progBox.appendChild(h('div', { class: 'mp-fila' }, [bEjecutar]));
    progBox.appendChild(msgProg);
    progBox.open = false;

    /* ------- barra de hojas y modo ------- */
    var selHoja = h('select', { 'aria-label': 'Hoja', onchange: function () { irHoja(+selHoja.value, 0); } });
    var bPrevH = h('button', { class: 'mp-b', type: 'button', text: '◀ Hoja anterior', onclick: function () { irHoja(cur - 1, 0); } });
    var bNextH = h('button', { class: 'mp-b', type: 'button', text: 'Hoja siguiente ▶', onclick: function () { irHoja(cur + 1, 0); } });
    var bInstr = h('button', { class: 'mp-b', type: 'button', text: 'Próxima instrucción ⏭', onclick: function () {
      for (var i = cur + 1; i < hojas.length; i++) if (hojas[i].fila === 0) { irHoja(i, 0); return; }
    } });
    var rResuelto = h('input', { type: 'radio', name: 'mp-modo-' + Math.random().toString(36).slice(2), checked: 'checked', onchange: function () { cambiarModo('resuelto'); } });
    var grpName = rResuelto.name;
    var rPractica = h('input', { type: 'radio', name: grpName, onchange: function () { cambiarModo('practica'); } });
    barra.appendChild(h('div', { class: 'mp-fila' }, [bPrevH, selHoja, bNextH, bInstr]));
    barra.appendChild(h('div', { class: 'mp-fila' }, [
      h('span', { class: 'mp-contador', text: 'Modo:' }),
      h('label', { class: 'mp-l' }, [rResuelto, 'Paso a paso resuelto']), h('label', { class: 'mp-l' }, [rPractica, 'Práctica (completás vos)'])
    ]));

    /* ------- diagrama ------- */
    var diag = h('div', { class: 'mp-diag' });
    var bZmas = h('button', { class: 'mp-b', type: 'button', text: '＋', 'aria-label': 'Acercar', onclick: function () { zoom = Math.min(3, zoom + .5); aplicarZoom(); } });
    var bZmenos = h('button', { class: 'mp-b', type: 'button', text: '－', 'aria-label': 'Alejar', onclick: function () { zoom = Math.max(1, zoom - .5); aplicarZoom(); } });
    var bFull = h('button', { class: 'mp-b', type: 'button', text: '⤢ Pantalla completa', onclick: function () { root.classList.toggle('full'); bFull.textContent = root.classList.contains('full') ? '✕ Cerrar pantalla completa' : '⤢ Pantalla completa'; aplicarZoom(); } });
    diagWrap.appendChild(h('div', { class: 'mp-diag-barra' }, [bZmenos, bZmas, bFull,
      h('span', { class: 'mp-leyenda', html: '<span class="sw" style="background:#fff1a8;border-color:#c9a800"></span>nuevo en este paso <span class="sw" style="background:rgba(232,89,12,.18);border-color:#e8590c"></span>línea o registro activo <span class="sw" style="border-color:#1971c2"></span>memoria direccionada (Ck=0) <span class="sw" style="border-color:#e8590c"></span>(Ck=1)' })]));
    diagWrap.appendChild(diag);
    /* zoom = 1: el modelo entra completo (ajustado al alto disponible, sin scroll); más zoom: se agranda y se recorre con scroll */
    function altoDisponible() {
      if (root.classList.contains('full')) return Math.max(300, diag.clientHeight - 4);
      var cs = getComputedStyle(document.documentElement);
      var ctx = parseFloat(cs.getPropertyValue('--ctx-h')) || 62, pie = parseFloat(cs.getPropertyValue('--foot-h')) || 56;
      var barraZ = diagWrap.firstChild ? diagWrap.firstChild.offsetHeight : 40;
      var app = parseFloat(cs.getPropertyValue('--appbar-h')) || 52;
      return Math.max(360, window.innerHeight - app - ctx - pie - barraZ - 24);
    }
    function aplicarZoom() {
      var s = diag.firstChild; if (!s) return;
      diag.classList.toggle('ajustado', zoom === 1); diag.classList.toggle('zoom', zoom > 1);
      if (zoom === 1) {
        if (root.classList.contains('full')) { s.style.width = '0px'; s.style.height = '0px'; }
        var alto = altoDisponible(), ancho = Math.min(diag.clientWidth || 9999, alto * 887 / 1312);
        s.style.width = ancho + 'px'; s.style.height = (ancho * 1312 / 887) + 'px';
      } else { s.style.width = (zoom * 100) + '%'; s.style.height = 'auto'; }
    }
    window.addEventListener('resize', aplicarZoom);

    /* ------- lógica ------- */
    var pasosL = [];
    function cambiarModo(m) { modo = m; validadoPaso = {}; entradas = {}; lineasSel = {}; render(); }
    function irHoja(i, p) {
      if (!hojas.length) return;
      cur = Math.max(0, Math.min(hojas.length - 1, i)); paso = p || 0; validadoPaso = {}; entradas = {}; lineasSel = {}; render();
    }
    function ejecutar() {
      var c = leerCfg();
      if (c.bad.length) { msgProg.className = 'mp-msg err'; msgProg.textContent = 'Revisá estos campos (4 bits de 0 y 1, o vacío): ' + c.bad.join(', ') + '.'; return; }
      msgProg.className = 'mp-msg'; msgProg.textContent = '';
      cfg = c;
      var est = M.estadoInicial({ mem: c.mem, IP: c.IP, A: c.A === XXXX ? null : c.A, B: c.B === XXXX ? null : c.B, RE: c.RE === XXXX ? null : c.RE });
      hojas = M.correr(est, 80);
      selHoja.innerHTML = '';
      hojas.forEach(function (hj, i) { selHoja.appendChild(h('option', { value: i, text: 'Hoja ' + hj.n + ' · ' + (hj.instrTexto ? hj.instrTexto + ' · ' : '') + hj.detalle })); });
      zoom = 1;
      if (!hojas.length) { cur = 0; paso = 0; render(); return; }
      irHoja(0, 0);
    }

    function valida(t, texto) {
      var a = (texto || '').trim().toUpperCase();
      return a === String(t.esperado).toUpperCase();
    }
    function comprobar() {
      var p = pasosL[paso], todos = true, msg = [];
      p.objetivos.forEach(function (t) {
        if (t.tipo === 'lineas') {
          var sel = Object.keys(lineasSel).filter(function (k) { return lineasSel[k]; }).sort(), esp = t.esperado.slice().sort();
          var ok = sel.length === esp.length && sel.every(function (x, i) { return x === esp[i]; });
          if (!ok) { todos = false; msg.push('Revisá las líneas que valen 1: ' + (sel.length > esp.length ? 'marcaste de más' : sel.length < esp.length ? 'te faltan' : 'alguna no corresponde') + '.'); }
          t.estado = ok ? 'ok' : 'bad';
        } else {
          var okv = valida(t, entradas[t.id]);
          t.estado = okv ? 'ok' : 'bad';
          if (!okv) { todos = false; msg.push(t.etiqueta + ': no coincide.'); }
        }
      });
      if (todos) validadoPaso[paso] = true;
      render(msg, todos);
    }
    function mostrar() {
      var p = pasosL[paso];
      p.objetivos.forEach(function (t) {
        if (t.tipo === 'lineas') { lineasSel = {}; t.esperado.forEach(function (k) { lineasSel[k] = true; }); }
        else entradas[t.id] = String(t.esperado);
      });
      validadoPaso[paso] = true; render([], true, true);
    }
    function siguientePaso() {
      if (paso < pasosL.length - 1) { paso++; validadoPaso = {}; entradas = {}; lineasSel = {}; render(); }
      else if (cur < hojas.length - 1) irHoja(cur + 1, 0);
    }
    function pasoAnterior() {
      if (paso > 0) { paso--; validadoPaso = {}; entradas = {}; lineasSel = {}; render(); }
      else if (cur > 0) irHoja(cur - 1, 99);
    }

    function render(msgs, okTodo, mostrado) {
      if (!hojas.length) {
        pasoBox.innerHTML = '';
        pasoBox.appendChild(h('p', { text: hojas.error || 'Cargá un programa y tocá «Ejecutar».' }));
        diag.innerHTML = ''; tablaBox.innerHTML = ''; return;
      }
      var hj = hojas[cur];
      pasosL = pasos(hj);
      paso = Math.max(0, Math.min(pasosL.length - 1, paso));
      var P = pasosL[paso];
      var practicaPaso = modo === 'practica' && P.objetivos.length > 0;
      var bloqueado = practicaPaso && !validadoPaso[paso];
      selHoja.value = String(cur);
      bPrevH.disabled = cur === 0; bNextH.disabled = cur >= hojas.length - 1;
      bInstr.disabled = !hojas.slice(cur + 1).some(function (x) { return x.fila === 0; });

      /* panel del paso */
      pasoBox.innerHTML = '';
      var et = h('div', { class: 'mp-etapas' });
      [['1', 'Reloj sin funcionar', 'Situación de inicio'], ['2', 'Ck = 0', 'El clock vale cero'], ['3', 'Ck = 1', 'El clock vale uno']].forEach(function (e, i) {
        var first = pasosL.findIndex(function (p) { return p.etapa === i + 1; });
        var cls = 'mp-et' + (P.etapa === i + 1 ? ' act' : P.etapa > i + 1 ? ' hecha' : '');
        et.appendChild(h('button', { class: cls, type: 'button', onclick: function () { if (modo === 'resuelto') { paso = first; validadoPaso = {}; render(); } } }, [h('b', { text: 'Etapa ' + e[0] + ' · ' + e[1] }), e[2]]));
      });
      pasoBox.appendChild(et);
      pasoBox.appendChild(h('h5', null, [h('span', { class: 'n', text: String(paso + 1) }), P.titulo]));
      var cuerpo = h('div', { html: P.texto });
      pasoBox.appendChild(cuerpo);
      if (hj.avisos.length && paso === pasosL.length - 1) pasoBox.appendChild(h('div', { class: 'mp-avisos', html: hj.avisos.map(esc).join('<br>') }));
      if (practicaPaso) {
        if (!validadoPaso[paso]) cuerpo.style.display = 'none';
        var caja = h('div', { class: 'mp-prac' });
        caja.appendChild(h('p', { class: 't', text: validadoPaso[paso] ? 'Paso completado.' : 'Completá lo que corresponde a este paso y tocá «Comprobar».' }));
        var campos = h('div', { class: 'mp-campos' });
        P.objetivos.forEach(function (t) {
          if (t.tipo === 'lineas') {
            var chips = h('div', { class: 'mp-chips' });
            M.CAMPOS.forEach(function (c) {
              var on = !!lineasSel[c];
              chips.appendChild(h('button', { class: 'mp-chip' + (t.estado ? ' ' + (t.estado === 'ok' ? 'ok' : 'bad') : ''), type: 'button', 'aria-pressed': on ? 'true' : 'false', text: M.nombreLinea(c), disabled: validadoPaso[paso] ? 'disabled' : false,
                onclick: function () { lineasSel[c] = !lineasSel[c]; t.estado = null; render(); } }));
            });
            campos.appendChild(h('div', { style: 'flex:1 1 100%' }, [h('div', { class: 'mp-leyenda', text: t.etiqueta + ' (tocá las que valen 1):' }), chips]));
          } else {
            var inp = h('input', { type: 'text', class: 'bits' + (t.estado ? ' ' + t.estado : ''), maxlength: '4', placeholder: 'XXXX', value: entradas[t.id] || '', 'aria-label': t.etiqueta,
              disabled: validadoPaso[paso] ? 'disabled' : false,
              oninput: function () { entradas[t.id] = inp.value; t.estado = null; inp.className = 'bits'; },
              onkeydown: function (ev) { if (ev.key === 'Enter') comprobar(); } });
            campos.appendChild(h('label', { class: 'mp-l' }, [t.etiqueta, inp]));
          }
        });
        caja.appendChild(campos);
        if (!validadoPaso[paso]) caja.appendChild(h('div', { class: 'mp-nav' }, [
          h('button', { class: 'mp-b prim', type: 'button', text: 'Comprobar', onclick: comprobar }),
          h('button', { class: 'mp-b', type: 'button', text: 'Mostrar la respuesta', onclick: mostrar })]));
        if (msgs && msgs.length) caja.appendChild(h('p', { class: 'mp-msg err', html: msgs.map(esc).join('<br>') }));
        if (okTodo) caja.appendChild(h('p', { class: 'mp-msg ok', text: mostrado ? 'Respuesta mostrada: ahora mirá cómo quedó en el diagrama.' : '¡Correcto!' }));
        pasoBox.appendChild(caja);
        if (validadoPaso[paso]) cuerpo.style.display = '';
      }
      var ultimo = paso === pasosL.length - 1 && cur >= hojas.length - 1;
      pasoBox.appendChild(h('div', { class: 'mp-nav' }, [
        h('button', { class: 'mp-b', type: 'button', text: '◀ Paso anterior', disabled: paso === 0 && cur === 0 ? 'disabled' : false, onclick: pasoAnterior }),
        h('button', { class: 'mp-b prim', type: 'button', text: paso === pasosL.length - 1 ? 'Hoja siguiente ▶' : 'Paso siguiente ▶', disabled: (bloqueado || ultimo) ? 'disabled' : false, onclick: siguientePaso }),
        h('button', { class: 'mp-b', type: 'button', text: 'Completar la hoja', disabled: modo === 'practica' ? 'disabled' : false, onclick: function () { paso = pasosL.length - 1; validadoPaso = {}; render(); } }),
        h('span', { class: 'sp' }),
        h('span', { class: 'mp-contador', text: 'Paso ' + (paso + 1) + ' de ' + pasosL.length + ' · hoja ' + hj.n + ' de ' + hojas.length })
      ]));
      if (hojas.fin && cur === hojas.length - 1 && paso === pasosL.length - 1) pasoBox.appendChild(h('p', { class: 'mp-fin', text: '🏁 ' + hojas.fin }));
      if (hojas.error && cur === hojas.length - 1) pasoBox.appendChild(h('p', { class: 'mp-avisos', text: 'La simulación se detiene después de esta hoja: ' + hojas.error }));

      /* diagrama */
      diag.innerHTML = dibujar(hj, paso, pasosL, modo, !!validadoPaso[paso]);
      aplicarZoom();

      /* tabla de registros con lo que ya se anotó */
      tablaBox.innerHTML = '';
      tablaBox.appendChild(h('summary', { text: 'Tabla de los valores anotados hasta este paso' }));
      var reveal = {};
      pasosL.forEach(function (p, i) { p.claves.forEach(function (k) { if (reveal[k] === undefined) reveal[k] = i; }); });
      function dato(key, val) {
        var r = reveal[key];
        if (r === undefined || r > paso || (r === paso && modo === 'practica' && !validadoPaso[paso])) return '·';
        return M.esX(val) ? '<span class="mp-x">' + esc(val) + '</span>' : '<span class="mp-v">' + esc(val) + '</span>';
      }
      var rows = ORDEN_REG.map(function (k) {
        var r = hj.reg[k];
        return '<tr><td>' + NOM_REG[k] + '</td><td>' + dato(k + '.M0', r.M0) + '</td><td>' + dato(k + '.S0', r.S0) + '</td><td>' + dato(k + '.M1', r.M1) + '</td><td>' + dato(k + '.S1', r.S1) + '</td></tr>';
      }).join('');
      tablaBox.appendChild(h('div', { style: 'overflow-x:auto;margin-top:.5rem', html: '<table class="mp-t"><thead><tr><th rowspan="2">Registro</th><th colspan="2">Ck = 0</th><th colspan="2">Ck = 1</th></tr><tr><th>maestro</th><th>esclavo</th><th>maestro</th><th>esclavo</th></tr></thead><tbody>' + rows + '</tbody></table>' }));
    }

    /* arranque con el programa del profesor */
    selEj.value = 'profe';
    cargarCfg({ mem: M.PROGRAMA_PROFE, IP: '0000' });
    ejecutar();
    return { _estado: function () { return { cur: cur, paso: paso, modo: modo, hojas: hojas.length }; }, _irHoja: irHoja };
  }

  var instancias = [];
  function iniciar() {
    var hosts = document.querySelectorAll('.simulador[data-tipo="modelo-procesador"]');
    for (var i = 0; i < hosts.length; i++) instancias.push(crearSimulador(hosts[i]));
  }
  window.__modeloProcesador = { instancias: instancias, dibujar: dibujar, pasos: pasos };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
