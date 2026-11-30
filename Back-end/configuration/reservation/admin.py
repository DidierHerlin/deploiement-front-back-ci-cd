from django.contrib import admin

from .models import Reservation


@admin.register(Reservation)
class ReservationAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "get_demandeur",
        "get_email",
        "get_telephone",
        "bien",
        "type_reservation",
        "statut",
        "date_creation",
    )
    list_filter = ("statut", "type_reservation")
    search_fields = (
        "locataire__user__nom",
        "locataire__user__prenoms",
        "nom",
        "prenom",
        "email",
        "telephone",
        "bien__titre",
    )
    readonly_fields = ("date_creation",)

    @admin.display(description="Demandeur")
    def get_demandeur(self, obj):
        return obj.demandeur_nom_complet

    @admin.display(description="Email")
    def get_email(self, obj):
        return obj.demandeur_email

    @admin.display(description="Téléphone")
    def get_telephone(self, obj):
        return obj.demandeur_telephone
