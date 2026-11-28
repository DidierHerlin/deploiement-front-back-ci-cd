from django.core.management.base import BaseCommand
from utilisateur.models import Utilisateur
from Status.models import Status
from Transaction.models import Transaction
from TypeBien.models import TypeBien


class Command(BaseCommand):
    help = "Initialise les donnees pour les tests automatises Newman / Postman"

    def handle(self, *args, **options):
        # 1. Superuser pour tester les flux authentifies
        user, created = Utilisateur.objects.get_or_create(
            email="ci_admin@local.test",
            defaults={
                "nom": "Admin",
                "prenoms": "CI",
                "role": Utilisateur.Role.ADMIN,
                "is_staff": True,
                "is_superuser": True,
                "is_active": True,
            },
        )
        if created:
            user.set_password("CiAdminPassword123!")
            user.save()
            self.stdout.write(self.style.SUCCESS("[OK] Superuser CI cree"))
        else:
            user.set_password("CiAdminPassword123!")
            user.is_active = True
            user.save()
            self.stdout.write(self.style.SUCCESS("[OK] Superuser CI mis a jour"))

        # 2. Referentiels de base
        Status.objects.get_or_create(typeStatus="Disponible")
        Transaction.objects.get_or_create(nomTransaction="Location")
        TypeBien.objects.get_or_create(designation="Appartement")
        self.stdout.write(self.style.SUCCESS("[OK] Referentiels de test initialises"))
