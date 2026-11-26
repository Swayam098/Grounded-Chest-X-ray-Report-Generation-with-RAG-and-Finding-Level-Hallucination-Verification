"""Analytics router."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_current_user, get_session
from app.db.models.user import User
from app.services.analytics_service import get_model_insights, get_summary

router = APIRouter(prefix="/analytics", tags=["analytics"])


@router.get("/summary")
async def analytics_summary(
    range: str = Query("30d", alias="range"),
    session: AsyncSession = Depends(get_session),
    user: User = Depends(get_current_user),
):
    """Get analytics summary."""
    return await get_summary(session, range)


@router.get("/model-insights")
async def model_insights(
    user: User = Depends(get_current_user),
):
    """Get model insights from ablation.json."""
    return get_model_insights()