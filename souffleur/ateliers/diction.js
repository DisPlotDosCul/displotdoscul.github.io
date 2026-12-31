// Bien prononcer. Les comédiens ont appris à lire tout seuls, et se trompent toujours sur les mêmes mots : « fille » dit [fil], « écho » dit [écho], « tabac » avec son c…
// On leur récrit ces mots-là comme ils doivent les entendre. Le texte affiché, lui, ne change pas.
// Chaque écriture a été choisie en l'écoutant avec un reconnaisseur de sons du français, sur plusieurs voix (docs/souffleur/VOIX.md). On n'ajoute un mot qu'après l'avoir mesuré.

/* ── les nombres ── */
const U = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize'], D = { 2: 'vingt', 3: 'trente', 4: 'quarante', 5: 'cinquante', 6: 'soixante' };
function cent(n) {
  if (n < 17) return U[n]; if (n < 20) return 'dix-' + U[n - 10];
  if (n < 100) { const d = Math.floor(n / 10), u = n % 10; if (d === 7 || d === 9) { const r = cent(10 + u); return d === 7 ? (u === 1 ? 'soixante et onze' : 'soixante-' + r) : 'quatre-vingt-' + r; } if (d === 8) return u ? 'quatre-vingt-' + U[u] : 'quatre-vingts'; return D[d] + (u === 1 ? ' et un' : u ? '-' + U[u] : ''); }
  const c = Math.floor(n / 100), r = n % 100; return (c > 1 ? U[c] + ' ' : '') + 'cent' + (c > 1 && !r ? 's' : '') + (r ? ' ' + cent(r) : '');
}
export function enLettres(n) {
  if (n < 1000) return cent(n); const m = Math.floor(n / 1e6), k = Math.floor(n % 1e6 / 1000), r = n % 1000, O = [];
  if (m) O.push(cent(m) + (m > 1 ? ' millions' : ' million')); if (k) O.push(k > 1 ? cent(k).replace(/s$/, k % 100 === 80 || k % 100 === 0 ? '' : 's') + ' mille' : 'mille'); if (r) O.push(cent(r)); return O.join(' ');
}
const rang = (n, f) => n === 1 ? (f ? 'première' : 'premier') : enLettres(n).replace(/s$/, m => n % 10 === 3 ? m : '').replace(/e$/, '').replace(/cinq$/, 'cinqu').replace(/neuf$/, 'neuv') + 'ième';
const chiffres = t => t
  .replace(/(\d)[\u00a0\u202f ](?=\d{3}(?!\d))/g, '$1')
  .replace(/\b(\d{1,2})\s*h\s*(\d{2})?(?![\p{L}\d])/gu, (_, h, n) => `${h} heure${+h > 1 ? 's' : ''}${+n ? ' ' + +n : ''}`)
  .replace(/\b(\d{1,4})(ers?|res?|ères?|ndes?|nds?|es?|è|èmes?|emes?|ème)(?![\p{L}\d])/gu, (_, n, s) => rang(+n, /^(re|ère)/.test(s)))
  .replace(/(\d+),(\d{2})\s*€/g, (_, a, b) => `${a} euro${+a > 1 ? 's' : ''}${+b ? ' ' + +b : ''}`)
  .replace(/(\d)\s*%/g, '$1 pour cent').replace(/(\d)\s*€/g, '$1 euros').replace(/(\d)\s*°\s*C?\b/g, '$1 degrés')
  .replace(/(\d+),(\d+)/g, (_, a, b) => `${a} virgule ${b.replace(/^0+/, z => 'zéro '.repeat(z.length))}`)
  .replace(/\d+/g, m => m.length > 9 ? [...m].map(c => U[c]).join(' ') : m.length > 1 && m[0] === '0' ? [...m.match(/^0+/)[0]].map(() => 'zéro').join(' ') + (+m ? ' ' + enLettres(+m) : '') : enLettres(+m));

