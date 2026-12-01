from rest_framework import viewsets, permissions, filters
from django_filters.rest_framework import DjangoFilterBackend


class BaseReferentielViewSet(viewsets.ModelViewSet):
    permission_classes = [permissions.AllowAny]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
