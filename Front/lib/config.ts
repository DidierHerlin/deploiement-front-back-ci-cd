/**
 * Configuration centralisée de l'URL de l'API Backend (Production HTTPS DuckDNS).
 *
 * Priorités :
 * 1. Côté serveur (SSR / Route handlers) : process.env.INTERNAL_API_URL si présent (ex: http://backend:8000/api)
 * 2. process.env.NEXT_PUBLIC_API_URL (défini au build / dans l'environnement)
 * 3. Côté navigateur : détecte DuckDNS pour forcer https://api-gestion-immobilier.duckdns.org/api (évite tout Mixed Content)
 * 4. Côté serveur / fallback : localhost:8000/api
 */
export function getApiUrl(): string {
  let url = ""
  // Côté serveur Next.js (SSR / API route handlers dans le réseau Docker)
  if (typeof window === "undefined" && process.env.INTERNAL_API_URL) {
    url = process.env.INTERNAL_API_URL
  } else if (process.env.NEXT_PUBLIC_API_URL) {
    url = process.env.NEXT_PUBLIC_API_URL
  } else if (typeof window !== "undefined" && window.location?.hostname) {
    if (window.location.hostname.includes("duckdns.org")) {
      url = "https://api-gestion-immobilier.duckdns.org/api"
    } else {
      url = `${window.location.protocol}//${window.location.hostname}:8000/api`
    }
  } else {
    url = "http://localhost:8000/api"
  }

  // Nettoyage des slashes superflus en fin d'URL
  url = url.replace(/\/+$/, "")

  // S'assurer que le préfixe /api est bien présent
  if (!url.endsWith("/api")) {
    url = `${url}/api`
  }

  // Élimine tout double slash accidentel dans le chemin (ex: :8000//api -> :8000/api)
  url = url.replace(/([^:/]\/)\/+/g, "$1")

  return url
}

export const API_URL = getApiUrl()
