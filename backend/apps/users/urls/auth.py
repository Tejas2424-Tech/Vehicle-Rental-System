from django.urls import path
from apps.users.views.auth_views import (
    RegisterView, LoginView, LogoutView, GoogleAuthView,
    TokenRefreshCustomView, VerifyEmailView,
    ForgotPasswordView, ResetPasswordView, ChangePasswordView,
)

urlpatterns = [
    path('register/', RegisterView.as_view(), name='auth-register'),
    path('login/', LoginView.as_view(), name='auth-login'),
    path('logout/', LogoutView.as_view(), name='auth-logout'),
    path('google/', GoogleAuthView.as_view(), name='auth-google'),
    path('token/refresh/', TokenRefreshCustomView.as_view(), name='auth-token-refresh'),
    path('verify-email/', VerifyEmailView.as_view(), name='auth-verify-email'),
    path('forgot-password/', ForgotPasswordView.as_view(), name='auth-forgot-password'),
    path('reset-password/', ResetPasswordView.as_view(), name='auth-reset-password'),
    path('change-password/', ChangePasswordView.as_view(), name='auth-change-password'),
]
