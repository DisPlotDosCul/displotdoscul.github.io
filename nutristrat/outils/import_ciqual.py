#!/usr/bin/env python3
"""Importe la table Ciqual 2025 (ANSES) dans nutristrat/data/aliments.json.

Les valeurs ne sont jamais retapées à la main : elles viennent du fichier XML officiel.
Usage (depuis nutristrat/) :
  1. Télécharger l'archive XML sur https://ciqual.anses.fr (page Téléchargement) et l'extraire avec 7-Zip.
  2. python3 outils/import_ciqual.py chemin/vers/le/dossier_xml

Licence : Licence Ouverte (Etalab). Citation : « Anses. 2025. Ciqual French food composition table. »

Codage des valeurs dans le JSON (conventions Ciqual, documentation 2025 § 3.2) :
  nombre  teneur moyenne pour 100 g de partie comestible
  null    teneur inconnue (tiret dans Ciqual) : ce n'est PAS un zéro
  "t"     traces : détecté sans être quantifiable, ou très faible mais non nul
  "<x"    teneur inférieure à x (valeur maximale)
Code de confiance par valeur (A très fiable à D moins fiable, « - » si absent).
"""
from decimal import Decimal
import json
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

VERSION_CIQUAL = "2025_11_03"

# Constituants gardés : identifiant NutriStrat → code constituant Ciqual.
CONSTITUANTS = [
    ("energie_kcal", 328), ("eau", 400),
    ("proteines", 25000),
    ("glucides", 31000), ("sucres", 32000), ("fructose", 32210), ("galactose", 32220), ("glucose", 32250),
    ("lactose", 32410), ("maltose", 32430), ("saccharose", 32480), ("amidon", 33110), ("polyols", 34000),
    ("fibres", 34100),
    ("lipides", 40000), ("ags", 40302), ("agmi", 40303), ("agpi", 40304),
    ("ag_4_0", 40400), ("ag_6_0", 40600), ("ag_8_0", 40800), ("ag_10_0", 41000), ("ag_12_0", 41200),
    ("ag_14_0", 41400), ("ag_16_0", 41600), ("ag_18_0", 41800), ("ag_oleique", 41819),
    ("ag_linoleique", 41826), ("ag_ala", 41833), ("ag_arachidonique", 42046), ("ag_epa", 42053), ("ag_dha", 42263),
    ("cholesterol", 75100),
    ("sel", 10004), ("sodium", 10110), ("magnesium", 10120), ("phosphore", 10150), ("chlorure", 10170),
    ("potassium", 10190), ("calcium", 10200), ("manganese", 10251), ("fer", 10260), ("cuivre", 10290),
    ("zinc", 10300), ("selenium", 10340), ("iode", 10530),
    ("vit_a", 51104), ("retinol", 51200), ("beta_carotene", 51330),
    ("vit_d", 52100), ("vit_d2", 52200), ("vit_d3", 52300),
    ("vit_e_alpha", 71010), ("vit_e", 53100),
    ("vit_k1", 54101), ("vit_k2", 54104), ("vit_c", 55100),
    ("vit_b1", 56100), ("vit_b2", 56200), ("vit_b3", 56310), ("vit_b5", 56400), ("vit_b6", 56500),
    ("vit_b9_dfe", 56702), ("vit_b9", 56700), ("vit_b12", 56600),
]

# Familles NutriStrat, par sous-sous-groupe (6 chiffres) ou sous-groupe (4 chiffres) Ciqual.
# Ce qui n'est pas listé (plats composés, biscuits, confiseries, sodas, alcools, sauces…) n'est pas importé :
# l'explorateur sert à choisir des ingrédients de base.
FAMILLES = {
    "020101": "legumes", "020102": "legumes", "020104": "legumes", "020105": "legumes",
    "020103": "legumes-deshydrates",
    "0202": "tubercules",
    "020301": "legumineuses", "020302": "legumineuses", "020303": "legumineuses-seches",
    "020401": "fruits", "020402": "compotes", "020403": "fruits", "020405": "fruits", "020406": "fruits",
    "020404": "fruits-seches",
    "0205": "oleagineux",
    "030101": "cereales", "030102": "cereales-crues",
    "030201": "pains", "030202": "biscottes",
    "0304": "farines",
    "0401": "viandes", "0402": "viandes-crues",
    "0405": "poissons", "0406": "poissons-crus",
    "0407": "fruits-de-mer", "0408": "fruits-de-mer-crus",
    "0409": "produits-de-la-mer",
    "0410": "oeufs",
    "0411": "vegetarien", "1009": "vegetarien",
    "0501": "laits",
    "050201": "yaourts", "050202": "fromages-blancs",
    "0503": "fromages", "0504": "cremes",
    "0601": "eaux",
    "060201": "jus", "060205": "boissons-vegetales", "060206": "cafe-the",
    "0701": "sucres", "0702": "chocolat",
    "0901": "matieres-grasses", "0902": "huiles", "0903": "matieres-grasses", "0904": "huiles-de-poisson",
    "0905": "matieres-grasses",
    "1002": "condiments", "1003": "aides-culinaires", "1005": "epices",
    "100601": "herbes-fraiches", "100602": "herbes-sechees", "1007": "algues",
    "1004": "sels",
}

