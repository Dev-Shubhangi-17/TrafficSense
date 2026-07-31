from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from typing import Dict
from app.core.config import settings
from app.services.optimizer import SignalOptimizer
from app.core.database import db

router = APIRouter()

class SignalOptimizeRequest(BaseModel):
    node_id: str = Field(..., description="Intersection Node ID (e.g. A, B, C...)")
    queue_lengths: Dict[str, int] = Field(
        ..., 
        description="Queue lengths by direction. Must include N, S, E, W keys."
    )

@router.post("/optimize")
def optimize_signal_timing(payload: SignalOptimizeRequest):
    if payload.node_id not in settings.INTERSECTIONS:
        raise HTTPException(status_code=400, detail="Invalid intersection Node ID")
        
    # Validate queue keys
    required_keys = {"N", "S", "E", "W"}
    if not required_keys.issubset(payload.queue_lengths.keys()):
        raise HTTPException(
            status_code=400, 
            detail="Queue lengths must specify values for N, S, E, and W directions"
        )
        
    # Execute optimizer
    optimization_result = SignalOptimizer.optimize_intersection_signals(
        node_id=payload.node_id,
        queue_lengths=payload.queue_lengths
    )
    
    return optimization_result

@router.get("/status")
def get_signal_status(node_id: str = None):
    """
    Returns the current signal statuses. Optional node_id filter.
    """
    if node_id:
        if node_id not in settings.INTERSECTIONS:
            raise HTTPException(status_code=400, detail="Invalid intersection Node ID")
        return db.get_intersection(node_id)
        
    return db.get_all_intersections()
