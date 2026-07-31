from pydantic_settings import BaseSettings
from typing import Dict, List, Tuple

class Settings(BaseSettings):
    PROJECT_NAME: str = "Smart City Traffic & Emission Control"
    API_V1_STR: str = "/api"
    
    # Traffic simulation parameters
    CO2_EMISSION_FACTOR_IDLE_G_PER_S: float = 2.4   # CO2 emission when idling (grams/sec)
    CO2_EMISSION_FACTOR_MOVE_G_PER_M: float = 120.0  # CO2 emission when moving (grams/meter)
    
    # Signal Optimization parameters
    MIN_GREEN_TIME: int = 15  # Minimum green light in seconds
    MAX_GREEN_TIME: int = 75  # Maximum green light in seconds
    YELLOW_TIME: int = 4      # Yellow light duration
    ALL_RED_TIME: int = 2     # All red clearance duration
    
    # Dynamic Routing Graph Setup (Predefined Intersections & Roads)
    # Graph representing City Center Corridor
    INTERSECTIONS: List[str] = [
        "A", "B", "C", "D", "E", "F"
    ]
    
    INTERSECTION_NAMES: Dict[str, str] = {
        "A": "North Station Intersection",
        "B": "City Center Plaza",
        "C": "Financial District Crossing",
        "D": "Tech Park Boulevard",
        "E": "South Gateway",
        "F": "East Residential Hub"
    }
    
    # Format: (Source, Target, Distance in meters, Speed limit km/h, Capacity count)
    ROAD_NETWORK: List[Tuple[str, str, float, float, int]] = [
        ("A", "B", 800.0, 50.0, 100),
        ("B", "C", 500.0, 40.0, 80),
        ("C", "D", 1200.0, 60.0, 150),
        ("D", "E", 1000.0, 50.0, 120),
        ("A", "F", 1500.0, 60.0, 140),
        ("F", "C", 900.0, 45.0, 90),
        ("F", "E", 1800.0, 70.0, 200),
        ("B", "D", 700.0, 40.0, 75),
    ]

    class Config:
        case_sensitive = True

settings = Settings()
