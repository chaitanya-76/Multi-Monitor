from rest_framework.authentication import BaseAuthentication
from rest_framework.exceptions import AuthenticationFailed
from .models import Device

class DeviceTokenAuthentication(BaseAuthentication):
    def authenticate_header(self, request):
        return 'Token'

    def authenticate(self, request):
        token = request.headers.get('Authorization')
        if not token or not token.startswith('Token '):
            return None

        token = token.split(' ')[1]
        try:
            device = Device.objects.get(token=token)
        except Device.DoesNotExist:
            raise AuthenticationFailed('Invalid device token')

        return (device.owner, device)