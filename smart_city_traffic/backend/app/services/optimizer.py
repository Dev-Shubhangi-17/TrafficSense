from typing import Dict, Any, Tuple
from app.core.config import settings
from app.core.database import db

class SignalOptimizer:
    @staticmethod
    def optimize_intersection_signals(node_id: str, queue_lengths: Dict[str, int]) -> Dict[str, Any]:
        """
        Dynamically optimizes green light duration based on lane-specific queue lengths.
        Phases:
        - NS: North-South green, East-West red
        - EW: East-West green, North-South red
        """
        # Get queues
        q_north = queue_lengths.get("N", 0)
        q_south = queue_lengths.get("S", 0)
        q_east = queue_lengths.get("E", 0)
        q_west = queue_lengths.get("W", 0)
        
        # Aggregate queues for the two main conflicting directions
        ns_queue = q_north + q_south
        ew_queue = q_east + q_west
        total_queue = ns_queue + ew_queue
        
        min_g = settings.MIN_GREEN_TIME
        max_g = settings.MAX_GREEN_TIME
        
        # Base logic: If no queues, distribute equally to baseline min
        if total_queue == 0:
            ns_green = min_g
            ew_green = min_g
        else:
            # Total green time budget scales with total congestion
            # Larger queues = longer cycles to clear traffic
            green_budget = min_g * 2 + min(max_g * 2 - min_g * 2, total_queue * 2.5)
            
            # Apportion based on queue ratios
            ns_ratio = ns_queue / total_queue
            ew_ratio = ew_queue / total_queue
            
            ns_green = int(ns_ratio * green_budget)
            ew_green = int(ew_ratio * green_budget)
            
            # Enforce limits
            ns_green = max(min_g, min(max_g, ns_green))
            ew_green = max(min_g, min(max_g, ew_green))
            
        # Determine next phase to activate
        # Activate phase with the larger queue
        recommended_phase = "GREEN_NS" if ns_queue >= ew_queue else "GREEN_EW"
        recommended_duration = ns_green if recommended_phase == "GREEN_NS" else ew_green
        
        # Update database state for this intersection
        db.update_signal(
            node_id=node_id,
            phase=recommended_phase,
            duration=recommended_duration,
            queue_lengths=queue_lengths
        )
        
        # Estimate delay reduction in seconds
        # Heuristic: 1.5s saved per vehicle cleared dynamically
        estimated_delay_saved_sec = total_queue * 1.5
        
        # CO2 reduction in grams: delay saved * emission factor when idle
        co2_reduction_g = estimated_delay_saved_sec * settings.CO2_EMISSION_FACTOR_IDLE_G_PER_S
        
        return {
            "node_id": node_id,
            "recommended_phase": recommended_phase,
            "recommended_duration": recommended_duration,
            "ns_green_duration": ns_green,
            "ew_green_duration": ew_green,
            "estimated_delay_saved_seconds": round(estimated_delay_saved_sec, 1),
            "estimated_co2_reduction_g": round(co2_reduction_g, 2),
            "queue_lengths": queue_lengths
        }
