"""Serializers du module Reservation."""

from rest_framework import serializers

from bien.models import Bien
from utilisateur.models import Locataire

from .models import Reservation


class ReservationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Reservation
        fields = [
            "id",
            "locataire",
            "bien",
            "commentaire",
            "type_reservation",
            "statut",
            "reponse_admin",
            "contrat",
            "nom",
            "prenom",
            "email",
            "telephone",
            "date_creation",
        ]
        read_only_fields = ["id", "date_creation", "locataire", "statut", "reponse_admin", "contrat"]

    def validate_bien(self, value):
        if value.statut != Bien.StatutBien.DISPONIBLE:
            raise serializers.ValidationError(
                "Le bien n'est pas disponible pour une réservation."
            )
        return value

    def validate(self, attrs):
        bien = attrs.get("bien")
        type_reservation = attrs.get("type_reservation")
        request = self.context.get("request")
        user = getattr(request, "user", None)
        is_authenticated_locataire = (
            user
            and user.is_authenticated
            and hasattr(user, "profil_locataire")
            and user.profil_locataire is not None
        )

        # Si ce n'est pas un locataire authentifié, on exige les champs visiteur
        if not is_authenticated_locataire:
            errors = {}
            for field in ["nom", "prenom", "email", "telephone"]:
                val = attrs.get(field, "")
                if not val or not str(val).strip():
                    errors[field] = "Ce champ est obligatoire pour une réservation visiteur."
            if errors:
                raise serializers.ValidationError(errors)

        if bien and type_reservation:
            if (
                type_reservation == Reservation.TypeReservation.LOCATION
                and bien.mode_transaction != Bien.ModeTransaction.LOCATION
            ):
                raise serializers.ValidationError(
                    {"type_reservation": "Ce bien n'est pas proposé à la location."}
                )
            if (
                type_reservation == Reservation.TypeReservation.ACHAT
                and bien.mode_transaction != Bien.ModeTransaction.VENTE
            ):
                raise serializers.ValidationError(
                    {"type_reservation": "Ce bien n'est pas proposé à la vente."}
                )

        return attrs


# Liste détaillée de la réservation
class ReservationDetailSerializer(serializers.ModelSerializer):
    # Infos demandeur unifiées
    demandeur_nom_complet = serializers.CharField(read_only=True)
    demandeur_email = serializers.CharField(read_only=True)
    demandeur_telephone = serializers.CharField(read_only=True)

    # Infos locataire / demandeur
    locataire_nom = serializers.SerializerMethodField()
    locataire_prenoms = serializers.SerializerMethodField()
    locataire_email = serializers.SerializerMethodField()
    locataire_telephone = serializers.SerializerMethodField()

    bien_titre = serializers.CharField(source="bien.titre", read_only=True)
    bien_type = serializers.CharField(source="bien.type", read_only=True)
    bien_adresse = serializers.CharField(source="bien.adresse", read_only=True)
    bien_surface = serializers.FloatField(source="bien.surface", read_only=True)
    bien_loyer_mensuel = serializers.DecimalField(
        source="bien.loyer_mensuel", max_digits=10, decimal_places=2, read_only=True
    )
    bien_prix = serializers.DecimalField(
        source="bien.prix", max_digits=15, decimal_places=2, read_only=True
    )
    bien_mode_transaction = serializers.CharField(
        source="bien.mode_transaction", read_only=True
    )
    bien_statut = serializers.CharField(source="bien.statut", read_only=True)
    bien_nombre_pieces = serializers.IntegerField(
        source="bien.nombre_pieces", read_only=True
    )

    class Meta:
        model = Reservation
        fields = [
            "id",
            "locataire",
            "bien",
            "commentaire",
            "type_reservation",
            "statut",
            "reponse_admin",
            "contrat",
            "date_creation",
            # Champs visiteur
            "nom",
            "prenom",
            "email",
            "telephone",
            # Demandeur unifié
            "demandeur_nom_complet",
            "demandeur_email",
            "demandeur_telephone",
            # Locataire (compatibilité)
            "locataire_nom",
            "locataire_prenoms",
            "locataire_email",
            "locataire_telephone",
            # Bien
            "bien_titre",
            "bien_type",
            "bien_adresse",
            "bien_surface",
            "bien_loyer_mensuel",
            "bien_prix",
            "bien_mode_transaction",
            "bien_statut",
            "bien_nombre_pieces",
        ]

    def get_locataire_nom(self, obj):
        if obj.locataire and getattr(obj.locataire, "user", None):
            return obj.locataire.user.nom
        return obj.nom

    def get_locataire_prenoms(self, obj):
        if obj.locataire and getattr(obj.locataire, "user", None):
            return obj.locataire.user.prenoms
        return obj.prenom

    def get_locataire_email(self, obj):
        if obj.locataire and getattr(obj.locataire, "user", None):
            return obj.locataire.user.email
        return obj.email

    def get_locataire_telephone(self, obj):
        if obj.locataire and getattr(obj.locataire, "user", None):
            return getattr(obj.locataire.user, "telephone", "")
        return obj.telephone


class RepondreReservationSerializer(serializers.Serializer):
    reponse_admin = serializers.CharField(required=True)
    statut = serializers.ChoiceField(
        choices=[
            Reservation.StatutReservation.TRAITEE,
            Reservation.StatutReservation.ANNULEE,
        ],
        default=Reservation.StatutReservation.TRAITEE,
        required=False,
    )
