import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.api import traffic, signal, route

app = FastAPI(
    title=settings.PROJECT_NAME,
    version="1.0.0",
    description="Smart City Traffic Control, Signal Optimization & Eco-Routing API Engine"
)

# Setup CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, specify front-end domain
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include Routers
app.include_router(traffic.router, prefix=f"{settings.API_V1_STR}/traffic", tags=["Traffic Sensing"])
app.include_router(signal.router, prefix=f"{settings.API_V1_STR}/signal", tags=["Signal Optimization"])
app.include_router(route.router, prefix=f"{settings.API_V1_STR}/route", tags=["Eco-Routing"])

@app.get("/")
def read_root():
    return {
        "status": "online",
        "system": settings.PROJECT_NAME,
        "description": "Adaptive signals and route optimization running successfully.",
        "nodes": settings.INTERSECTIONS,
        "version": "1.0.0"
    }

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
