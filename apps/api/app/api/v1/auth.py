"""Auth router."""

from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.core.deps import (
    get_current_user,
    get_session,
    rotate_refresh_token,
    validate_refresh_token,
)
from app.core.security import create_access_token, verify_password
from app.db.models.user import RefreshToken, User
from app.schemas.auth import LoginRequest, RefreshResponse, TokenResponse, UserResponse

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login", response_model=TokenResponse)
async def login(  # noqa: B008
    response: Response,
    data: LoginRequest,
    session: AsyncSession = Depends(get_session),  # noqa: B008
) -> TokenResponse:
    """Login with email and password."""
    settings = get_settings()

    # Rate limiting for login attempts (5 per 10 minutes per IP)
    # This would use Redis in production

    result = await session.execute(select(User).where(User.email == data.email.lower()))
    user = result.scalar_one_or_none()

    if not user or not verify_password(data.password, user.password_hash):
        # In production, increment Redis counter here
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "error": {
                    "code": "UNAUTHENTICATED",
                    "message": "Invalid credentials",
                    "details": {},
                }
            },
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "error": {
                    "code": "FORBIDDEN",
                    "message": "Account is deactivated",
                    "details": {},
                }
            },
        )

    # Create access token
    access_token, access_expire = create_access_token(user)

    # Create and store refresh token
    from app.core.security import create_refresh_token, store_refresh_token
    refresh_token, refresh_token_hash = create_refresh_token()
    refresh_expire = datetime.now(UTC) + timedelta(days=settings.refresh_token_expire_days)
    await store_refresh_token(
        session=session,
        user_id=user.id,
        token_hash=refresh_token_hash,
        expires_at=refresh_expire,
    )

    # Set refresh token as httpOnly cookie
    response.set_cookie(
        key="refresh_token",
        value=refresh_token,
        httponly=True,
        secure=not settings.debug,
        samesite="lax",
        max_age=settings.refresh_token_expire_days * 24 * 60 * 60,
        path="/",
    )

    # Update last login
    user.last_login_at = datetime.now(UTC)

    return TokenResponse(
        access_token=access_token,
        expires_in=int((access_expire - datetime.now(UTC)).total_seconds()),
        user=UserResponse(
            id=user.id,
            email=user.email,
            full_name=user.full_name,
            role=user.role.value,
            is_active=user.is_active,
            created_at=user.created_at,
            last_login_at=user.last_login_at,
        ),
    )


@router.post("/refresh", response_model=RefreshResponse)
async def refresh(  # noqa: B008
    response: Response,
    rotated: tuple[User, str, str] = Depends(rotate_refresh_token),  # noqa: B008
) -> RefreshResponse:
    """Refresh access token and rotate refresh token."""
    user, new_refresh_token, new_refresh_token_hash = rotated
    settings = get_settings()

    # Create new access token
    access_token, access_expire = create_access_token(user)

    # Set new refresh token cookie
    response.set_cookie(
        key="refresh_token",
        value=new_refresh_token,
        httponly=True,
        secure=not settings.debug,
        samesite="lax",
        max_age=settings.refresh_token_expire_days * 24 * 60 * 60,
        path="/",
    )

    return RefreshResponse(
        access_token=access_token,
        expires_in=int((access_expire - datetime.now(UTC)).total_seconds()),
    )


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(  # noqa: B008
    response: Response,
    session: AsyncSession = Depends(get_session),  # noqa: B008
    validated: tuple[User, RefreshToken] = Depends(validate_refresh_token),  # noqa: B008
) -> None:
    """Logout and revoke refresh token."""
    user, rt = validated
    from app.core.security import revoke_refresh_token
    await revoke_refresh_token(session, rt)

    # Clear cookie
    response.delete_cookie(
        key="refresh_token",
        path="/",
        httponly=True,
        secure=True,
        samesite="lax",
    )


current_user_dep = Depends(get_current_user)


@router.get("/me", response_model=UserResponse)
async def me(user: User = current_user_dep) -> UserResponse:
    """Get current user."""
    return UserResponse(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        role=user.role.value,
        is_active=user.is_active,
        created_at=user.created_at,
        last_login_at=user.last_login_at,
    )
