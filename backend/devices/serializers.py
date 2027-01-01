from rest_framework import serializers
from .models import Device


class DeviceSerializer(serializers.ModelSerializer):
    is_online = serializers.BooleanField(read_only=True)
    latest_telemetry = serializers.SerializerMethodField()
    telemetry_preview = serializers.SerializerMethodField()

    class Meta:
        model = Device
        fields = [
            'id',
            'name',
            'os_type',
            'is_online',
            'last_seen',
            'created_at',
            'latest_telemetry',
            'telemetry_preview',
        ]
        read_only_fields = ['token', 'last_seen', 'created_at']

    def _recent_readings(self, device):
        """Fetch the last 20 readings once per device per request."""
        cached = getattr(device, '_recent_telementry_cache', None)
        if cached is None:
            cached = list(device.telementry.all()[:20])
            device._recent_telementry_cache = cached
        return cached

    @staticmethod
    def _reading_payload(reading):
        return {
            'timestamp': reading.timestamp,
            'cpu_percent': reading.cpu_percent,
            'memory_percent': reading.memory_percent,
            'disk_percent': reading.disk_percent,
        }

    def get_latest_telemetry(self, device):
        readings = self._recent_readings(device)
        if not readings:
            return None
        return self._reading_payload(readings[0])

    def get_telemetry_preview(self, device):
        # Oldest -> newest so the frontend can draw a sparkline left to right.
        readings = self._recent_readings(device)
        return [self._reading_payload(reading) for reading in reversed(readings)]
