"""Auth schemas."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field

# Allow local/development email domains by using plain string with pattern validation
EmailField = Field(pattern=r"^[^@]+@[^@]+\.[^@]+$")


class LoginRequest(BaseModel):
    """Login request."""

    email: str = EmailField
    password: str


class TokenResponse(BaseModel):
    """Token response."""

    access_token: str
    expires_in: int
    token_type: str = "bearer"
    user: "UserResponse"


class RefreshResponse(BaseModel):
    """Refresh response."""

    access_token: str
    expires_in: int
    token_type: str = "bearer"


class UserResponse(BaseModel):
    """User response."""

    id: UUID
    email: str = EmailField
    full_name: str
    role: str
    is_active: bool
    created_at: datetime
    last_login_at: datetime | None = None


class UserCreateRequest(BaseModel):
    """User create request (admin only)."""

    email: str = EmailField
    full_name: str
    role: str = Field(pattern="^(doctor|admin)$")
    password: str = Field(min_length=8)


class UserUpdateRequest(BaseModel):
    """User update request (admin only)."""

    full_name: str | None = None
    role: str | None = Field(default=None, pattern="^(doctor|admin)$")
    is_active: bool | None = None
    password: str | None = Field(default=None, min_length=8)


class UserListResponse(BaseModel):
    """User list response."""

    id: UUID
    email: str = EmailField
    full_name: str
    role: str
    is_active: bool
    created_at: datetime
    last_login_at: datetime | None = None


TokenResponse.model_rebuild()
