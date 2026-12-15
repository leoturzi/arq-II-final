/* Instrucciones de pila en «2do Parcial»: cada CALL, RET, PUSH, POP, INT e IRET queda como un enlace que abre
 * un recuadro con su definición. Las definiciones son las del apunte de la cátedra
 * «Funcionamiento de Instrucciones que administran la Pila (STACK)». */
(function () {
  'use strict';
  if (typeof document === 'undefined') return;

  var DEF = {
    CALL: { titulo: 'CALL XXXX', pasos: ['SP ← SP−2', '[SP] ← IP', 'IP ← XXXX (IP ← IP + DA)'] },
    RET: { titulo: 'RET', pasos: ['IP ← [SP]', 'SP ← SP+2'] },
    PUSH: { titulo: 'PUSH AX (o cualquier otro registro)', pasos: ['SP ← SP−2', '[SP] ← AX (o cualquier otro registro)'] },
    POP: { titulo: 'POP AX', pasos: ['AX ← [SP]', 'SP ← SP+2'] },
    INT: {
      titulo: 'INT XX',
      pasos: ['SP ← SP−2', '[SP] ← RE', 'SP ← SP−2', '[SP] ← CS', 'SP ← SP−2', '[SP] ← IP',
        'IP ← [XX*4]', 'CS ← [XX*4+2]', 'DI ← Flag I']
    },
    IRET: { titulo: 'IRET', pasos: ['IP ← [SP]', 'SP ← SP+2', 'CS ← [SP]', 'SP ← SP+2', 'RE ← [SP]', 'SP ← SP+2', 'EI ← Flag I'] }
  };
  var BUSCAR = /\b(CALL|IRET|RET|PUSH|POP|INT)\b/g;

  var parcial = Array.prototype.filter.call(document.querySelectorAll('section.clase'), function (s) {
    var h = s.querySelector('h3');
    return h && /^\s*2do Parcial/.test(h.textContent);
  })[0];
  if (!parcial) return;

  var css = document.createElement('style');
  css.textContent = [
    '.ins{cursor:pointer;color:var(--note);text-decoration:underline dotted;text-underline-offset:.18em;border-radius:3px}',
    '.ins:hover,.ins[aria-expanded="true"]{background:var(--note-soft);text-decoration-style:solid}',
    '.ins:focus-visible{outline:2px solid var(--note);outline-offset:1px}',
    'pre .ins{color:var(--out)}',
    'pre .ins:hover,pre .ins[aria-expanded="true"]{background:rgba(255,255,255,.12)}',
    'svg .ins{fill:var(--note)}',
    '.ins-pop{position:absolute;z-index:1000;box-sizing:border-box;width:max-content;max-width:min(20rem,calc(100vw - 16px));' +
      'background:var(--panel);color:var(--ink);border:1px solid var(--line);border-top:3px solid var(--note);border-radius:10px;' +
      'box-shadow:0 10px 28px rgba(0,0,0,.25);padding:.65rem .9rem .7rem;font-size:.92rem;line-height:1.45}',
    '.ins-pop[hidden]{display:none}',
    '.ins-pop strong{display:block;margin-bottom:.3rem;color:var(--note);font-family:ui-monospace,Menlo,Consolas,monospace}',
    '.ins-pop ol{margin:0;padding-left:1.5rem;font-family:ui-monospace,Menlo,Consolas,monospace}',
    '.ins-pop li{margin:.1rem 0}',
    '@media print{.ins{color:inherit;text-decoration:none}.ins-pop{display:none}}'
  ].join('');
  document.head.appendChild(css);

  /* Envuelve las apariciones; los títulos y los botones «Mostrar solución» quedan como están. */
  var nodos = [], walker = document.createTreeWalker(parcial, NodeFilter.SHOW_TEXT), n;
  while ((n = walker.nextNode())) {
    BUSCAR.lastIndex = 0;
    if (BUSCAR.test(n.nodeValue) && !n.parentNode.closest('h3,h4,summary,a,button,style,title,desc')) nodos.push(n);
  }
  nodos.forEach(function (nodo) {
    var texto = nodo.nodeValue, enSvg = !!nodo.parentNode.closest('svg');
    var frag = document.createDocumentFragment(), desde = 0, m;
    BUSCAR.lastIndex = 0;
    while ((m = BUSCAR.exec(texto))) {
      var el = enSvg ? document.createElementNS('http://www.w3.org/2000/svg', 'tspan') : document.createElement('span');
      el.setAttribute('class', 'ins');
      el.setAttribute('data-ins', m[1]);
      el.setAttribute('role', 'button');
      el.setAttribute('tabindex', '0');
      el.setAttribute('aria-haspopup', 'dialog');
      el.setAttribute('aria-expanded', 'false');
      el.textContent = m[1];
      frag.appendChild(document.createTextNode(texto.slice(desde, m.index)));
      frag.appendChild(el);
      desde = m.index + m[1].length;
    }
    frag.appendChild(document.createTextNode(texto.slice(desde)));
    nodo.parentNode.replaceChild(frag, nodo);
  });

  var pop = document.createElement('div'), abierto = null;
  pop.className = 'ins-pop';
  pop.setAttribute('role', 'dialog');
  pop.hidden = true;
  document.body.appendChild(pop);

  function cerrar() {
    if (!abierto) return;
    abierto.setAttribute('aria-expanded', 'false');
    abierto = null;
    pop.hidden = true;
  }

  function abrir(el) {
    var d = DEF[el.getAttribute('data-ins')];
    cerrar();
    abierto = el;
    el.setAttribute('aria-expanded', 'true');
    pop.textContent = '';
    pop.setAttribute('aria-label', d.titulo);
    var t = document.createElement('strong'), ol = document.createElement('ol');
    t.textContent = d.titulo;
    d.pasos.forEach(function (p) {
      var li = document.createElement('li');
      li.textContent = p;
      ol.appendChild(li);
    });
    pop.appendChild(t);
    pop.appendChild(ol);
    pop.style.left = '0px';
    pop.style.top = '0px';
    pop.hidden = false;

    /* Debajo de la palabra; si no entra y arriba hay más lugar, encima. */
    var r = el.getBoundingClientRect(), ancho = pop.offsetWidth, alto = pop.offsetHeight;
    var vw = document.documentElement.clientWidth, vh = document.documentElement.clientHeight;
    var x = Math.max(8, Math.min(r.left, vw - ancho - 8));
    var arriba = r.bottom + 6 + alto > vh && r.top > vh - r.bottom;
    var y = arriba ? r.top - alto - 6 : r.bottom + 6;
    pop.style.left = (x + window.pageXOffset) + 'px';
    pop.style.top = (y + window.pageYOffset) + 'px';
  }

  document.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('.ins');
    if (el) {
      if (el === abierto) cerrar(); else abrir(el);
    } else if (!pop.contains(e.target)) {
      cerrar();
    }
  });
  document.addEventListener('keydown', function (e) {
    var el = e.target.closest && e.target.closest('.ins');
    if (el && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      el.click();
    } else if (e.key === 'Escape' && abierto) {
      var volver = abierto;
      cerrar();
      volver.focus({ preventScroll: true });
    }
  });
  window.addEventListener('resize', cerrar);
})();
