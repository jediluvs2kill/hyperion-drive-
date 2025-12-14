import React, { useState, useEffect, useRef } from 'react';
import { useGeolocation } from './hooks/useGeolocation';
import Speedometer from './components/Speedometer';
import Stats from './components/Stats';
import Copilot from './components/Copilot';
import { DriveStats } from './types';
import { Play, Pause, ArrowRightLeft, Satellite, Radio, MapPin } from 'lucide-react';
import { GoogleGenAI } from "@google/genai";

export default function App() {
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [unit, setUnit] = useState<'KPH' | 'MPH'>('KPH');
  const { coords, error } = useGeolocation(isDemoMode);
  const [now, setNow] = useState(Date.now()); // Real-time clock ticker
  const [locationName, setLocationName] = useState<string>('ACQUIRING_SIGNAL...');
  
  // App State - Stored in BASE UNITS (Meters/Second and Meters)
  const [baseStats, setBaseStats] = useState({
    maxSpeed: 0, // m/s
    distance: 0, // meters
  });

  // Display State - Smoothed for visual stability
  const [smoothSpeedMs, setSmoothSpeedMs] = useState(0);
  const [physics, setPhysics] = useState({ longG: 0, latG: 0 });
  const [peaks, setPeaks] = useState({ long: 0, lat: 0 }); // Peak G tracking
  
  // Noise Filters & Physics Refs
  const speedBuffer = useRef<number[]>([]); 
  const startTime = useRef<number>(Date.now());
  const lastCoords = useRef<{lat: number, lon: number} | null>(null);
  
  // Physics Calculation Refs
  const lastPhysicsTime = useRef<number>(Date.now());
  const lastGatedSpeed = useRef<number>(0);
  const lastHeading = useRef<number>(0);
  
  // Location Fetch Refs
  const lastLocationUpdate = useRef<number>(0);

  // Update clock every second
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  // Reset stats when demo mode toggles
  useEffect(() => {
    startTime.current = Date.now();
    setBaseStats({ maxSpeed: 0, distance: 0 });
    setSmoothSpeedMs(0);
    setPhysics({ longG: 0, latG: 0 });
    setPeaks({ long: 0, lat: 0 });
    speedBuffer.current = [];
    lastCoords.current = null;
    lastGatedSpeed.current = 0;
    lastHeading.current = 0;
    setNow(Date.now());
    setLocationName('ACQUIRING_SIGNAL...');
    lastLocationUpdate.current = 0;
  }, [isDemoMode]);

  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371e3; 
    const dLat = (lat2 - lat1) * (Math.PI / 180);
    const dLon = (lon2 - lon1) * (Math.PI / 180);
    const a = 
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) * 
      Math.sin(dLon / 2) * Math.sin(dLon / 2); 
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)); 
    return R * c;
  };

  // Reverse Geocoding via Gemini
  const fetchLocationName = async (lat: number, lon: number) => {
    try {
        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: `Identify the city and state for latitude ${lat}, longitude ${lon}. Return ONLY the city and state in this format: "CITY, STATE". Do not include any other text.`,
        });
        if (response.text) {
            setLocationName(response.text.trim().toUpperCase());
        }
    } catch (e) {
        // Silently fail to keep UI clean, will retry on next interval
    }
  };

  // Main Tracking Logic
  useEffect(() => {
    if (coords) {
      const currentTime = Date.now();
      const dt = (currentTime - lastPhysicsTime.current) / 1000; // seconds

      // --- LOCATION NAME UPDATE ---
      // Update every 60 seconds
      if (currentTime - lastLocationUpdate.current > 60000) {
        lastLocationUpdate.current = currentTime;
        fetchLocationName(coords.latitude, coords.longitude);
      }

      const rawSpeed = coords.speed || 0;

      // --- STAGE 1: INPUT BUFFERING ---
      speedBuffer.current.push(rawSpeed);
      if (speedBuffer.current.length > 3) speedBuffer.current.shift();
      const avgRawSpeed = speedBuffer.current.reduce((a, b) => a + b, 0) / speedBuffer.current.length;

      // --- STAGE 2: HARD GATING ---
      const gatedSpeed = avgRawSpeed < 1.5 ? 0 : avgRawSpeed;

      // --- STAGE 3: ADAPTIVE SMOOTHING ---
      setSmoothSpeedMs(prev => {
        const delta = gatedSpeed - prev;
        const absDelta = Math.abs(delta);
        if (absDelta < 0.1) return prev;

        let alpha = 0.05;
        if (gatedSpeed === 0) alpha = 0.1;
        else if (delta > 0) alpha = 0.2;

        return prev + (delta * alpha);
      });

      // --- PHYSICS ENGINE (G-FORCE) ---
      if (dt > 0.1) { // Only calc physics if enough time passed (>100ms)
        // 1. Longitudinal G (Accel/Brake)
        // a = dv / dt
        const dv = gatedSpeed - lastGatedSpeed.current;
        const accelMs2 = dv / dt;
        let newLongG = accelMs2 / 9.81;

        // 2. Lateral G (Cornering)
        // a_c = v * omega (angular velocity in rads/s)
        let currentHeading = coords.heading || 0;
        let dHeading = currentHeading - lastHeading.current;
        
        // Handle compass wrap-around (e.g. 359 -> 1)
        if (dHeading > 180) dHeading -= 360;
        if (dHeading < -180) dHeading += 360;
        
        const omegaRads = (dHeading * (Math.PI / 180)) / dt;
        // G-force is only felt if moving
        const latMs2 = gatedSpeed > 2 ? (gatedSpeed * omegaRads) : 0; 
        let newLatG = latMs2 / 9.81;

        // Clamp noise
        if (Math.abs(newLongG) < 0.02) newLongG = 0;
        if (Math.abs(newLatG) < 0.02) newLatG = 0;

        // Smooth physics display (Low pass filter)
        setPhysics(prev => ({
            longG: prev.longG + 0.1 * (newLongG - prev.longG),
            latG: prev.latG + 0.1 * (newLatG - prev.latG)
        }));

        // Update Peaks
        setPeaks(prev => ({
            long: Math.max(prev.long, Math.abs(newLongG)),
            lat: Math.max(prev.lat, Math.abs(newLatG))
        }));

        // Update refs
        lastPhysicsTime.current = currentTime;
        lastGatedSpeed.current = gatedSpeed;
        lastHeading.current = currentHeading;
      }

      // --- DISTANCE & STATS TRACKING ---
      let distDelta = 0;
      let isValidMove = false;
      const isLogicallyMoving = gatedSpeed > 0;

      if (lastCoords.current && isLogicallyMoving) {
         distDelta = calculateDistance(
            lastCoords.current.lat, lastCoords.current.lon,
            coords.latitude, coords.longitude
         );
         if (distDelta > 0 && distDelta < 200) {
             isValidMove = true;
         }
      }

      if (!lastCoords.current) {
          lastCoords.current = { lat: coords.latitude, lon: coords.longitude };
      } else if (isValidMove) {
          lastCoords.current = { lat: coords.latitude, lon: coords.longitude };
          setBaseStats(prev => ({
            maxSpeed: Math.max(prev.maxSpeed, gatedSpeed),
            distance: prev.distance + distDelta
          }));
      }
    }
  }, [coords, isDemoMode]);

  // Derived Display Values
  const getDisplayData = () => {
    const isKph = unit === 'KPH';
    const speedMult = isKph ? 3.6 : 2.23694;
    const distMult = isKph ? 0.001 : 0.000621371;

    let displaySpeed = smoothSpeedMs * speedMult;
    if (displaySpeed < 1) displaySpeed = 0;
    
    const durationSeconds = (now - startTime.current) / 1000;
    
    // Calculate Signal Quality (0 - 100%)
    const accuracy = coords?.accuracy || 100;
    const signalQuality = Math.max(0, Math.min(100, 100 - (accuracy - 5) * 2));

    const stats: DriveStats = {
        maxSpeed: baseStats.maxSpeed * speedMult,
        avgSpeed: (durationSeconds > 5 && baseStats.distance > 0) 
            ? (baseStats.distance * distMult) / (durationSeconds / 3600) 
            : 0,
        distance: baseStats.distance * distMult,
        duration: durationSeconds
    };

    return {
        speed: displaySpeed,
        stats,
        unitLabel: isKph ? 'km/h' : 'mph',
        distLabel: isKph ? 'km' : 'mi',
        maxGauge: isKph ? 120 : 75,
        physics,
        peaks,
        signalQuality
    };
  };

  const { speed, stats, unitLabel, distLabel, maxGauge, physics: displayPhysics, peaks: displayPeaks, signalQuality } = getDisplayData();

  return (
    <div className="min-h-screen bg-cyber-black text-white selection:bg-neon-blue selection:text-black flex flex-col font-sans overflow-hidden hud-grid">
      <div className="fixed inset-0 pointer-events-none z-50 opacity-5 bg-[linear-gradient(transparent_50%,rgba(0,0,0,0.5)_50%)] bg-[length:100%_4px]"></div>
      
      <header className="relative z-10 w-full p-4 flex justify-between items-start border-b border-slate-900/50">
         <div className="flex flex-col gap-1">
             <div className="flex items-center gap-2 text-neon-blue">
                 <MapPin className="w-4 h-4 animate-pulse" />
                 <span className="text-xs font-mono font-bold tracking-[0.2em] uppercase">{locationName}</span>
             </div>
             <div className="flex items-center gap-2 opacity-60">
                 <Satellite className={`w-3 h-3 ${(coords?.satellites || 0) > 4 ? 'text-green-500' : 'text-red-500'}`} />
                 <span className="text-[10px] font-mono">{coords?.satellites || 0} SATELLITES LOCKED {coords?.accuracy ? `(±${Math.round(coords.accuracy)}m)` : ''}</span>
             </div>
         </div>
        
        <div className="flex gap-2">
            <button
                onClick={() => setUnit(prev => prev === 'KPH' ? 'MPH' : 'KPH')}
                className="px-3 py-1 bg-slate-900/50 border border-slate-800 rounded text-[10px] font-mono text-slate-400 hover:text-neon-blue hover:border-neon-blue transition-all"
            >
                {unit}
            </button>

            <button 
              onClick={() => setIsDemoMode(!isDemoMode)}
              className={`px-3 py-1 border rounded text-[10px] font-mono transition-all flex items-center gap-1 ${isDemoMode ? 'bg-neon-purple/20 border-neon-purple text-neon-purple' : 'bg-slate-900/50 border-slate-800 text-slate-400 hover:text-white'}`}
            >
              {isDemoMode ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              {isDemoMode ? 'SIM_ACTIVE' : 'INIT_SIM'}
            </button>
        </div>
      </header>

      <main className="relative z-10 flex-1 flex flex-col items-center justify-center p-6 w-full">
        {error && !isDemoMode && (
          <div className="absolute top-20 p-2 bg-red-900/50 border-l-2 border-red-500 text-red-200 text-xs font-mono">
             ⚠ SIGNAL_LOSS: {error}
          </div>
        )}

        <div className="flex-1 flex items-center justify-center w-full">
            <Speedometer 
              speed={speed} 
              maxSpeed={maxGauge} 
              unit={unitLabel} 
              distance={stats.distance} 
              heading={coords?.heading}
              latitude={coords?.latitude}
              longitude={coords?.longitude}
              longG={displayPhysics.longG}
              latG={displayPhysics.latG}
              peakLongG={displayPeaks.long}
              peakLatG={displayPeaks.lat}
              signalQuality={signalQuality}
            />
        </div>

        <Stats stats={stats} speedUnit={unitLabel} distUnit={distLabel} />
      </main>

      <Copilot coords={coords} speed={speed} unit={unitLabel} />
    </div>
  );
}