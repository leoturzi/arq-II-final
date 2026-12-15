/* Aviso de bienvenida (primera visita y luego cada 7 días): invita a seguir al autor en GitHub y a darle una estrella al repo.
 * GitHub no permite dar estrellas sin entrar a github.com con sesión iniciada, así que el aviso muestra una
 * estrella animada (vacía → llena) y un botón que abre el repo. No aparece en local (localhost / file). */
(function () {
  'use strict';
  if (typeof document === 'undefined') return;
  var host = location.hostname;
  if (location.protocol === 'file:' || host === 'localhost' || host === '127.0.0.1' || host === '[::1]') return;

  var REPO = 'https://github.com/leoturzi/arq-II-final';
  var PERFIL = 'https://github.com/leoturzi';
  var CLAVE = 'resumen-aviso-github';
  var CADA_DIAS = 7;

  // Guarda la fecha de la última vez que se mostró; vuelve a aparecer pasados CADA_DIAS días.
  try {
    var ultima = parseInt(localStorage.getItem(CLAVE), 10) || 0;
    if (Date.now() - ultima < CADA_DIAS * 24 * 60 * 60 * 1000) return;
  } catch (e) {}
  if (window.__avisoGithub) return;
  window.__avisoGithub = true;

  var css = document.createElement('style');
  css.textContent = [
    '.gh-fondo{position:fixed;inset:0;z-index:1000;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:16px;animation:gh-in .25s ease}',
    '.gh-caja{background:var(--panel,#fff);color:var(--ink,#111);border:1px solid var(--line,#ddd);border-radius:14px;max-width:380px;width:100%;padding:22px 22px 18px;text-align:center;box-shadow:0 12px 40px rgba(0,0,0,.35);position:relative}',
    '.gh-caja h2{font-size:1.15rem;margin:.4rem 0 .5rem;border:0;padding:0}',
    '.gh-caja p{margin:.3rem 0 1rem;color:var(--muted,#555);font-size:.95rem;line-height:1.45}',
    '.gh-cerrar{position:absolute;top:8px;right:10px;background:none;border:0;color:var(--muted,#555);font-size:1.4rem;line-height:1;cursor:pointer;padding:4px 8px}',
    '.gh-estrella{width:64px;height:64px;display:block;margin:0 auto}',
    '.gh-estrella path{stroke:#e3b341;stroke-width:1.6;stroke-linejoin:round;fill:#e3b341;fill-opacity:0;transform-origin:50% 50%;animation:gh-llena 3s ease-in-out infinite}',
    '.gh-btns{display:flex;flex-direction:column;gap:8px}',
    '.gh-btn{display:block;padding:10px 14px;border-radius:8px;font:inherit;font-weight:600;text-decoration:none;cursor:pointer;border:1px solid var(--line,#ddd);background:transparent;color:var(--ink,#111)}',
    '.gh-btn.principal{background:var(--accent,#2563eb);border-color:var(--accent,#2563eb);color:var(--on-accent,#fff)}',
    '.gh-btn:hover{filter:brightness(1.08)}',
    '.gh-ahora{margin-top:2px;font-weight:400;color:var(--muted,#555);border-color:transparent}',
    '@keyframes gh-in{from{opacity:0}to{opacity:1}}',
    '@keyframes gh-llena{0%,25%{fill-opacity:0;transform:scale(1)}45%{fill-opacity:1;transform:scale(1.25)}60%,85%{fill-opacity:1;transform:scale(1)}100%{fill-opacity:0;transform:scale(1)}}',
    '@media (prefers-reduced-motion:reduce){.gh-estrella path{animation:none;fill-opacity:1}.gh-fondo{animation:none}}',
    '@media print{.gh-fondo{display:none}}'
  ].join('\n');
  document.head.appendChild(css);

  function mostrar() {
    try { localStorage.setItem(CLAVE, String(Date.now())); } catch (e) {}

    var fondo = document.createElement('div');
    fondo.className = 'gh-fondo';
    fondo.setAttribute('role', 'dialog');
    fondo.setAttribute('aria-modal', 'true');
    fondo.setAttribute('aria-labelledby', 'gh-titulo');
    fondo.innerHTML =
      '<div class="gh-caja">' +
      '<button class="gh-cerrar" type="button" aria-label="Cerrar">×</button>' +
      '<svg class="gh-estrella" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.94 5.96 6.56.95-4.75 4.63 1.12 6.54L12 17.5l-5.87 3.08 1.12-6.54L2.5 9.41l6.56-.95z"/></svg>' +
      '<h2 id="gh-titulo">¿Te sirve este resumen?</h2>' +
      '<p>Si te ayudó, dale una estrella al repo en GitHub y seguime. Me ayuda a seguir mejorándolo.</p>' +
      '<div class="gh-btns">' +
      '<a class="gh-btn principal" href="' + REPO + '" target="_blank" rel="noopener">⭐ Ir al repo y dar una estrella</a>' +
      '<a class="gh-btn" href="' + PERFIL + '" target="_blank" rel="noopener">Seguirme en GitHub</a>' +
      '<button class="gh-btn gh-ahora" type="button">Ahora no</button>' +
      '</div></div>';
    document.body.appendChild(fondo);

    var previo = document.activeElement;
    function cerrar() {
      document.removeEventListener('keydown', tecla);
      fondo.remove();
      if (previo && previo.focus) previo.focus();
    }
    function tecla(e) { if (e.key === 'Escape') cerrar(); }
    document.addEventListener('keydown', tecla);
    fondo.addEventListener('click', function (e) { if (e.target === fondo) cerrar(); });
    fondo.querySelector('.gh-cerrar').addEventListener('click', cerrar);
    fondo.querySelector('.gh-ahora').addEventListener('click', cerrar);
    fondo.querySelector('.principal').focus();
  }

  setTimeout(mostrar, 1500);
})();
