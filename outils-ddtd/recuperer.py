"""Sujets sensibles de Does the Dog Die pour le Ciné-club (voir docs/AGES.md).

Lancé chaque mois par .github/workflows/cineclub-ddtd.yml, avec la clé gratuite rangée
dans le secret DDTD_API_KEY. Écrit carnet-de-films/ddtd.json ; rien d'autre n'est modifié.

Offre gratuite : 30 requêtes par minute et 5 000 par mois, usage non commercial, mention
« Powered by DoesTheDogDie.com » partout où les données s'affichent (faite sur les fiches).
Les films déjà trouvés ne coûtent qu'une requête ; les films introuvables sont recherchés
de nouveau après 90 jours seulement.
"""
import csv
import datetime as dt
import json
import os
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SORTIE = ROOT / "carnet-de-films/ddtd.json"
DDTD = "https://www.doesthedogdie.com/api/v3"
TMDB = "https://api.themoviedb.org/3"
PAUSE = 2.1  # secondes entre deux requêtes Does the Dog Die : moins de 30 par minute
BUDGET = int(os.environ.get("DDTD_BUDGET", "4500"))  # requêtes par passage, sous les 5 000 du mois
RECHERCHE_ABSENTS = 90  # jours

# Sujets Does the Dog Die → sujets du Ciné-club. Le premier motif qui correspond l'emporte.
SUJETS = [
    ("suicide", r"suicid"),
    ("automut", r"self[- ]?harm|self[- ]?injur|cutting"),
    ("tca", r"eating disorder|anorexi|bulimi|purging"),
    ("sexuel", r"rape|sexual(ly)? (assault|abus)|incest|molest|pedophil|groom|non-?consensual"),
    ("famille", r"domestic|child abuse|abuse|abusive|spous"),
    ("drogue", r"drug|overdose|alcohol|addict|drunk|substance"),
    ("discri", r"hate speech|racis|homophob|transphob|misgender|antisemit|slur|ableis|sexis|islamophob"),
    ("sensoriel", r"flash|strobe|shaky|seizure|epilep|photosensitiv"),
    ("danger", r"kidnap|abduct|home invasion|stalk|hostage|disaster|earthquake|tsunami|crash|drown|\bwar\b|terroris|shooting|bomb|peril|trapped|buried alive"),
    ("violence", r"blood|gore|tortur|amputat|stab|shot|\bgun|eye|teeth|bone|decapitat|body horror|violen|beat|murder|kill|crush|finger|toe|burn"),
    ("mort", r"\bdies\b|\bdie\b|death|dead|grie|funeral|corpse|terminal|cancer"),
    ("peur", r"jump ?scare|clown|ghost|demon|possess|monster|creep|spider|haunt|zombie|doll|scar(y|e)|horror|insect|snake|\bbugs?\b|dark|claustro|needle|vomit|mask"),
]
MOTIFS = [(k, re.compile(m, re.I)) for k, m in SUJETS]


class BudgetAtteint(Exception):
    pass


def sujet_de(nom):
    for k, motif in MOTIFS:
        if motif.search(nom or ""):
            return k
    return None


def niveau(severite):
    """Intensité 1 à 3 d'après les votes de sévérité, 2 (montré) quand il n'y en a pas."""
    try:
        comptes = list(severite.get("counts") or [])
        if not comptes or sum(comptes) <= 0:
            return 2
        i = max(range(len(comptes)), key=lambda j: comptes[j])
        n = len(comptes)
        return 1 + round(2 * i / (n - 1)) if n > 1 else 2
    except (AttributeError, TypeError, ValueError):
        return 2


def traduire(stats):
    """topicItemStats → {sujet: intensité} ; un sujet compte quand les « oui » dépassent les « non »."""
    pa = {}
    for st in stats or []:
        oui, non = st.get("yesSum") or 0, st.get("noSum") or 0
        if oui <= non:
            continue
        k = sujet_de(st.get("topicName"))
        if not k:
            continue
        n = niveau(st.get("severity")) if isinstance(st.get("severity"), dict) else 2
        pa[k] = max(pa.get(k, 0), n)
    return dict(sorted(pa.items()))


def norm(s):
    s = unicodedata.normalize("NFD", str(s or "")).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", " ", s).strip()


def films_du_catalogue():
    films = {}
    with open(ROOT / "donnees/catalogue-films.csv", encoding="utf-8") as f:
        for r in csv.DictReader(f, delimiter=";"):
            films[r["identifiant"]] = {"t": r["titre"], "y": r["année"], "d": r["cinéaste"]}
    comp = json.loads((ROOT / "carnet-de-films/complements.json").read_text(encoding="utf-8"))
    for sec in comp.get("sections", {}).values():
        for f in sec.get("films", []):
            films.setdefault(f["id"], {"t": f.get("t", ""), "y": f.get("y", ""), "d": f.get("d", "")})
    vo = comp.get("titres_vo", {})
    for i, f in films.items():
        f["vo"] = (vo.get(i) or [""])[0]
        f["tmdb"] = comp.get("tmdb", {}).get(i)
    return films


