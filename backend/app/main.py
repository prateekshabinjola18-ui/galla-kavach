from fastapi import FastAPI

from app.api.health import router as health_router

app = FastAPI(
    title="Galla Kavach",
    description="Prototype on synthetic data. Not affiliated with Paytm or any lender.",
)
app.include_router(health_router, prefix="/api")
