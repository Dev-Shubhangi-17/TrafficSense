from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field
from typing import List, Dict, Any
from app.core.database import db
from app.models.predictor import CongestionPredictor
from app.core.config import settings

router = APIRouter()

class TrafficUpdateRequest(BaseModel):
    source: str = Field(..., description="Source intersection ID (e.g. A)")
    target: str = Field(..., description="Target intersection ID (e.g. B)")
    vehicle_count: int = Field(..., ge=0, description="Count of vehicles detected")
    average_speed_kmh: float = Field(..., ge=0.0, description="Average speed of vehicles in km/h")
    queue_length: int = Field(..., ge=0, description="Queue length in vehicles")

class TrafficUpdateResponse(BaseModel):
    message: str
    road_key: str
    data: Dict[str, Any]

class CurrentTrafficSummary(BaseModel):
    total_vehicles: int
    average_density: float
    total_queue_length: int
    estimated_hourly_co2_kg: float
    road_states: List[Dict[str, Any]]

@router.post("/update", response_model=TrafficUpdateResponse)
def update_traffic_data(payload: TrafficUpdateRequest):
    # Verify nodes exist in config
    if payload.source not in settings.INTERSECTIONS or payload.target not in settings.INTERSECTIONS:
        raise HTTPException(status_code=400, detail="Invalid source or target intersection ID")
        
    road = db.update_traffic(
        source=payload.source,
        target=payload.target,
        vehicle_count=payload.vehicle_count,
        average_speed=payload.average_speed_kmh,
        queue_length=payload.queue_length
    )
    
    road_key = f"{payload.source}->{payload.target}"
    return {
        "message": "Traffic update received successfully",
        "road_key": road_key,
        "data": road
    }

@router.get("/current", response_model=CurrentTrafficSummary)
def get_current_traffic():
    roads = db.get_all_traffic()
    
    total_vehicles = sum(r.get("vehicle_count", 0) for r in roads)
    total_queue = sum(r.get("queue_length", 0) for r in roads)
    
    # Calculate weighted average density
    avg_density = 0.0
    if roads:
        avg_density = sum(r.get("density", 0.0) for r in roads) / len(roads)
        
    # Estimate current system-wide CO2 emissions per hour (in kg)
    # Heuristic: Idle emissions + Moving emissions
    hourly_co2_kg = 0.0
    for r in roads:
        count = r.get("vehicle_count", 0)
        speed = r.get("average_speed_kmh", 50.0)
        dist = r.get("distance_m", 1000.0)
        queue = r.get("queue_length", 0)
        
        # Idle emissions: idle cars * factor (g/s) * 3600 seconds
        idle_co2_h_g = queue * settings.CO2_EMISSION_FACTOR_IDLE_G_PER_S * 3600.0
        
        # Moving emissions: moving cars * moving factor (g/meter) * distance (meters) * frequency multiplier
        # Let's assume flow rate is: count vehicles pass through the road length every hour
        moving_co2_h_g = max(0, count - queue) * (dist * (settings.CO2_EMISSION_FACTOR_MOVE_G_PER_M / 1000.0))
        
        hourly_co2_kg += (idle_co2_h_g + moving_co2_h_g) / 1000.0
        
    return {
        "total_vehicles": total_vehicles,
        "average_density": round(avg_density, 2),
        "total_queue_length": total_queue,
        "estimated_hourly_co2_kg": round(hourly_co2_kg, 2),
        "road_states": roads
    }

@router.get("/predict")
def predict_congestion(
    source: str = Query(None, description="Filter prediction by source node"),
    target: str = Query(None, description="Filter prediction by target node"),
    horizon: int = Query(15, description="Prediction horizon in minutes (e.g. 15 or 30)")
):
    if horizon not in [15, 30]:
        raise HTTPException(status_code=400, detail="Horizon must be either 15 or 30 minutes")
        
    if source and target:
        if source not in settings.INTERSECTIONS or target not in settings.INTERSECTIONS:
            raise HTTPException(status_code=400, detail="Invalid source or target node")
        pred = CongestionPredictor.predict_congestion(source, target, horizon)
        return [pred]
        
    # Return predictions for all roads if not filtered
    return CongestionPredictor.get_predictions_for_all_roads(horizon)
