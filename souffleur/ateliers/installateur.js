// Le seul atelier qui parle à internet : il télécharge les modèles, et rien d'autre. Il ne reçoit jamais ni son, ni texte, ni nom :
// la page ne lui envoie que la liste de ce qu'il faut installer. Il s'arrête dès que c'est fait.
import { installer } from './reserve.js';
onmessage = async e => { let av = 0; try { await installer(e.data.groupes.filter(g => typeof g === 'string'), p => { const t = Date.now(); if (t - av > 120 || p === 1) { av = t; postMessage({ p }); } }); postMessage({ fait: 1 }); } catch (x) { postMessage({ err: String(x?.message || x) }); } };
postMessage({ bonjour: 1 });
