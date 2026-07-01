from rest_framework import serializers
from django.contrib.auth import authenticate
from django.utils import timezone
from datetime import timedelta
from .models import (
    User, CustomerProfile, FleetOwnerProfile,
    BusinessProfile, BusinessEmployee, EmailVerificationToken, PasswordResetToken
)


class UserPublicSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(read_only=True)

    class Meta:
        model = User
        fields = ['id', 'full_name', 'avatar', 'google_avatar', 'role']


class UserSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(read_only=True)
    avatar_url = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            'id', 'email', 'phone', 'first_name', 'last_name', 'full_name',
            'role', 'avatar', 'avatar_url', 'google_avatar',
            'is_verified', 'is_phone_verified', 'date_joined', 'last_login'
        ]
        read_only_fields = ['id', 'email', 'role', 'is_verified', 'date_joined', 'last_login']

    def get_avatar_url(self, obj):
        if obj.avatar:
            return obj.avatar.url
        return obj.google_avatar


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)
    confirm_password = serializers.CharField(write_only=True)
    phone = serializers.CharField(required=False, allow_blank=True, allow_null=True)

    class Meta:
        model = User
        fields = ['email', 'password', 'confirm_password', 'first_name', 'last_name', 'phone', 'role']

    def validate_email(self, value):
        normalized_email = value.lower()
        if User.objects.filter(email=normalized_email).exists():
            raise serializers.ValidationError("A user with this email already exists.")
        return value

    def validate(self, data):
        if data['password'] != data.pop('confirm_password'):
            raise serializers.ValidationError({'confirm_password': 'Passwords do not match.'})
        allowed_roles = ['customer', 'fleet_owner', 'driver', 'business']
        if data.get('role') and data['role'] not in allowed_roles:
            raise serializers.ValidationError({'role': 'Invalid role.'})
        # If phone is empty string, set it to None
        if data.get('phone') == '':
            data['phone'] = None
        return data

    def create(self, validated_data):
        return User.objects.create_user(**validated_data)


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)

    def validate(self, data):
        user = authenticate(email=data['email'], password=data['password'])
        if not user:
            raise serializers.ValidationError('Invalid email or password.')
        if not user.is_active:
            raise serializers.ValidationError('Account is disabled. Contact support.')
        data['user'] = user
        return data


class GoogleAuthSerializer(serializers.Serializer):
    token = serializers.CharField()


class ForgotPasswordSerializer(serializers.Serializer):
    email = serializers.EmailField()


class ResetPasswordSerializer(serializers.Serializer):
    token = serializers.UUIDField()
    password = serializers.CharField(min_length=8, write_only=True)
    confirm_password = serializers.CharField(write_only=True)

    def validate(self, data):
        if data['password'] != data['confirm_password']:
            raise serializers.ValidationError({'confirm_password': 'Passwords do not match.'})
        try:
            reset_token = PasswordResetToken.objects.get(token=data['token'])
        except PasswordResetToken.DoesNotExist:
            raise serializers.ValidationError({'token': 'Invalid or expired token.'})
        if not reset_token.is_valid():
            raise serializers.ValidationError({'token': 'Token has expired.'})
        data['reset_token'] = reset_token
        return data


class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(min_length=8, write_only=True)
    confirm_password = serializers.CharField(write_only=True)

    def validate(self, data):
        if data['new_password'] != data['confirm_password']:
            raise serializers.ValidationError({'confirm_password': 'Passwords do not match.'})
        return data


class CustomerProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = CustomerProfile
        exclude = ['user']
        read_only_fields = ['total_bookings', 'total_spent', 'loyalty_points', 'created_at', 'updated_at']


class FleetOwnerProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = FleetOwnerProfile
        exclude = ['user']
        read_only_fields = [
            'verification_status', 'rejection_reason', 'total_vehicles',
            'total_earnings', 'rating', 'total_reviews', 'created_at', 'updated_at'
        ]


class BusinessProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = BusinessProfile
        exclude = ['user']
        read_only_fields = [
            'verification_status', 'credit_limit', 'created_at', 'updated_at'
        ]


class BusinessEmployeeSerializer(serializers.ModelSerializer):
    user_detail = UserPublicSerializer(source='user', read_only=True)

    class Meta:
        model = BusinessEmployee
        fields = '__all__'
        read_only_fields = ['joined_at']


class UserProfileSerializer(serializers.ModelSerializer):
    customer_profile = CustomerProfileSerializer(read_only=True)
    fleet_owner_profile = FleetOwnerProfileSerializer(read_only=True)
    business_profile = BusinessProfileSerializer(read_only=True)
    full_name = serializers.CharField(read_only=True)

    class Meta:
        model = User
        fields = [
            'id', 'email', 'phone', 'first_name', 'last_name', 'full_name',
            'role', 'avatar', 'google_avatar', 'is_verified', 'is_phone_verified',
            'date_joined', 'customer_profile', 'fleet_owner_profile', 'business_profile'
        ]
        read_only_fields = ['id', 'email', 'role', 'is_verified', 'date_joined']


class AdminUserSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(read_only=True)
    customer_profile = CustomerProfileSerializer(read_only=True)
    fleet_owner_profile = FleetOwnerProfileSerializer(read_only=True)

    class Meta:
        model = User
        fields = '__all__'
        read_only_fields = ['id', 'date_joined', 'last_login']
