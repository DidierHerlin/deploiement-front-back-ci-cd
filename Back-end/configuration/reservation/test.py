from rest_framework import status
from rest_framework.test import APITestCase

from utilisateur.models import Utilisateur, Locataire, Proprietaire
from bien.models import Bien
from reservation.models import Reservation
from notifications.models import Notification


def make_user(email, role=Utilisateur.Role.LOCATAIRE, **kw):
    return Utilisateur.objects.create_user(
        email=email, password="pwd123", role=role,
        nom=kw.get("nom", "Test"), prenoms=kw.get("prenoms", "User")
    )


def make_bien(proprietaire, titre="Appart", mode=Bien.ModeTransaction.LOCATION, **kw):
    return Bien.objects.create(
        proprietaire=proprietaire, titre=titre,
        type=kw.get("type", Bien.TypeBien.APPARTEMENT),
        mode_transaction=mode, adresse=kw.get("adresse", "123 rue Test"),
        surface=50, nombre_pieces=2, 
        loyer_mensuel=1000.0 if mode == Bien.ModeTransaction.LOCATION else None,
        prix=kw.get("prix", 100000.0) if mode == Bien.ModeTransaction.VENTE else None,
        statut=kw.get("statut", Bien.StatutBien.DISPONIBLE)
    )


class ReservationListTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.admin = make_user("admin@r.com", Utilisateur.Role.ADMIN)
        cls.agent = make_user("agent@r.com", Utilisateur.Role.AGENT)
        cls.loc_user = make_user("loc@r.com", Utilisateur.Role.LOCATAIRE)
        cls.loc = Locataire.objects.create(user=cls.loc_user)
        cls.prop_user = make_user("prop@r.com", Utilisateur.Role.PROPRIETAIRE)
        cls.prop = Proprietaire.objects.create(user=cls.prop_user, iban="MG123")
        cls.bien = make_bien(cls.prop)
        cls.reservation = Reservation.objects.create(
            bien=cls.bien, locataire=cls.loc,
            type_reservation=Reservation.TypeReservation.LOCATION,
            statut=Reservation.StatutReservation.EN_ATTENTE
        )

    def test_list_as_admin_returns_200(self):
        self.client.force_authenticate(user=self.admin)
        response = self.client.get("/api/reservations/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_list_as_agent_sees_all(self):
        self.client.force_authenticate(user=self.agent)
        response = self.client.get("/api/reservations/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["count"], 1)

    def test_list_as_locataire_sees_own_only(self):
        other_user = make_user("other@r.com", Utilisateur.Role.LOCATAIRE)
        other_loc = Locataire.objects.create(user=other_user)
        bien2 = make_bien(self.prop, titre="Bien2")
        Reservation.objects.create(
            bien=bien2, locataire=other_loc,
            type_reservation=Reservation.TypeReservation.LOCATION
        )
        self.client.force_authenticate(user=self.loc_user)
        response = self.client.get("/api/reservations/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["count"], 1)

    def test_list_unauthenticated_returns_401(self):
        response = self.client.get("/api/reservations/")
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_retrieve_as_locataire(self):
        self.client.force_authenticate(user=self.loc_user)
        response = self.client.get(f"/api/reservations/{self.reservation.id}/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("data", response.data)

    def test_retrieve_as_agent(self):
        self.client.force_authenticate(user=self.agent)
        response = self.client.get(f"/api/reservations/{self.reservation.id}/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_filter_by_statut(self):
        self.client.force_authenticate(user=self.agent)
        response = self.client.get("/api/reservations/?statut=EN_ATTENTE")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["count"], 1)

    def test_filter_by_type(self):
        self.client.force_authenticate(user=self.agent)
        response = self.client.get("/api/reservations/?type_reservation=LOCATION")
        self.assertEqual(response.status_code, status.HTTP_200_OK)


class ReservationCreateTests(APITestCase):

    @classmethod
    def setUpTestData(cls):
        cls.admin = make_user("admin2@r.com", Utilisateur.Role.ADMIN)
        cls.admin.is_active = True
        cls.admin.save(update_fields=['is_active'])
        cls.loc_user = make_user("loc2@r.com", Utilisateur.Role.LOCATAIRE)
        cls.loc = Locataire.objects.create(user=cls.loc_user)
        cls.prop_user = make_user("prop2@r.com", Utilisateur.Role.PROPRIETAIRE)
        cls.prop = Proprietaire.objects.create(user=cls.prop_user, iban="MG123")
        cls.bien = make_bien(cls.prop, titre="Bien Dispo")

    def test_create_reservation_as_locataire(self):
        self.client.force_authenticate(user=self.loc_user)
        data = {"bien": self.bien.id, "type_reservation": "LOCATION"}
        response = self.client.post("/api/reservations/", data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertTrue(response.data["success"])
        # Vérifier que le locataire et ses infos sont bien rattachés
        res_id = response.data["data"]["id"]
        res_obj = Reservation.objects.get(id=res_id)
        self.assertEqual(res_obj.locataire, self.loc)
        self.assertEqual(res_obj.nom, self.loc_user.nom)
        self.assertEqual(res_obj.email, self.loc_user.email)

    def test_create_reservation_as_visiteur_non_connecte(self):
        # Visiteur non authentifié avec toutes ses coordonnées
        data = {
            "bien": self.bien.id,
            "type_reservation": "LOCATION",
            "nom": "Dupont",
            "prenom": "Jean",
            "email": "jean.dupont@test.com",
            "telephone": "+261340000000",
            "commentaire": "Visite souhaitée samedi.",
        }
        response = self.client.post("/api/reservations/", data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertTrue(response.data["success"])
        res_id = response.data["data"]["id"]
        res_obj = Reservation.objects.get(id=res_id)
        self.assertIsNone(res_obj.locataire)
        self.assertEqual(res_obj.nom, "Dupont")
        self.assertEqual(res_obj.prenom, "Jean")
        self.assertEqual(res_obj.email, "jean.dupont@test.com")
        self.assertEqual(res_obj.telephone, "+261340000000")
        self.assertEqual(res_obj.demandeur_nom_complet, "Jean Dupont")

    def test_create_reservation_as_visiteur_champs_manquants(self):
        # Visiteur avec des champs obligatoires manquants
        data = {
            "bien": self.bien.id,
            "type_reservation": "LOCATION",
            "nom": "",
            "prenom": "",
            "email": "",
            "telephone": "",
        }
        response = self.client.post("/api/reservations/", data)
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("nom", response.data)
        self.assertIn("prenom", response.data)
        self.assertIn("email", response.data)
        self.assertIn("telephone", response.data)

    def test_create_reservation_bien_non_disponible(self):
        self.bien.statut = Bien.StatutBien.LOUE
        self.bien.save(update_fields=["statut"])
        self.client.force_authenticate(user=self.loc_user)
        data = {"bien": self.bien.id, "type_reservation": "LOCATION"}
        response = self.client.post("/api/reservations/", data)
        self.assertIn(response.status_code, [status.HTTP_400_BAD_REQUEST, status.HTTP_403_FORBIDDEN])

    def test_create_notification_for_admin_on_reservation(self):
        notif_count_before = Notification.objects.filter(utilisateur=self.admin).count()
        self.client.force_authenticate(user=self.loc_user)
        data = {"bien": self.bien.id, "type_reservation": "LOCATION"}
        self.client.post("/api/reservations/", data)
        notif_count_after = Notification.objects.filter(utilisateur=self.admin).count()
        self.assertGreater(notif_count_after, notif_count_before)


class ReservationRepondreTests(APITestCase):
    """Tests pour l'action repondre."""

    @classmethod
    def setUpTestData(cls):
        cls.admin = make_user("admin3@r.com", Utilisateur.Role.ADMIN)
        cls.agent = make_user("agent3@r.com", Utilisateur.Role.AGENT)
        cls.loc_user = make_user("loc3@r.com", Utilisateur.Role.LOCATAIRE)
        cls.loc = Locataire.objects.create(user=cls.loc_user)
        cls.prop_user = make_user("prop3@r.com", Utilisateur.Role.PROPRIETAIRE)
        cls.prop = Proprietaire.objects.create(user=cls.prop_user, iban="MG123")
        cls.bien = make_bien(cls.prop, titre="Bien3")

    def setUp(self):
        self.reservation = Reservation.objects.create(
            bien=self.bien, locataire=self.loc,
            type_reservation=Reservation.TypeReservation.LOCATION,
            statut=Reservation.StatutReservation.EN_ATTENTE
        )

    def test_repondre_as_admin_traitee(self):
        self.client.force_authenticate(user=self.admin)
        data = {"reponse_admin": "Validé !", "statut": "TRAITEE"}
        response = self.client.post(
            f"/api/reservations/{self.reservation.id}/repondre/", data
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.reservation.refresh_from_db()
        self.assertEqual(self.reservation.statut, Reservation.StatutReservation.TRAITEE)

    def test_repondre_as_agent_annulee(self):
        self.client.force_authenticate(user=self.agent)
        data = {"reponse_admin": "Annulé.", "statut": "ANNULEE"}
        response = self.client.post(
            f"/api/reservations/{self.reservation.id}/repondre/", data
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.reservation.refresh_from_db()
        self.assertEqual(self.reservation.statut, Reservation.StatutReservation.ANNULEE)

    def test_repondre_already_treated_returns_400(self):
        self.reservation.statut = Reservation.StatutReservation.TRAITEE
        self.reservation.save(update_fields=["statut"])
        self.client.force_authenticate(user=self.admin)
        data = {"reponse_admin": "Encore une fois", "statut": "TRAITEE"}
        response = self.client.post(
            f"/api/reservations/{self.reservation.id}/repondre/", data
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_repondre_notifie_locataire(self):
        count_before = Notification.objects.filter(utilisateur=self.loc_user).count()
        self.client.force_authenticate(user=self.admin)
        data = {"reponse_admin": "OK", "statut": "TRAITEE"}
        self.client.post(f"/api/reservations/{self.reservation.id}/repondre/", data)
        count_after = Notification.objects.filter(utilisateur=self.loc_user).count()
        self.assertGreater(count_after, count_before)

    def test_repondre_as_locataire_forbidden(self):
        self.client.force_authenticate(user=self.loc_user)
        data = {"reponse_admin": "Hack", "statut": "TRAITEE"}
        response = self.client.post(
            f"/api/reservations/{self.reservation.id}/repondre/", data
        )
        self.assertIn(response.status_code, [status.HTTP_403_FORBIDDEN, status.HTTP_404_NOT_FOUND])

    def test_repondre_visiteur_sans_compte_locataire(self):
        res_visiteur = Reservation.objects.create(
            bien=self.bien,
            locataire=None,
            nom="Visiteur",
            prenom="Paul",
            email="paul.visiteur@test.com",
            telephone="+261320000000",
            type_reservation=Reservation.TypeReservation.LOCATION,
            statut=Reservation.StatutReservation.EN_ATTENTE,
        )
        self.client.force_authenticate(user=self.admin)
        data = {"reponse_admin": "Bienvenue !", "statut": "TRAITEE"}
        response = self.client.post(f"/api/reservations/{res_visiteur.id}/repondre/", data)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        res_visiteur.refresh_from_db()
        self.assertEqual(res_visiteur.statut, Reservation.StatutReservation.TRAITEE)


class ReservationModelTests(APITestCase):

    @classmethod
    def setUpTestData(cls):
        cls.loc_user = make_user("loc_m@r.com", Utilisateur.Role.LOCATAIRE)
        cls.loc = Locataire.objects.create(user=cls.loc_user)
        cls.prop_user = make_user("prop_m@r.com", Utilisateur.Role.PROPRIETAIRE)
        cls.prop = Proprietaire.objects.create(user=cls.prop_user, iban="MG123")
        cls.bien = make_bien(cls.prop, titre="BienModel")
        cls.reservation = Reservation.objects.create(
            bien=cls.bien, locataire=cls.loc,
            type_reservation=Reservation.TypeReservation.LOCATION
        )

    def test_str_representation(self):
        s = str(self.reservation)
        self.assertIn("Réservation", s)
        self.assertIn("Location", s)

    def test_validation_type_location_sur_bien_vente(self):
        bien_vente = make_bien(self.prop, titre="Bien Vente", mode=Bien.ModeTransaction.VENTE)
        self.client.force_authenticate(user=self.loc_user)
        data = {"bien": bien_vente.id, "type_reservation": "LOCATION"}
        response = self.client.post("/api/reservations/", data)
        self.assertIn(response.status_code, [status.HTTP_400_BAD_REQUEST])

    def test_clean_visiteur_valide(self):
        r = Reservation(
            bien=self.bien,
            locataire=None,
            nom="Martin",
            prenom="Sophie",
            email="sophie@test.com",
            telephone="0341122334",
            type_reservation=Reservation.TypeReservation.LOCATION
        )
        r.clean()
        self.assertEqual(r.demandeur_nom_complet, "Sophie Martin")
        self.assertEqual(r.demandeur_email, "sophie@test.com")
        self.assertEqual(r.demandeur_telephone, "0341122334")

    def test_clean_visiteur_champs_manquants_raises_error(self):
        from django.core.exceptions import ValidationError
        r = Reservation(
            bien=self.bien,
            locataire=None,
            type_reservation=Reservation.TypeReservation.LOCATION
        )
        with self.assertRaises(ValidationError) as ctx:
            r.clean()
        self.assertIn("nom", ctx.exception.message_dict)
        self.assertIn("prenom", ctx.exception.message_dict)
        self.assertIn("email", ctx.exception.message_dict)
        self.assertIn("telephone", ctx.exception.message_dict)

    def test_clean_locataire_pre_remplit_champs(self):
        r = Reservation(
            bien=self.bien,
            locataire=self.loc,
            type_reservation=Reservation.TypeReservation.LOCATION
        )
        r.clean()
        self.assertEqual(r.nom, self.loc_user.nom)
        self.assertEqual(r.prenom, self.loc_user.prenoms)
        self.assertEqual(r.email, self.loc_user.email)
        self.assertEqual(r.demandeur_nom_complet, self.loc_user.get_full_name())
