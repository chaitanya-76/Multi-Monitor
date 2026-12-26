from django.urls import path
from rest_framework.routers import DefaultRouter
from .views import DeviceViewSet, EnrollmentCodeView, EnrollView

router = DefaultRouter()
router.register('devices', DeviceViewSet, basename='device')

urlpatterns = [
    path('devices/enrollment-code/', EnrollmentCodeView.as_view(), name='enrollment-code'),
    path('agent/enroll/', EnrollView.as_view(), name='agent-enroll'),
] + router.urls
