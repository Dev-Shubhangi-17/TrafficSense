import React, { useEffect, useRef } from 'react';

// Coordinates registry for Ahmedabad City Nodes
const AHMEDABAD_NODES = {
  A: { name: 'Vastrapur Junction', lat: 23.0300, lng: 72.5600 },
  B: { name: 'Panjrapole Circle', lat: 23.0250, lng: 72.5700 },
  C: { name: 'IIM Ahmedabad Crossing', lat: 23.0180, lng: 72.5650 },
  D: { name: 'Nehrunagar Circle', lat: 23.0150, lng: 72.5800 },
  E: { name: 'Income Tax Circle', lat: 23.0350, lng: 72.5850 },
  F: { name: 'Usmanpura Junction', lat: 23.0450, lng: 72.5750 }
};

// Viewport boundary limits
const BOUNDS = {
  south: 22.9000,
  north: 23.1500,
  west: 72.4500,
  east: 72.7000
};

export default function RegionMap({ trafficSummary, routeResult, incidents = [], emissionsHeatmap = [] }) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersRef = useRef({});
  const polylineRef = useRef(null);

  useEffect(() => {
    const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
    
    if (apiKey) {
      loadGoogleMaps(apiKey);
    } else {
      loadLeafletMap();
    }

    return () => {
      // Clean up instance on unmount
      if (mapInstanceRef.current) {
        if (!apiKey && typeof window.L !== 'undefined') {
          mapInstanceRef.current.remove();
        }
        mapInstanceRef.current = null;
      }
    };
  }, []);

  // Sync markers, routes, incidents, and emissions on updates
  useEffect(() => {
    if (!mapInstanceRef.current) return;
    const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
    
    if (apiKey) {
      syncGoogleMapsData();
    } else {
      syncLeafletData();
    }
  }, [trafficSummary, routeResult, incidents, emissionsHeatmap]);

  // ==========================================
  // LEAFLET (OPEN STREET MAP) IMPLEMENTATION
  // ==========================================
  const loadLeafletMap = () => {
    if (window.L) {
      initLeaflet();
      return;
    }

    // Inject CSS
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
    document.head.appendChild(link);

    // Inject JS
    const script = document.createElement('script');
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.async = true;
    script.onload = initLeaflet;
    document.body.appendChild(script);
  };

  const initLeaflet = () => {
    if (mapInstanceRef.current || !mapContainerRef.current) return;

    const L = window.L;
    // Instantiate map
    const map = L.map(mapContainerRef.current, {
      center: [23.0225, 72.5714],
      zoom: 14,
      minZoom: 12,
      maxZoom: 16,
      maxBounds: [
        [BOUNDS.south, BOUNDS.west],
        [BOUNDS.north, BOUNDS.east]
      ],
      zoomControl: true
    });

    // Dark-styled map tiles to match theme
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; OpenStreetMap contributors &copy; CARTO'
    }).addTo(map);

    mapInstanceRef.current = map;
    syncLeafletData();
  };

  const syncLeafletData = () => {
    const L = window.L;
    const map = mapInstanceRef.current;
    if (!L || !map) return;

    // Clear old markers
    Object.values(markersRef.current).forEach(m => map.removeLayer(m));
    markersRef.current = {};

    // Get live congestion statuses
    const roadStates = trafficSummary?.road_states || [];

    // Draw nodes
    Object.entries(AHMEDABAD_NODES).forEach(([id, coords]) => {
      // Find matching road state to determine marker color
      const matchingRoad = roadStates.find(r => r.source === id || r.target === id);
      const density = matchingRoad?.density_percent || 0;
      
      let markerColor = '#10B981'; // Green (Optimal)
      if (density > 80) {
        markerColor = '#EF4444'; // Red (Heavy)
      } else if (density > 45) {
        markerColor = '#F59E0B'; // Yellow (Moderate)
      }

      // Check emissions heatmap intensity to add aura
      const nodeEmissions = emissionsHeatmap.find(h => h.junction === id);
      const co2Intensity = nodeEmissions?.intensity || 'LOW';
      
      let heatAuraColor = 'rgba(16, 185, 129, 0.2)'; // LOW -> Green Aura
      if (co2Intensity === 'HIGH') {
        heatAuraColor = 'rgba(239, 68, 68, 0.45)'; // HIGH -> Red Aura
      } else if (co2Intensity === 'MEDIUM') {
        heatAuraColor = 'rgba(245, 158, 11, 0.35)'; // MEDIUM -> Orange Aura
      }

      // Create Custom SVG Circle Icon with Heat aura glow
      const customIcon = L.divIcon({
        className: 'custom-leaflet-marker',
        html: `<div style="
          width: 14px;
          height: 14px;
          background-color: ${markerColor};
          border: 2px solid #080B11;
          border-radius: 50%;
          box-shadow: 0 0 14px 6px ${heatAuraColor}, 0 0 6px ${markerColor};
        "></div>`,
        iconSize: [14, 14],
        iconAnchor: [7, 7]
      });

      const popContent = `
        <strong>Junction ${id}: ${coords.name}</strong><br/>
        Status Density: ${density.toFixed(0)}%<br/>
        Carbon Footprint: <strong>${nodeEmissions?.total_co2_kg_hr || 0} kg/h</strong> (${co2Intensity} Intensity)
      `;

      const marker = L.marker([coords.lat, coords.lng], { icon: customIcon })
        .addTo(map)
        .bindPopup(popContent);
        
      markersRef.current[id] = marker;
    });

    // Draw Incidents as blinking 🚨 marker overlays
    if (incidents && incidents.length > 0) {
      incidents.forEach(inc => {
        const nodeCoords = AHMEDABAD_NODES[inc.location];
        if (nodeCoords) {
          const offsetLat = nodeCoords.lat + 0.002;
          const offsetLng = nodeCoords.lng - 0.002;
          
          const hazardIcon = L.divIcon({
            className: 'hazard-marker',
            html: `<div style="
              font-size: 20px;
              animation: blinker 0.8s linear infinite;
              cursor: pointer;
            ">🚨</div>`,
            iconSize: [24, 24],
            iconAnchor: [12, 12]
          });
          
          const marker = L.marker([offsetLat, offsetLng], { icon: hazardIcon })
            .addTo(map)
            .bindPopup(`<strong>🚨 DANGER: ${inc.type}</strong><br/>Location: ${nodeCoords.name}<br/>Time: ${new Date(inc.timestamp).toLocaleTimeString()}`);
          
          markersRef.current[`incident_${inc.id}`] = marker;
        }
      });
    }

    // Draw route Polyline
    if (polylineRef.current) {
      map.removeLayer(polylineRef.current);
      polylineRef.current = null;
    }

    const path = routeResult?.optimal_path || [];
    if (path.length > 1) {
      const latlngs = path.map(node => [AHMEDABAD_NODES[node].lat, AHMEDABAD_NODES[node].lng]);
      const polyline = L.polyline(latlngs, {
        color: '#06B6D4',
        weight: 4,
        opacity: 0.8,
        dashArray: '5, 8'
      }).addTo(map);
      
      polylineRef.current = polyline;
      map.fitBounds(polyline.getBounds(), { padding: [50, 50] });
    }
  };

  // ==========================================
  // GOOGLE MAPS IMPLEMENTATION
  // ==========================================
  const loadGoogleMaps = (apiKey) => {
    if (window.google && window.google.maps) {
      initGoogleMap();
      return;
    }

    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&callback=initGoogleMap`;
    script.async = true;
    script.defer = true;
    window.initGoogleMap = initGoogleMap;
    document.body.appendChild(script);
  };

  const initGoogleMap = () => {
    if (mapInstanceRef.current || !mapContainerRef.current) return;

    const google = window.google;
    const map = new google.maps.Map(mapContainerRef.current, {
      center: { lat: 23.0225, lng: 72.5714 },
      zoom: 14,
      styles: darkGoogleMapStyle,
      restriction: {
        latLngBounds: BOUNDS,
        strictBounds: false
      },
      disableDefaultUI: true,
      zoomControl: true
    });

    mapInstanceRef.current = map;
    syncGoogleMapsData();
  };

  const syncGoogleMapsData = () => {
    const google = window.google;
    const map = mapInstanceRef.current;
    if (!google || !map) return;

    // Clear old markers
    Object.values(markersRef.current).forEach(m => m.setMap(null));
    markersRef.current = {};

    const roadStates = trafficSummary?.road_states || [];

    Object.entries(AHMEDABAD_NODES).forEach(([id, coords]) => {
      const matchingRoad = roadStates.find(r => r.source === id || r.target === id);
      const density = matchingRoad?.density_percent || 0;
      
      let markerColor = '#10B981';
      if (density > 80) markerColor = '#EF4444';
      else if (density > 45) markerColor = '#F59E0B';

      const nodeEmissions = emissionsHeatmap.find(h => h.junction === id);
      const co2Intensity = nodeEmissions?.intensity || 'LOW';

      // Outline stroke weights based on carbon heatmap intensities
      let outlineColor = '#10B981';
      if (co2Intensity === 'HIGH') outlineColor = '#EF4444';
      else if (co2Intensity === 'MEDIUM') outlineColor = '#F59E0B';

      const marker = new google.maps.Marker({
        position: { lat: coords.lat, lng: coords.lng },
        map: map,
        title: `Junction ${id}: ${coords.name} | CO2: ${nodeEmissions?.total_co2_kg_hr || 0} kg/h`,
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          fillColor: markerColor,
          fillOpacity: 1,
          strokeColor: outlineColor,
          strokeWeight: 3.5,
          scale: 8
        }
      });

      markersRef.current[id] = marker;
    });

    // Draw active incidents on Google maps
    if (incidents && incidents.length > 0) {
      incidents.forEach(inc => {
        const nodeCoords = AHMEDABAD_NODES[inc.location];
        if (nodeCoords) {
          const offsetLat = nodeCoords.lat + 0.002;
          const offsetLng = nodeCoords.lng - 0.002;
          
          const marker = new google.maps.Marker({
            position: { lat: offsetLat, lng: offsetLng },
            map: map,
            title: `🚨 HAZARD ALERT: ${inc.type}`,
            label: {
              text: '🚨',
              fontSize: '18px'
            }
          });
          markersRef.current[`incident_${inc.id}`] = marker;
        }
      });
    }

    // Draw route Polyline
    if (polylineRef.current) {
      polylineRef.current.setMap(null);
      polylineRef.current = null;
    }

    const path = routeResult?.optimal_path || [];
    if (path.length > 1) {
      const pathCoordinates = path.map(node => ({
        lat: AHMEDABAD_NODES[node].lat,
        lng: AHMEDABAD_NODES[node].lng
      }));

      const polyline = new google.maps.Polyline({
        path: pathCoordinates,
        geodesic: true,
        strokeColor: '#06B6D4',
        strokeOpacity: 0.8,
        strokeWeight: 4,
        icons: [{
          icon: { path: 'M 0,-1 0,1', strokeOpacity: 1, scale: 3 },
          offset: '0',
          repeat: '20px'
        }]
      });

      polyline.setMap(map);
      polylineRef.current = polyline;

      // Fit bounds
      const boundsObj = new google.maps.LatLngBounds();
      pathCoordinates.forEach(coord => boundsObj.extend(coord));
      map.fitBounds(boundsObj);
    }
  };

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <style>{`
        @keyframes blinker {
          50% { opacity: 0.2; }
        }
      `}</style>
      <div 
        ref={mapContainerRef} 
        style={{ 
          width: '100%', 
          height: '100%', 
          minHeight: '100%', 
          borderRadius: '12px',
          background: '#0c0f17'
        }} 
      />
    </div>
  );
}

// Sleek Dark Theme style values for Google Maps
const darkGoogleMapStyle = [
  { elementType: 'geometry', stylers: [{ color: '#080b11' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#080b11' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#746855' }] },
  {
    featureType: 'administrative.locality',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#d59563' }]
  },
  {
    featureType: 'poi',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#d59563' }]
  },
  {
    featureType: 'poi.park',
    elementType: 'geometry',
    stylers: [{ color: '#111622' }]
  },
  {
    featureType: 'poi.park',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#6b9a76' }]
  },
  {
    featureType: 'road',
    elementType: 'geometry',
    stylers: [{ color: '#1a2233' }]
  },
  {
    featureType: 'road',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#2b3952' }]
  },
  {
    featureType: 'road',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#9ca3af' }]
  },
  {
    featureType: 'road.highway',
    elementType: 'geometry',
    stylers: [{ color: '#1e293b' }]
  },
  {
    featureType: 'road.highway',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#1f2937' }]
  },
  {
    featureType: 'water',
    elementType: 'geometry',
    stylers: [{ color: '#0d1321' }]
  }
];
