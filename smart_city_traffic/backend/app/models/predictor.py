import time
import math
import numpy as np
import pandas as pd
from typing import Dict, Any, List
from app.core.database import db

class CongestionPredictor:
    @staticmethod
    def predict_congestion(source: str, target: str, horizon_minutes: int) -> Dict[str, Any]:
        """
        Predicts traffic density and congestion index for a specific road at a future horizon.
        Uses a combination of:
        1. Current density and its short-term rate of change.
        2. Daily cyclical patterns based on time-of-day.
        """
        road_key = f"{source}->{target}"
        road = db.get_road_traffic(source, target)
        if not road:
            return {"error": f"Road {road_key} not found"}
        
        current_density = road.get("density", 0.0)
        current_speed = road.get("average_speed_kmh", 50.0)
        speed_limit = road.get("speed_limit_kmh", 50.0)
        
        # 1. Look up history to estimate trend (rate of change)
        history = db.get_history(road_key)
        rate_of_change = 0.0
        if len(history) >= 3:
            # Fit a simple linear trend over the last few updates
            recent_times = [h["timestamp"] for h in history[-5:]]
            recent_densities = [h["density"] for h in history[-5:]]
            
            # Normalize times to seconds since the first point
            t_norm = np.array(recent_times) - recent_times[0]
            if len(t_norm) > 1 and np.max(t_norm) > 0:
                coeffs = np.polyfit(t_norm, recent_densities, 1)
                rate_of_change = coeffs[0]  # change in density % per second
        
        # 2. Daily cycle modeling (rush hours at 8-9 AM and 5-6 PM)
        now = time.localtime()
        current_hour = now.tm_hour + now.tm_min / 60.0
        future_hour = (current_hour + horizon_minutes / 60.0) % 24.0
        
        # Heuristic sinusoidal profile for double rush hours
        # Peak 1: 8:30 AM (8.5), Peak 2: 17:30 (17.5)
        def daily_intensity(h: float) -> float:
            peak1 = math.exp(-((h - 8.5) / 1.5) ** 2)
            peak2 = math.exp(-((h - 17.5) / 1.8) ** 2)
            base = 0.15 # off-peak baseline
            return base + 0.65 * max(peak1, peak2)
        
        current_cycle = daily_intensity(current_hour)
        future_cycle = daily_intensity(future_hour)
        
        # 3. Forecast density
        # Extrapolate using rate of change, capped to reasonable limits
        extrapolated_change = rate_of_change * (horizon_minutes * 60)
        
        # Blend extrapolated change with cyclical change
        blend_factor = min(1.0, horizon_minutes / 60.0) # weight cyclic pattern more at longer horizons
        predicted_density = (1 - blend_factor) * (current_density + extrapolated_change) + blend_factor * (future_cycle * 100)
        
        # Clip density to 0 - 100%
        predicted_density = max(0.0, min(100.0, predicted_density))
        
        # Compute predicted speed (using Greenshield's single-regime model: speed = speed_limit * (1 - density/100))
        predicted_speed = speed_limit * (1.0 - (predicted_density / 100.0))
        predicted_speed = max(5.0, predicted_speed)  # Ensure traffic doesn't freeze completely in mock
        
        # Congestion index is density/100
        congestion_index = predicted_density / 100.0
        
        # Determine status
        if congestion_index < 0.3:
            status = "Low Congestion"
        elif congestion_index < 0.65:
            status = "Moderate Congestion"
        elif congestion_index < 0.85:
            status = "Heavy Congestion"
        else:
            status = "Gridlock Warning"
            
        return {
            "road_key": road_key,
            "horizon_minutes": horizon_minutes,
            "predicted_density": round(predicted_density, 2),
            "predicted_speed_kmh": round(predicted_speed, 2),
            "congestion_index": round(congestion_index, 2),
            "status": status,
            "timestamp": time.time() + (horizon_minutes * 60)
        }

    @classmethod
    def get_predictions_for_all_roads(cls, horizon_minutes: int) -> List[Dict[str, Any]]:
        roads = db.get_all_traffic()
        predictions = []
        for road in roads:
            pred = cls.predict_congestion(road["source"], road["target"], horizon_minutes)
            predictions.append(pred)
        return predictions
