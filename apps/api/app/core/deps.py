"""FastAPI dependencies."""

import hashlib
from collections.abc import AsyncGenerator, Awaitable, Callable
from datetime import UTC, datetime, timedelta
from uuid import UUID

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from redis.asyncio import Redis
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.core.security import (
    decode_access_token,
    find_valid_refresh_token,
    revoke_refresh_token,
    store_refresh_token,
)
from app.db.models.user import RefreshToken, User, UserRole
from app.db.session import get_session as get_db_session

bearer_scheme = HTTPBearer(auto_error=False)


async def get_session() -> AsyncGenerator[AsyncSession, None]:
    """Get database session."""
    async with get_db_session() as session:
        yield session


async def get_redis() -> AsyncGenerator[Redis, None]:
    """Get Redis client."""
    settings = get_settings()
    redis = Redis.from_url(settings.redis_url, decode_responses=True)
    try:
        yield redis
    finally:
        await redis.close()


session_dep = Depends(get_session)
credentials_dep = Depends(bearer_scheme)


async def get_current_user(
    session: AsyncSession = session_dep,
    credentials: HTTPAuthorizationCredentials | None = credentials_dep,
) -> User:
    """Get current authenticated user from JWT."""
    if not credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "error": {
                    "code": "UNAUTHENTICATED",
                    "message": "Authentication required",
                    "details": {},
                }
            },
        )

    payload = decode_access_token(credentials.credentials)
    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "error": {
                    "code": "UNAUTHENTICATED",
                    "message": "Invalid or expired token",
                    "details": {},
                }
            },
        )

    user_id = UUID(str(payload.get("sub", "")))
    result = await session.execute(select(User).where(User.id == user_id, User.is_active.is_(True)))
    user = result.scalar_one_or_none()

    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "error": {
                    "code": "UNAUTHENTICATED",
                    "message": "User not found or inactive",
                    "details": {},
                }
            },
        )

    return user


get_current_user_dep = Depends(get_current_user)


def require_role(*allowed_roles: UserRole) -> Callable[..., Awaitable[User]]:
    """Dependency that checks if user has one of the allowed roles."""

    async def role_checker(user: User = get_current_user_dep) -> User:
        if user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={
                    "error": {
                        "code": "FORBIDDEN",
                        "message": "Permission denied",
                        "details": {},
                    }
                },
            )
        return user

    return role_checker


async def get_refresh_token_from_cookie(request: Request) -> str | None:
    """Extract refresh token from httpOnly cookie."""
    return request.cookies.get("refresh_token")


async def get_db_session_dep() -> AsyncGenerator[AsyncSession, None]:
    """Get database session for dependency injection."""
    async with get_db_session() as session:
        yield session


refresh_token_dep = Depends(get_refresh_token_from_cookie)


async def validate_refresh_token(
    session: AsyncSession = session_dep,
    token: str | None = refresh_token_dep,
) -> tuple[User, RefreshToken]:
    """Validate refresh token and return user and token record."""
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "error": {
                    "code": "UNAUTHENTICATED",
                    "message": "Refresh token required",
                    "details": {},
                }
            },
        )

    token_hash = hashlib.sha256(token.encode()).hexdigest()
    rt = await find_valid_refresh_token(session, token_hash)

    if not rt:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "error": {
                    "code": "UNAUTHENTICATED",
                    "message": "Invalid or expired refresh token",
                    "details": {},
                }
            },
        )

    result = await session.execute(
        select(User).where(User.id == rt.user_id, User.is_active.is_(True))
    )
    user = result.scalar_one_or_none()

    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "error": {
                    "code": "UNAUTHENTICATED",
                    "message": "User not found or inactive",
                    "details": {},
                }
            },
        )

    return user, rt


validate_refresh_token_dep = Depends(validate_refresh_token)


async def rotate_refresh_token(
    session: AsyncSession = session_dep,
    user_rt: tuple[User, RefreshToken] = validate_refresh_token_dep,
) -> tuple[User, str, str]:
    """Rotate refresh token: revoke old, create new."""
    user, old_rt = user_rt
    await revoke_refresh_token(session, old_rt)

    settings = get_settings()
    from app.core.security import create_refresh_token
    new_token, new_token_hash = create_refresh_token()
    await store_refresh_token(
        session=session,
        user_id=user.id,
        token_hash=new_token_hash,
        expires_at=datetime.now(UTC) + timedelta(days=settings.refresh_token_expire_days),
        user_agent=old_rt.user_agent,
        ip=old_rt.ip,
    )
    return user, new_token, new_token_hash
