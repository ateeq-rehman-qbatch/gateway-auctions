from django.conf import settings
from django.core.files.storage import FileSystemStorage
from django.utils.functional import cached_property


class PrivateFileSystemStorage(FileSystemStorage):
    """Like FileSystemStorage but rooted at PRIVATE_MEDIA_ROOT (read live, so tests can override it)
    and with no public URL: files are only reachable through the authenticated API."""

    @cached_property
    def base_location(self):
        return settings.PRIVATE_MEDIA_ROOT

    @cached_property
    def location(self):
        from os.path import abspath

        return abspath(self.base_location)

    def url(self, name):
        raise ValueError("Invoice files have no public URL.")

    def _clear_cached_properties(self, setting, **kwargs):
        super()._clear_cached_properties(setting, **kwargs)
        if setting == "PRIVATE_MEDIA_ROOT":
            self.__dict__.pop("base_location", None)
            self.__dict__.pop("location", None)


def private_storage():
    """Invoice PDFs never live under MEDIA_URL. On S3 they sit in a private bucket/prefix with no ACL and
    only short-lived presigned URLs; the API streams them after a permission check."""
    if getattr(settings, "USE_S3", False):
        from storages.backends.s3 import S3Storage

        return S3Storage(
            bucket_name=settings.AWS_PRIVATE_BUCKET_NAME,
            location=settings.AWS_PRIVATE_PREFIX,
            default_acl="private",
            querystring_auth=True,
            querystring_expire=settings.AWS_PRIVATE_URL_EXPIRE,
            custom_domain=None,
            file_overwrite=False,
        )
    return PrivateFileSystemStorage()
