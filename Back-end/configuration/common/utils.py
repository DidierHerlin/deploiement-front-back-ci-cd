import logging
from io import BytesIO
from django.template.loader import render_to_string
from xhtml2pdf import pisa

logger = logging.getLogger(__name__)


def formater_montant_ar(montant) -> str:
    """Formatage standardisé des montants monétaires en Ariary."""
    if montant is None:
        return "0"
    try:
        valeur = int(float(montant))
        return f"{valeur:,}".replace(",", " ")
    except (ValueError, TypeError):
        return str(montant)


def render_to_pdf(template_src: str, context_dict: dict, raise_exceptions: bool = False) -> bytes | None:
    """
    Convertit un template Django en document PDF binaire via xhtml2pdf / pisa.
    Si raise_exceptions=True, lève une exception explicite en cas d'erreur de template ou de rendu.
    Sinon, log l'erreur et retourne None.
    """
    try:
        html_string = render_to_string(template_src, context_dict)
    except Exception as e:
        logger.error(f"Erreur lors du rendu du template : {e}")
        if raise_exceptions:
            raise Exception(f"Erreur de template : {e}")
        return None

    result = BytesIO()
    try:
        pdf = pisa.pisaDocument(BytesIO(html_string.encode("UTF-8")), result)
        if pdf.err:
            logger.error(f"Erreur lors de la génération du PDF : {pdf.err}")
            if raise_exceptions:
                raise Exception("Erreur lors de la génération du PDF")
            return None
        return result.getvalue()
    except Exception as e:
        logger.exception(f"Exception lors de la génération PDF : {e}")
        if raise_exceptions:
            raise
        return None


def defer_bien_photos(queryset, prefix: str = ""):
    """
    Diffère le chargement du champ volumineux 'photos' du modèle Bien.
    Ex: defer_bien_photos(Bien.objects.all()) -> .defer('photos')
        defer_bien_photos(Contrat.objects.all(), 'bien') -> .defer('bien__photos')
    """
    field = f"{prefix}__photos" if prefix else "photos"
    return queryset.defer(field)


def resolve_optional_user(request):
    """
    Résout l'utilisateur (JWT ou Session) sur une action déclarée avec
    authentication_classes=[] afin de ne pas bloquer avant l'entrée dans la vue.
    Retourne (user, auth_failed), où auth_failed vaut True si un header
    Authorization invalide ou expiré a été explicitement fourni.
    """
    user = getattr(request, "user", None)
    if user and user.is_authenticated:
        return user, False

    from rest_framework.authentication import SessionAuthentication
    from rest_framework.exceptions import APIException
    from rest_framework_simplejwt.authentication import JWTAuthentication

    try:
        jwt_result = JWTAuthentication().authenticate(request)
    except APIException:
        return None, True

    if jwt_result is not None:
        resolved_user, auth = jwt_result
        if resolved_user and resolved_user.is_authenticated:
            request.user = resolved_user
            request.auth = auth
            return resolved_user, False
        return None, True

    try:
        session_result = SessionAuthentication().authenticate(request)
    except APIException:
        return None, False

    if session_result is not None:
        resolved_user, auth = session_result
        if resolved_user and resolved_user.is_authenticated:
            request.user = resolved_user
            request.auth = auth
            return resolved_user, False

    return None, False


def user_can_access_contrat(user, contrat) -> bool:
    """Vérifie si l'utilisateur est gestionnaire ou partie prenante (locataire/propriétaire) du contrat."""
    if not user or not user.is_authenticated or contrat is None:
        return False

    from utilisateur.models import Utilisateur

    if getattr(user, "role", None) in (Utilisateur.Role.ADMIN, Utilisateur.Role.AGENT):
        return True

    locataire_user = getattr(getattr(contrat, "locataire", None), "user", None)
    proprietaire_user = getattr(
        getattr(getattr(contrat, "bien", None), "proprietaire", None), "user", None
    )
    return user == locataire_user or user == proprietaire_user
