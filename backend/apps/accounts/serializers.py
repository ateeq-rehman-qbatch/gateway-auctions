from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework_simplejwt.tokens import RefreshToken

from .models import Role, User


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["id", "email", "full_name", "role", "phone", "company_name", "created_at"]
        read_only_fields = ["id", "email", "role", "created_at"]

    def validate(self, attrs):
        # On PATCH, a seller cannot blank out their vendor name.
        user = self.instance
        if user and user.role == Role.SELLER and "company_name" in attrs:
            if not attrs["company_name"].strip():
                raise serializers.ValidationError(
                    {"company_name": "Sellers must have a company name."}
                )
        return attrs


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, style={"input_type": "password"})

    class Meta:
        model = User
        fields = ["email", "password", "full_name", "role", "phone", "company_name"]
        extra_kwargs = {
            "full_name": {"required": True, "allow_blank": False},
            "role": {"required": True},
        }

    def validate_email(self, value):
        value = value.lower()
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value

    def validate(self, attrs):
        if attrs.get("role") == Role.SELLER and not attrs.get("company_name", "").strip():
            raise serializers.ValidationError(
                {"company_name": "Company name is required for sellers."}
            )
        # Run Django's validators with user context (similarity check etc.)
        candidate = User(
            email=attrs.get("email", ""), full_name=attrs.get("full_name", "")
        )
        try:
            validate_password(attrs["password"], candidate)
        except Exception as exc:  # DjangoValidationError
            raise serializers.ValidationError({"password": list(exc.messages)})
        return attrs

    def create(self, validated_data):
        return User.objects.create_user(**validated_data)

    def tokens_for(self, user):
        refresh = RefreshToken.for_user(user)
        return {"access": str(refresh.access_token), "refresh": str(refresh)}


class EmailTokenObtainPairSerializer(TokenObtainPairSerializer):
    """Login with email + password (USERNAME_FIELD is email); also returns the user."""

    def validate(self, attrs):
        data = super().validate(attrs)
        data["user"] = UserSerializer(self.user).data
        return data
