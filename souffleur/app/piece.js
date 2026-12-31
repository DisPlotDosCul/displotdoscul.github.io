/* ── la pièce ───────────────────────────────────────────────
   ligne : i identifiant, k 's' scène | 'd' didascalie | 'r' phrase ; x texte (s, d)
   phrase : p personnage, j indication de jeu, o ce qui a été dit, l langue, f traduction, a-b secondes dans l'enregistrement,
            w l'instant de chaque mot, e numéro d'ensemble, q raisons de vérifier, alt autres écoutes, t {o,f} version théâtre, z ôtée de la pièce,
            sec 1 : la personne garde ses mots pour elle (le texte est fermé avec sa clé, dans P.livrets)
   personnage : n nom, c couleur, v voix, h hauteur, d débit, t douce ou vive (-1 à 1), s voix de l'appareil, tim portrait de sa vraie voix, m rôle joué en silence, tete portrait dessiné */
const { net, langue: quelleLangue, ressemble, INVENTEES } = Mots;
const LETTRES = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const LANGUES = { fr: 'Français', es: 'Espagnol', en: 'Anglais', it: 'Italien', pt: 'Portugais', de: 'Allemand' };
const NATURELLES = { F1: 'claire', F2: 'vive', F3: 'douce', F4: 'haute', F5: 'posée', M1: 'légère', M2: 'basse', M3: 'nette', M4: 'mate', M5: 'grave' };
const TROUPE = [['F1', 1, 1.05], ['M4', 1, 1], ['F2', 1.03, 1], ['M5', .93, .98], ['M1', 1.04, 1.12], ['F5', .96, .95], ['M3', 1.08, 1], ['F3', 1, 1.05], ['M2', 1, 1], ['F4', 1.05, 1]];
const nouveau = k => { const [v, h, d] = TROUPE[k % 10]; return { n: LETTRES[k] || 'P' + (k + 1), c: k % 10, v, h, d }; };
let DEMO = null, BANDE = null;                       // la pièce d'exemple, chargée au premier besoin
let P = { v: 1, titre: '', note: '', qui: {}, l: [] };
const R = { langue: 'vo', edition: false, vue: 'piece', t: 0, ecoute: 'voix', lu: null };
const langue = s => quelleLangue(s, P.langues?.length ? P.langues : ['fr', 'es']);

const passe = [];
function avant() { passe.push(JSON.stringify(sansSecrets(P))); if (passe.length > 40) passe.shift(); }
function annuler() { if (!passe.length) return mot('Rien à annuler.'); P = JSON.parse(passe.pop()); remettreSecrets(); fermer(); misenpage(); sauver(); mot('Annulé.'); }

/* les mots gardés par une personne ne quittent jamais la mémoire : ni sauvegarde, ni annulation, ni copie */
const OUVERTS = {};                                  // { personnage: { phrase: {o, l, f, alt} } } le temps de la lecture
function sansSecrets(p) { return p.livrets ? { ...p, l: p.l.map(l => l.sec ? { i: l.i, k: l.k, p: l.p, a: l.a, b: l.b, ...(l.e ? { e: l.e } : {}), sec: 1, o: '', l: 'fr' } : l) } : p; }
function remettreSecrets() { for (const q in OUVERTS) for (const l of P.l) if (l.sec && OUVERTS[q][l.i]) Object.assign(l, OUVERTS[q][l.i]); }

let sauvT, aSauver = null;
function sauver() { if (P.demo || !P.id || !coffre.ouvert) return; aSauver = P; clearTimeout(sauvT); sauvT = setTimeout(ecrireMaintenant, 500); }
async function ecrireMaintenant() { clearTimeout(sauvT); const p = aSauver; aSauver = null; if (!p || !coffre.ouvert) return; try { await coffre.garder('p/' + p.id, sansSecrets(p)); await Bibli.noter(p); } catch (x) { console.error(x); mot('Plus de place pour sauver. Libère un peu d’espace.'); } }

