// @ts-check
// Exclusions : aliments retirés à la demande, alimentation végétarienne ou végétalienne (végan), et les 14 allergènes
// à déclaration obligatoire en Europe (règlement (UE) 1169/2011, annexe II).
// Le repérage se fait d'après la famille et le nom de l'aliment dans Ciqual. Ciqual ne dit rien des traces, ni de la
// recette exacte d'un produit de marque : l'appli écarte large (en cas de doute, l'aliment est retiré) et rappelle
// que l'étiquette fait foi.

/** @typedef {import("./aliments.js").Aliment} Aliment */

/**
 * @typedef {Object} Exclusions
 * @property {Set<number>} aliments codes Ciqual retirés à la demande
 * @property {"omnivore" | "vegetarien" | "vegetalien" | "nr" | null} regime repris du profil (« Vous mangez… »)
 * @property {Set<string>} allergenes identifiants de ALLERGENES
 */

/** Lettre avant ou après : les mots sont repérés entiers (« beurre » ne doit pas prendre « doubeurre »). */
const AVANT = "(?<!\\p{L})";
const APRES = "(?!\\p{L})";
/** @param {string} mots */
const mot = (mots) => new RegExp(`${AVANT}(?:${mots})${APRES}`, "iu");

/**
 * Les 14 allergènes, dans l'ordre de l'annexe II. Pour chacun : familles Ciqual entières, mots dans le nom,
 * et exceptions (« sans soja », « noix de coco », qui n'est pas un fruit à coque au sens du règlement).
 * @type {{ id: string, nom: string, detail?: string, familles?: string[], mots?: RegExp, sauf?: RegExp }[]}
 */