/* ── les mots, un par un ── */
const MOTS = Object.fromEntries(`fille:fiye bille:biille coquille:coquiyy chenille:cheniyy cheville:cheviye gentille:gentiyy myrtille:myrtiyy vanille:vaniyy béquille:béquiyy habille:habiyy déshabille:déshabiyy maquille:maquiyy pastille:pastiye camille:camiye
quille:quiille aiguille:aiguiye lentille:lentiyy bastille:bastiye ouille:ou-ye couille:couye seuil:seuye accueil:akeuye recueil:rekeuye deuil:deuye orgueil:orgueuye chevreuil:chevreuille écho:éco
orchestre:orquêstre chorale:corale chœur:kœur choeur:kœur chaos:caot chaotique:caotique orchidée:orkidée lichen:likène tabac:taba estomac:êstoma banc:bant croc:cro drap:dra sirop:siro outil:outi gentil:genti fusil:fusi
cul:cu camp:quant loup:lou clef:clé nerf:nèr cerf:cêr œufs:eux oeufs:eux bœufs:beux plomb:pllon instinct:instaint net:nète ours:ource short:chorte bus:busse os:osse août:oute sept:sète tennis:ténice automne:autone
poêle:poile moelle:moualle femme:fame oignon:onion paon:pant faon:fant gageure:gajure abbaye:abéi yaourt:yahourte symptôme:sainptome monsieur:meussieu puisque:puiske soixante:soiçante soixantaine:soiçantaine aquarium:akoiriome
chier:chié enivrer:ant-nivré euh:œuh ben:baint nan:nant pff:pfeu pfff:pfeu hé:é beuh:beu chelou:cheulou seum:ceume mail:mèl week-end:ouikènde burger:beurgueur hamburger:ambeurgueur iphone:aïe-fone youtube:youtoube
interview:interviou live:lahive jazz:djaze job:djôbe jean:djine jeans:djine clown:clouhne coach:cotche foot:foute hall:ole rhum:rome skate:skète basket:baskette playlist:plailiste feedback:fidebaque look:louque meeting:miting
manager:manadjeur sandwich:sandouitch hockey:okè burn-out:beurne-aoute loïc:lo-ic vincent:vainssant benjamin:bainjamaint caen:kant metz:mèce lyon:llyon fils:fisse heu:œuh porc:por`.split(/\s+/).map(x => x.split(':')));
/* des familles entières de mots */
const FAMILLES = [[/^chorégraph/, 'corégraf'], [/^archéo/, 'arkéo'], [/^schizophr/, 'skizofr'], [/^baptis/, 'batis'], [/^baptêm/, 'batêm'], [/^(re)?condamn/, 'condan']];
/* « ils parlent » : la fin ne se dit pas. Ces mots-ci, si. */
const DITS = new Set(`souvent argent président vice-président présent accident content client différent agent laurent excellent précédent vincent talent orient évident patient équivalent accent intelligent continent conséquent violent parent incident occident récent permanent conscient absent innocent urgent serpent décident adolescent couvent prudent sergent résident fréquent inconscient lorient concurrent compétent cohérent transparent florent pertinent inconvénient coefficient torrent impatient indifférent influent excédent contingent récurrent régent apparent ardent imminent récipient affluent mécontent éminent incompétent ingrédient quotient décent divergent omniprésent indécent adhérent insolent convergent consent ressent référent réticent antécédent éloquent inhérent virulent incohérent intermittent turbulent subconscient trident latent adjacent pourcent déficient impertinent auvent efficient crescent omniscient fluorescent évent ambivalent coprésident tangent cent vent lent dent sent ment gent pent quent bent kant fant pant kènt ouvent advent détergent négligent astringent contient tient vient convient devient revient parvient obtient soutient maintient retient entretient détient appartient intervient provient prévient souvient survient abstient subvient`.split(' '));
const VERBES = /^(ai|for|expri|affir|dor|transfor|ani|récla|cal|consu|enta|sè|suppri|allu|fu|impri|résu|esti|assu|confir|défor|ar|pri|bla|infor|confor|endor|fil|ra|ri|procla|accla|diffa|entame)ment$/;
const muette = m => m.length > 4 && m.endsWith('ent') && (m.endsWith('ment') ? VERBES.test(m) : !DITS.has(m) && !DITS.has(m.replace(/^(im|in|mal|non-)/, '')));
const bas = m => m.toLowerCase().replace(/[’]/g, "'");
/** un mot, tel que le comédien doit le lire */
function mot(m) {
  const b = bas(m), un = MOTS[b] || (/[sx]$/.test(b) ? MOTS[b.slice(0, -1)] : null); if (b === 'jean' && m[0] === 'J') return m; let r = un; if (!r) for (const [f, v] of FAMILLES) if (f.test(b)) { r = b.replace(f, v); break; } if (!r && muette(b)) r = b.endsWith('aient') ? b.slice(0, -3) + 't' : b.slice(0, -2); if (!r) return m; return m[0] !== m[0].toLowerCase() && r[0] !== 'œ' ? r[0].toUpperCase() + r.slice(1) : r; /* « Œ » en capitale, ils ne le lisent pas */
}

