import time
from typing import Dict, List, Any
from app.core.config import settings

class InMemoryDatabase:
    def __init__(self):
        # Store live statistics for each road (source, target)
        self.traffic_data: Dict[str, Dict[str, Any]] = {}
        
        # Store live statistics for intersections (nodes)
        self.intersection_data: Dict[str, Dict[str, Any]] = {}
        
        # Historical records for predicting congestion (time-series format)
        self.history: List[Dict[str, Any]] = []
        
        # Initialize default configurations from settings
        self._initialize_network()

    def _initialize_network(self):
        # Setup initial empty road data based on configuration
        for source, target, distance, speed_limit, capacity in settings.ROAD_NETWORK:
            road_key = f"{source}->{target}"
            self.traffic_data[road_key] = {
                "source": source,
                "target": target,
                "distance_m": distance,
                "speed_limit_kmh": speed_limit,
                "capacity": capacity,
                "vehicle_count": 0,
                "average_speed_kmh": speed_limit, # starts at free flow
                "density": 0.0, # percentage of capacity
                "queue_length": 0,
                "last_updated": time.time()
            }
            
        # Setup initial empty intersection signal data
        for node in settings.INTERSECTIONS:
            self.intersection_data[node] = {
                "id": node,
                "name": settings.INTERSECTION_NAMES.get(node, f"Intersection {node}"),
                "signal_phase": "GREEN_NS", # NS = North-South green, EW = East-West green, etc.
                "green_duration": 30,
                "time_remaining": 30,
                "queue_lengths": {"N": 0, "S": 0, "E": 0, "W": 0},
                "last_updated": time.time()
            }

    def update_traffic(self, source: str, target: str, vehicle_count: int, average_speed: float, queue_length: int) -> Dict[str, Any]:
        road_key = f"{source}->{target}"
        if road_key not in self.traffic_data:
            # Dynamically add road if not exists
            self.traffic_data[road_key] = {
                "source": source,
                "target": target,
                "distance_m": 1000.0,
                "speed_limit_kmh": 50.0,
                "capacity": 100,
            }
        
        road = self.traffic_data[road_key]
        capacity = road.get("capacity", 100)
        
        # Calculate density
        density = min(100.0, (vehicle_count / capacity) * 100.0)
        
        road.update({
            "vehicle_count": vehicle_count,
            "average_speed_kmh": max(1.0, average_speed),
            "density": density,
            "queue_length": queue_length,
            "last_updated": time.time()
        })
        
        # Record history for prediction
        history_record = {
            "timestamp": time.time(),
            "road_key": road_key,
            "source": source,
            "target": target,
            "vehicle_count": vehicle_count,
            "average_speed_kmh": average_speed,
            "density": density,
            "queue_length": queue_length
        }
        self.history.append(history_record)
        # Limit history size to prevent memory issues
        if len(self.history) > 10000:
            self.history.pop(0)
            
        return road

    def update_signal(self, node_id: str, phase: str, duration: int, queue_lengths: Dict[str, int]) -> Dict[str, Any]:
        if node_id in self.intersection_data:
            self.intersection_data[node_id].update({
                "signal_phase": phase,
                "green_duration": duration,
                "time_remaining": duration,
                "queue_lengths": queue_lengths,
                "last_updated": time.time()
            })
            return self.intersection_data[node_id]
        return {}

    def get_all_traffic(self) -> List[Dict[str, Any]]:
        return list(self.traffic_data.values())

    def get_road_traffic(self, source: str, target: str) -> Dict[str, Any]:
        return self.traffic_data.get(f"{source}->{target}", {})

    def get_all_intersections(self) -> List[Dict[str, Any]]:
        return list(self.intersection_data.values())

    def get_intersection(self, node_id: str) -> Dict[str, Any]:
        return self.intersection_data.get(node_id, {})

    def get_history(self, road_key: str = None) -> List[Dict[str, Any]]:
        if road_key:
            return [h for h in self.history if h["road_key"] == road_key]
        return self.history

# Singleton instance of the Database
db = InMemoryDatabase()
