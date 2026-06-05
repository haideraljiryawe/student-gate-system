from fastapi import APIRouter

from app.api.auth import router as auth_router
from app.api.courses import router as courses_router
from app.api.health import router as health_router
from app.api.notifications import router as notifications_router
from app.api.requests import router as requests_router
from app.api.users import router as users_router

api_router = APIRouter()
api_router.include_router(auth_router)
api_router.include_router(courses_router)
api_router.include_router(health_router)
api_router.include_router(notifications_router)
api_router.include_router(requests_router)
api_router.include_router(users_router)
