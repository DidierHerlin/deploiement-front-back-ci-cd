"""Modèle Reservation — gestion des réservations de biens immobiliers."""

import logging

from django.core.exceptions import ValidationError
from django.db import models

from bien.models import Bien
from contrats.models import Contrat
from utilisateur.models import Locataire

logger = logging.getLogger(__name__)


class Reservation(models.Model):
    class TypeReservation(models.TextChoices):
        LOCATION = "LOCATION", "Location"
        ACHAT = "ACHAT", "Achat"

    class StatutReservation(models.TextChoices):
        EN_ATTENTE = "EN_ATTENTE", "En attente"
        TRAITEE = "TRAITEE", "Traitée"
        ANNULEE = "ANNULEE", "Annulée"

    locataire = models.ForeignKey(
        Locataire,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reservations",
        verbose_name="locataire",
    )
    nom = models.CharField("nom", max_length=100, blank=True, default="")
    prenom = models.CharField("prénom", max_length=150, blank=True, default="")
    email = models.EmailField("email", blank=True, default="")
    telephone = models.CharField("téléphone", max_length=30, blank=True, default="")
    bien = models.ForeignKey(
        Bien,
        on_delete=models.PROTECT,
        related_name="reservations",
        verbose_name="bien concerné",
    )
    commentaire = models.TextField(
        "commentaire",
        blank=True,
        default="",
        help_text="Commentaire ou message du demandeur.",
    )
    date_creation = models.DateTimeField("date de création", auto_now_add=True)
    type_reservation = models.CharField(
        "type de réservation",
        max_length=20,
        choices=TypeReservation.choices,
    )
    statut = models.CharField(
        "statut",
        max_length=20,
        choices=StatutReservation.choices,
        default=StatutReservation.EN_ATTENTE,
        db_index=True,
    )
    reponse_admin = models.TextField(
        "réponse de l'administrateur",
        blank=True,
        default="",
        help_text="Réponse de l'admin ou de l'agent immobilier au demandeur.",
    )
    contrat = models.ForeignKey(
        Contrat,
        on_delete=models.SET_NULL,
        related_name="reservations",
        verbose_name="contrat associé",
        null=True,
        blank=True,
    )

    class Meta:
        db_table = "reservation"
        ordering = ["-date_creation"]
        verbose_name = "Réservation"
        verbose_name_plural = "Réservations"

    def __str__(self) -> str:
        demandeur = self.demandeur_nom_complet
        return (
            f"Réservation #{self.pk} par {demandeur} — "
            f"{self.get_type_reservation_display()} ({self.get_statut_display()})"
        )

    @property
    def demandeur_nom_complet(self) -> str:
        if self.locataire and getattr(self.locataire, "user", None):
            full_name = self.locataire.user.get_full_name()
            if full_name and full_name.strip():
                return full_name
        nom_complet = f"{self.prenom} {self.nom}".strip()
        return nom_complet if nom_complet else "Visiteur"

    @property
    def demandeur_email(self) -> str:
        if self.locataire and getattr(self.locataire, "user", None):
            return self.locataire.user.email or self.email
        return self.email

    @property
    def demandeur_telephone(self) -> str:
        if self.locataire and getattr(self.locataire, "user", None):
            return getattr(self.locataire.user, "telephone", "") or self.telephone
        return self.telephone

    def _pre_remplir_depuis_locataire(self) -> None:
        """Pré-remplit les champs d'identification si un locataire est associé."""
        if self.locataire and getattr(self.locataire, "user", None):
            user = self.locataire.user
            if not self.nom:
                self.nom = user.nom or ""
            if not self.prenom:
                self.prenom = user.prenoms or ""
            if not self.email:
                self.email = user.email or ""
            if not self.telephone:
                self.telephone = getattr(user, "telephone", "") or ""

    def _valider_champs_demandeur(self) -> None:
        """Valide que les champs de contact sont obligatoirement renseignés pour un visiteur."""
        if not self.locataire_id and not self.locataire:
            errors = {}
            if not self.nom or not self.nom.strip():
                errors["nom"] = "Le nom est obligatoire pour une réservation visiteur."
            if not self.prenom or not self.prenom.strip():
                errors["prenom"] = "Le prénom est obligatoire pour une réservation visiteur."
            if not self.email or not self.email.strip():
                errors["email"] = "L'adresse email est obligatoire pour une réservation visiteur."
            if not self.telephone or not self.telephone.strip():
                errors["telephone"] = "Le numéro de téléphone est obligatoire pour une réservation visiteur."
            if errors:
                raise ValidationError(errors)

    def clean(self) -> None:
        super().clean()
        self._pre_remplir_depuis_locataire()
        self._valider_champs_demandeur()
        # Uniquement à la création
        if self.pk is None:
            self._valider_bien_disponible()
            self._valider_coherence_type()

    def _valider_bien_disponible(self) -> None:
        if self.bien_id and self.bien.statut != Bien.StatutBien.DISPONIBLE:
            raise ValidationError(
                {"bien": "Le bien n'est pas disponible pour une réservation."}
            )

    def _valider_coherence_type(self) -> None:
        if not self.bien_id:
            return
        if (
            self.type_reservation == self.TypeReservation.LOCATION
            and self.bien.mode_transaction != Bien.ModeTransaction.LOCATION
        ):
            raise ValidationError(
                {"type_reservation": "Ce bien n'est pas proposé à la location."}
            )
        if (
            self.type_reservation == self.TypeReservation.ACHAT
            and self.bien.mode_transaction != Bien.ModeTransaction.VENTE
        ):
            raise ValidationError(
                {"type_reservation": "Ce bien n'est pas proposé à la vente."}
            )

    def save(self, *args, **kwargs) -> None:
        self._pre_remplir_depuis_locataire()
        is_creation = self.pk is None
        if is_creation:
            self.full_clean()
        super().save(*args, **kwargs)
        if is_creation:
            self._notifier_admin_et_agent()

    def _notifier_admin_et_agent(self) -> None:
        from notifications.services import NotificationService
        NotificationService.notifier_nouvelle_reservation(self)