/* ce que chacun a choisi pour lui (P.livrets) : garder sa vraie voix (voix: 1), ou sa voix et ses mots. q.vv 1 : les autres entendent sa vraie voix pour corriger, pas dans la pièce */
const gardeMots = k => !!P.livrets?.[k] && !P.livrets[k].voix && !OUVERTS[k], gardeVoix = k => !!P.livrets?.[k] && !OUVERTS[k], voixDansLaPiece = k => !P.livrets?.[k] && P.qui[k]?.vv !== 1;
/* ce que chacun laisse sortir de l'appli, dit de sa propre voix à l'inscription. q.va : « voix » (sa voix et ses mots), « mots » (ses mots seulement), « rien ». Absent : la pièce date d'avant, ou personne ne s'est inscrit. */
const SORTIES = ['rien', 'mots', 'voix'], motsDehors = k => P.qui[k]?.va !== 'rien', voixDehors = k => voixDansLaPiece(k) && (P.qui[k]?.va ?? 'voix') === 'voix', leMoins = (a, b) => a == null ? b : b == null ? a : SORTIES[Math.min(SORTIES.indexOf(a), SORTIES.indexOf(b))];
const fr = l => (l.l || 'fr') === 'fr';
function tx(l) {
  const j = R.vue === 'piece' && l.t && l.t.o;
  return { o: j || l.o || '', f: fr(l) ? '' : (j && l.t.f != null ? l.t.f : l.f) || '', l: l.l || 'fr' };
}
const cache = l => l.q && l.q.some(q => q === 'trou' || q === 'inv');
/* « hors » : une voix qui n'est pas quelqu'un de la soirée (télé, musique, voisin) ; elle ne figure plus dans la pièce */
const dehors = l => l.k === 'r' && P.qui[l.p]?.hors, rang = k => { const i = LETTRES.indexOf(k); return i < 0 || k.length > 1 ? 99 : i; }, gens = (p = P) => Object.entries(p.qui).filter(([, q]) => !q.hors).sort((a, b) => rang(a[0]) - rang(b[0]));
function visibles() {
  let L = P.l.some(dehors) ? P.l.filter(l => !dehors(l)) : P.l;
  if (R.vue === 'fidele') L = L.map((x, n) => [x, n]).filter(([x]) => x.k === 'r' && (x.o || cache(x))).sort((a, b) => (a[0].a ?? 1e9) - (b[0].a ?? 1e9) || a[1] - b[1]).map(x => x[0]);
  else if (!R.edition) L = L.filter(x => !x.z);
  if (R.dehors) L = L.filter(x => x.k !== 'r' || motsDehors(x.p));
  return R.edition ? L : L.filter(x => x.k !== 'r' || x.sec || (tx(x).o && !cache(x)));
}
const parlees = () => visibles().filter(x => x.k === 'r' && !cache(x) && !x.z && tx(x).o);
const ligne = i => P.l.find(x => x.i === i);
/* d'abord les phrases douteuses, dans l'ordre ; ensuite seulement les voix sans texte */
const trou = l => l.q && l.q[0] === 'trou';
/* Trois niveaux d'exigence. Mesuré sur des dialogues dont on connaît le texte : l'essentiel montre une réplique sur trois et la moitié des erreurs ; tout, trois répliques sur cinq et près de huit erreurs sur dix. */
const EXIGENCES = { 1: 30, 2: 20, 3: 15 }, exigence = () => EXIGENCES[P.exige] || 30, douteux = l => l.dt && !l.vu && !l.ed && l.dt.some(d => d >= exigence());
const aVerifier = () => P.l.filter(x => (x.q && x.q.length || x.k === 'r' && douteux(x)) && !dehors(x)).sort((a, b) => !!trou(a) - !!trou(b) || (a.a ?? 0) - (b.a ?? 0));

/* ── le texte ───────────────────────────────────────────── */
function typo(s, l) {
  s = s.replace(/'/g, '’').replace(/\.{3}/g, '…');
  if (l === 'es') return s.replace(/\s+([?!;:»])/g, '$1');
  s = s.replace(/\s*([?!;»])/g, '\u202f$1').replace(/«\s*/g, '«\u202f').replace(/\s+:/g, '\u00a0:').replace(/([?!])\u202f(?=[?!])/g, '$1').replace(/^\u202f/, '');
  return s;
}
/** en correction, les mots dont l'appli doute sont soulignés */
function avecDoutes(s, l) { const T = s.split(/(\s+|\[[^\]]*\])/), M = T.filter(m => m && m[0] !== '[' && /[\p{L}\p{N}]/u.test(m)); if (M.length !== l.dt.length) return morceaux(s, l.l || 'fr'); let k = 0; const e = exigence(); return T.map(m => !m ? '' : m[0] !== '[' && /[\p{L}\p{N}]/u.test(m) ? l.dt[k++] >= e ? el('u', { class: 'dt' }, typo(m, l.l)) : typo(m, l.l) : m[0] === '[' ? el('span', { class: 'perdu' }, m) : m); }
function morceaux(s, l) { return s.split(/(\[[^\]]+\])/).filter(Boolean).map(x => x[0] === '[' ? el('span', { class: 'perdu' }, x) : typo(x, l)); }
const FLOU = '[~]';                                    // un passage trop brouillé pour être écrit
const aLire = s => s.replace(/\[[^\]]*\]/g, ' ').replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();