class Client:
    def __init__(self, cle, cle_tmdb):
        self.cle, self.cle_tmdb, self.appels, self.dernier = cle, cle_tmdb, 0, 0.0

    def ddtd(self, chemin, **params):
        if self.appels >= BUDGET:
            raise BudgetAtteint
        attente = PAUSE - (time.time() - self.dernier)
        if attente > 0:
            time.sleep(attente)
        url = DDTD + chemin + ("?" + urllib.parse.urlencode(params) if params else "")
        for essai in range(3):
            self.dernier = time.time()
            self.appels += 1
            req = urllib.request.Request(url, headers={"X-API-KEY": self.cle, "User-Agent": "cineclub-displotdoscul"})
            try:
                with urllib.request.urlopen(req, timeout=30) as r:
                    return json.load(r)
            except urllib.error.HTTPError as e:
                if e.code == 429 and essai < 2:
                    time.sleep(int(e.headers.get("Retry-After") or 60))
                    continue
                if e.code == 404:
                    return None
                raise

    def tmdb(self, f):
        if f.get("tmdb"):
            v = str(f["tmdb"])
            return int(v[3:]) if v.startswith("tv/") else int(v)
        serie = f["t"].endswith("(série)")
        titre = re.sub(r"\s*\(série\)$", "", f["t"])
        params = {"api_key": self.cle_tmdb, "language": "fr-FR", "query": titre}
        if f.get("y"):
            params["first_air_date_year" if serie else "year"] = f["y"]
        url = f"{TMDB}/search/{'tv' if serie else 'movie'}?" + urllib.parse.urlencode(params)
        try:
            with urllib.request.urlopen(url, timeout=30) as r:
                res = json.load(r).get("results", [])
        except Exception:
            return None
        nt = norm(titre)
        res.sort(key=lambda x: (norm(x.get("title") or x.get("name")) == nt or norm(x.get("original_title") or x.get("original_name")) == nt,
                                x.get("vote_count") or 0), reverse=True)
        return res[0]["id"] if res else None

    def trouver(self, f):
        """Identifiant Does the Dog Die du film, ou None."""
        tm = self.tmdb(f)
        if tm:
            items = self.ddtd("/items", tmdb=tm) or []
            if items:
                return items[0]["id"]
        an = int(f["y"]) if str(f.get("y", "")).isdigit() else None
        for titre in [f.get("vo"), re.sub(r"\s*\(série\)$", "", f["t"])]:
            if not titre:
                continue
            for it in self.ddtd("/items", q=titre) or []:
                if norm(it.get("name")) == norm(titre) and (an is None or abs((it.get("releaseYear") or 0) - an) <= 1):
                    return it["id"]
        return None


def main():
    cle = os.environ.get("DDTD_API_KEY", "").strip()
    if not cle:
        print("Pas de clé DDTD_API_KEY : rien à faire (voir docs/AGES.md).")
        return 0
    html = (ROOT / "carnet-de-films/index.html").read_text(encoding="utf-8")
    cle_tmdb = re.search(r'TMDB_KEY = "([0-9a-f]+)"', html).group(1)
    ancien = json.loads(SORTIE.read_text(encoding="utf-8")) if SORTIE.exists() else {}
    donnees = {"films": dict(ancien.get("films", {})), "absents": dict(ancien.get("absents", {}))}
    auj = dt.date.today()
    client = Client(cle, cle_tmdb)
    films = films_du_catalogue()
    # Les films jamais cherchés d'abord, puis ceux déjà trouvés (mise à jour des votes).
    ordre = sorted(films, key=lambda i: (i in donnees["films"], i))
    faits = 0
    try:
        for fid in ordre:
            if fid in donnees["absents"] and (auj - dt.date.fromisoformat(donnees["absents"][fid])).days < RECHERCHE_ABSENTS:
                continue
            item = (donnees["films"].get(fid) or {}).get("i") or client.trouver(films[fid])
            if not item:
                donnees["absents"][fid] = auj.isoformat()
                continue
            detail = client.ddtd(f"/items/{item}")
            if not detail:
                donnees["films"].pop(fid, None)
                continue
            donnees["absents"].pop(fid, None)
            donnees["films"][fid] = {"i": item, "pa": traduire(detail.get("topicItemStats"))}
            faits += 1
    except BudgetAtteint:
        print(f"Budget de {BUDGET} requêtes atteint : la suite au prochain passage.")
    sortie = {
        "note": ancien.get("note") or "Sujets sensibles venus de Does the Dog Die (Powered by DoesTheDogDie.com).",
        "maj": ancien.get("maj"),
        "films": dict(sorted(donnees["films"].items())),
        "absents": dict(sorted(donnees["absents"].items())),
    }
    if sortie["films"] != ancien.get("films") or sortie["absents"] != ancien.get("absents", {}):
        sortie["maj"] = auj.isoformat()
    SORTIE.write_text(json.dumps(sortie, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{faits} films mis à jour, {len(sortie['films'])} au total, {client.appels} requêtes Does the Dog Die.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
