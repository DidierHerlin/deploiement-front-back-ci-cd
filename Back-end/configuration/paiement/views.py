import logging
from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from django.db import transaction
from django.db.models import Sum
from django.utils import timezone
from .models import Paiement, DemandePaiement
from .serializers import (
    PaiementSerializer,
    DemandePaiementSerializer,
    DemandePaiementCreateSerializer,
)
from .permissions import PaiementPermission, DemandePaiementPermission
from utilisateur.models import Utilisateur
from contrats.models import Contrat
from common.mixins import RoleScopedQuerySetMixin
from common.utils import defer_bien_photos
from .utils import generate_quittance_pdf   # <-- IMPORTANT

logger = logging.getLogger(__name__)


class PaiementPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = "page_size"
    max_page_size = 1000


class PaiementViewSet(RoleScopedQuerySetMixin, viewsets.ModelViewSet):
    owner_field = "contrat__bien__proprietaire__user"
    tenant_field = "contrat__locataire__user"

    queryset = defer_bien_photos(
        Paiement.objects.select_related(
            "contrat__bien__proprietaire__user",
            "contrat__locataire__user"
        ),
        "contrat__bien"
    )
    serializer_class = PaiementSerializer
    pagination_class = PaiementPagination
    permission_classes = [permissions.IsAuthenticated, PaiementPermission]
    filterset_fields = ["statut", "contrat", "mode_paiement", "est_partiel"]
    ordering_fields = ["date_creation", "date_echeance", "date_paiement", "montant"]
    ordering = ["-date_creation"]

    def perform_create(self, serializer):
        paiement = serializer.save()
        from notifications.services import NotificationService
        NotificationService.notifier_paiement_cree(paiement)

    def get_queryset(self):
        return self.filter_by_user_role(super().get_queryset())

    @action(detail=True, methods=["post"])
    def valider(self, request, pk=None):
        paiement = self.get_object()
        
        # Gestion idempotente en cas de nouvelle tentative / rejeu après échec réseau ou notification
        if paiement.statut == Paiement.StatutPaiement.PAYE:
            # S'assurer que le fichier quittance existe bien sur le serveur
            if not paiement.fichier_quittance or not paiement.fichier_quittance.name or not paiement.fichier_quittance.storage.exists(paiement.fichier_quittance.name):
                try:
                    from .utils import generate_quittance_pdf
                    generate_quittance_pdf(paiement)
                    paiement.refresh_from_db()
                except Exception as e:
                    logger.error(f"Erreur lors de la génération de quittance lors du rejeu #{paiement.pk}: {e}")
            
            # S'assurer que la notification est finalisée (le service gère l'anti-doublon)
            try:
                from notifications.services import NotificationService
                NotificationService.notifier_paiement_valide(paiement)
            except Exception as e:
                logger.error(f"Erreur notification lors du rejeu #{paiement.pk}: {e}")
            
            return Response(PaiementSerializer(paiement).data, status=status.HTTP_200_OK)
        
        mode = request.data.get("mode_paiement")
        reference = request.data.get("reference")
        
        if mode:
            paiement.mode_paiement = mode
        if reference is not None:
            paiement.reference = reference

        with transaction.atomic():
            paiement.save()
            paiement.valider_paiement()
            for demande in paiement.demandes_paiement.filter(statut=DemandePaiement.StatutDemande.EN_ATTENTE):
                demande.valider()
            
        try:
            from notifications.services import NotificationService
            NotificationService.notifier_paiement_valide(paiement)
        except Exception as e:
            logger.error(f"Erreur notification post-validation paiement #{paiement.pk}: {e}", exc_info=True)

        return Response(PaiementSerializer(paiement).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=["post"])
    def refuser(self, request, pk=None):
        paiement = self.get_object()
        if paiement.statut == Paiement.StatutPaiement.PAYE:
            return Response({"error": "Un paiement validé ne peut pas être refusé."},
                            status=status.HTTP_400_BAD_REQUEST)
        
        with transaction.atomic():
            paiement.statut = Paiement.StatutPaiement.ANNULE
            paiement.save(update_fields=["statut"])
            motif = request.data.get("motif_refus", request.data.get("motif", ""))
            for demande in paiement.demandes_paiement.filter(statut=DemandePaiement.StatutDemande.EN_ATTENTE):
                demande.refuser(motif=motif)
        
        return Response(PaiementSerializer(paiement).data)

    @action(detail=True, methods=["post"])
    def annuler(self, request, pk=None):
        paiement = self.get_object()
        if paiement.statut == Paiement.StatutPaiement.PAYE:
            return Response({"error": "Un paiement validé ne peut pas être annulé."},
                            status=status.HTTP_400_BAD_REQUEST)
        with transaction.atomic():
            paiement.annuler_paiement()
            for demande in paiement.demandes_paiement.filter(statut=DemandePaiement.StatutDemande.EN_ATTENTE):
                demande.annuler()
        return Response(PaiementSerializer(paiement).data)

    @action(detail=True, methods=["get"], permission_classes=[permissions.AllowAny])
    def quittance(self, request, pk=None):
        try:
            paiement = (
                Paiement.objects.select_related(
                    "contrat__bien__proprietaire__user",
                    "contrat__locataire__user",
                    "contrat__bien",
                )
                .get(pk=pk)
            )
        except Paiement.DoesNotExist:
            return Response(
                {"error": "Paiement introuvable."},
                status=status.HTTP_404_NOT_FOUND
            )

        user = getattr(request, "user", None)
        token = request.query_params.get("token")

        # Vérification du jeton signé si fourni dans l'URL
        token_valid = False
        if token:
            from .utils import verify_quittance_download_token
            token_valid = verify_quittance_download_token(token, pk)
            if not token_valid:
                return Response(
                    {"error": "Le jeton de téléchargement est invalide ou a expiré."},
                    status=status.HTTP_403_FORBIDDEN
                )

        # Contrôle d'accès si l'utilisateur est connecté et qu'aucun jeton valide n'a été fourni
        if user and user.is_authenticated and not token_valid:
            if user.role not in (Utilisateur.Role.ADMIN, Utilisateur.Role.AGENT):
                contrat = getattr(paiement, "contrat", None)
                locataire_user = getattr(getattr(contrat, "locataire", None), "user", None)
                proprietaire_user = getattr(
                    getattr(getattr(contrat, "bien", None), "proprietaire", None), "user", None
                )

                is_tenant = locataire_user == user
                is_owner = proprietaire_user == user

                if not (is_tenant or is_owner):
                    return Response(
                        {"error": "Paiement introuvable ou accès non autorisé."},
                        status=status.HTTP_404_NOT_FOUND
                    )

        if paiement.statut != Paiement.StatutPaiement.PAYE:
            return Response(
                {"error": "Seuls les paiements validés peuvent générer une quittance."},
                status=status.HTTP_400_BAD_REQUEST
            )

        is_achat = getattr(paiement.contrat, "type_contrat", "") == "ACHAT"

        needs_generation = (
            not paiement.fichier_quittance
            or not paiement.fichier_quittance.name
            or not paiement.fichier_quittance.storage.exists(
                paiement.fichier_quittance.name
            )
        )
        # Vérifier si le modèle de document en base correspond bien au type de contrat (achat vs location)
        if not needs_generation:
            try:
                with paiement.fichier_quittance.open("rb") as f:
                    content_start = f.read(1024 * 30)
                    if is_achat:
                        if (
                            b"QUITTANCE DE LOYER" in content_start 
                            or b"Quittance de loyer" in content_start
                            or (b"RE\xc3\x87U DE PAIEMENT D'ACHAT" not in content_start and b"RECU DE PAIEMENT D'ACHAT" not in content_start)
                        ):
                            needs_generation = True
                    else:
                        if b"RE\xc3\x87U DE PAIEMENT D'ACHAT" in content_start or b"RECU DE PAIEMENT D'ACHAT" in content_start:
                            needs_generation = True
            except Exception:
                needs_generation = True
        if needs_generation:
            try:
                generate_quittance_pdf(paiement)
                paiement.refresh_from_db()
            except Exception as e:
                return Response(
                    {"error": f"Erreur lors de la génération du PDF : {str(e)}"},
                    status=status.HTTP_500_INTERNAL_SERVER_ERROR
                )

        if (
            paiement.fichier_quittance
            and paiement.fichier_quittance.name
            and paiement.fichier_quittance.storage.exists(
                paiement.fichier_quittance.name
            )
        ):
            from django.http import HttpResponse

            with paiement.fichier_quittance.open("rb") as f:
                pdf_bytes = f.read()

            download_filename = (
                f'recu-achat-{paiement.pk}.pdf'
                if getattr(paiement.contrat, 'type_contrat', '') == 'ACHAT'
                else f'quittance-{paiement.pk}.pdf'
            )
            response = HttpResponse(pdf_bytes, content_type="application/pdf")
            response["Content-Disposition"] = (
                f'attachment; filename="{download_filename}"'
            )
            origin = request.META.get("HTTP_ORIGIN", "")
            if origin:
                response["Access-Control-Allow-Origin"] = origin
                response["Access-Control-Allow-Credentials"] = "true"
            return response
        else:
            return Response(
                {"error": "Impossible de lire le fichier de quittance sur le serveur après génération."},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=False, methods=["get"])
    def impayes(self, request):
        user = request.user
        if user.role not in (Utilisateur.Role.ADMIN, Utilisateur.Role.AGENT, Utilisateur.Role.PROPRIETAIRE):
            return Response({"error": "Permission refusée."}, status=status.HTTP_403_FORBIDDEN)

        today = timezone.now().date()
        queryset = self.get_queryset().filter(
            statut__in=[Paiement.StatutPaiement.EN_ATTENTE, Paiement.StatutPaiement.EN_RETARD],
            date_echeance__lt=today - timezone.timedelta(days=5)
        )
        page = self.paginate_queryset(queryset)
        if page is not None:
            serializer = self.get_serializer(page, many=True)
            return self.get_paginated_response(serializer.data)

        serializer = self.get_serializer(queryset, many=True)
        return Response({
            "count": queryset.count(),
            "results": serializer.data
        })

    @action(detail=False, methods=["get"])
    def stats(self, request):
        user = request.user
        queryset = self.get_queryset()

        if user.role == Utilisateur.Role.LOCATAIRE:
            queryset = queryset.filter(contrat__locataire__user_id=user.id)
        elif request.query_params.get("user_id"):
            target_user_id = request.query_params.get("user_id")
            queryset = queryset.filter(contrat__locataire__user_id=target_user_id)

        factures_payees = queryset.filter(
            statut=Paiement.StatutPaiement.PAYE,
            est_partiel=False
        )

        total_encaisse = factures_payees.aggregate(
            total=Sum("montant")
        )["total"] or 0

        factures_restantes = queryset.filter(
            statut__in=[
                Paiement.StatutPaiement.EN_ATTENTE,
                Paiement.StatutPaiement.EN_RETARD,
                Paiement.StatutPaiement.PARTIEL,
            ]
        )
        total_restant = 0
        for p in factures_restantes:
            if p.montant_restant is not None:
                total_restant += float(p.montant_restant)
            elif p.montant_attendu is not None:
                total_restant += float(p.montant_attendu - (p.montant_paye or 0))
            else:
                total_restant += float(p.montant - (p.montant_paye or 0))

        return Response({
            "total": queryset.count(),
            "count_paye": factures_payees.count(),
            "count_attente": queryset.filter(statut=Paiement.StatutPaiement.EN_ATTENTE).count(),
            "count_retard": queryset.filter(statut=Paiement.StatutPaiement.EN_RETARD).count(),
            "total_encaisse": float(total_encaisse),
            "montant_restant": float(total_restant),
        })


class DemandePaiementPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = "page_size"
    max_page_size = 1000


class DemandePaiementViewSet(viewsets.ModelViewSet):
    """
    CRUD et actions pour les demandes de paiement soumises par les locataires.
    Accès sécurisé :
    - Locataire : consultation et création de ses propres demandes, annulation
    - Agent / Admin : consultation globale, validation, refus
    - Propriétaire : consultation des demandes associées à ses biens
    """
    queryset = DemandePaiement.objects.select_related(
        "locataire__user",
        "facture__contrat__bien",
        "facture__contrat__locataire__user"
    )
    permission_classes = [permissions.IsAuthenticated, DemandePaiementPermission]
    pagination_class = DemandePaiementPagination
    filterset_fields = ["statut", "moyen_paiement", "facture"]
    ordering_fields = ["date_demande", "montant"]
    ordering = ["-date_demande"]

    def get_serializer_class(self):
        if self.action == "create":
            return DemandePaiementCreateSerializer
        return DemandePaiementSerializer

    def get_queryset(self):
        user = self.request.user
        queryset = super().get_queryset()

        if user.role in (Utilisateur.Role.ADMIN, Utilisateur.Role.AGENT):
            return queryset

        if user.role == Utilisateur.Role.LOCATAIRE:
            return queryset.filter(locataire__user=user)

        if user.role == Utilisateur.Role.PROPRIETAIRE:
            return queryset.filter(facture__contrat__bien__proprietaire__user=user)

        return DemandePaiement.objects.none()

    def perform_create(self, serializer):
        demande = serializer.save()

        # Notification logic
        from notifications.services import NotificationService
        from notifications.models import Notification

        try:
            if demande.locataire and demande.locataire.user:
                NotificationService.envoyer(
                    utilisateur=demande.locataire.user,
                    type_notif=Notification.Type.AUTRE,
                    titre="Demande de paiement Mobile Money enregistrée",
                    message=(
                        f"Votre demande de paiement de {int(float(demande.montant)):,} Ar "
                        f"via {demande.get_moyen_paiement_display()} pour {demande.facture.contrat.bien.titre} "
                        "a bien été enregistrée et est en attente de validation."
                    ).replace(",", " "),
                    lien="/locataire/paiements",
                    contexte_email={"demande": demande}
                )
        except Exception:
            pass

    @action(detail=True, methods=["post"])
    def annuler(self, request, pk=None):
        demande = self.get_object()
        if demande.statut != DemandePaiement.StatutDemande.EN_ATTENTE:
            return Response(
                {"error": "Seule une demande en attente peut être annulée."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        demande.annuler()
        return Response(DemandePaiementSerializer(demande).data)

    @action(detail=True, methods=["post"])
    def valider(self, request, pk=None):
        user = request.user
        if user.role not in (Utilisateur.Role.ADMIN, Utilisateur.Role.AGENT):
            return Response(
                {"error": "Permission refusée."},
                status=status.HTTP_403_FORBIDDEN,
            )
        demande = self.get_object()
        if demande.statut != DemandePaiement.StatutDemande.EN_ATTENTE:
            return Response(
                {"error": "Cette demande n'est pas en attente."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        with transaction.atomic():
            demande.valider()
            facture = demande.facture
            facture.mode_paiement = demande.moyen_paiement
            if demande.reference:
                facture.reference = demande.reference
            facture.save()
            facture.valider_paiement()
        return Response(DemandePaiementSerializer(demande).data)

    @action(detail=True, methods=["post"])
    def refuser(self, request, pk=None):
        user = request.user
        if user.role not in (Utilisateur.Role.ADMIN, Utilisateur.Role.AGENT):
            return Response(
                {"error": "Permission refusée."},
                status=status.HTTP_403_FORBIDDEN,
            )
        demande = self.get_object()
        if demande.statut != DemandePaiement.StatutDemande.EN_ATTENTE:
            return Response(
                {"error": "Cette demande n'est pas en attente."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        motif = request.data.get("motif_refus", request.data.get("motif", ""))
        demande.refuser(motif=motif)
        return Response(DemandePaiementSerializer(demande).data)

    @action(detail=False, methods=["get"], url_path="factures-eligibles")
    def factures_eligibles(self, request):
        user = request.user
        if user.role != Utilisateur.Role.LOCATAIRE:
            return Response(
                {"error": "Seul un locataire peut consulter ses factures éligibles."},
                status=status.HTTP_403_FORBIDDEN,
            )

        contrats = Contrat.objects.filter(
            locataire__user=user,
            statut=Contrat.StatutContrat.ACTIF
        )

        factures_avec_demande = DemandePaiement.objects.filter(
            locataire__user=user,
            statut=DemandePaiement.StatutDemande.EN_ATTENTE,
        ).values_list("facture_id", flat=True)

        eligibles_ids = []
        for contrat in contrats:
            prochaine = Paiement.objects.filter(
                contrat=contrat
            ).exclude(
                statut__in=[Paiement.StatutPaiement.PAYE, Paiement.StatutPaiement.ANNULE]
            ).exclude(
                id__in=factures_avec_demande
            ).order_by("date_echeance").first()
            if prochaine:
                eligibles_ids.append(prochaine.id)

        factures_eligibles = Paiement.objects.filter(id__in=eligibles_ids).select_related("contrat__bien").order_by("date_echeance")
        serializer = PaiementSerializer(factures_eligibles, many=True)
        return Response({
            "count": factures_eligibles.count(),
            "results": serializer.data,
        })