/* ── ce qui dépend du mot d'après ── */
const VOY = '[aàâeéèêëiîïoôuûyœæ]', SANS = '(?:(?:et|ou|à|au|aux|en|est|il|elle|ils|elles|on|avec|alors|y|a|ont|aussi|ici|euh|eux|de|des|du|d|dans|qui|que|pour|par|plus|mais|je|tu|nous|vous|sur|c|ça|ce|moins|sans|si|puis|donc|car|sont|se|s|pas)(?![\\p{L}]))';
const NOM_V = new RegExp(`^[ \\u00a0\\u202f](?!${SANS})(?=${VOY}|h(?:eure|omme|abitant|istoire|ectare|ôtel|iver|uître))`, 'iu'), NOM_C = new RegExp(`^[ \\u00a0\\u202f](?!${SANS})(?=\\p{L})`, 'iu');
const SUIVI = { six: ['size', 'si', 'siçe'], dix: ['dize', 'di', 'diss'], huit: ['huite', 'huit', 'huite'], neuf: ['neuve', 'neuf', 'neuf'] };
const avecLaSuite = t => t
  .replace(/(?<![\p{L}])dix-sept(?![\p{L}])/giu, 'dissète').replace(/(?<![\p{L}])dix-huit(?![\p{L}])/giu, 'dize-huite').replace(/(?<![\p{L}])dix-neuf(?=[ \u00a0\u202f](?:ans|heures)(?![\p{L}]))/giu, 'dize-neuve').replace(/(?<![\p{L}])dix-neuf(?![\p{L}])/giu, 'dize-neuf')
  .replace(/(?<![\p{L}])(six|dix|huit|neuf)(?![\p{L}]|-\p{L})/giu, (m, _, i, s) => { const [v, c, seul] = SUIVI[m.toLowerCase()], a = s.slice(i + m.length), r = m.toLowerCase() === 'neuf' ? (/^[ \u00a0\u202f](ans|heures)(?![\p{L}])/iu.test(a) ? v : c) : NOM_V.test(a) ? v : NOM_C.test(a) ? c : seul; return m[0] === m[0].toLowerCase() ? r : r[0].toUpperCase() + r.slice(1); })
  .replace(/(?<![\p{L}])(aux|des|les|ces|mes|tes|ses|nos|vos|leurs) os(?![\p{L}])/giu, '$1 eaux')
  .replace(new RegExp(`(?<![\\p{L}])(con|cons)(?= (?:${VOY}|h))`, 'giu'), '$1,') /* sinon : « connou quoi » */
  .replace(/quatre-vingts ?(?= (?:ans|euros|heures)(?![\p{L}]))/giu, m => m[0] + 'uatre vin z').replace(/ z (?=ans|euros|heures)/g, ' z');
/** le texte à dire, en français */
export const bienDire = t => avecLaSuite(chiffres(t.replace(/’/g, "'"))).replace(/\p{L}+(?:-(?:end|ends|out|outs))?/gu, mot);
