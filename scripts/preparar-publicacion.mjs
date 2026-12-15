// Arma publicar/ para Vercel: copia los HTML y les agrega título, descripción, autor, icono y
// vista previa (Open Graph) para que el enlace se vea bien al compartirlo.
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync } from 'node:fs';

const BASE = 'https://arq-computadoras-ii.vercel.app';
const AUTOR = 'Leo Turzi';
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

const paginas = [
  {
    origen: 'resumenes/resumen.html',
    destino: 'publicar/index.html',
    url: '/',
    titulo: 'Arquitectura de Computadoras II · Resumen de clases',
    descripcion: `Resumen de las clases de Arquitectura de Computadoras II, por ${AUTOR}: circuitos lógicos, memorias, modelo de procesador, pila, interrupciones, caché y buses.`,
  },
  {
    origen: 'resumenes/modelo-procesador/modelo-procesador.html',
    destino: 'publicar/modelo-procesador/modelo-procesador.html',
    url: '/modelo-procesador/modelo-procesador',
    titulo: 'Modelo de procesador: ejecución de un programa ciclo a ciclo',
    descripcion: `Cómo ejecuta un programa el procesador, ciclo a ciclo. Parte del resumen de Arquitectura de Computadoras II, por ${AUTOR}.`,
  },
];

rmSync('publicar', { recursive: true, force: true });
mkdirSync('publicar/modelo-procesador', { recursive: true });
cpSync('resumenes/assets', 'publicar', { recursive: true });

for (const p of paginas) {
  const t = esc(p.titulo), d = esc(p.descripcion), u = BASE + p.url, img = BASE + '/og-image.png';
  const meta = [
    `<meta name="description" content="${d}">`,
    `<meta name="author" content="${esc(AUTOR)}">`,
    `<meta name="theme-color" content="#b4531a">`,
    `<link rel="icon" type="image/svg+xml" href="/favicon.svg">`,
    `<link rel="apple-touch-icon" href="/apple-touch-icon.png">`,
    `<link rel="canonical" href="${u}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:locale" content="es_AR">`,
    `<meta property="og:site_name" content="${esc(AUTOR)}">`,
    `<meta property="og:title" content="${t}">`,
    `<meta property="og:description" content="${d}">`,
    `<meta property="og:url" content="${u}">`,
    `<meta property="og:image" content="${img}">`,
    `<meta property="og:image:width" content="1200">`,
    `<meta property="og:image:height" content="630">`,
    `<meta property="og:image:alt" content="${t}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${t}">`,
    `<meta name="twitter:description" content="${d}">`,
    `<meta name="twitter:image" content="${img}">`,
  ].join('\n');
  let html = readFileSync(p.origen, 'utf8');
  if (!/<title>.*?<\/title>/s.test(html)) throw new Error('sin <title>: ' + p.origen);
  html = html.replace(/<title>.*?<\/title>/s, () => `<title>${t}</title>\n${meta}`);
  writeFileSync(p.destino, html);
}
console.log('publicar/ listo');
