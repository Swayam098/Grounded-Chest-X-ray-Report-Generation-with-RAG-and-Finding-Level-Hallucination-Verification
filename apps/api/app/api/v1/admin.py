"""Admin router."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_session, require_role
from app.core.security import hash_password
from app.db.models.user import User, UserRole
from app.schemas.auth import UserCreateRequest, UserListResponse, UserResponse, UserUpdateRequest

router = APIRouter(prefix="/admin", tags=["admin"])

admin_role_dep = [Depends(require_role(UserRole.admin))]


@router.get("/users", response_model=list[UserListResponse], dependencies=admin_role_dep)
async def list_users(  # noqa: B008
    session: AsyncSession = Depends(get_session),  # noqa: B008
    page: int = Query(1, ge=1),  # noqa: B008
    page_size: int = Query(25, ge=1, le=100),  # noqa: B008
) -> list[UserListResponse]:
    """List all users."""
    offset = (page - 1) * page_size
    result = await session.execute(
        select(User).order_by(desc(User.created_at)).offset(offset).limit(page_size)
    )
    users = result.scalars().all()

    return [
        UserListResponse(
            id=user.id,
            email=user.email,
            full_name=user.full_name,
            role=user.role.value,
            is_active=user.is_active,
            created_at=user.created_at,
            last_login_at=user.last_login_at,
        )
        for user in users
    ]


@router.post(
    "/users",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=admin_role_dep,
)
async def create_user(
    data: UserCreateRequest,
    session: AsyncSession = Depends(get_session),  # noqa: B008
) -> UserResponse:
    """Create a new user."""
    # Check email uniqueness
    result = await session.execute(select(User).where(User.email == data.email.lower()))
    if result.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error": {"code": "CONFLICT", "message": "Email already exists", "details": {}},
            },
        )

    user = User(
        email=data.email.lower(),
        full_name=data.full_name,
        role=UserRole(data.role),
        password_hash=hash_password(data.password),
        is_active=True,
    )
    session.add(user)
    await session.flush()

    return UserResponse(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        role=user.role.value,
        is_active=user.is_active,
        created_at=user.created_at,
        last_login_at=user.last_login_at,
    )


@router.patch("/users/{user_id}", response_model=UserResponse, dependencies=admin_role_dep)
async def update_user(
    user_id: UUID,
    data: UserUpdateRequest,
    session: AsyncSession = Depends(get_session),  # noqa: B008
) -> UserResponse:
    """Update a user."""
    result = await session.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()

    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error": {"code": "NOT_FOUND", "message": "User not found", "details": {}}},
        )

    if data.full_name is not None:
        user.full_name = data.full_name
    if data.role is not None:
        user.role = UserRole(data.role)
    if data.is_active is not None:
        user.is_active = data.is_active
    if data.password is not None:
        user.password_hash = hash_password(data.password)

    await session.flush()

    return UserResponse(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        role=user.role.value,
        is_active=user.is_active,
        created_at=user.created_at,
        last_login_at=user.last_login_at,
    )
