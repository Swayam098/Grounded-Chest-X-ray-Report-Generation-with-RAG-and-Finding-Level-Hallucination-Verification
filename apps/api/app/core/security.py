"""Security utilities: JWT, argon2, password hashing, token handling."""

import hashlib
import secrets
from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

from jose import jwt  # type: ignore[import-untyped]
from jose.exceptions import JWTError  # type: ignore[import-untyped]
from passlib.context import CryptContext  # type: ignore[import-untyped]
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.db.models.user import RefreshToken, User

pwd_context = CryptContext(schemes=["argon2"], deprecated="auto")


def hash_password(password: str) -> str:
    """Hash a password using argon2."""
    return pwd_context.hash(password)  # type: ignore[no-any-return]

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a password against its hash."""
    return pwd_context.verify(plain_password, hashed_password)  # type: ignore[no-any-return]

def create_access_token(user: User) -> tuple[str, datetime]:
    """Create a JWT access token."""
    settings = get_settings()
    now = datetime.now(UTC)
    expire = now + timedelta(minutes=settings.access_token_expire_minutes)
    jti = str(uuid4())
    to_encode = {
        "sub": str(user.id),
        "role": user.role.value,
        "exp": expire,
        "iat": now,
        "jti": jti,
    }
    encoded_jwt = jwt.encode(to_encode, settings.jwt_secret, algorithm=settings.jwt_algorithm)
    return encoded_jwt, expire


def decode_access_token(token: str) -> dict[str, object] | None:
    """Decode and validate a JWT access token."""
    settings = get_settings()
    try:
        payload = jwt.decode(token, settings.jwt_secret, algorithms=[settings.jwt_algorithm])
        return payload  # type: ignore[no-any-return]
    except JWTError:
        return None


def create_refresh_token() -> tuple[str, str]:
    """Create a new refresh token and its hash."""
    token = secrets.token_urlsafe(32)
    token_hash = hashlib.sha256(token.encode()).hexdigest()
    return token, token_hash


async def store_refresh_token(
    session: AsyncSession,
    user_id: UUID,
    token_hash: str,
    expires_at: datetime,
    user_agent: str | None = None,
    ip: str | None = None,
) -> RefreshToken:
    """Store a new refresh token."""
    rt = RefreshToken(
        user_id=user_id,
        token_hash=token_hash,
        expires_at=expires_at,
        user_agent=user_agent,
        ip=ip,
    )
    session.add(rt)
    await session.flush()
    return rt


async def find_valid_refresh_token(
    session: AsyncSession,
    token_hash: str,
) -> RefreshToken | None:
    """Find a valid (not expired, not revoked) refresh token."""
    result = await session.execute(
        select(RefreshToken).where(
            RefreshToken.token_hash == token_hash,
            RefreshToken.revoked_at.is_(None),
            RefreshToken.expires_at > datetime.now(UTC),
        )
    )
    return result.scalar_one_or_none()


async def revoke_refresh_token(session: AsyncSession, refresh_token: RefreshToken) -> None:
    """Revoke a refresh token."""
    refresh_token.revoked_at = datetime.now(UTC)
    await session.flush()


async def revoke_all_user_tokens(session: AsyncSession, user_id: UUID) -> None:
    """Revoke all refresh tokens for a user (used on token reuse detection)."""
    result = await session.execute(
        select(RefreshToken).where(
            RefreshToken.user_id == user_id,
            RefreshToken.revoked_at.is_(None),
        )
    )
    for rt in result.scalars().all():
        rt.revoked_at = datetime.now(UTC)
    await session.flush()


def get_password_hash(password: str) -> str:
    """Get password hash (alias for hash_password)."""
    return hash_password(password)
