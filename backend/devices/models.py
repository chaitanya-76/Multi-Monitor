import secrets
from datetime import timedelta
from django.db import models
from django.contrib.auth.models import User
from django.utils import timezone


class Device(models.Model):
    owner = models.ForeignKey(User, on_delete=models.CASCADE, related_name='devices')
    name = models.CharField(max_length=100)
    os_type = models.CharField(max_length=20, default='linux')
    token = models.CharField(max_length=64, unique=True, editable=False)
    last_seen = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def save(self, *args, **kwargs):
        if not self.token:
            self.token = secrets.token_hex(32)
        super().save(*args, **kwargs)

    @property
    def is_online(self):
        from django.utils import timezone
        if not self.last_seen:
            return False
        return (timezone.now() - self.last_seen).total_seconds() < 30

    def __str__(self):
        return f"{self.name} ({self.owner.username})"


class EnrollmentCode(models.Model):
    CODE_LENGTH = 6
    VALIDITY_MINUTES = 10
    ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

    owner = models.ForeignKey(User, on_delete=models.CASCADE, related_name='enrollment_codes')
    code = models.CharField(max_length=12, unique=True)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()
    used_at = models.DateTimeField(null=True, blank=True)

    @staticmethod
    def generate_code(length=CODE_LENGTH):
        return ''.join(secrets.choice(EnrollmentCode.ALPHABET) for _ in range(length))

    @staticmethod
    def default_expiry():
        return timezone.now() + timedelta(minutes=EnrollmentCode.VALIDITY_MINUTES)

    @property
    def is_expired(self):
        return timezone.now() >= self.expires_at

    @property
    def is_used(self):
        return self.used_at is not None

    def __str__(self):
        return f"{self.code} ({self.owner.username})"