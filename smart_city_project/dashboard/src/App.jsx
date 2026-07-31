import React, { useState, useEffect } from 'react';
import {
  MonitorPlay, Map, BarChart3, Smartphone,
  Car, Activity, TrendingDown, Wind,
  Navigation, Settings2, ArrowRight, ShieldCheck,
  AlertTriangle, LogOut, RefreshCw, Upload,
  Zap, Leaf, ChevronRight, Signal
} from 'lucide-react';
import './App.css';
import RegionMap from './components/RegionMap';
import Login from './components/Login';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';

const API = 'http://127.0.0.1:8000';

const TABS = [
  { id: 'master',    label: 'Master Control',     icon: ShieldCheck, sub: 'Unified Platform View' },
  { id: 'live',      label: 'YOLO Live Feed',     icon: MonitorPlay, sub: 'YOLO Feed & Anomalies' },
  { id: 'map',       label: 'Regional Map',        icon: Map,         sub: 'Junctions & Routing' },
  { id: 'analytics', label: 'Analytics & CO\u2082',    icon: BarChart3,   sub: 'Emissions & Trends' },
  // { id: 'mobile', label: 'Mobile App Preview', icon: Smartphone, sub: 'Citizen App Simulator' }, // Temporarily hidden
];

const NODES = ['A', 'B', 'C', 'D', 'E', 'F'];
const NODE_NAMES = {
  A: 'Vastrapur', B: 'Panjrapole', C: 'IIM Crossing',
  D: 'Nehrunagar', E: 'Income Tax', F: 'Usmanpura',
};