export const ALLERGENES = [
  { id: "gluten", nom: "Gluten", detail: "blé, seigle, orge, avoine, épeautre, kamut",
    familles: ["pains", "biscottes"],
    mots: mot("blé|froment|seigle|orge|avoine|épeautre|kamut|pâtes?|semoule|boulgour|couscous|pain|pains|biscuits?|gâteaux?|crackers?|croûtons?|gressins?|seitan|pizza|chapelure|muesli|céréales|malt|bière|miso|sauce soja|nouilles|vermicelles?|lasagnes?|raviolis?|tortellinis?|farine|farines|brioche|viennoiserie|croissant|crêpe|galette|chocolatée? biscuitée|gaufrettes?|panée?s?|beignets?|à la romaine"),
    sauf: /farine de (riz|maïs|sarrasin|pois chiche|châtaigne|soja|lupin|coco|manioc|millet|quinoa|teff)|vermicelles? de (riz|soja)|nouilles de riz|semoule de maïs|polenta|sans gluten|galettes? de (riz|maïs)|pâte d'arachide|pâte de (sésame|curry|amande|noisette|coing|fruits?)/iu },
  { id: "crustaces", nom: "Crustacés",
    mots: mot("crevettes?|crabes?|tourteaux?|homards?|langoustes?|langoustines?|écrevisses?|araignée de mer|fruits de mer|surimi") },
  { id: "oeufs", nom: "Œufs", familles: ["oeufs"],
    mots: mot("œufs?|oeufs?|mayonnaise|brioche|meringue|omelette|quiche|crêpe|gâteaux?|biscuits?|madeleine|génoise|flan|pâtes fraîches|béarnaise|aïoli") },
  { id: "poissons", nom: "Poissons", familles: ["poissons", "poissons-crus", "huiles-de-poisson"],
    mots: mot("poissons?|anchois|nuoc[- ]?m[aâ]m|sauce poisson|surimi|thon|saumon|sardines?|maquereaux?|morue|cabillaud|harengs?|truite|caviar|œufs de lump|tarama|terrine de fruits de mer"),
    sauf: /caviar d'aubergines?|groseilles? à maquereau/iu },
  { id: "arachides", nom: "Arachides (cacahuètes)", mots: mot("arachides?|cacahuètes?|cacahouètes?") },
  { id: "soja", nom: "Soja", mots: mot("soja|tofu|tempeh|edamame|miso|tamari|natto"), sauf: /sans soja/iu },
  { id: "lait", nom: "Lait", detail: "lactose compris",
    mots: mot("lait|laits|laitière?|lacté|lactosérum|caséine|fromages?|beurre|crème|yaourts?|yogourts?|beurré|béchamel|chocolat au lait|chantilly|mozzarella|parmesan|feta|ricotta|mascarpone|emmental|comté|gruyère|camembert|brie|roquefort|chèvre|brebis|raclette|petit-suisse|faisselle|kéfir|babeurre|ghee"),
    sauf: /lait de coco|laits? (végétal|de soja|d'amande|d'avoine|de riz)|boisson (au|à l'|aux|végétale)|pomme de lait|beurre de (cacahuète|cacao|karité|noix|amande|noisette|cajou|sésame)|huile ou beurre de|haricots? beurre|crème de (soja|coco|marrons?|riz|avoine|amande|cajou)|"crème de soja"|spécialité végétale|type fromage/iu },
  { id: "fruits_a_coque", nom: "Fruits à coque", detail: "amande, noisette, noix, cajou, pécan, noix du Brésil, pistache, macadamia",
    mots: mot("amandes?|noisettes?|noix|cajou|pécan|pistaches?|macadamia|praliné|pralin|nougat|massepain|frangipane|gianduja|fruits à coques?"),
    sauf: /noix de (coco|muscade)|amande immature|noix et corail|à la noix|veau, noix|pommes? de terre noisettes?/iu },
  { id: "celeri", nom: "Céleri", detail: "bouillons compris, qui en contiennent souvent", mots: mot("céleri|celeri|céleri-rave|celeri-rave|bouillons?") },
  { id: "moutarde", nom: "Moutarde", mots: mot("moutardes?|mayonnaise|vinaigrette|rémoulade") },
  { id: "sesame", nom: "Sésame", mots: mot("sésame|tahin|tahini|halva|gomasio"), sauf: /sans sésame/iu },
  { id: "sulfites", nom: "Sulfites", detail: "Ciqual ne les mesure pas : vin, vinaigres, cidre, bière, fruits séchés, tomates séchées, conserves au vinaigre et moutarde sont écartés",
    familles: ["fruits-seches"],
    mots: mot("vins?|vinaigres?|cidre|bière|cornichons?|câpres|au vinaigre|moutardes?|abricots? secs?|raisins? secs?|tomates? séchées?") },
  { id: "lupin", nom: "Lupin", mots: mot("lupin") },
  { id: "mollusques", nom: "Mollusques",
    mots: mot("moules?|huîtres?|saint-jacques|pétoncles?|calmars?|calamars?|encornets?|seiches?|poulpes?|pieuvres?|bulots?|buccins?|bigorneaux?|palourdes?|praires?|clams?|coques|escargots?|ormeaux?|oursins?|fruits de mer"),
    sauf: /fruits à coques?/iu },
];

/** Familles retirées d'une alimentation végétarienne : viandes, poissons, fruits de mer. */
const FAMILLES_CHAIR = new Set(["viandes", "viandes-crues", "poissons", "poissons-crus", "fruits-de-mer", "fruits-de-mer-crus", "produits-de-la-mer", "huiles-de-poisson"]);
/** Chair animale nommée dans un aliment d'une autre famille (bouillon de bœuf, gélatine…). */
const MOTS_CHAIR = mot("bœuf|boeuf|veau|porc|poulet|volaille|dinde|canard|agneau|mouton|lapin|jambon|lardons?|lard|lardée?s?|saindoux|suif|gélatine|anchois|thon|saumon|poissons?|crevettes?|nuoc[- ]?m[aâ]m|bacon|chorizo|saucisses?|saucisson|viande|abats|foie gras");
const SAUF_CHAIR = /c(?:oe|œ)ur de b(?:oe|œ)uf/iu;
/** Produits animaux sans chair : retirés d'une alimentation végétalienne (végan), en plus de tout ce qui est d'origine animale. */
const MOTS_ANIMAUX = mot("œufs?|oeufs?|miel|gelée royale|pollen|mayonnaise|brioche|meringue|lactosérum|caséine");
const SAUF_ANIMAUX = /melon miel|c(?:oe|œ)ur de b(?:oe|œ)uf/iu;

/**
 * L'aliment contient-il cet allergène, d'après sa famille et son nom ?
 * @param {Aliment} al
 * @param {typeof ALLERGENES[number]} a
 * @returns {boolean}
 */
function contient(al, a) {
  if (a.familles?.includes(al.famille)) return true;
  if (!a.mots || !a.mots.test(al.nom)) return false;
  if (!a.sauf) return true;
  // Une exception ne vaut que si plus aucun mot ne reste une fois les passages d'exception retirés.
  const reste = al.nom.replace(new RegExp(a.sauf.source, "giu"), " ");
  return a.mots.test(reste);
}

/**
 * Les allergènes de l'aliment repérés par l'appli (lait, gluten…), dans l'ordre de l'annexe II.
 * @param {Aliment} al
 * @returns {string[]} identifiants
 */
export function allergenesDe(al) {
  /** @type {string[]} */
  const l = [];
  for (const a of ALLERGENES) {
    // Les familles laitières d'origine animale contiennent du lait, quel que soit leur nom.
    if (a.id === "lait" && al.origine === "animale" && ["laits", "yaourts", "fromages-blancs", "fromages", "cremes"].includes(al.famille)) { l.push(a.id); continue; }
    // Une boisson ou une spécialité végétale n'est pas un laitage, même rangée avec eux.
    if (a.id === "lait" && al.origine === "vegetale" && ["laits", "yaourts", "fromages-blancs", "fromages", "cremes"].includes(al.famille)) continue;
    // « Noix » d'une coquille Saint-Jacques ou d'un morceau de viande : pas un fruit à coque.
    if (a.id === "fruits_a_coque" && /^(fruits-de-mer|viandes)/.test(al.famille)) continue;
    if (contient(al, a)) l.push(a.id);
  }
  // Mollusques et crustacés cuits ou crus sans nom reconnu : on écarte pour les deux, par prudence.
  if (["fruits-de-mer", "fruits-de-mer-crus"].includes(al.famille) && !l.includes("crustaces") && !l.includes("mollusques")) l.push("crustaces", "mollusques");
  return l;
}

/**
 * L'aliment convient-il à une alimentation végétarienne (ni viande, ni poisson, ni fruits de mer) ?
 * Les fromages faits avec de la présure animale ne sont pas repérés : c'est dit à l'écran.
 * @param {Aliment} al
 */
export function estVegetarien(al) {
  if (FAMILLES_CHAIR.has(al.famille)) return false;
  if (MOTS_CHAIR.test(al.nom.replace(new RegExp(SAUF_CHAIR.source, "giu"), " "))) return false;
  return true;
}

/**
 * L'aliment convient-il à une alimentation végétalienne (végan : rien d'origine animale) ?
 * @param {Aliment} al
 */
export function estVegetalien(al) {
  if (!estVegetarien(al) || al.origine === "animale") return false;
  if (MOTS_ANIMAUX.test(al.nom.replace(new RegExp(SAUF_ANIMAUX.source, "giu"), " "))) return false;
  if (allergenesDe(al).includes("lait")) return false;
  // Chocolat : seul le chocolat noir ou le cacao peut être sans lait (l'étiquette le dira).
  if (al.famille === "chocolat" && !/noir|cacao/iu.test(al.nom)) return false;
  return true;
}

/**
 * Exclusions vides : rien n'est retiré.
 * @returns {Exclusions}
 */
export function aucuneExclusion() {
  return { aliments: new Set(), regime: null, allergenes: new Set() };
}

/**
 * Y a-t-il au moins une exclusion active ?
 * @param {Exclusions} ex
 */
export function exclusionsActives(ex) {
  return ex.aliments.size > 0 || ex.allergenes.size > 0 || ex.regime === "vegetarien" || ex.regime === "vegetalien";
}

/**
 * Pourquoi l'aliment est retiré, ou null s'il est gardé. Le premier motif trouvé : retiré à la main, régime, allergène.
 * @param {Aliment} al
 * @param {Exclusions} ex
 * @returns {string | null} « retiré à votre demande », « pas végétarien », « contient : lait, gluten »
 */
export function motifExclusion(al, ex) {
  if (ex.aliments.has(al.code)) return "retiré à votre demande";
  if (ex.regime === "vegetalien" && !estVegetalien(al)) return "pas végétalien";
  if (ex.regime === "vegetarien" && !estVegetarien(al)) return "pas végétarien";
  if (ex.allergenes.size) {
    const l = allergenesDe(al).filter((id) => ex.allergenes.has(id));
    if (l.length) return "contient : " + l.map((id) => (ALLERGENES.find((a) => a.id === id)?.nom ?? id).toLowerCase()).join(", ");
  }
  return null;
}

/**
 * Un filtre à passer aux classements : garde les aliments qui ne sont pas exclus.
 * @param {Exclusions} ex
 * @returns {(al: Aliment) => boolean}
 */
export function filtreExclusions(ex) {
  if (!exclusionsActives(ex)) return () => true;
  return (al) => motifExclusion(al, ex) === null;
}
