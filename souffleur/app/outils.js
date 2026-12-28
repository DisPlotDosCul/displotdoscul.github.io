/* ── outils ─────────────────────────────────────────────── */
const $ = s => document.querySelector(s);
let vueActuelle = 'accueil';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const dodo = ms => new Promise(r => setTimeout(r, ms));
/** laisse l'écran se dessiner avant de continuer */
const image = () => new Promise(r => { setTimeout(r, 60); requestAnimationFrame(() => setTimeout(r)); });
const calme = matchMedia('(prefers-reduced-motion:reduce)').matches;
const mmss = s => { s = Math.floor(s); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); };
const trait = 'fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"';
const ICONES = {
  son: `<path d="M4 9.500v5h3.500l4.500 4v-13l-4.500 4Z" fill="currentColor"/><path class="onde" d="M15.200 9a4.200 4.200 0 0 1 0 6M17.800 6.500a8 8 0 0 1 0 11" ${trait}/>`,
  fermer: `<path d="M6 6l12 12M18 6L6 18" ${trait}/>`, annuler: `<path d="M9 7L4.500 11.500 9 16M5 11.500h9a5 5 0 0 1 0 10h-2" ${trait}/>`,
  ouvrir: `<path d="M3.500 18V6h6l2 2.500h9V18ZM12 16v-5M9.500 13L12 10.500l2.500 2.500" ${trait}/>`, garder: `<path d="M12 4v11M7.500 11L12 15.500 16.500 11M5 20h14" ${trait}/>`,
  imprimer: `<path d="M7 9V4h10v5M7 17H4V9h16v8h-3M7 14h10v6H7Z" ${trait}/>`, chercher: `<circle cx="10.500" cy="10.500" r="6" ${trait}/><path d="M15 15l5 5" ${trait}/>`,
  traduire: `<path d="M3.500 6h10M8.500 3.500V6M11.500 6c-1 4-4 7-7.500 8.500M6 9c1 2.200 3 4 5.500 5M12.500 20.500l4-10 4 10M14 17h5" ${trait}/>`,
  lampe: `<path d="M9 18h6M10 21h4M8 14.500a6 6 0 1 1 8 0c-.8.700-1 1.500-1 3.500H9c0-2-.2-2.800-1-3.500Z" ${trait}/>`, voix: `<path d="M12 4a3 3 0 0 1 3 3v4a3 3 0 0 1-6 0V7a3 3 0 0 1 3-3ZM6 11a6 6 0 0 0 12 0M12 17v3.500" ${trait}/>`,
  oeil: `<path d="M3 13c2.500 3 5.500 4.500 9 4.500s6.500-1.500 9-4.500M6 16l-1.500 2M18 16l1.500 2M10 17.500l-.5 2.500M14 17.500l.5 2.500" ${trait}/>`,
  gomme: `<path d="M5 7h14M9.500 7V4.500h5V7M7 7l1 13h8l1-13" ${trait}/>`, livre: `<path d="M12 6.500C9.500 4.500 6.500 4.500 3.500 5v13c3-.5 6-.5 8.500 1.500 2.500-2 5.500-2 8.500-1.500V5c-3-.5-6-.5-8.500 1.500ZM12 6.500v13" ${trait}/>`,
  haut: `<path d="M12 19V5M6.500 10.500L12 5l5.500 5.500" ${trait}/>`, bas: `<path d="M12 5v14M6.500 13.500L12 19l5.500-5.500" ${trait}/>`, suiv: `<path d="M9 5l7 7-7 7" ${trait}/>`, prec: `<path d="M15 5l-7 7 7 7" ${trait}/>`,
  micro: `<path d="M12 3.500a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3ZM5.500 11a6.500 6.500 0 0 0 13 0M12 17.500V21" ${trait}/>`, table: `<ellipse cx="12" cy="13" rx="8.500" ry="4" ${trait}/><circle cx="6" cy="6" r="2" ${trait}/><circle cx="12" cy="4.500" r="2" ${trait}/><circle cx="18" cy="6" r="2" ${trait}/>`,
  cadenas: `<rect x="5" y="11" width="14" height="9.500" rx="2" ${trait}/><path d="M8 11V8a4 4 0 0 1 8 0v3" ${trait}/>`, reglages: `<path d="M4 7h9M17 7h3M4 17h3M11 17h9" ${trait}/><circle cx="15" cy="7" r="2" ${trait}/><circle cx="9" cy="17" r="2" ${trait}/>`,
  note: `<path d="M9 18V5.500l10-2V16" ${trait}/><ellipse cx="6.500" cy="18" rx="2.600" ry="2.200" fill="currentColor"/><ellipse cx="16.500" cy="16" rx="2.600" ry="2.200" fill="currentColor"/>`,
  points: '<circle cx="5.500" cy="12" r="1.900" fill="currentColor"/><circle cx="12" cy="12" r="1.900" fill="currentColor"/><circle cx="18.500" cy="12" r="1.900" fill="currentColor"/>', cle: `<circle cx="8" cy="15" r="4" ${trait}/><path d="M11 12l8.500-8.500M16 7l3 3" ${trait}/>`,
  photo: `<path d="M4 8h3.500L9 5.500h6L16.500 8H20v11H4Z" ${trait}/><circle cx="12" cy="13" r="3.200" ${trait}/>`, de: `<rect x="4.500" y="4.500" width="15" height="15" rx="3" ${trait}/><circle cx="9" cy="9" r="1.500" fill="currentColor"/><circle cx="15" cy="15" r="1.500" fill="currentColor"/><circle cx="12" cy="12" r="1.500" fill="currentColor"/>`,
  installer: `<path d="M7 3.500h10v17H7ZM12 7v7M9 11.500l3 3 3-3M10.500 17.500h3" ${trait}/>`,
  partager: `<path d="M12 15V4M8 7.500L12 3.500l4 4M6 11H5v9h14v-9h-1" ${trait}/>`, bon: `<path d="M5 12.500l4.500 4.500L19 7.500" ${trait}/>`, plus: `<path d="M12 5v14M5 12h14" ${trait}/>`, stop: '<rect x="6.500" y="6.500" width="11" height="11" rx="2" fill="currentColor"/>',
  lire: '<path d="M8 5.500v13a1 1 0 0 0 1.500.900l10-6.500a1 1 0 0 0 0-1.800l-10-6.500A1 1 0 0 0 8 5.500Z" fill="currentColor"/>', pause: '<path d="M7 5h3.500v14H7zM13.500 5H17v14h-3.500z" fill="currentColor"/>',
};
/** « Ana, Luis et Zoé » */
function enumerer(L) { return L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' et ' + L.at(-1); }
/** « d’Ana », « de Luis » */
function deNom(n) { return (/^([aeiouàâäéèêëîïôöùûüœ]|h[eéè])/i.test(n) ? 'd’' : 'de ') + n; }
function ic(n, t = 24) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', t); s.setAttribute('height', t); s.setAttribute('aria-hidden', 'true');
  s.innerHTML = ICONES[n] || ''; return s;
}
/* tout texte passe par append : jamais de balises venues d'un fichier */
function el(t, a, ...k) {
  const e = document.createElement(t); let v0;
  for (const [c, v] of Object.entries(a || {})) {
    if (v == null || v === false) continue;
    if (c === 'class') e.className = v;
    else if (c === 'c') e.style.setProperty('--c', `var(--c${v})`);
    else if (c === 'style') e.style.cssText += ';' + v;
    else if (c === 'value') v0 = v;
    else if (c.startsWith('on')) e.addEventListener(c.slice(2), v);
    else e.setAttribute(c, v === true ? '' : v);
  }
  e.append(...k.flat(9).filter(x => x != null && x !== false));
  if (v0 !== undefined) e.value = v0;
  return e;
}
let motT;
function mot(s, ms = 3600, geste) { const m = $('#mot'); m.replaceChildren(s, ...(geste ? [el('button', { onclick: () => { m.hidden = true; geste[1](); } }, geste[0])] : [])); m.classList.toggle('agir', !!geste); m.hidden = false; clearTimeout(motT); motT = setTimeout(() => m.hidden = true, ms); }

