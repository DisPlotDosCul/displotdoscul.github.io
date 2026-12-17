"""Recalibrage de Does the Dog Die avec les votes de sévérité (docs/AGES.md, point 3).

Compare, pour chaque film qui a un âge vérifié (complements.json → fiches → age), l'âge que donnerait
la grille du Ciné-club à partir des votes Does the Dog Die gardés dans outils-ddtd/brut.json.
Aucune requête réseau : tout vient des fichiers du dépôt. Écrit outils-ddtd/recalibrage.md.

    python3 outils-ddtd/recalibrer.py
"""
import json
import statistics
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "outils-ddtd"))
from recuperer import SEUIL_OUI, RAPPORT, sujet_de  # noqa: E402

# Même grille que AGE_G dans carnet-de-films/index.html : âge selon l'intensité 1, 2, 3.
GRILLE = {
    "peur": (0, 6, 12), "danger": (0, 9, 12), "mort": (0, 6, 9), "violence": (6, 12, 16),
    "suicide": (12, 14, 16), "automut": (12, 16, 16), "tca": (12, 14, 16), "sexuel": (12, 16, 18),
    "famille": (12, 14, 16), "drogue": (0, 12, 16), "discri": (0, 12, 16),
}
# Niveaux de sévérité de Does the Dog Die → intensité du Ciné-club (1 évoqué, 2 montré, 3 intense).
# Trois niveaux (Implied / Depicted / Excessive…) : 1, 2, 3. Quatre niveaux (Mentioned / Aftermath /
# Depicted / Brutal…) : le deuxième reste « évoqué » sauf s'il dit déjà « montré » (Mild, Harmless…).
QUATRE = {"aftermath": 1, "background": 1, "mentioned": 1, "implied": 1, "harmless": 1}


def niveau(levels, i):
    if len(levels) == 3:
        return i + 1
    if i == 0:
        return 1
    if i == len(levels) - 1:
        return 3
    if i == 1 and (levels[1] or "").lower() in QUATRE:
        return 1
    return 2


def intensite(sev, min_votes):
    """Intensité médiane des votes de sévérité, ou None s'il y en a trop peu."""
    if not sev or (sev.get("total") or 0) < min_votes:
        return None
    votes = []
    for i, n in enumerate(sev.get("counts") or []):
        votes += [niveau(sev["levels"], i)] * int(n or 0)
    return round(statistics.median(votes)) if votes else None


def age_ddtd(stats, regle):
    pa = {}
    for nom, oui, non, sev in stats:
        if oui < SEUIL_OUI or oui < RAPPORT * non:
            continue
        k = sujet_de(nom)
        if k not in GRILLE:
            continue
        n = intensite(sev, regle["min_votes"])
        if n is None:
            n = regle["defaut"]
        if n:
            pa[k] = max(pa.get(k, 0), n)
    return max([GRILLE[k][n - 1] for k, n in pa.items()] or [0]), pa


REGLES = [
    {"nom": "Sans votes de sévérité : tout sujet compte « montré »", "min_votes": 10**9, "defaut": 2},
    {"nom": "Sévérité médiane dès 1 vote, sinon « montré »", "min_votes": 1, "defaut": 2},
    {"nom": "Sévérité médiane dès 3 votes, sinon « montré »", "min_votes": 3, "defaut": 2},
    {"nom": "Sévérité médiane dès 3 votes, sinon « évoqué »", "min_votes": 3, "defaut": 1},
    {"nom": "Seulement les sujets avec 3 votes de sévérité ou plus", "min_votes": 3, "defaut": 0},
]


def main():
    fiches = json.loads((ROOT / "carnet-de-films/complements.json").read_text(encoding="utf-8"))["fiches"]
    brut = json.loads((ROOT / "outils-ddtd/brut.json").read_text(encoding="utf-8"))
    verif = {k: v["age"]["c"] for k, v in fiches.items() if isinstance(v.get("age"), dict) and v["age"].get("c") is not None and k in brut}
    lignes = ["# Recalibrage de Does the Dog Die", "",
              f"{len(verif)} films ont à la fois un âge vérifié et des votes Does the Dog Die. "
              "Écart = âge calculé depuis Does the Dog Die moins âge vérifié.", "",
              "| Règle | Écart moyen | Écart absolu moyen | À 2 ans près | Trop haut de 4 ans ou plus | Trop bas de 4 ans ou plus |",
              "| --- | --- | --- | --- | --- | --- |"]
    details = {}
    for r in REGLES:
        ecarts = []
        for k, c in sorted(verif.items()):
            a, pa = age_ddtd(brut[k], r)
            ecarts.append(a - c)
            details.setdefault(k, []).append(a)
        n = len(ecarts) or 1
        lignes.append("| {} | {:+.1f} | {:.1f} | {:.0f} % | {:.0f} % | {:.0f} % |".format(
            r["nom"], sum(ecarts) / n, sum(abs(e) for e in ecarts) / n,
            100 * sum(abs(e) <= 2 for e in ecarts) / n, 100 * sum(e >= 4 for e in ecarts) / n, 100 * sum(e <= -4 for e in ecarts) / n))
    lignes += ["", "## Film par film", "", "| Film | Âge vérifié | " + " | ".join(f"Règle {i + 1}" for i in range(len(REGLES))) + " |",
               "| --- | --- | " + " | ".join("---" for _ in REGLES) + " |"]
    for k, c in sorted(verif.items(), key=lambda x: x[1]):
        lignes.append(f"| {k} | {c} | " + " | ".join(str(a) for a in details[k]) + " |")
    (ROOT / "outils-ddtd/recalibrage.md").write_text("\n".join(lignes) + "\n", encoding="utf-8")
    print("\n".join(lignes[:4 + 2 + len(REGLES)]))


if __name__ == "__main__":
    main()
