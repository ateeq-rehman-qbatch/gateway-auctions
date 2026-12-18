from django.db.models.signals import post_delete
from django.dispatch import receiver

from .models import LotImage


@receiver(post_delete, sender=LotImage)
def delete_files(sender, instance, **kwargs):
    for f in (instance.image, instance.web, instance.thumb):
        if f:
            f.delete(save=False)
