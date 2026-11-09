"""Sherlock Web — Space Hugging Face.

Interface web + API publique « /recherche » utilisée par le site Netlify.
"""
import csv
import os
import re
import shutil
import subprocess
import tempfile
import time
import zipfile
import html

import gradio as gr

PSEUDO_OK = re.compile(r"[A-Za-z0-9_.\-{}?]{1,60}")
MAX_PSEUDOS = 5


def _nettoyer(texte: str) -> list[str]:
    pseudos = [p for p in re.split(r"[\s,;]+", (texte or "").strip()) if p]
    mauvais = [p for p in pseudos if not PSEUDO_OK.fullmatch(p)]
    if not pseudos:
        raise ValueError("Entre au moins un pseudo.")
    if mauvais:
        raise ValueError(f"Pseudo invalide : {', '.join(mauvais)}")
    return pseudos[:MAX_PSEUDOS]


def _lancer(pseudos, timeout, nsfw, dossier):
    cmd = ["sherlock", *pseudos, "--print-found", "--no-color", "--csv",
           "--timeout", str(int(timeout)), "--folderoutput", dossier]
    if nsfw:
        cmd.append("--nsfw")
    proc = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                            text=True, bufsize=1)
    proc.communicate()
    return _lire_resultats(pseudos, dossier)


def _lire_resultats(pseudos, dossier):
    trouves = []
    for p in pseudos:
        chemin = os.path.join(dossier, f"{p}.csv")
        if not os.path.exists(chemin):
            continue
        with open(chemin, encoding="utf-8") as f:
            for r in csv.DictReader(f):
                if r.get("exists") == "Claimed":
                    trouves.append({"pseudo": r["username"], "site": r["name"],
                                    "url": r["url_user"]})
    return trouves


# ---------- API pour le site externe ----------
def recherche(pseudos: str, timeout: int = 20) -> dict:
    """Cherche un ou plusieurs pseudos (séparés par des espaces) et renvoie les comptes trouvés."""
    debut = time.time()
    try:
        liste = _nettoyer(pseudos)
    except ValueError as e:
        raise gr.Error(str(e))
    timeout = max(5, min(int(timeout or 20), 60))
    dossier = tempfile.mkdtemp(prefix="sherlock_")
    try:
        trouves = _lancer(liste, timeout, False, dossier)
    finally:
        shutil.rmtree(dossier, ignore_errors=True)
    return {"pseudos": liste, "trouves": trouves, "total": len(trouves),
            "duree_s": round(time.time() - debut), "date": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())}


# ---------- Interface web du Space ----------
def tableau_html(lignes):
    if not lignes:
        return "<p class='vide'>Aucun compte trouvé.</p>"
    rows = "".join(
        f"<tr><td>{html.escape(r['pseudo'])}</td><td>{html.escape(r['site'])}</td>"
        f"<td><a href='{html.escape(r['url'])}' target='_blank' rel='noopener'>"
        f"{html.escape(r['url'])}</a></td></tr>" for r in lignes)
    return (f"<p class='total'>✅ {len(lignes)} compte(s) trouvé(s)</p>"
            "<div class='scroll'><table><tr><th>Pseudo</th><th>Site</th><th>Lien</th></tr>"
            f"{rows}</table></div>")


def rechercher_ui(texte, timeout, nsfw):
    try:
        pseudos = _nettoyer(texte)
    except ValueError as e:
        yield f"⚠️ {e}", "", None
        return
    dossier = tempfile.mkdtemp(prefix="sherlock_")
    journal, debut = [], time.time()

    # exécution en flux : on relit la sortie ligne par ligne
    cmd = ["sherlock", *pseudos, "--print-found", "--no-color", "--csv",
           "--timeout", str(int(timeout)), "--folderoutput", dossier]
    if nsfw:
        cmd.append("--nsfw")
    proc = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                            text=True, bufsize=1)
    for ligne in proc.stdout:
        if ligne.strip():
            journal.append(ligne.rstrip())
            yield "\n".join(journal[-25:]), "", None
    proc.wait()

    trouves = _lire_resultats(pseudos, dossier)
    zip_path = os.path.join(tempfile.gettempdir(), f"sherlock_{int(time.time())}.zip")
    with zipfile.ZipFile(zip_path, "w") as z:
        for f in os.listdir(dossier):
            z.write(os.path.join(dossier, f), f)
    shutil.rmtree(dossier, ignore_errors=True)
    journal.append(f"\n⏱️ Terminé en {int(time.time() - debut)} s")
    yield "\n".join(journal[-25:]), tableau_html(trouves), zip_path


theme = gr.themes.Soft(primary_hue="blue", secondary_hue="green").set(
    button_primary_background_fill="linear-gradient(90deg,#0066ff,#00e676)",
    button_primary_text_color="#ffffff")

css = """
.gradio-container{max-width:900px!important;margin:auto}
h1{background:linear-gradient(90deg,#0066ff,#00e676);-webkit-background-clip:text;color:transparent}
table{width:100%;border-collapse:collapse;font-size:14px}
th{background:#0066ff;color:#fff;padding:8px;text-align:left}
td{padding:6px 8px;border-bottom:1px solid #e0e0e0;word-break:break-all}
td a{color:#00a152;font-weight:600}
.total{color:#00a152;font-weight:700;font-size:16px}
.scroll{max-height:60vh;overflow:auto}
"""

with gr.Blocks(title="Sherlock Web") as demo:
    gr.Markdown("# 🔎 Sherlock Web\nCherche un pseudo sur plus de 400 réseaux sociaux.")
    pseudo = gr.Textbox(label="Pseudo(s)", placeholder="ex : nezdessus  (5 max, séparés par un espace)")
    with gr.Row():
        timeout = gr.Slider(5, 60, value=20, step=5, label="Délai max par site (s)")
        nsfw = gr.Checkbox(label="Inclure les sites adultes", value=False)
    go = gr.Button("🚀 Lancer la recherche", variant="primary")
    resultat = gr.HTML()
    fichier = gr.File(label="Télécharger les résultats (CSV)")
    with gr.Accordion("Journal en direct", open=False):
        log = gr.Textbox(lines=12, show_label=False)
    gr.Markdown("<small>⚠️ Vérifie chaque lien (faux positifs possibles). Usage responsable uniquement.</small>")
    go.click(rechercher_ui, [pseudo, timeout, nsfw], [log, resultat, fichier], api_visibility="private")
    pseudo.submit(rechercher_ui, [pseudo, timeout, nsfw], [log, resultat, fichier], api_visibility="private")

    gr.api(recherche, api_name="recherche")

demo.queue(default_concurrency_limit=2)

if __name__ == "__main__":
    # Render / Railway fournissent le port dans $PORT ; Hugging Face utilise 7860
    demo.launch(theme=theme, css=css, server_name="0.0.0.0",
                server_port=int(os.environ.get("PORT", 7860)))
