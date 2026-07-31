from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from app.core.config import settings
from app.services.routing import RoutingService

router = APIRouter()

class RouteOptimalRequest(BaseModel):
    start: str = Field(..., description="Start intersection node ID (e.g. A)")
    end: str = Field(..., description="Destination intersection node ID (e.g. E)")

@router.post("/optimal")
def calculate_optimal_route(payload: RouteOptimalRequest):
    if payload.start not in settings.INTERSECTIONS:
        raise HTTPException(status_code=400, detail=f"Invalid start node '{payload.start}'")
    if payload.end not in settings.INTERSECTIONS:
        raise HTTPException(status_code=400, detail=f"Invalid destination node '{payload.end}'")
        
    result = RoutingService.calculate_optimal_route(
        start_node=payload.start,
        end_node=payload.end
    )
    
    if "error" in result:
        raise HTTPException(status_code=404, detail=result["error"])
        
    return result