/* un dessin vectoriel construit pièce par pièce */
function svg(t, a, ...k) { const e = document.createElementNS('http://www.w3.org/2000/svg', t); for (const [c, v] of Object.entries(a || {})) if (v != null && v !== false) e.setAttribute(c, v); e.append(...k.flat(9).filter(Boolean)); return e; }
const id = (() => { let n = 0; return () => 'n' + Date.now().toString(36) + (n++).toString(36); })();
const dateCourte = t => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
/* petites préférences sans secret : taille du texte, langue de lecture… */
const reglages = { lire() { try { return JSON.parse(localStorage.getItem('souffleur-reglages')) || {}; } catch { return {}; } }, garder(o) { try { localStorage.setItem('souffleur-reglages', JSON.stringify({ ...this.lire(), ...o })); } catch { /* rien */ } } };
/** Un atelier dit « bonjour » dès qu'il est prêt. Juste après une mise à jour de l'appli, il arrive que le navigateur n'en livre jamais le code, sans le dire : on en ouvre alors un autre. */
const ouvrirAtelier = url => new Promise((ok, non) => { let n = 0; const tenter = () => { const w = new Worker(url, { type: 'module' }), t = setTimeout(() => { w.terminate(); if (++n < 4) tenter(); else non(Error('atelier')); }, 10000 + 10000 * n); w.onmessage = e => { if (!e.data?.bonjour) return; clearTimeout(t); w.onmessage = w.onerror = null; ok(w); }; w.onerror = e => { clearTimeout(t); w.terminate(); non(Error(e.message || 'atelier')); }; }; tenter(); });
