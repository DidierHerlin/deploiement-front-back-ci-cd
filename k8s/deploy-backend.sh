#!/bin/bash
set -ex

# 1. Installation automatique de k3s s'il n'est pas présent
if ! command -v k3s &> /dev/null; then
    echo "[INFO] Installation de K3s..."
    curl -sfL https://get.k3s.io | sh - 2>&1 | tail -5
    sleep 10
else
    echo "[OK] K3s deja installe : $(k3s --version)"
fi

# 1b. Sécurité & santé Traefik / ServiceLB (prévention des erreurs 502 Bad Gateway)
sudo k3s kubectl delete helmchartconfig traefik -n kube-system --ignore-not-found=true 2>/dev/null || true
sudo rm -f /var/lib/rancher/k3s/server/manifests/traefik-config.yaml
if grep -q "'--disable'" /etc/systemd/system/k3s.service 2>/dev/null && grep -E "'traefik'|'servicelb'" /etc/systemd/system/k3s.service 2>/dev/null; then
    echo "[INFO] Activation de Traefik et ServiceLB dans k3s.service..."
    sudo sed -i "/'--disable'/ { N; /'traefik'\|'servicelb'/d }" /etc/systemd/system/k3s.service
    sudo systemctl daemon-reload
    sudo systemctl restart k3s
    sleep 15
fi

# 1c. Installation automatique de cert-manager pour Let's Encrypt si absent
if ! sudo k3s kubectl get namespace cert-manager &>/dev/null; then
    echo "[INFO] Installation de cert-manager..."
    sudo k3s kubectl apply -f https://github.com/cert-manager/cert-manager/releases/download/v1.16.2/cert-manager.yaml
    echo "[INFO] Attente de la disponibilite du webhook cert-manager..."
    sudo k3s kubectl wait --namespace cert-manager --for=condition=Available deployment/cert-manager-webhook --timeout=120s || true
fi

# 2. Application du namespace
echo "[INFO] Application du namespace immobilier..."
sudo k3s kubectl apply -f /home/ubuntu/k8s/namespace.yaml

# 3. Application des secrets Kubernetes depuis le manifeste k3s-secret.yaml
echo "[INFO] Application des secrets Kubernetes..."
which envsubst &>/dev/null || (sudo apt-get update -y && sudo apt-get install -y gettext-base)
set +x
BACKEND_PUBLIC_URL=$(printf '%s' "${BACKEND_PUBLIC_URL:-}" | tr -d "\047\"[:space:]" | sed -E 's|/+$||')
FRONTEND_URL=$(printf '%s' "${FRONTEND_URL:-}" | tr -d "\047\"[:space:]" | sed -E 's|/+$||')
export BACKEND_PUBLIC_URL="${BACKEND_PUBLIC_URL:-https://api-gestion-immobilier.duckdns.org}"
export FRONTEND_URL="${FRONTEND_URL:-https://gestion-immobilier.duckdns.org}"
envsubst < /home/ubuntu/k8s/k3s-secret.yaml | sudo k3s kubectl apply -f -
set -x

# 4. Mise à jour de l'image et déploiement backend depuis le dossier k8s
echo "[INFO] Application du manifeste k8s backend..."
sed -i "s|image: .*/immobilier-drf:.*|image: $DOCKER_IMAGE|g" /home/ubuntu/k8s/backend.yaml
sudo k3s kubectl apply -f /home/ubuntu/k8s/backend.yaml
sudo k3s kubectl rollout restart deployment/backend -n immobilier

# 5. Attente du démarrage (timeout 3 min)
echo "[INFO] Attente du demarrage (timeout 3 min)..."
sudo k3s kubectl rollout status deployment/backend -n immobilier --timeout=180s \
  && echo "[OK] Backend deploye avec succes !" \
  || (echo "[ERROR] ERREUR deploiement backend !" && sudo k3s kubectl describe pod -n immobilier -l app=backend && sudo k3s kubectl logs -n immobilier -l app=backend --tail=100 && exit 1)

# 5b. Vérification de la transmission des URLs publiques au conteneur (hors logs)
echo "[INFO] Verification des variables BACKEND_PUBLIC_URL et FRONTEND_URL dans le conteneur..."
if sudo k3s kubectl exec -n immobilier deployment/backend -c backend -- sh -c '[ -n "$BACKEND_PUBLIC_URL" ] && [ -n "$FRONTEND_URL" ]'; then
  echo "[OK] BACKEND_PUBLIC_URL et FRONTEND_URL sont bien transmises et actives dans le conteneur Django."
else
  echo "[WARN] BACKEND_PUBLIC_URL ou FRONTEND_URL manquante dans le conteneur Django."
fi

# 6. Auto-Scaling (HPA) conditionnel
if [ "$ENABLE_HPA" = "true" ]; then
  echo "[INFO] ENABLE_HPA=true detecte — Application du HPA..."
  sudo k3s kubectl apply -f /home/ubuntu/k8s/hpa.yaml
  echo "[OK] HPA backend applique avec succes !"
else
  echo "[INFO] ENABLE_HPA non defini — HPA ignore (mode economie de ressources)"
fi

# 7. Application du ClusterIssuer Let's Encrypt & de l'Ingress Traefik
if [ -f /home/ubuntu/k8s/cluster-issuer.yaml ]; then
  echo "[INFO] Application du ClusterIssuer Let's Encrypt..."
  sudo k3s kubectl apply -f /home/ubuntu/k8s/cluster-issuer.yaml
fi

if [ -f /home/ubuntu/k8s/ingress.yaml ]; then
  echo "[INFO] Application de l'Ingress Traefik..."
  sudo k3s kubectl apply -f /home/ubuntu/k8s/ingress.yaml
fi
