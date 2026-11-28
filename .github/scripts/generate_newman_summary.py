#!/usr/bin/env python3
"""Génère un résumé lisible des résultats Newman pour GitHub Actions."""

import json
import os
import sys

MAX_ERR_LEN = 300


# ───────────────────────── Helpers de formatage ─────────────────────────
def fmt_ms(ms) -> str:
    """12 -> '12 ms', 1534 -> '1,5 s'."""
    if ms is None:
        return "-"
    ms = int(ms)
    return f"{ms} ms" if ms < 1000 else f"{ms / 1000:.1f} s".replace(".", ",")


def plural(n: int, word: str) -> str:
    return f"{n} {word}{'s' if n > 1 else ''}"


def md_escape(text) -> str:
    """Évite de casser les tableaux Markdown."""
    return str(text).replace("|", "\\|").replace("\n", " ").strip()


def truncate(text: str, limit: int = MAX_ERR_LEN) -> str:
    text = md_escape(text)
    return text if len(text) <= limit else text[: limit - 1] + "…"


def speed_label(avg_ms: int) -> str:
    if avg_ms < 200:
        return "Rapide"
    if avg_ms < 800:
        return "Correct"
    return "Lent"


def route_of(request: dict) -> str:
    url = request.get("url") or {}
    if isinstance(url, str):
        return url
    return "/" + "/".join(p for p in url.get("path", []) if p is not None)


# ───────────────────────── Analyse des résultats ─────────────────────────
def analyse(executions: list) -> list:
    rows = []
    for idx, ex in enumerate(executions, start=1):
        request = ex.get("request", {})
        response = ex.get("response") or {}
        asserts = ex.get("assertions", [])
        failed = [a for a in asserts if a.get("error")]

        rows.append(
            {
                "idx": idx,
                "name": ex.get("item", {}).get("name", "Inconnu"),
                "method": request.get("method", "GET"),
                "route": route_of(request),
                "code": response.get("code", "-"),
                "time": response.get("responseTime"),
                "total": len(asserts),
                "failed": len(failed),
                "no_response": not response,
                "ok": bool(response) and not failed,
            }
        )
    return rows


def build_headline(rows: list, total_assert: int, failed_assert: int, duration) -> list:
    """Phrase d'ouverture en langage naturel (alerte GitHub colorée)."""
    nb_req = len(rows)
    bad = [r for r in rows if not r["ok"]]
    dur_txt = f" en {fmt_ms(duration)}" if duration else ""

    if not rows:
        return [
            "> [!WARNING]",
            "> **Aucune requête n'a été exécutée.** Vérifie que l'API a bien démarré.",
        ]

    if not bad:
        return [
            "> [!TIP]",
            f"> **Tout est au vert** : les {plural(nb_req, 'requête')} ont répondu comme prévu "
            f"et les {plural(total_assert, 'assertion')} sont validées{dur_txt}.",
        ]

    endpoints = ", ".join(f"`{r['method']} {r['route']}`" for r in bad[:5])
    if len(bad) > 5:
        endpoints += f" et {len(bad) - 5} autre(s)"
    return [
        "> [!CAUTION]",
        f"> **{plural(failed_assert, 'assertion')} en échec** sur {plural(len(bad), 'endpoint')} "
        f"(sur {nb_req} testés){dur_txt}.",
        f"> Endpoints concernés : {endpoints}",
    ]


def build_failures(failures: list) -> list:
    """Regroupe les erreurs par requête pour une lecture rapide."""
    grouped: dict = {}
    for f in failures:
        src = f.get("source", {}).get("name", "Requête")
        err = f.get("error", {})
        label = err.get("test") or err.get("name") or "Erreur"
        msg = err.get("message", "Erreur inconnue")
        grouped.setdefault(src, []).append((label, msg))

    lines = ["", "### Ce qui a échoué", ""]
    for src, errors in grouped.items():
        lines.append(f"**{md_escape(src)}**")
        for label, msg in errors:
            lines.append(f"- {md_escape(label)} → `{truncate(msg)}`")
        lines.append("")
    return lines


