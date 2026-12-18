import pytest
from rest_framework.test import APIClient

from apps.accounts.models import User

pytestmark = pytest.mark.django_db

PASSWORD = "Str0ng-pass-phrase!"


@pytest.fixture
def client():
    return APIClient()


def payload(**over):
    data = {
        "email": "buyer@example.com",
        "password": PASSWORD,
        "full_name": "Bea Buyer",
        "role": "buyer",
    }
    data.update(over)
    return data


def test_register_buyer(client):
    res = client.post("/api/auth/register/", payload(), format="json")
    assert res.status_code == 201
    assert res.data["user"]["role"] == "buyer"
    assert res.data["access"] and res.data["refresh"]
    assert "password" not in res.data["user"]


def test_register_seller_with_company(client):
    res = client.post(
        "/api/auth/register/",
        payload(email="s@example.com", role="seller", company_name="Acme Antiques"),
        format="json",
    )
    assert res.status_code == 201
    assert res.data["user"]["company_name"] == "Acme Antiques"
    assert User.objects.get(email="s@example.com").vendor_name == "Acme Antiques"


def test_seller_requires_company_name(client):
    res = client.post(
        "/api/auth/register/", payload(email="s@example.com", role="seller"), format="json"
    )
    assert res.status_code == 400
    assert "company_name" in res.data


def test_weak_password_gives_field_error(client):
    res = client.post("/api/auth/register/", payload(password="12345678"), format="json")
    assert res.status_code == 400
    assert "password" in res.data


def test_duplicate_email_case_insensitive(client):
    client.post("/api/auth/register/", payload(), format="json")
    res = client.post("/api/auth/register/", payload(email="BUYER@example.com"), format="json")
    assert res.status_code == 400
    assert "email" in res.data


def test_invalid_role(client):
    res = client.post("/api/auth/register/", payload(role="admin"), format="json")
    assert res.status_code == 400
    assert "role" in res.data


def test_login_and_refresh(client):
    client.post("/api/auth/register/", payload(), format="json")
    res = client.post(
        "/api/auth/login/", {"email": "buyer@example.com", "password": PASSWORD}, format="json"
    )
    assert res.status_code == 200
    assert res.data["user"]["email"] == "buyer@example.com"
    ref = client.post("/api/auth/refresh/", {"refresh": res.data["refresh"]}, format="json")
    assert ref.status_code == 200 and ref.data["access"]


def test_login_wrong_password(client):
    client.post("/api/auth/register/", payload(), format="json")
    res = client.post(
        "/api/auth/login/", {"email": "buyer@example.com", "password": "nope"}, format="json"
    )
    assert res.status_code == 401


def test_me_requires_auth(client):
    assert client.get("/api/auth/me/").status_code == 401


def test_me_get_and_patch(client):
    reg = client.post("/api/auth/register/", payload(), format="json")
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {reg.data['access']}")
    assert client.get("/api/auth/me/").data["email"] == "buyer@example.com"
    res = client.patch(
        "/api/auth/me/",
        {"full_name": "Bea B.", "role": "seller", "email": "x@example.com"},
        format="json",
    )
    assert res.status_code == 200
    assert res.data["full_name"] == "Bea B."
    assert res.data["role"] == "buyer"  # role immutable
    assert res.data["email"] == "buyer@example.com"  # email immutable
