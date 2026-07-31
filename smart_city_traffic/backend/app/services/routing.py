import networkx as nx
from typing import Dict, List, Any, Tuple
from app.core.config import settings
from app.core.database import db

class RoutingService:
    @staticmethod
    def get_dynamic_weight(u: str, v: str, edge_data: Dict[str, Any]) -> float:
        """
        Calculates dynamic travel time weight (in seconds) for a road using the BPR formula:
        t = t_0 * (1 + alpha * (density / 100)^beta)
        """
        # Fetch current live road data from DB
        live_road = db.get_road_traffic(u, v)
        
        # Base attributes
        distance = edge_data.get("distance_m", 1000.0)
        speed_limit_kmh = edge_data.get("speed_limit_kmh", 50.0)
        speed_limit_ms = speed_limit_kmh / 3.6
        
        # Free flow travel time (seconds)
        t_0 = distance / speed_limit_ms
        
        # Current density percentage (0-100)
        density = live_road.get("density", 0.0) if live_road else 0.0
        
        # Bureau of Public Roads (BPR) parameters
        alpha = 0.15
        beta = 4.0
        
        # Calculate dynamic travel time
        travel_time_sec = t_0 * (1.0 + alpha * ((density / 100.0) ** beta))
        return travel_time_sec

    @classmethod
    def calculate_optimal_route(cls, start_node: str, end_node: str) -> Dict[str, Any]:
        """
        Builds a NetworkX graph, computes edge weights based on real-time traffic density,
        and uses A* to find the time-optimal route.
        """
        if start_node not in settings.INTERSECTIONS or end_node not in settings.INTERSECTIONS:
            return {"error": f"Invalid start node '{start_node}' or end node '{end_node}'"}
            
        G = nx.DiGraph()
        
        # Construct graph edges from config settings
        for source, target, distance, speed_limit, capacity in settings.ROAD_NETWORK:
            # We add bidirectional edges since most roads are two-way, or as configured
            # For simplicity, we add the directed edge
            G.add_edge(
                source, 
                target, 
                distance_m=distance, 
                speed_limit_kmh=speed_limit,
                capacity=capacity
            )
            # Add reverse edge to enable complex routing options
            G.add_edge(
                target,
                source,
                distance_m=distance,
                speed_limit_kmh=speed_limit,
                capacity=capacity
            )

        # Dynamic weight function callback for A* search
        def weight_func(u: str, v: str, d: dict) -> float:
            return cls.get_dynamic_weight(u, v, d)
        
        # Heuristic for A* (Euclidean distance approximation in meters/50kmh speed)
        # For simplicity, we just use a baseline speed heuristic of 50 km/h (13.8 m/s)
        def heuristic(u: str, v: str) -> float:
            # Under a grid layout, let's assume approx 1km per step
            # A* heuristic is optimistic (underestimates true travel time)
            return 1.0  # simple consistent heuristic

        try:
            # Calculate optimal route
            optimal_path = nx.astar_path(G, start_node, end_node, heuristic=heuristic, weight=weight_func)
            
            # Calculate standard shortest path (free flow) for comparison
            shortest_path = nx.shortest_path(G, start_node, end_node, weight="distance_m")
            
            # Compute path details
            optimal_stats = cls._get_path_metrics(G, optimal_path)
            shortest_stats = cls._get_path_metrics(G, shortest_path)
            
            # Calculate savings
            time_savings_sec = max(0.0, shortest_stats["travel_time_sec"] - optimal_stats["travel_time_sec"])
            co2_savings_g = max(0.0, shortest_stats["co2_emission_g"] - optimal_stats["co2_emission_g"])
            
            return {
                "start": start_node,
                "end": end_node,
                "optimal_path": optimal_path,
                "optimal_distance_m": optimal_stats["distance_m"],
                "optimal_travel_time_sec": round(optimal_stats["travel_time_sec"], 1),
                "optimal_co2_g": round(optimal_stats["co2_emission_g"], 2),
                
                "baseline_path": shortest_path,
                "baseline_distance_m": shortest_stats["distance_m"],
                "baseline_travel_time_sec": round(shortest_stats["travel_time_sec"], 1),
                "baseline_co2_g": round(shortest_stats["co2_emission_g"], 2),
                
                "time_saved_seconds": round(time_savings_sec, 1),
                "co2_saved_grams": round(co2_savings_g, 2),
                "co2_saved_percent": round((co2_savings_g / max(1.0, shortest_stats["co2_emission_g"])) * 100, 1)
            }
            
        except nx.NetworkXNoPath:
            return {"error": f"No path found between node '{start_node}' and '{end_node}'"}

    @classmethod
    def _get_path_metrics(cls, G: nx.DiGraph, path: List[str]) -> Dict[str, float]:
        """
        Calculates distance, travel time, and CO2 emissions for a given path sequence.
        """
        total_distance = 0.0
        total_time = 0.0
        total_co2 = 0.0
        
        for i in range(len(path) - 1):
            u, v = path[i], path[i+1]
            edge_data = G[u][v]
            
            distance = edge_data["distance_m"]
            speed_limit_kmh = edge_data["speed_limit_kmh"]
            
            # Calculate dynamic weight (travel time in seconds)
            travel_time = cls.get_dynamic_weight(u, v, edge_data)
            
            # Fetch live vehicle speed on this road
            live_road = db.get_road_traffic(u, v)
            avg_speed_kmh = live_road.get("average_speed_kmh", speed_limit_kmh) if live_road else speed_limit_kmh
            avg_speed_ms = avg_speed_kmh / 3.6
            
            # Model CO2 emissions:
            # Idle CO2 if delayed + Moving CO2 for distance
            free_flow_time = distance / (speed_limit_kmh / 3.6)
            delay_sec = max(0.0, travel_time - free_flow_time)
            
            # CO2 = distance * moving_factor + delay * idle_factor
            co2_g = (distance * (settings.CO2_EMISSION_FACTOR_MOVE_G_PER_M / 1000.0)) + (delay_sec * settings.CO2_EMISSION_FACTOR_IDLE_G_PER_S)
            
            total_distance += distance
            total_time += travel_time
            total_co2 += co2_g
            
        return {
            "distance_m": total_distance,
            "travel_time_sec": total_time,
            "co2_emission_g": total_co2
        }