# Quelques aliments gardés un par un, hors de leur famille Ciqual : les sauces dont les recettes ont besoin
# pour l'umami et le sel (leur sel est compté dans le budget du plat).
CODES = {
    11104: "condiments",  # Sauce soja, préemballée
    11112: "condiments",  # Harissa (sauce au piment), préemballée
    11194: "condiments",  # Sauce nuoc mâm ou sauce au poisson, préemballée
}


def texte(e, tag):
    return (e.findtext(tag) or "").strip()


def valeur(brut):
    """Valeur Ciqual → codage JSON (voir en tête)."""
    s = " ".join(brut.split())
    if s in ("", "-"):
        return None
    if s.lower() == "traces":
        return "t"
    if s.startswith("<"):
        # Écriture décimale du nombre tel que Ciqual le donne (jamais « 5e-05 »).
        return "<" + format(Decimal(s[1:].strip().replace(",", ".")), "f")
    return float(s.replace(",", "."))


def famille(alim):
    code = int(texte(alim, "alim_code"))
    if code in CODES:
        return CODES[code]
    for cle in (texte(alim, "alim_ssssgrp_code"), texte(alim, "alim_ssgrp_code")):
        if cle in FAMILLES:
            return FAMILLES[cle]
    return None


def main(dossier):
    d = Path(dossier)
    alims = ET.parse(d / f"alim_{VERSION_CIQUAL}.xml").getroot()
    gardes = {}
    for a in alims:
        f = famille(a)
        if f:
            code = int(texte(a, "alim_code"))
            gardes[code] = {"c": code, "n": texte(a, "alim_nom_fr"), "f": f, "sg": texte(a, "alim_ssgrp_code")}

    index = {code: i for i, (_, code) in enumerate(CONSTITUANTS)}
    valeurs = {code: [None] * len(CONSTITUANTS) for code in gardes}
    confiance = {code: ["-"] * len(CONSTITUANTS) for code in gardes}
    for _, compo in ET.iterparse(d / f"compo_{VERSION_CIQUAL}.xml"):
        if compo.tag != "COMPO":
            continue
        a, c = int(texte(compo, "alim_code")), int(texte(compo, "const_code"))
        if a in gardes and c in index:
            valeurs[a][index[c]] = valeur(compo.findtext("teneur") or "")
            confiance[a][index[c]] = texte(compo, "code_confiance") or "-"
        compo.clear()

    aliments = []
    for code in sorted(gardes):
        al = gardes[code]
        v = [int(x) if isinstance(x, float) and x.is_integer() else x for x in valeurs[code]]
        aliments.append({**al, "v": v, "q": "".join(confiance[code])})

    sortie = {
        "schema": "nutristrat.ciqual/1",
        "source": "Anses. 2025. Ciqual French food composition table",
        "doi": "https://doi.org/10.5281/zenodo.17550133",
        "licence": "Licence Ouverte (Etalab)",
        "version": VERSION_CIQUAL,
        "pour": "100 g de partie comestible",
        "constituants": [cid for cid, _ in CONSTITUANTS],
        "aliments": aliments,
    }
    cible = Path(__file__).resolve().parent.parent / "data" / "aliments.json"
    cible.write_text(json.dumps(sortie, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{len(aliments)} aliments, {len(CONSTITUANTS)} constituants → {cible} ({cible.stat().st_size // 1024} Ko)")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
