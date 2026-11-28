#!/usr/bin/env python3
"""
Générateur de Job Summary GitHub Actions pour les tests d'API Newman / Postman.
Lit newman-run.json et écrit un tableau Markdown récapitulatif dans $GITHUB_STEP_SUMMARY.
"""

import json
import os
import sys


def generate_summary(json_path: str, summary_path: str):
    if not os.path.exists(json_path):
        print(f"[WARN] Fichier {json_path} introuvable.")
        return

    with open(json_path, "r", encoding="utf-8") as f:
        data = json.load(f)

    run = data.get("run", {})
    stats = run.get("stats", {})
    timings = run.get("timings", {})
    executions = run.get("executions", [])
    failures = run.get("failures", [])

    total_req = stats.get("requests", {}).get("total", 0)
    failed_req = stats.get("requests", {}).get("failed", 0)
    passed_req = total_req - failed_req

    total_assert = stats.get("assertions", {}).get("total", 0)
    failed_assert = stats.get("assertions", {}).get("failed", 0)
    passed_assert = total_assert - failed_assert

    avg_time = int(timings.get("responseAverage", 0))

    global_status = "✅ SUCCÈS (100%)" if failed_assert == 0 else f"❌ {failed_assert} ÉCHECS"

    lines = [
        "## 📊 Résumé des Tests d'API (Newman / Postman)",
        "",
        "### 📈 Métriques Globales",
        "",
        "| Métrique | Valeur | Statut |",
        "| :--- | :---: | :---: |",
        f"| **Requêtes HTTP exécutées** | **{total_req}** | {('✅ ' + str(passed_req) + ' réussies') if failed_req == 0 else ('❌ ' + str(failed_req) + ' échecs')} |",
        f"| **Assertions vérifiées** | **{total_assert}** | {('✅ ' + str(passed_assert) + ' passées') if failed_assert == 0 else ('❌ ' + str(failed_assert) + ' échecs')} |",
        f"| **Temps de réponse moyen** | **{avg_time} ms** | ⚡ Rapide |",
        f"| **Statut global du test** | **{global_status}** | {'✅' if failed_assert == 0 else '❌'} |",
        "",
        "### 📋 Détail par Endpoint Testé",
        "",
        "| # | Méthode | Nom de l'API / Route | Code HTTP | Durée | Assertions | Résultat |",
        "| :-: | :-: | :--- | :-: | :-: | :-: | :-: |",
    ]

    for idx, ex in enumerate(executions, start=1):
        item_name = ex.get("item", {}).get("name", "Inconnu")
        req = ex.get("request", {})
        method = req.get("method", "GET")
        resp = ex.get("response") or {}
        code = resp.get("code", "-")
        duration = f"{int(resp.get('responseTime', 0))} ms" if resp.get("responseTime") is not None else "-"

        asserts = ex.get("assertions", [])
        nb_asserts = len(asserts)
        nb_failed = sum(1 for a in asserts if a.get("error"))
        status_icon = "✅ PASS" if nb_failed == 0 else "❌ FAIL"

        lines.append(
            f"| {idx} | `{method}` | **{item_name}** | `{code}` | {duration} | {nb_asserts - nb_failed}/{nb_asserts} | {status_icon} |"
        )

    if failures:
        lines.extend([
            "",
            "### ⚠️ Détail des Échecs",
            "",
        ])
        for failure in failures:
            src = failure.get("source", {}).get("name", "Requête")
            err_msg = failure.get("error", {}).get("message", "Erreur inconnue")
            lines.append(f"- **{src}** : `{err_msg}`")

    summary_content = "\n".join(lines) + "\n"

    # Écriture dans le fichier GITHUB_STEP_SUMMARY
    if summary_path:
        with open(summary_path, "a", encoding="utf-8") as f:
            f.write(summary_content)
        print(f"[OK] Summary écrit dans {summary_path}")

    # Affichage console
    print(summary_content)


if __name__ == "__main__":
    json_file = sys.argv[1] if len(sys.argv) > 1 else "newman-run.json"
    step_summary = os.getenv("GITHUB_STEP_SUMMARY", "")
    generate_summary(json_file, step_summary)