# ───────────────────────── Génération du résumé ─────────────────────────
def generate_summary(json_path: str, summary_path: str):
    if not os.path.exists(json_path):
        content = (
            "> [!WARNING]\n"
            f"> **Aucun résultat Newman trouvé** (`{json_path}`). "
            "Newman a probablement planté avant d'écrire son rapport : consulte les logs de l'étape précédente.\n"
        )
        emit(content, summary_path)
        return

    try:
        with open(json_path, "r", encoding="utf-8") as f:
            data = json.load(f)
    except (json.JSONDecodeError, OSError) as exc:
        emit(f"> [!WARNING]\n> **Rapport Newman illisible** : `{exc}`\n", summary_path)
        return

    run = data.get("run", {})
    timings = run.get("timings", {})
    executions = run.get("executions", [])
    failures = run.get("failures", [])

    rows = analyse(executions)

    total_req = len(rows)
    passed_req = sum(1 for r in rows if r["ok"])
    failed_req = total_req - passed_req

    total_assert = sum(r["total"] for r in rows)
    failed_assert = sum(r["failed"] for r in rows)
    passed_assert = total_assert - failed_assert

    avg = int(timings.get("responseAverage", 0))
    t_min = timings.get("responseMin")
    t_max = timings.get("responseMax")
    started, completed = timings.get("started"), timings.get("completed")
    duration = (completed - started) if started and completed else None

    all_ok = failed_req == 0 and failed_assert == 0
    pct = round(100 * passed_assert / total_assert) if total_assert else 0

    lines = ["## Résumé des tests d'API (Newman / Postman)", ""]
    lines += build_headline(rows, total_assert, failed_assert, duration)
    lines += [
        "",
        "### En chiffres",
        "",
        "| Métrique | Valeur | Statut |",
        "| :--- | :---: | :---: |",
        f"| **Requêtes exécutées** | **{total_req}** | "
        f"{str(passed_req) + ' réussies' if not failed_req else str(failed_req) + ' en échec'} |",
        f"| **Assertions vérifiées** | **{total_assert}** | "
        f"{str(passed_assert) + ' passées' if not failed_assert else str(failed_assert) + ' en échec'} |",
        f"| **Taux de réussite** | **{pct} %** | {'Succès' if all_ok else 'Échec'} |",
        f"| **Temps de réponse moyen** | **{fmt_ms(avg)}** | {speed_label(avg)} |",
        f"| **Plus rapide / plus lent** | {fmt_ms(t_min)} / {fmt_ms(t_max)} | |",
        f"| **Durée totale du run** | {fmt_ms(duration)} | |",
    ]

    if failures:
        lines += build_failures(failures)

    # Tableau détaillé : ouvert si échec, replié si tout passe
    lines += [
        "",
        f"<details{'' if all_ok else ' open'}>",
        "<summary><b>Détail par endpoint testé</b></summary>",
        "",
        "| # | Méthode | Endpoint | Code HTTP | Durée | Assertions | Résultat |",
        "| :-: | :-: | :--- | :-: | :-: | :-: | :-: |",
    ]
    for r in rows:
        result = "PASS" if r["ok"] else ("SANS RÉPONSE" if r["no_response"] else "FAIL")
        lines.append(
            f"| {r['idx']} | `{r['method']}` | **{md_escape(r['name'])}**<br>`{md_escape(r['route'])}` "
            f"| `{r['code']}` | {fmt_ms(r['time'])} | {r['total'] - r['failed']}/{r['total']} | {result} |"
        )
    lines += ["", "</details>", ""]

    emit("\n".join(lines) + "\n", summary_path)


def emit(content: str, summary_path: str):
    """Écrit dans GITHUB_STEP_SUMMARY (si présent) et sur la console."""
    if summary_path:
        with open(summary_path, "a", encoding="utf-8") as f:
            f.write(content)
        print(f"[OK] Summary écrit dans {summary_path}")
    print(content)


if __name__ == "__main__":
    json_file = sys.argv[1] if len(sys.argv) > 1 else "newman-run.json"
    generate_summary(json_file, os.getenv("GITHUB_STEP_SUMMARY", ""))