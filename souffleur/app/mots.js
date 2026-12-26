/* Reconnaître une langue et comparer deux phrases. Sert à la page et à l'atelier d'écoute. */
globalThis.Mots = (() => {
  const net = s => s.toLowerCase().replace(/’/g, "'").normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(Boolean);
  const LISTES = {
    es: 'el los las una y pero como mas muy yo tu ella mi su lo al del si porque cuando donde quien eso esto este esta hay ser estar tengo tiene quiero puedo vamos bueno claro entonces gracias hola senor senora usted ustedes ellos nosotros que para por con sin nada algo todo todos ya ahora aqui alli hacer hago dice digo dicho sabes sabe creo verdad mira oye tio hombre mujer casa miedo puerta perdon ha he han soy eres es somos son estoy estas me te se le de en a o e solo asi tan no vale venga dime digas oiga vaya monton alguien nadie nunca siempre tampoco tambien todavia verano',
    fr: "le les des du et ne pas qui je il elle on nous vous ils elles est sont ai as avons avez ont mais avec pour dans sur ce cette ca au aux mon ton son ma ta sa mes tes ses oui non bon alors quoi comment pourquoi merci bonjour monsieur madame c'est j'ai suis etais etait fait faire dit dis rien tout tous bien tres plus moi toi lui leur leurs votre notre une un parce quand donc voila faut peut veux veut sais sait la-bas ici encore jamais toujours a y en me te se de d'un d'une l'on qu'on qu'il etre avoir ensuite apres avant",
    en: 'the a an and you i he she it we they is are was were be been have has had do does did not no yes what who where when why how this that these those there here with for from of to in on at my your his her our their me him them can could will would should just like know think want go going got really okay oh well right because so but if or about',
    pt: 'o a os as um uma e mas nao sim eu tu ele ela voce voces nos eles elas isso isto esse essa este esta aqui ali la muito mais bem bom boa ja entao porque quando onde quem como estou esta estao sou es sao tenho tem quero pode vou vai fazer com sem para por de do da em no na obrigado obrigada ola tudo nada agora sempre nunca',
    it: 'il lo la i gli le un una e ma non si io tu lui lei noi voi loro questo questa quello quella qui li molto piu bene buono si perche quando dove chi come sono sei siamo ho hai ha abbiamo hanno voglio puo vado fare con senza per di del della in nel che cosa grazie ciao tutto niente adesso sempre mai allora',
    de: 'der die das den dem ein eine einen und aber nicht ja nein ich du er sie es wir ihr ist sind war bin bist habe hast hat haben was wer wo wann warum wie dies dieser mit fur von zu in auf mein dein sein kann will muss gut danke hallo alles nichts jetzt immer nie doch noch schon auch sehr mir mich dir',
  };
  const E = Object.fromEntries(Object.entries(LISTES).map(([k, v]) => [k, new Set(v.split(' '))]));
  /* langue la plus probable parmi celles qui sont permises, et si l'on en est sûr */
  const TOUTES = Object.keys(E);
  function langue(s, permises = ['fr', 'es']) {
    // une chanson, la radio, un voisin : quelques mots suffisent pour reconnaître une langue qu'on n'attendait pas
    if (permises.length < TOUTES.length) { const n = net(s).length; if (n >= 3) { const h = parmi(s, TOUTES); if (h.sur && !permises.includes(h.l) && h.ecart > (h.l === 'en' ? .26 : .4) && net(s).filter(m => E[h.l].has(m) && !permises.some(l => E[l].has(m))).length > 1) return h; } } return parmi(s, permises);
  }
  function parmi(s, permises) {
    const m = net(s), n = Math.max(1, m.length), p = {}; for (const l of permises) p[l] = 0; const plus = (l, r, k = 1.6) => { if (l in p) p[l] += (s.match(r) || []).length * k; };
    plus('es', /[ñ¿¡áíóú]/gi); plus('fr', /[èêçœàùûîôë]/gi); plus('fr', /(^|[^\p{L}])[ldjqcnmst]['’]/giu, 1); plus('pt', /[ãõç]/gi); plus('de', /[äöüß]/gi); plus('it', /[ìòàù]/gi, 1);
    for (const x of m) for (const l of permises) if (E[l]?.has(x)) p[l]++;
    const T = permises.map(l => [p[l], l]).sort((a, b) => b[0] - a[0]); const ecart = T.length < 2 ? T[0][0] : (T[0][0] - T[1][0]) / n; return { l: T[0][0] > 0 ? T[0][1] : permises[0], sur: ecart > (T.length < 2 ? 0 : .2), ecart, n: T[0][0] };
  }
  function ressemble(a, b) { // part des mots communs, dans l'ordre
    a = net(a); b = net(b); if (!a.length || !b.length) return a.length === b.length ? 1 : 0; let l = new Uint16Array(b.length + 1);
    for (const x of a) { const c = new Uint16Array(b.length + 1); for (let j = 0; j < b.length; j++) c[j + 1] = x === b[j] ? l[j] + 1 : Math.max(l[j + 1], c[j]); l = c; } return 2 * l[b.length] / (a.length + b.length);
  }
  const INVENTEES = /sous-?titr|radio-canada|amara\.org|merci d.avoir regard|abonnez-vous|n.oubliez pas de (vous abonner|liker)|subt[ií]tulos (realizados|por)|suscr[ií]bete|gracias por ver|soustitreur|❤️ par|^\W*(♪|musique)\W*$/i;
  /* une hésitation s'écrit comme on la dit dans la langue de la phrase */
  const EUH = /(^|[^\p{L}\p{N}'’-])(u+h+m*|u+m+|e+r+m+|heu+|eu+h+)(?![\p{L}\p{N}'’-])/giu, HESITE = { fr: 'euh', es: 'eh', it: 'eh', pt: 'hã', de: 'äh', en: 'uh' };
  const euh = (s, l) => (l === 'fr' || !l ? s.replace(/(^|[^\p{L}\p{N}])dix[ -]([789])(?!\d)/giu, (_, a, n) => a + '1' + n) : s).replace(EUH, (t, a, m) => { const h = HESITE[l] || 'euh'; return l === 'en' && /^u/i.test(m) ? t : a + (m[0] !== m[0].toLowerCase() ? h[0].toUpperCase() + h.slice(1) : h); });
  /* deux mots qui sonnent pareil s'écrivent pareil ici : « Saèbe » et « Saeb », « Samuel » et « Samu elle » */
  const son = s => net(s).map(m => m.replace(/ph/g, 'f').replace(/[ckq]u(?=[eiaoy])|qu|ck/g, 'k').replace(/ch/g, 'C').replace(/c(?=[eiy])|sc(?=[eiy])/g, 's').replace(/c/g, 'k').replace(/g(?=[eiy])/g, 'j').replace(/gu(?=[eiy])/g, 'g').replace(/eau|au/g, 'o').replace(/ou/g, 'U').replace(/oi/g, 'wa').replace(/(ai|ei)(?![nm])/g, 'e').replace(/(ain|ein|in|im|un|yn)(?![aeiouynm])/g, 'I').replace(/(an|en|am|em)(?![aeiouynm])/g, 'A').replace(/(on|om)(?![aeiouynm])/g, 'O').replace(/h/g, '').replace(/y/g, 'i').replace(/w/g, 'v').replace(/z/g, 's').replace(/x/g, 'ks').replace(/(.)\1+/g, '$1').replace(/(?<=..)(es|ent|[estdxp])$/, '')).join('');
  /** de 0 (même son) à 1 (rien à voir) */
  function ecartSon(a, b) { a = son(a); b = son(b); if (a === b) return 0; let l = Array.from({ length: b.length + 1 }, (_, j) => j); for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c.push(Math.min(c[j - 1] + 1, l[j] + 1, l[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))); l = c; } return l[b.length] / Math.max(1, a.length, b.length); }
  const connait = (m, l) => !!E[l]?.has(m);
  return { net, connait, langue, parmi, euh, ressemble, son, ecartSon, INVENTEES, LANGUES: TOUTES };
})();
