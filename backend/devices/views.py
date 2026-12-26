from django.db import transaction
from django.utils import timezone
from rest_framework import permissions, status, viewsets
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Device, EnrollmentCode
from .serializers import DeviceSerializer


class DeviceViewSet(viewsets.ModelViewSet):
    serializer_class = DeviceSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Device.objects.filter(owner=self.request.user)

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)


class EnrollmentCodeView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        # Only one active code per user: invalidate any earlier unused ones.
        EnrollmentCode.objects.filter(
            owner=request.user, used_at__isnull=True
        ).update(used_at=timezone.now())

        code = EnrollmentCode.generate_code()
        while EnrollmentCode.objects.filter(code=code).exists():
            code = EnrollmentCode.generate_code()

        enrollment = EnrollmentCode.objects.create(
            owner=request.user,
            code=code,
            expires_at=EnrollmentCode.default_expiry(),
        )
        return Response(
            {
                'code': enrollment.code,
                'expires_at': enrollment.expires_at,
                'validity_minutes': EnrollmentCode.VALIDITY_MINUTES,
            },
            status=status.HTTP_201_CREATED,
        )


class EnrollView(APIView):
    authentication_classes = []
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        raw_code = str(request.data.get('code') or '')
        code = raw_code.strip().upper().replace(' ', '').replace('-', '')
        name = str(request.data.get('name') or '').strip()[:100]
        os_type = str(request.data.get('os_type') or 'linux').strip().lower()[:20] or 'linux'

        if not code:
            return Response({'detail': 'A one-time code is required.'}, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            enrollment = EnrollmentCode.objects.select_for_update().filter(code=code).first()
            if not enrollment:
                return Response({'detail': 'Invalid one-time code.'}, status=status.HTTP_400_BAD_REQUEST)
            if enrollment.is_used:
                return Response(
                    {'detail': 'This one-time code has already been used.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if enrollment.is_expired:
                return Response(
                    {'detail': 'This one-time code has expired. Generate a new one from the dashboard.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            device = Device.objects.create(
                owner=enrollment.owner,
                name=name or f'{os_type.capitalize()} device',
                os_type=os_type,
            )
            enrollment.used_at = timezone.now()
            enrollment.save(update_fields=['used_at'])

        return Response(
            {
                'token': device.token,
                'device': DeviceSerializer(device).data,
            },
            status=status.HTTP_201_CREATED,
        )