export default function App() {
  // ── Auth ───────────────────────────────────────────────────
  const [token,        setToken]        = useState(localStorage.getItem('operator_token'));
  const [operatorUser, setOperatorUser] = useState(localStorage.getItem('operator_username') || '');

  // ── Navigation ─────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState('master');

  // ── Live telemetry ─────────────────────────────────────────
  const [trafficSummary, setTrafficSummary] = useState({
    total_vehicles: 0, average_density: 0,
    total_queue_length: 0, estimated_hourly_co2_kg: 0.0,
    road_states: [], emergency_active: false, emergency_junction: null
  });
  const [intersections,    setIntersections]    = useState([]);
  const [systemOnline,     setSystemOnline]     = useState(false);
  const [lastUpdated,      setLastUpdated]      = useState('');
  const [timestamp,        setTimestamp]        = useState(new Date().toLocaleTimeString());
  const [incidents,        setIncidents]        = useState([]);
  const [emissionsHeatmap, setEmissionsHeatmap] = useState([]);
  const [forecastData,     setForecastData]     = useState({ forecasts: [], historical_forecasts: [] });

  // ── Video feed ─────────────────────────────────────────────
  const [videoList,       setVideoList]       = useState([]);
  const [selectedVideoId, setSelectedVideoId] = useState('');
  const [historyData,     setHistoryData]     = useState([]);
  const [uploading,       setUploading]       = useState(false);
  const [uploadError,     setUploadError]     = useState('');
  const [streamUrl,       setStreamUrl]       = useState('http://127.0.0.1:8000/api/video/feed');

  // ── Signal Optimizer ───────────────────────────────────────
  const [optNode,    setOptNode]    = useState('B');
  const [optQueues,  setOptQueues]  = useState({ N: 5, S: 4, E: 2, W: 2 });
  const [optResult,  setOptResult]  = useState(null);
  const [optLoading, setOptLoading] = useState(false);

  // ── Route finder ───────────────────────────────────────────
  const [routeStart,   setRouteStart]   = useState('A');
  const [routeEnd,     setRouteEnd]     = useState('E');
  const [routeResult,  setRouteResult]  = useState(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError,   setRouteError]   = useState('');

  // Mobile simulator states
  const [ecoCredits, setEcoCredits] = useState(185);
  const [toastMessage, setToastMessage] = useState('');

  // Real-time stock-market style forecast chart state
  const [chartData, setChartData] = useState(() => {
    const list = [];
    const baseTime = new Date();
    for (let i = 29; i >= 0; i--) {
      const t = new Date(baseTime.getTime() - i * 2000);
      const timeStr = t.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      list.push({
        time: timeStr,
        actual: Math.round(30 + Math.random() * 20),
        predicted: Math.round(35 + Math.random() * 25)
      });
    }
    return list;
  });

  useEffect(() => {
    const timer = setInterval(() => {
      setEcoCredits(prev => prev + Math.floor(Math.random() * 3) + 1);
    }, 8000);
    return () => clearInterval(timer);
  }, []);

  const triggerToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3000);
  };

  // ── Auth helpers ───────────────────────────────────────────
  const handleLoginSuccess = (userToken, username) => {
    localStorage.setItem('operator_token', userToken);
    localStorage.setItem('operator_username', username);
    setToken(userToken); setOperatorUser(username);
  };
  const handleLogout = () => {
    localStorage.removeItem('operator_token');
    localStorage.removeItem('operator_username');
    setToken(null); setOperatorUser('');
    setOptResult(null); setRouteResult(null);
    setVideoList([]); setSelectedVideoId(''); setHistoryData([]);
  };

  // ── Data Fetchers ──────────────────────────────────────────
  const fetchVideoList = async () => {
    if (!token) return;
    try {
      const r = await fetch(`${API}/api/video/list`, { headers: { Authorization: `Bearer ${token}` } });
      if (r.ok) {
        const data = await r.json();
        setVideoList(data);
        if (data.length > 0 && !selectedVideoId) setSelectedVideoId(data[0].id);
      }
    } catch (_) {}
  };

  const fetchHistoryData = async () => {
    if (!token || !selectedVideoId) return;
    try {
      const r = await fetch(`${API}/api/traffic/history?video_id=${selectedVideoId}`, { headers: { Authorization: `Bearer ${token}` } });
      if (r.ok) setHistoryData(await r.json());
    } catch (_) {}
  };

  const fetchForecastData = async () => {
    if (!token || !selectedVideoId) return;
    try {
      const r = await fetch(`${API}/api/traffic/forecast?video_id=${selectedVideoId}`, { headers: { Authorization: `Bearer ${token}` } });
      if (r.ok) setForecastData(await r.json());
    } catch (_) {}
  };

  const fetchIncidents = async () => {
    if (!token || !selectedVideoId) return;
    try {
      const r = await fetch(`${API}/api/traffic/incidents?video_id=${selectedVideoId}`, { headers: { Authorization: `Bearer ${token}` } });
      if (r.ok) setIncidents(await r.json());
    } catch (_) {}
  };

  const fetchEmissionsHeatmap = async () => {
    if (!token) return;
    try {
      const r = await fetch(`${API}/api/traffic/emissions-heatmap`, { headers: { Authorization: `Bearer ${token}` } });
      if (r.ok) setEmissionsHeatmap(await r.json());
    } catch (_) {}
  };

  const fetchLiveTelemetry = async () => {
    try {
      const url = selectedVideoId
        ? `${API}/api/traffic/current?video_id=${selectedVideoId}`
        : `${API}/api/traffic/current`;
      const r = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      if (!r.ok) throw new Error();
      setTrafficSummary(await r.json());

      const sr = await fetch(`${API}/api/signal/status`);
      if (sr.ok) setIntersections(await sr.json());

      await fetchIncidents();
      await fetchEmissionsHeatmap();
      setSystemOnline(true);
      setLastUpdated(new Date().toLocaleTimeString());
    } catch (_) { setSystemOnline(false); }
  };

  // ── Effects ────────────────────────────────────────────────
  useEffect(() => { if (token) fetchVideoList(); }, [token]);
  useEffect(() => { if (token && selectedVideoId) { fetchHistoryData(); fetchLiveTelemetry(); fetchForecastData(); } }, [token, selectedVideoId]);
  useEffect(() => {
    if (!token) return;
    const id = setInterval(() => { fetchLiveTelemetry(); fetchHistoryData(); fetchForecastData(); }, 1000);
    return () => clearInterval(id);
  }, [token, selectedVideoId]);
  useEffect(() => {
    const id = setInterval(() => setTimestamp(new Date().toLocaleTimeString()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    const currentDensity = trafficSummary.average_density || 0;
    const randomFluctuation = (Math.random() - 0.5) * 4;
    const actualDensityVal = Math.min(Math.max(currentDensity + randomFluctuation, 0), 100);

    const predProbability = forecastData.forecasts?.find(f => f.horizon_minutes === 30)?.congestion_probability || 0;
    const predictedCongestionVal = Math.min(Math.max((predProbability * 100) + (Math.random() - 0.5) * 5, 0), 100);

    setChartData(prev => {
      const next = [...prev, {
        time: timeStr,
        actual: parseFloat(actualDensityVal.toFixed(1)),
        predicted: parseFloat(predictedCongestionVal.toFixed(1))
      }];
      if (next.length > 30) {
        return next.slice(next.length - 30);
      }
      return next;
    });
  }, [trafficSummary, forecastData]);

  // ── Report download ────────────────────────────────────────
  const handleDownloadReport = async (format) => {
    if (!selectedVideoId) {
      triggerToast('No active video feed selected.');
      return;
    }
    try {
      const response = await fetch(`${API}/api/reports/download?video_id=${selectedVideoId}&format=${format}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.detail || 'Failed to download report');
      }
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `traffic_report_${selectedVideoId}.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      triggerToast(`❌ ${err.message}`);
    }
  };

  // ── Video upload ───────────────────────────────────────────
  const handleVideoUpload = async (e) => {
    const file = e.target.files?.[0]; if (!file) return;
    // Reset input so same file can be re-uploaded if needed
    e.target.value = '';
    setUploading(true);
    setUploadError('');
    const fd = new FormData(); fd.append('file', file);
    try {
      const r = await fetch('http://127.0.0.1:8000/api/video/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
      });
      const data = await r.json();
      if (!r.ok) {
        const msg = data.detail || `Upload failed (HTTP ${r.status})`;
        console.error('[UPLOAD]', msg, data);
        setUploadError(msg);
        triggerToast(`❌ Upload failed: ${msg}`);
        return;
      }
      await fetchVideoList();
      setSelectedVideoId(data.video_id);
      // Force img element to reconnect to the MJPEG stream immediately
      setStreamUrl(`http://127.0.0.1:8000/api/video/feed?t=${Date.now()}`);
      triggerToast('✅ Video uploaded successfully! YOLO analysis started.');
    } catch (err) {
      // Network-level error (backend offline, CORS, etc.)
      const msg = err.message || 'Network error — is the backend running on 127.0.0.1:8000?';
      console.error('[UPLOAD] Network error:', err);
      setUploadError(msg);
      triggerToast(`❌ Upload error: ${msg}`);
    } finally {
      setUploading(false);
    }
  };

  // ── Signal optimizer ───────────────────────────────────────
  const handleOptimizeSignals = async (e) => {
    e.preventDefault(); setOptLoading(true);
    try {
      const url = selectedVideoId
        ? `${API}/api/signal/optimize?video_id=${selectedVideoId}`
        : `${API}/api/signal/optimize`;
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ node_id: optNode, queue_lengths: optQueues })
      });
      const data = await r.json();
      if (r.status === 401) { handleLogout(); throw new Error('Session expired.'); }
      if (!r.ok) throw new Error(data.detail || 'Optimization failed');
      setOptResult(data); fetchLiveTelemetry();
    } catch (err) { alert(err.message); }
    finally { setOptLoading(false); }
  };

  // ── Route finder ───────────────────────────────────────────
  const handleFindRoute = async (e) => {
    e.preventDefault();
    if (routeStart === routeEnd) { setRouteError('Origin and destination must differ.'); return; }
    setRouteError(''); setRouteLoading(true);
    try {
      const r = await fetch(`${API}/api/route/optimal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ start: routeStart, end: routeEnd })
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.detail || 'Routing failed');
      setRouteResult(data);
    } catch (err) { setRouteError(err.message); setRouteResult(null); }
    finally { setRouteLoading(false); }
  };

  // ── Derived state ──────────────────────────────────────────
  const density = trafficSummary.average_density;
  const densityLabel = density > 75 ? 'GRIDLOCK' : density > 45 ? 'CONGESTED' : 'OPTIMAL';
  const densityClass = density > 75 ? 'heavy' : density > 45 ? 'mod' : 'low';
  const incidentCount = incidents.length;

  // ── SVG Chart ──────────────────────────────────────────────
  const renderDualChart = (w = 500, h = 160) => {
    if (historyData.length < 2) return (
      <div style={{ color: 'var(--text-mute)', fontSize: '0.8rem', textAlign: 'center', padding: '2rem' }}>
        Awaiting time-series data — select a video feed and wait for the edge processor to push frames.
      </div>
    );
    const pad = 22;
    const maxV = Math.max(...historyData.map(d => d.vehicle_count), 10);
    const maxC = Math.max(...historyData.map(d => d.co2_emission_kg || 0), 1);
    const pts = (fn) => historyData.map((d, i) => {
      const x = pad + (i / (historyData.length - 1)) * (w - pad * 2);
      const y = h - pad - (fn(d) / 1) * (h - pad * 2);
      return `${x},${y}`;
    }).join(' ');
    const vPts = historyData.map((d, i) => {
      const x = pad + (i / (historyData.length - 1)) * (w - pad * 2);
      const y = h - pad - (d.vehicle_count / maxV) * (h - pad * 2);
      return `${x},${y}`;
    }).join(' ');
    const cPts = historyData.map((d, i) => {
      const x = pad + (i / (historyData.length - 1)) * (w - pad * 2);
      const y = h - pad - ((d.co2_emission_kg || 0) / maxC) * (h - pad * 2);
      return `${x},${y}`;
    }).join(' ');
    return (
      <div style={{ width: '100%' }}>
        <svg viewBox={`0 0 ${w} ${h}`} style={{ width: '100%', height: `${h}px`, overflow: 'visible' }}>
          {[0, 0.25, 0.5, 0.75, 1].map(f => (
            <line key={f} x1={pad} x2={w - pad}
              y1={pad + f * (h - pad * 2)} y2={pad + f * (h - pad * 2)}
              stroke="rgba(255,255,255,0.04)" strokeWidth="1" />
          ))}
          <polyline fill="none" stroke="var(--cyan)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" points={vPts} />
          <polyline fill="none" stroke="#818CF8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="3 3" points={cPts} />
          {historyData.map((d, i) => {
            const x = pad + (i / (historyData.length - 1)) * (w - pad * 2);
            const yv = h - pad - (d.vehicle_count / maxV) * (h - pad * 2);
            const yc = h - pad - ((d.co2_emission_kg || 0) / maxC) * (h - pad * 2);
            return (
              <g key={i}>
                <circle cx={x} cy={yv} r="3" fill="var(--cyan)" />
                <circle cx={x} cy={yc} r="2.5" fill="#818CF8" />
              </g>
            );
          })}
        </svg>
        <div style={{ display: 'flex', gap: '1.5rem', justifyContent: 'center', fontSize: '0.7rem', color: 'var(--text-mute)', marginTop: '0.4rem' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}><span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--cyan)', display: 'inline-block' }} />Vehicles (max {maxV})</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}><span style={{ width: 8, height: 8, borderRadius: '50%', background: '#818CF8', display: 'inline-block' }} />CO₂ kg (max {maxC.toFixed(1)})</span>
        </div>
      </div>
    );
  };

  const renderForecastChart = (w = 500, h = 180) => {
    return (
      <div style={{ width: '100%', height: h, background: '#0a0e17', borderRadius: 8, padding: '0.4rem', position: 'relative' }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
            <defs>
              <linearGradient id="colorActual" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--cyan)" stopOpacity={0.25}/>
                <stop offset="95%" stopColor="var(--cyan)" stopOpacity={0}/>
              </linearGradient>
              <linearGradient id="colorPredicted" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--rose)" stopOpacity={0.15}/>
                <stop offset="95%" stopColor="var(--rose)" stopOpacity={0}/>
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255, 255, 255, 0.04)" />
            <XAxis 
              dataKey="time" 
              stroke="var(--text-mute)" 
              fontSize={9} 
              tickLine={false} 
            />
            <YAxis 
              domain={[0, 100]} 
              stroke="var(--text-mute)" 
              fontSize={9} 
              tickLine={false} 
              tickFormatter={(v) => `${v}%`}
            />
            <Tooltip
              contentStyle={{ background: '#0d1320', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 6, fontSize: '0.75rem', color: '#fff' }}
              labelStyle={{ color: 'var(--text-mute)' }}
              itemStyle={{ padding: '2px 0' }}
            />
            <Area 
              type="monotone" 
              dataKey="actual" 
              name="Actual Vehicle Density"
              stroke="var(--cyan)" 
              strokeWidth={2}
              fillOpacity={1} 
              fill="url(#colorActual)" 
              dot={false}
              activeDot={{ r: 4, stroke: 'var(--cyan)', strokeWidth: 2, fill: '#fff' }}
            />
            <Area 
              type="monotone" 
              dataKey="predicted" 
              name="AI Predicted Congestion"
              stroke="var(--rose)" 
              strokeWidth={1.5}
              strokeDasharray="4 4"
              fillOpacity={1} 
              fill="url(#colorPredicted)" 
              dot={false}
              activeDot={{ r: 3, stroke: 'var(--rose)', strokeWidth: 1, fill: '#fff' }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    );
  };

  const renderReactMobileApp = (isCompact = false) => {
    const notifs = incidents.length > 0 ? incidents : [
      { id: 1, type: 'CONGESTION', message: 'Heavy queue buildup on Corridor A->B', location: 'A' }
    ];
    
    return (
      <div style={{
        width: '100%',
        height: '100%',
        background: '#0b0f19',
        color: '#f1f5f9',
        fontFamily: 'system-ui, sans-serif',
        display: 'flex',
        flexDirection: 'column',
        boxSizing: 'border-box',
        padding: isCompact ? '8px' : '12px',
        fontSize: isCompact ? '11px' : '12px',
        overflow: 'hidden',
        position: 'relative'
      }}>
        <style>{`
          @keyframes pulseAlert {
            0% { transform: scale(1); }
            50% { transform: scale(1.02); opacity: 0.8; }
            100% { transform: scale(1); }
          }
        `}</style>
        {/* Notch Spacer */}
        <div style={{ height: isCompact ? '10px' : '18px', width: '100%' }} />

        {/* Header */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
          paddingBottom: '6px',
          marginBottom: '6px'
        }}>
          <span style={{ fontSize: isCompact ? '14px' : '16px' }}>🌿</span>
          <h1 style={{ fontSize: isCompact ? '11px' : '13px', margin: 0, color: 'var(--cyan)', fontWeight: 700 }}>Eco-Transit</h1>
        </div>

        {/* Eco Wallet Card */}
        <div style={{
          padding: isCompact ? '6px 8px' : '8px 10px',
          background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
          borderRadius: 8,
          color: '#fff',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '8px',
          boxShadow: '0 4px 10px rgba(16,185,129,0.2)'
        }}>
          <div>
            <div style={{ fontSize: '9px', opacity: 0.8 }}>Eco-Wallet</div>
            <div style={{ fontWeight: 600, fontSize: isCompact ? '10px' : '11px', marginTop: '1px' }}>Pratik (You)</div>
          </div>
          <div style={{ fontWeight: 800, fontSize: isCompact ? '14px' : '16px' }}>{ecoCredits} Cr</div>
        </div>

        {/* Buttons List */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', marginBottom: '8px' }}>
          <button 
            onClick={() => {
              handleFindRoute();
              triggerToast('🌱 Optimal Eco-Route loaded on map!');
            }}
            style={{
              padding: '6px',
              borderRadius: 6,
              background: '#1e293b',
              border: '1px solid rgba(255,255,255,0.08)',
              color: '#fff',
              cursor: 'pointer',
              fontSize: '10px',
              fontWeight: 600,
              textAlign: 'center'
            }}
          >
            🗺️ Find Eco-Route
          </button>
          <button 
            onClick={() => {
              setEcoCredits(prev => prev + 50);
              triggerToast('🎉 Claimed 50 Eco-Credits!');
            }}
            style={{
              padding: '6px',
              borderRadius: 6,
              background: '#06b6d4',
              border: 'none',
              color: '#fff',
              cursor: 'pointer',
              fontSize: '10px',
              fontWeight: 600,
              textAlign: 'center'
            }}
          >
            💰 Claim Rewards
          </button>
          <button 
            onClick={() => {
              triggerToast('⚠️ Congestion Report sent to command room!');
            }}
            style={{
              padding: '6px',
              borderRadius: 6,
              background: '#e11d48',
              border: 'none',
              color: '#fff',
              cursor: 'pointer',
              fontSize: '10px',
              fontWeight: 600,
              textAlign: 'center'
            }}
          >
            🚨 Report Congestion
          </button>
        </div>

        {/* Alerts Section */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          <div style={{ fontSize: '9px', color: 'var(--text-mute)', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: '4px' }}>
            Live Safety Warnings
          </div>
          <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '5px' }}>
            {trafficSummary.emergency_active && (
              <div style={{
                background: 'rgba(239, 68, 68, 0.15)',
                borderLeft: '3px solid #ef4444',
                borderRadius: 4,
                padding: '5px 8px',
                animation: 'pulseAlert 1.5s infinite'
              }}>
                <div style={{ fontWeight: 700, color: '#ef4444', fontSize: '10px' }}>🚨 EMERGENCY ACTIVE</div>
                <div style={{ color: '#cbd5e1', fontSize: '9px', marginTop: '1px' }}>Junction {trafficSummary.emergency_junction} priority clearance</div>
              </div>
            )}
            {notifs.map(n => (
              <div key={n.id} style={{
                background: 'rgba(245, 158, 11, 0.1)',
                borderLeft: '3px solid #f59e0b',
                borderRadius: 4,
                padding: '5px 8px'
              }}>
                <div style={{ fontWeight: 700, color: '#f59e0b', fontSize: '10px' }}>{n.type}</div>
                <div style={{ color: '#cbd5e1', fontSize: '9px', marginTop: '1px' }}>{n.message}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Toast Alert */}
        {toastMessage && (
          <div style={{
            position: 'absolute',
            bottom: '10px',
            left: '10px',
            right: '10px',
            background: '#1e293b',
            border: '1px solid var(--cyan)',
            borderRadius: 6,
            padding: '6px',
            fontSize: '9px',
            color: 'var(--cyan)',
            textAlign: 'center',
            boxShadow: '0 4px 12px rgba(0,0,0,0.5)',
            zIndex: 10
          }}>
            {toastMessage}
          </div>
        )}
      </div>
    );
  };

  // ──────────────────────────────────────────────────────────
  // TABS
  // ──────────────────────────────────────────────────────────

  // ── Tab 0: Master Control Room ─────────────────────────────
  const renderMasterTab = () => (
    <div className="tab-enter" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', height: 'calc(100vh - 165px)', minHeight: 600 }}>
      
      {/* TOP ROW: Panels 1, 2, 3 */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1.3fr 0.9fr', gap: '1rem', flex: 1.8, minHeight: 0 }}>
        
        <div className="card" style={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          <div className="card-title-bar" style={{ justifyContent: 'space-between' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}><MonitorPlay size={16} />Panel 1: Live CCTV Stream (YOLOv8)</span>
            <label className="glow-btn" style={{ cursor: 'pointer', fontSize: '0.72rem', padding: '0.35rem 0.7rem', margin: 0 }}>
              <Upload size={12} style={{ marginRight: 4, verticalAlign: 'middle' }} />
              {uploading ? 'Uploading...' : 'Upload Video'}
              <input type="file" accept=".mp4,.avi,.mov" onChange={handleVideoUpload} style={{ display: 'none' }} disabled={uploading} />
            </label>
          </div>
          {uploadError && (
            <div style={{ padding: '0.4rem 0.8rem', background: 'rgba(239, 68, 68, 0.1)', borderBottom: '1px solid rgba(239, 68, 68, 0.2)', color: '#f87171', fontSize: '0.72rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <AlertTriangle size={12} />
              <span>{uploadError}</span>
              <button onClick={() => setUploadError('')} style={{ marginLeft: 'auto', background: 'none', border: 'none', color: '#f87171', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 'bold', padding: 0 }}>✕</button>
            </div>
          )}
          <div style={{ padding: '0.8rem', display: 'flex', flexDirection: 'column', gap: '0.8rem', flex: 1, minHeight: 0 }}>
            {/* Live MJPEG feed stream — backend serves placeholder when no video available */}
            <div style={{ 
              flex: 1, 
              background: '#090d16', 
              borderRadius: 8, 
              overflow: 'hidden', 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              position: 'relative'
            }}>
              <img 
                src={streamUrl} 
                alt="Live YOLOv8 Telemetry Feed" 
                style={{ width: '100%', height: '100%', objectFit: 'contain' }} 
              />
            </div>
            
            {/* Stats list */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.5rem' }}>
              <div className="stat-card" style={{ padding: '0.4rem 0.6rem', textAlign: 'center' }}>
                <div style={{ fontSize: '0.6rem', color: 'var(--text-mute)' }}>Vehicles</div>
                <div style={{ fontSize: '1rem', fontWeight: 'bold', color: 'var(--cyan)' }}>{trafficSummary.total_vehicles}</div>
              </div>
              <div className="stat-card" style={{ padding: '0.4rem 0.6rem', textAlign: 'center' }}>
                <div style={{ fontSize: '0.6rem', color: 'var(--text-mute)' }}>Density</div>
                <div style={{ fontSize: '1rem', fontWeight: 'bold', color: 'var(--emerald)' }}>{density.toFixed(0)}%</div>
              </div>
              <div className="stat-card" style={{ padding: '0.4rem 0.6rem', textAlign: 'center' }}>
                <div style={{ fontSize: '0.6rem', color: 'var(--text-mute)' }}>Queue</div>
                <div style={{ fontSize: '1rem', fontWeight: 'bold', color: 'var(--amber)' }}>{trafficSummary.total_queue_length}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Panel 2: Regional Map & Signal Simulation */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          <div className="card-title-bar"><Map size={16} />Panel 2: Ahmedabad Interactive Traffic Map</div>
          <div style={{ padding: '0.8rem', display: 'flex', flexDirection: 'column', gap: '0.8rem', flex: 1, minHeight: 0 }}>
            <div style={{ flex: 1, borderRadius: 8, overflow: 'hidden', border: '1px solid rgba(255, 255, 255, 0.08)', position: 'relative' }}>
              <RegionMap
                trafficSummary={trafficSummary}
                routeResult={routeResult}
                incidents={incidents}
                emissionsHeatmap={emissionsHeatmap}
              />
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.68rem', background: 'rgba(255,255,255,0.02)', padding: '0.3rem 0.5rem', borderRadius: 4 }}>
              <span>🚨 Signal Timing Optimizer:</span>
              <span style={{ fontWeight: 'bold', color: trafficSummary.emergency_active ? 'var(--rose)' : 'var(--emerald)' }}>
                {trafficSummary.emergency_active ? `Emergency Priority Active at Junction ${trafficSummary.emergency_junction}` : 'Adaptive AI Queue Control'}
              </span>
            </div>
          </div>
        </div>

        {/* Panel 3: Embedded Citizen App Preview */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          <div className="card-title-bar"><Smartphone size={16} />Panel 3: Citizen Portal Preview (/app)</div>
          <div style={{ flex: 1, display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '0.6rem', background: '#090d16', minHeight: 0 }}>
            {/* Phone device mockup */}
            <div className="phone-wrapper" style={{
              width: '100%',
              maxWidth: 200,
              height: '100%',
              maxHeight: 330,
              borderRadius: 20,
              border: '5px solid #1e293b',
              overflow: 'hidden',
              boxShadow: '0 8px 20px rgba(0,0,0,0.5)',
              position: 'relative',
              background: '#0F172A'
            }}>
              {renderReactMobileApp(true)}
            </div>
          </div>
        </div>

      </div>

      {/* BOTTOM ROW: Panel 4 */}
      <div className="card" style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
        <div className="card-title-bar" style={{ justifyContent: 'space-between' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}><TrendingDown size={15} />Panel 4: Traffic Forecasting & CO₂ Emission Analytics</span>
          <span style={{ fontSize: '0.65rem', color: 'var(--text-mute)', fontWeight: 400 }}>Live Time-Series Trends & AI Prediction Integration</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '1rem', padding: '0.5rem 1rem', flex: 1, minHeight: 0, alignItems: 'center' }}>
          <div style={{ height: 110, display: 'flex', alignItems: 'center', width: '100%' }}>
            {renderForecastChart(480, 100)}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', borderLeft: '1px solid rgba(255,255,255,0.06)', paddingLeft: '1rem', height: '100%', justifyContent: 'center' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem' }}>
              <span>System Server Status:</span>
              <span className="badge emerald" style={{ fontSize: '0.65rem' }}>ONLINE (FastAPI :8000)</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem' }}>
              <span>Integrated Database:</span>
              <span className="badge" style={{ fontSize: '0.65rem', background: 'rgba(255,255,255,0.06)' }}>SQLite (smart_city.db)</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem' }}>
              <span>Carbon Index Rating:</span>
              <span className="badge indigo" style={{ fontSize: '0.65rem' }}>{trafficSummary.estimated_hourly_co2_kg.toFixed(2)} kg/hr</span>
            </div>
          </div>
        </div>
      </div>

    </div>
  );

  const renderLiveTab = () => (
    <div className="tab-enter">
      {/* Panel 1: Traffic Forecast (AI Prediction) at the top */}
      <div className="card" style={{ marginBottom: '1.2rem' }}>
        <div className="card-title-bar" style={{ justifyContent: 'space-between' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}><TrendingDown size={16} />Traffic Forecast (AI Prediction)</span>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-mute)', fontWeight: 400 }}>Comparing Actual Vehicles vs 60-Min Predicted Congestion Trend</span>
        </div>
        <div style={{ padding: '0.5rem 1rem' }}>
          {renderForecastChart(700, 180)}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '1.2rem', marginBottom: '1.2rem' }}>
        {/* CCTV Viewport & Upload Column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
          <div className="card" style={{ display: 'flex', flexDirection: 'column', height: 420 }}>
            <div className="card-title-bar" style={{ justifyContent: 'space-between' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}><MonitorPlay size={16} />Live CCTV Stream (YOLOv8)</span>
              <label className="glow-btn" style={{ cursor: 'pointer', fontSize: '0.72rem', padding: '0.35rem 0.7rem', margin: 0 }}>
                <Upload size={12} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                {uploading ? 'Uploading...' : 'Upload Video'}
                <input type="file" accept=".mp4,.avi,.mov" onChange={handleVideoUpload} style={{ display: 'none' }} disabled={uploading} />
              </label>
            </div>
            {uploadError && (
              <div style={{ padding: '0.4rem 0.8rem', background: 'rgba(239, 68, 68, 0.1)', borderBottom: '1px solid rgba(239, 68, 68, 0.2)', color: '#f87171', fontSize: '0.72rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <AlertTriangle size={12} />
                <span>{uploadError}</span>
                <button onClick={() => setUploadError('')} style={{ marginLeft: 'auto', background: 'none', border: 'none', color: '#f87171', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 'bold', padding: 0 }}>✕</button>
              </div>
            )}
            {/* MJPEG stream — backend emits placeholder frame when no video uploaded yet */}
            <div className="cctv-viewport" style={{ flex: 1, background: '#090d16', borderRadius: 8, overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', minHeight: 0 }}>
              <img 
                src={streamUrl} 
                alt="Live CCTV Feed" 
                style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '8px' }} 
              />
            </div>
          </div>

          {/* Incident Log inside the same column */}
          <div className="card" style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 180 }}>
            <div className="card-title-bar" style={{ color: incidentCount > 0 ? 'var(--rose)' : undefined }}>
              <AlertTriangle size={16} />{incidentCount > 0 ? `🚨 Active Incidents (${incidentCount})` : 'Incident Response Log'}
            </div>
            <div className="incident-log" style={{ flex: 1, overflowY: 'auto', padding: '0.8rem' }}>
              {incidents.length === 0 ? (
                <div style={{ fontSize: '0.8rem', color: 'var(--text-mute)', fontStyle: 'italic', textAlign: 'center', padding: '1rem' }}>
                  ✅ No active road anomalies detected.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                  {incidents.map(inc => (
                    <div key={inc.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.5rem 0.8rem', borderRadius: 8, background: 'rgba(239,68,68,0.06)', border: '1px solid rgba(239,68,68,0.2)' }}>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '0.82rem', color: 'var(--rose)' }}>{inc.type}</div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-sub)', marginTop: '0.1rem' }}>Location: Junction {inc.location} ({NODE_NAMES[inc.location]})</div>
                      </div>
                      <span style={{ fontSize: '0.68rem', color: 'var(--text-mute)' }}>{new Date(inc.timestamp).toLocaleTimeString()}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Telemetry and Optimizer Column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
          {/* Panel 2: Live Corridor Telemetry */}
          <div className="card" style={{ flex: 1.2, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
            <div className="card-title-bar"><Signal size={16} />Live Corridor Telemetry</div>
            <div className="table-scroll" style={{ flex: 1, overflowY: 'auto' }}>
              <table className="telemetry-table">
                <thead>
                  <tr>
                    <th>Corridor</th><th>Vehicles</th><th>Speed</th>
                    <th>Queue</th><th>CO₂ / hr</th><th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {trafficSummary.road_states.map(road => {
                    const d = road.density_percent || 0;
                    const cls = d > 80 ? 'heavy' : d > 45 ? 'mod' : 'low';
                    const lbl = d > 80 ? 'Gridlock' : d > 45 ? 'Congested' : 'Optimal';
                    return (
                      <tr key={`${road.source}->${road.target}`}>
                        <td style={{ fontWeight: 700, fontFamily: 'JetBrains Mono, monospace' }}>
                          {road.source} <ArrowRight size={10} style={{ color: 'var(--text-mute)', margin: '0 2px' }} /> {road.target}
                        </td>
                        <td>{road.vehicle_count}</td>
                        <td>{road.average_speed_kmh?.toFixed(1)} km/h</td>
                        <td>{road.queue_length}</td>
                        <td>{road.co2_emission_kg} kg</td>
                        <td><span className={`badge ${cls}`}>{lbl}</span></td>
                      </tr>
                    );
                  })}
                  {trafficSummary.road_states.length === 0 && (
                    <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-mute)', padding: '2rem' }}>
                      Awaiting live vehicle feeds from edge cameras…
                    </td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Panel 3: Adaptive Signal Optimizer */}
          <div className="card" style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
            <div className="card-title-bar"><Settings2 size={16} />Adaptive Signal Optimizer</div>
            <form onSubmit={handleOptimizeSignals} style={{ padding: '0.8rem', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              <div className="form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
                <div className="form-group" style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                  <label style={{ fontSize: '0.75rem', color: 'var(--text-mute)' }}>Junction Node</label>
                  <select value={optNode} onChange={e => setOptNode(e.target.value)} style={{ padding: '0.35rem 0.5rem', background: '#0d131f', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 6, color: '#fff', fontSize: '0.8rem' }}>
                    {NODES.map(n => <option key={n} value={n}>{n} — {NODE_NAMES[n]}</option>)}
                  </select>
                </div>
                <div className="form-group" style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                  <label style={{ fontSize: '0.75rem', color: 'var(--text-mute)' }}>North Queue</label>
                  <input type="number" min="0" value={optQueues.N} onChange={e => setOptQueues({ ...optQueues, N: +e.target.value || 0 })} style={{ padding: '0.35rem 0.5rem', background: '#0d131f', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 6, color: '#fff', fontSize: '0.8rem' }} />
                </div>
                <div className="form-group" style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                  <label style={{ fontSize: '0.75rem', color: 'var(--text-mute)' }}>South Queue</label>
                  <input type="number" min="0" value={optQueues.S} onChange={e => setOptQueues({ ...optQueues, S: +e.target.value || 0 })} style={{ padding: '0.35rem 0.5rem', background: '#0d131f', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 6, color: '#fff', fontSize: '0.8rem' }} />
                </div>
                <div className="form-group" style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                  <label style={{ fontSize: '0.75rem', color: 'var(--text-mute)' }}>East Queue</label>
                  <input type="number" min="0" value={optQueues.E} onChange={e => setOptQueues({ ...optQueues, E: +e.target.value || 0 })} style={{ padding: '0.35rem 0.5rem', background: '#0d131f', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 6, color: '#fff', fontSize: '0.8rem' }} />
                </div>
                <div className="form-group" style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                  <label style={{ fontSize: '0.75rem', color: 'var(--text-mute)' }}>West Queue</label>
                  <input type="number" min="0" value={optQueues.W} onChange={e => setOptQueues({ ...optQueues, W: +e.target.value || 0 })} style={{ padding: '0.35rem 0.5rem', background: '#0d131f', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 6, color: '#fff', fontSize: '0.8rem' }} />
                </div>
                <div className="form-group" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
                  <button type="submit" className="glow-btn" disabled={optLoading} style={{ width: '100%', padding: '0.45rem', fontSize: '0.8rem' }}>
                    <Zap size={13} style={{ marginRight: 4, verticalAlign: 'middle' }} />{optLoading ? 'Optimizing…' : 'Calculate Timings'}
                  </button>
                </div>
              </div>
            </form>
            {optResult && (
              <div className="route-output" style={{ display: 'flex', gap: '1rem', alignItems: 'center', padding: '0.6rem 0.8rem', background: 'rgba(255,255,255,0.02)', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                <div className="light-box" style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                  <div className={`bulb r ${optResult.recommended_phase === 'GREEN_EW' ? 'active' : ''}`} style={{ width: 10, height: 10, borderRadius: '50%', background: optResult.recommended_phase === 'GREEN_EW' ? 'var(--rose)' : '#222' }} />
                  <div className="bulb y" style={{ width: 10, height: 10, borderRadius: '50%', background: '#222' }} />
                  <div className={`bulb g ${optResult.recommended_phase === 'GREEN_NS' ? 'active' : ''}`} style={{ width: 10, height: 10, borderRadius: '50%', background: optResult.recommended_phase === 'GREEN_NS' ? 'var(--emerald)' : '#222' }} />
                </div>
                <div style={{ fontSize: '0.78rem' }}>
                  <div>Phase: <strong>{optResult.recommended_phase === 'GREEN_NS' ? 'North-South Green' : 'East-West Green'}</strong></div>
                  <div>Duration: <strong>{optResult.recommended_duration}s</strong></div>
                  <div style={{ color: 'var(--emerald)', marginTop: '0.1rem', fontWeight: 600 }}>
                    🌱 Saves {optResult.estimated_co2_reduction_g}g CO₂
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  // ── Tab 2: Regional Map & Routing ─────────────────────────
  const renderMapTab = () => (
    <div className="tab-enter" style={{ height: '75vh', minHeight: 700 }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: '1.2rem', height: '100%', alignItems: 'stretch' }}>
        {/* Map */}
        <div className="card" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', height: '100%' }}>
          <div className="card-title-bar"><Map size={16} />Ahmedabad Metro Region — Live Traffic Map</div>
          <div style={{ borderRadius: 10, overflow: 'hidden', flex: 1, position: 'relative' }}>
            <RegionMap
              trafficSummary={trafficSummary}
              routeResult={routeResult}
              incidents={incidents}
              emissionsHeatmap={emissionsHeatmap}
            />
          </div>
          <div style={{ marginTop: '0.8rem', display: 'flex', gap: '1rem', fontSize: '0.72rem', color: 'var(--text-mute)', flexWrap: 'wrap' }}>
            <span>🟢 Low congestion</span>
            <span>🟡 Moderate congestion</span>
            <span>🔴 High congestion / CO₂</span>
            <span>🚨 Active incident</span>
            <span style={{ color: 'var(--cyan)' }}>— A* Eco-Route</span>
          </div>
        </div>

        {/* Route Finder Panel */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem', height: '100%', minHeight: 0 }}>
          <div className="card" style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
            <div className="card-title-bar"><Navigation size={16} />A* Eco-Route Finder</div>
            <div style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '1rem', flex: 1, overflowY: 'auto' }}>
              <form onSubmit={handleFindRoute}>
                <div className="form-grid" style={{ gridTemplateColumns: '1fr', gap: '0.8rem' }}>
                  <div className="form-group">
                    <label>Origin Junction</label>
                    <select value={routeStart} onChange={e => setRouteStart(e.target.value)}>
                      {NODES.map(n => <option key={n} value={n}>{n} — {NODE_NAMES[n]}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Destination Junction</label>
                    <select value={routeEnd} onChange={e => setRouteEnd(e.target.value)}>
                      {NODES.map(n => <option key={n} value={n}>{n} — {NODE_NAMES[n]}</option>)}
                    </select>
                  </div>
                </div>
                <button type="submit" className="glow-btn" style={{ width: '100%', marginTop: '0.8rem' }} disabled={routeLoading}>
                  <Navigation size={14} />{routeLoading ? 'Calculating…' : 'Find Eco-Route'}
                </button>
              </form>
              {routeError && <div style={{ color: 'var(--rose)', fontSize: '0.8rem', marginTop: '0.7rem', fontWeight: 600 }}>{routeError}</div>}
              {routeResult && (
                <div className="route-output" style={{ marginTop: '0.5rem' }}>
                  <div className="node-chain" style={{ flexWrap: 'wrap' }}>
                    {routeResult.optimal_path.map((n, i) => (
                      <React.Fragment key={n}>
                        {i > 0 && <ArrowRight size={10} style={{ color: 'var(--text-mute)' }} />}
                        <span className={`chain-node ${n === routeStart || n === routeEnd ? 'accent' : ''}`}>{n}</span>
                      </React.Fragment>
                    ))}
                  </div>
                  <div style={{ fontSize: '0.8rem', display: 'flex', flexDirection: 'column', gap: '0.25rem', marginTop: '0.8rem' }}>
                    <div>Distance: <strong>{routeResult.optimal_distance_m} m</strong></div>
                    <div>Travel Time: <strong>{routeResult.optimal_travel_time_sec}s</strong></div>
                    <div>CO₂ This Route: <strong>{(routeResult.optimal_co2_kg * 1000).toFixed(1)} g</strong></div>
                  </div>
                  {routeResult.co2_saved_kg > 0 ? (
                    <div className="savings-tag" style={{ marginTop: '0.6rem' }}>
                      <ShieldCheck size={13} style={{ display: 'inline', marginRight: 4, verticalAlign: 'middle' }} />
                      Saves {routeResult.co2_saved_percent}% CO₂ · {(routeResult.co2_saved_kg * 1000).toFixed(0)}g saved vs baseline
                    </div>
                  ) : (
                    <div style={{ fontSize: '0.73rem', color: 'var(--text-mute)', marginTop: '0.6rem', textAlign: 'center', fontStyle: 'italic' }}>Standard route is optimal — no congestion penalty.</div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Live Signal Status */}
          <div className="card" style={{ display: 'flex', flexDirection: 'column', flex: 0.8, minHeight: 0 }}>
            <div className="card-title-bar"><Zap size={16} />Junction Signal Status</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', padding: '0.8rem', flex: 1, overflowY: 'auto' }}>
              {intersections.slice(0, 6).map(inter => (
                <div key={inter.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.4rem 0.6rem', borderRadius: 8, background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border)' }}>
                  <div style={{ fontFamily: 'JetBrains Mono, monospace', fontWeight: 700, fontSize: '0.85rem' }}>
                    {inter.id} <span style={{ fontFamily: 'Inter,sans-serif', fontWeight: 400, color: 'var(--text-mute)', fontSize: '0.72rem' }}>({NODE_NAMES[inter.id]})</span>
                  </div>
                  <span className={`badge ${inter.signal_phase === 'GREEN_NS' ? 'low' : 'mod'}`} style={{ fontSize: '0.65rem' }}>
                    {inter.signal_phase} · {inter.green_light_time}s
                  </span>
                </div>
              ))}
              {intersections.length === 0 && <div style={{ fontSize: '0.8rem', color: 'var(--text-mute)', textAlign: 'center', padding: '1rem' }}>No signal data — backend offline</div>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  // ── Tab 3: Analytics & CO₂ Emissions ──────────────────────
  const renderAnalyticsTab = () => (
    <div className="tab-enter">
      {/* Summary stat row */}
      <div className="stats-grid" style={{ marginBottom: '1.2rem' }}>
        <div className="stat-card">
          <div className="stat-label"><span>Total CO₂ / Hour</span><Wind size={14} /></div>
          <div className="stat-value indigo">{trafficSummary.estimated_hourly_co2_kg.toFixed(2)} kg</div>
          <div className="stat-footer">Mixed fleet vehicle emission model</div>
        </div>
        <div className="stat-card">
          <div className="stat-label"><span>High-Risk Junctions</span><AlertTriangle size={14} /></div>
          <div className="stat-value rose">{emissionsHeatmap.filter(h => h.intensity === 'HIGH').length}</div>
          <div className="stat-footer">Junctions above 50 kg CO₂/hr threshold</div>
        </div>
        <div className="stat-card">
          <div className="stat-label"><span>Eco-Route CO₂ Saved</span><Leaf size={14} /></div>
          <div className="stat-value emerald">
            {routeResult ? `${(routeResult.co2_saved_kg * 1000).toFixed(0)} g` : '— g'}
          </div>
          <div className="stat-footer">Last route calculation vs baseline</div>
        </div>
        <div className="stat-card">
          <div className="stat-label"><span>Fleet Vehicles</span><Car size={14} /></div>
          <div className="stat-value cyan">{trafficSummary.total_vehicles}</div>
          <div className="stat-footer">70% Cars · 10% Buses · 20% Bikes</div>
        </div>
      </div>

      {/* Dual-line trend chart */}
      <div className="card" style={{ marginBottom: '1.2rem' }}>
        <div className="card-title-bar" style={{ justifyContent: 'space-between' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}><Activity size={16} />CO₂ Emissions & Vehicle Count Trend</span>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-mute)', fontWeight: 400 }}>Last {historyData.length} data points</span>
        </div>
        {renderDualChart(700, 180)}
      </div>

      {/* Junction CO₂ Heatmap */}
      <div className="card" style={{ marginBottom: '1.2rem' }}>
        <div className="card-title-bar"><Wind size={16} />Zone-Wise Carbon Footprint Heatmap</div>
        <div className="heat-grid">
          {emissionsHeatmap.map(node => (
            <div className={`heat-node ${node.intensity}`} key={node.junction}>
              <div className="heat-node-id">{node.junction}</div>
              <div style={{ fontSize: '0.68rem', color: 'var(--text-mute)' }}>{NODE_NAMES[node.junction]}</div>
              <div className="heat-node-val">{node.total_co2_kg_hr} kg/h</div>
              <span className={`badge ${node.intensity === 'HIGH' ? 'heavy' : node.intensity === 'MEDIUM' ? 'mod' : 'low'}`} style={{ fontSize: '0.62rem' }}>{node.intensity}</span>
            </div>
          ))}
          {emissionsHeatmap.length === 0 && <div style={{ color: 'var(--text-mute)', fontSize: '0.8rem', padding: '1.5rem', gridColumn: '1/-1', textAlign: 'center' }}>
            Carbon heatmap populates when the edge processor sends traffic data to the backend.
          </div>}
        </div>
      </div>

      {/* Emission Factors Reference */}
      <div className="card">
        <div className="card-title-bar"><Leaf size={16} />Emission Model Reference</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.8rem' }}>
          {[
            { type: 'Cars (70%)', move: '120 g/km', idle: '2.4 g/s', color: 'var(--cyan)' },
            { type: 'Buses / Trucks (10%)', move: '800 g/km', idle: '12 g/s', color: 'var(--rose)' },
            { type: 'Motorbikes (20%)', move: '40 g/km',  idle: '0.8 g/s', color: 'var(--amber)' },
            { type: 'Fleet Average', move: '172 g/km', idle: '3.04 g/s', color: 'var(--indigo)' },
          ].map(item => (
            <div key={item.type} style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border)', borderRadius: 10, padding: '0.9rem' }}>
              <div style={{ fontWeight: 700, fontSize: '0.82rem', color: item.color, marginBottom: '0.4rem' }}>{item.type}</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-sub)' }}>Moving: <strong>{item.move}</strong></div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-sub)' }}>Idle: <strong>{item.idle}</strong></div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  // ── Tab 4: Mobile App Preview ──────────────────────────────
  const renderMobileTab = () => (
    <div className="tab-enter">
      <div style={{ display: 'grid', gridTemplateColumns: '380px 1fr', gap: '1.5rem', alignItems: 'start' }}>
        {/* Phone frame */}
        <div>
          <div className="section-header" style={{ marginBottom: '0.8rem' }}>
            <div>
              <div className="section-title"><Smartphone size={18} />Citizen App Preview</div>
              <div className="section-sub">Live iframe of the Flutter web build on port 8080</div>
            </div>
          </div>
          <div className="app-preview-shell" style={{ overflow: 'hidden' }}>
            <div className="app-preview-notch" />
            {renderReactMobileApp(false)}
          </div>
          <div style={{ marginTop: '0.8rem', fontSize: '0.72rem', color: 'var(--text-mute)', textAlign: 'center' }}>
            Citizen Web App hosted at <strong style={{ color: 'var(--cyan)' }}>{API}/app/index.html</strong><br />
            Synchronized with active traffic alerts and eco-transit rewards
          </div>
        </div>

        {/* Feature summary */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="card">
            <div className="card-title-bar"><Smartphone size={16} />Citizen App Feature Map</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
              {[
                { tab: 'Live Feed', icon: '📡', desc: 'Real-time traffic density, signal states, and congestion alerts for Ahmedabad metro junctions' },
                { tab: 'Eco-Route Finder', icon: '🗺️', desc: 'A* pathfinder showing optimal route, CO₂ estimate, and travel time vs congested baseline' },
                { tab: 'City Alerts', icon: '🚨', desc: 'Emergency siren notifications, incident broadcasts, and road anomaly warnings' },
                { tab: 'Eco-Rewards', icon: '🌿', desc: 'Green Credits wallet, tier badges, and citizen leaderboard for sustainable route choices' },
              ].map(item => (
                <div key={item.tab} style={{ display: 'flex', gap: '0.8rem', padding: '0.8rem', background: 'rgba(255,255,255,0.02)', borderRadius: 10, border: '1px solid var(--border)' }}>
                  <span style={{ fontSize: '1.3rem', flexShrink: 0 }}>{item.icon}</span>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.85rem', marginBottom: '0.2rem' }}>{item.tab}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-mute)' }}>{item.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="card">
            <div className="card-title-bar"><Leaf size={16} />Green Eco-Score (Last Route)</div>
            {routeResult && routeResult.co2_saved_kg > 0 ? (
              <div style={{ textAlign: 'center', padding: '1rem' }}>
                <div style={{ fontSize: '2.5rem', fontWeight: 800, color: 'var(--emerald)', fontFamily: 'Space Grotesk,sans-serif' }}>
                  +{Math.round(routeResult.co2_saved_kg * 100)} Credits
                </div>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-sub)', marginTop: '0.4rem' }}>
                  You saved <strong style={{ color: 'var(--emerald)' }}>{(routeResult.co2_saved_kg * 1000).toFixed(0)}g</strong> of CO₂ by taking the eco-route! 🌿
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-mute)', marginTop: '0.2rem' }}>1 Credit = 10g CO₂ offset</div>
              </div>
            ) : (
              <div style={{ fontSize: '0.8rem', color: 'var(--text-mute)', textAlign: 'center', padding: '1.5rem' }}>
                Run a route calculation in the <strong>Regional Map</strong> tab to compute your Eco-Score.
              </div>
            )}
          </div>

          <div className="card">
            <div className="card-title-bar"><Zap size={16} />Quick Links</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {[
                { label: 'Backend API Swagger Docs', url: 'http://127.0.0.1:8000/docs', color: 'var(--cyan)' },
                { label: 'Flutter Citizen App', url: 'http://127.0.0.1:8080', color: 'var(--emerald)' },
                { label: 'FastAPI Root Health Check', url: 'http://127.0.0.1:8000/', color: 'var(--indigo)' },
              ].map(link => (
                <a key={link.url} href={link.url} target="_blank" rel="noreferrer"
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.6rem 0.9rem', background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border)', borderRadius: 8, textDecoration: 'none', color: link.color, fontSize: '0.82rem', fontWeight: 600, transition: 'all 0.15s' }}
                  onMouseEnter={e => e.currentTarget.style.borderColor = link.color}
                  onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border)'}
                >
                  <span>{link.label}</span><ChevronRight size={14} />
                </a>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  // ──────────────────────────────────────────────────────────
  // LOGIN GATE
  // ──────────────────────────────────────────────────────────
  if (!token) return <Login onLoginSuccess={handleLoginSuccess} />;

  // ──────────────────────────────────────────────────────────
  // MASTER SHELL RENDER
  // ──────────────────────────────────────────────────────────
  return (
    <div className="app-shell">

      {/* ── Sidebar ─────────────────────────────────────────── */}
      <aside className="sidebar">
        <div className="sidebar-logo">
          <div className="sidebar-logo-icon">🏙️</div>
          <div className="sidebar-logo-text">
            <strong>SmartCity CC</strong>
            <span>Ahmedabad · v2.0</span>
          </div>
        </div>

        <nav className="sidebar-nav">
          <div className="sidebar-section-label">Control Panels</div>
          {TABS.map(tab => {
            const Icon = tab.icon;
            const badge = tab.id === 'live' && incidentCount > 0 ? incidentCount : null;
            return (
              <div
                key={tab.id}
                className={`nav-item ${activeTab === tab.id ? 'active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                <Icon className="nav-icon" size={18} />
                <span>{tab.label}</span>
                {badge && <span className="nav-badge">{badge}</span>}
              </div>
            );
          })}

          <div className="sidebar-divider" />
          <div className="sidebar-section-label">System</div>
          <div className="nav-item" onClick={() => { fetchLiveTelemetry(); fetchVideoList(); }}>
            <RefreshCw className="nav-icon" size={18} />
            <span>Force Refresh</span>
          </div>
        </nav>

        <div className="sidebar-footer">
          <div className="user-card">
            <div className="user-avatar">{operatorUser.slice(0, 2).toUpperCase()}</div>
            <div className="user-info">
              <strong>{operatorUser}</strong>
              <span>● Operator Online</span>
            </div>
            <button className="logout-btn" onClick={handleLogout} title="Log out"><LogOut size={14} /></button>
          </div>
        </div>
      </aside>

      {/* ── Main Area ────────────────────────────────────────── */}
      <div className="main-area">

        {/* Top bar */}
        <header className="topbar">
          <div className="topbar-left">
            <div>
              <div className="topbar-title">
                {TABS.find(t => t.id === activeTab)?.label}
              </div>
              <div className="topbar-sub">
                {TABS.find(t => t.id === activeTab)?.sub}
              </div>
            </div>
          </div>
          <div className="topbar-right">
            {systemOnline && selectedVideoId && (
              <div style={{ display: 'flex', gap: '0.5rem', marginRight: '1rem' }}>
                <button 
                  onClick={() => handleDownloadReport('pdf')} 
                  className="glow-btn" 
                  style={{ fontSize: '0.72rem', padding: '0.4rem 0.75rem', background: 'rgba(6, 182, 212, 0.15)', borderColor: 'var(--cyan)', color: 'var(--cyan)', cursor: 'pointer' }}
                >
                  📄 Download PDF
                </button>
                <button 
                  onClick={() => handleDownloadReport('csv')} 
                  className="glow-btn" 
                  style={{ fontSize: '0.72rem', padding: '0.4rem 0.75rem', background: 'rgba(16, 185, 129, 0.15)', borderColor: '#10B981', color: '#10B981', cursor: 'pointer' }}
                >
                  📊 Download CSV
                </button>
              </div>
            )}
            <div className="topbar-clock">{timestamp}</div>
            <div className="status-pill">
              <div className={`status-dot ${systemOnline ? '' : 'offline'}`} />
              {systemOnline ? `API Online · ${lastUpdated}` : 'Backend Offline'}
            </div>
          </div>
        </header>

        {/* Global banners */}
        <div style={{ padding: '0 1.5rem' }}>
          {!systemOnline && (
            <div className="offline-banner" style={{ marginTop: '1rem' }}>
              <AlertTriangle size={15} />
              Backend offline — run <code style={{ background: 'rgba(255,255,255,0.06)', padding: '0 4px', borderRadius: 3 }}>uvicorn app.main:app --port 8000 --reload</code> inside <code>backend/</code>
            </div>
          )}
          {trafficSummary.emergency_active && (
            <div className="siren-banner" style={{ marginTop: systemOnline ? '1rem' : 0 }}>
              <span>🚨</span>
              <span>SIREN ALERT: EMERGENCY VEHICLE CLEARANCE — JUNCTION {trafficSummary.emergency_junction}</span>
              <span>🚨</span>
            </div>
          )}
          {forecastData.forecasts?.find(f => f.horizon_minutes === 30)?.congestion_probability >= 0.8 && (
            <div className="siren-banner" style={{ marginTop: '1rem', background: 'linear-gradient(135deg, rgba(239, 68, 68, 0.2) 0%, rgba(185, 28, 28, 0.3) 100%)', borderColor: '#EF4444', color: '#FEE2E2' }}>
              <AlertTriangle size={15} />
              <span>🚨 AI ALERT: Predicted Congestion exceeds 80% ({Math.round((forecastData.forecasts.find(f => f.horizon_minutes === 30)?.congestion_probability || 0) * 100)}%) in the next 30 minutes! Action Required. 🚨</span>
            </div>
          )}
        </div>

        {/* Tab content */}
        <div className="tab-content">
          {activeTab === 'master'    && renderMasterTab()}
          {activeTab === 'live'      && renderLiveTab()}
          {activeTab === 'map'       && renderMapTab()}
          {activeTab === 'analytics' && renderAnalyticsTab()}
          {/* activeTab === 'mobile' && renderMobileTab() */}
        </div>

      </div>
    </div>
  );
}
