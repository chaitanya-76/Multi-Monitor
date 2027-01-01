import time
from urllib.error import HTTPError, URLError
from urllib.request import Request as UrlRequest, urlopen

from django.conf import settings
from django.db import transaction
from django.http import HttpResponse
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


class AgentDownloadView(APIView):
    """Stream the latest agent script from GitHub as a file download."""

    authentication_classes = []
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        source_url = settings.AGENT_DOWNLOAD_URL
        separator = '&' if '?' in source_url else '?'
        # Cache-busting query so a newly pushed agent.py is served immediately.
        url = f'{source_url}{separator}t={int(time.time())}'
        try:
            upstream_request = UrlRequest(
                url,
                headers={'User-Agent': 'Multi-Monitor-Download/1.0'},
            )
            with urlopen(upstream_request, timeout=10) as upstream:
                content = upstream.read()
        except (HTTPError, URLError, OSError):
            return Response(
                {'detail': 'Could not fetch the latest agent from GitHub. Please try again in a moment.'},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        response = HttpResponse(content, content_type='application/octet-stream')
        response['Content-Disposition'] = 'attachment; filename="multi-monitor-agent.py"'
        response['Cache-Control'] = 'no-store'
        return response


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
