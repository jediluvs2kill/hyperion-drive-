import React, { useState, useEffect, useRef } from 'react';
import Minimap from './Minimap';
import { ZoomIn, ZoomOut, Satellite, Map } from 'lucide-react';

interface SpeedometerProps {
  speed: number;
  maxSpeed?: number;
  unit?: string;
  distance?: number;
  heading?: number | null;
  latitude?: number;
  longitude?: number;
  longG?: number; 
  latG?: number;  
  peakLongG?: number;
  peakLatG?: number;
  signalQuality?: number; 
}

const Speedometer: React.FC<SpeedometerProps> = ({ 
    speed, 
    maxSpeed = 120, 
    unit = 'km/h', 
    distance = 0, 
    heading = 0,
    latitude,
    longitude,
    longG = 0,
    latG = 0,
    peakLongG = 0,
    peakLatG = 0,
    signalQuality = 100
}) => {
  const [zoom, setZoom] = useState(17);
  const [mapType, setMapType] = useState<'dark' | 'satellite'>('dark');
  
  const progress = Math.min(speed / maxSpeed, 1);
  const rawHeading = heading || 0;
  
  // Smooth Heading Logic
  const [smoothHeading, setSmoothHeading] = useState(rawHeading);
  
  useEffect(() => {
    setSmoothHeading(prev => {
        const diff = rawHeading - prev;
        const currentMod = prev % 360;
        let delta = rawHeading - currentMod;
        if (delta > 180) delta -= 360;
        if (delta < -180) delta += 360;
        return prev + delta;
    });
  }, [rawHeading]);
  
  // Physics & Colors
  const totalG = Math.sqrt(longG * longG + latG * latG);
  const gProgress = Math.min(totalG / 1.0, 1);
  const signalProgress = Math.min(signalQuality / 100, 1);

  const getZoneData = (pct: number) => {
    if (pct < 0.12) return { color: "#cbd5e1", label: "IDLE" };        
    if (pct < 0.38) return { color: "#00f3ff", label: "CITY" };        
    if (pct < 0.62) return { color: "#ccff00", label: "CRUISE" };      
    if (pct < 0.79) return { color: "#ffd700", label: "POWER" };       
    if (pct < 0.92) return { color: "#ff9e00", label: "RAPID" };       
    return { color: "#bc13fe", label: "MAX_LOAD" };                    
  };
  
  const { color: activeColor, label: statusLabel } = getZoneData(progress);
  const isHighSpeed = progress > 0.92;

  const gPlotX = 250 - (latG * 60); 
  const gPlotY = 390 + (longG * 60); 

  const renderTicks = () => {
    const ticks = [];
    for (let i = 0; i <= 60; i++) {
        const angle = (i * 6) * (Math.PI / 180);
        const isMajor = i % 5 === 0;
        const innerR = isMajor ? 220 : 228;
        const outerR = 235;
        const x1 = 250 + innerR * Math.cos(angle);
        const y1 = 250 + innerR * Math.sin(angle);
        const x2 = 250 + outerR * Math.cos(angle);
        const y2 = 250 + outerR * Math.sin(angle);
        const tickProgress = i / 60;
        const tickColor = tickProgress <= progress ? activeColor : (isMajor ? "#64748b" : "#334155");
        const tickOpacity = tickProgress <= progress ? 1 : 0.6;
        ticks.push(
            <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={tickColor} strokeWidth={isMajor ? 3 : 1} strokeOpacity={tickOpacity} className="transition-colors duration-300" />
        );
    }
    return ticks;
  };

  const hasLocation = latitude !== undefined && longitude !== undefined;
  const currentHeading = smoothHeading % 360 < 0 ? (smoothHeading % 360) + 360 : smoothHeading % 360;

  return (
    <div className={`relative flex items-center justify-center w-[360px] h-[360px] sm:w-[500px] sm:h-[500px] transition-transform ${isHighSpeed ? 'animate-shake' : ''} mt-24 sm:mt-32 mb-10`}>
      
      {/* Background Minimap Container */}
      {hasLocation && (
          <div className="absolute z-0 inset-0 rounded-full overflow-hidden border border-slate-800/30 shadow-[0_0_50px_rgba(0,0,0,0.5)] bg-[#121212]">
             <Minimap 
                latitude={latitude!} 
                longitude={longitude!} 
                heading={rawHeading} 
                zoom={zoom}
                mapType={mapType}
             />
             <div className="absolute inset-0 bg-[radial-gradient(circle,rgba(0,0,0,0)_50%,rgba(0,0,0,0.3)_80%,rgba(0,0,0,0.6)_100%)] pointer-events-none"></div>
             <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-10 pointer-events-none"></div>
          </div>
      )}

      {/* Fallback if no location */}
      {!hasLocation && (
        <div className="absolute z-0 inset-0 rounded-full bg-slate-900/20 flex items-center justify-center">
             <div className="text-slate-700 font-mono text-xs tracking-widest animate-pulse">SEARCHING_SAT...</div>
        </div>
      )}

      {/* --- ZOOM CONTROLS --- */}
      <div className="absolute -right-16 top-1/2 -translate-y-1/2 flex flex-col items-center gap-4 z-40 pointer-events-auto">
          {/* Map Type Toggle */}
          <button 
             onClick={() => setMapType(prev => prev === 'dark' ? 'satellite' : 'dark')}
             className="w-10 h-10 rounded-full bg-slate-900/80 border border-slate-700 flex items-center justify-center text-neon-blue hover:bg-slate-800 hover:scale-110 transition-all shadow-neon"
             title="Toggle Satellite View"
          >
              {mapType === 'dark' ? <Satellite size={18} /> : <Map size={18} />}
          </button>

          <div className="h-48 w-2 bg-slate-900/80 rounded-full relative border border-slate-700 overflow-hidden group">
              {/* Fill Bar */}
              <div 
                  className="absolute bottom-0 w-full bg-neon-blue transition-all duration-100 ease-out opacity-50 group-hover:opacity-100"
                  style={{ height: `${((zoom - 14) / 6) * 100}%` }}
              />
              {/* Hidden Input for dragging */}
              <input 
                  type="range"
                  min="14"
                  max="20"
                  step="0.1"
                  value={zoom}
                  onChange={(e) => setZoom(parseFloat(e.target.value))}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-ns-resize appearance-none"
                  style={{ writingMode: 'vertical-lr', direction: 'rtl' }} 
              />
          </div>
          <span className="text-[10px] font-mono text-neon-blue font-bold tracking-widest -rotate-90 origin-center mt-2">ZOOM</span>
      </div>


      {/* Main HUD SVG */}
      <svg className="absolute inset-0 w-full h-full z-10 pointer-events-none" viewBox="0 0 500 500">
        <defs>
            <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="4" result="blur" />
                <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
            <filter id="intense-glow" x="-50%" y="-50%" width="200%" height="200%">
                 <feGaussianBlur stdDeviation="2" result="blur" />
                 <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
            <linearGradient id="gForceGradient" x1="0%" y1="100%" x2="0%" y2="0%">
                <stop offset="0%" stopColor="#ccff00" stopOpacity="0.1" />
                <stop offset="100%" stopColor="#ff2a6d" />
            </linearGradient>
            <linearGradient id="signalGradient" x1="0%" y1="100%" x2="0%" y2="0%">
                <stop offset="0%" stopColor="#ff2a6d" />
                <stop offset="50%" stopColor="#ffd700" />
                <stop offset="100%" stopColor="#00f3ff" />
            </linearGradient>
            <mask id="segmentMask">
                <rect x="0" y="0" width="500" height="500" fill="white" />
                {Array.from({length: 30}).map((_, i) => (
                    <line key={i} x1="0" y1={120 + i * 12} x2="500" y2={120 + i * 12} stroke="black" strokeWidth="4" />
                ))}
            </mask>
        </defs>

        {/* --- COMPASS RING --- */}
        <g style={{ transform: `rotate(${-smoothHeading}deg)`, transformOrigin: '250px 250px', transition: 'transform 0.5s cubic-bezier(0.2, 0, 0, 1)' }} className="opacity-90">
            {/* Main Ring */}
            <circle cx="250" cy="250" r="200" fill="none" stroke="#475569" strokeWidth="2" strokeDasharray="4 8" strokeOpacity="0.3" />
            
            {/* North Indicator */}
            <path d="M 250 50 L 245 65 L 255 65 Z" fill={activeColor} filter="url(#glow)" />
            <text x="250" y="80" fill={activeColor} fontSize="14" fontFamily="monospace" fontWeight="bold" textAnchor="middle" dominantBaseline="middle">N</text>
            <text x="420" y="252" fill="#64748b" fontSize="12" fontFamily="monospace" fontWeight="bold" textAnchor="middle" dominantBaseline="middle">E</text>
            <text x="250" y="420" fill="#64748b" fontSize="12" fontFamily="monospace" fontWeight="bold" textAnchor="middle" dominantBaseline="middle">S</text>
            <text x="80" y="252" fill="#64748b" fontSize="12" fontFamily="monospace" fontWeight="bold" textAnchor="middle" dominantBaseline="middle">W</text>
        </g>
        
        {/* Fixed Heading Pointer */}
        <path d="M 250 25 L 240 10 L 260 10 Z" fill="#ffd700" stroke="#000" strokeWidth="1" />
        {renderTicks()}

        {/* --- VEHICLE LOCATION MARKER (TRIANGLE) --- */}
        <g transform="translate(250, 250)">
            <path 
                d="M 0 -15 L -8 10 L 0 5 L 8 10 Z" 
                fill="#00f3ff" 
                stroke="white" 
                strokeWidth="2" 
                filter="url(#intense-glow)" 
                style={{ filter: 'drop-shadow(0 0 5px #00f3ff)' }}
            />
        </g>

        {/* --- Left Wing: G-FORCE --- */}
        <g mask="url(#segmentMask)">
             <path d="M 100 360 Q 70 250 100 140" fill="none" stroke="#1e293b" strokeWidth="16" strokeLinecap="butt" strokeOpacity="0.5" />
             <path 
                d="M 100 360 Q 70 250 100 140" 
                fill="none" 
                stroke="url(#gForceGradient)" 
                strokeWidth="16" 
                strokeLinecap="butt"
                strokeDasharray="230"
                strokeDashoffset={230 - (gProgress * 230)}
                filter="url(#glow)"
                className="transition-all duration-200 ease-linear"
            />
        </g>
        <text x="95" y="380" fill="#ff2a6d" fontSize="10" fontFamily="monospace" fontWeight="bold" textAnchor="end" style={{ textShadow: '0 0 2px black' }}>G-FORCE</text>
        <text x="95" y="392" fill="#94a3b8" fontSize="9" fontFamily="monospace" textAnchor="end" style={{ textShadow: '0 0 2px black' }}>{totalG.toFixed(2)}G</text>
        <text x="95" y="415" fill="#cbd5e1" fontSize="8" fontFamily="monospace" textAnchor="end" style={{ textShadow: '0 0 2px black' }}>PK.LAT <tspan fill="#94a3b8">{peakLatG.toFixed(2)}</tspan></text>
        <text x="95" y="427" fill="#cbd5e1" fontSize="8" fontFamily="monospace" textAnchor="end" style={{ textShadow: '0 0 2px black' }}>PK.LON <tspan fill="#94a3b8">{peakLongG.toFixed(2)}</tspan></text>

        {/* --- Right Wing: SIGNAL INTEGRITY --- */}
        <g mask="url(#segmentMask)">
             <path d="M 400 360 Q 430 250 400 140" fill="none" stroke="#1e293b" strokeWidth="16" strokeLinecap="butt" strokeOpacity="0.5" />
             <path 
                d="M 400 360 Q 430 250 400 140" 
                fill="none" 
                stroke="url(#signalGradient)" 
                strokeWidth="16" 
                strokeLinecap="butt"
                strokeDasharray="230"
                strokeDashoffset={230 - (signalProgress * 230)}
                filter="url(#glow)"
                className="transition-all duration-500 ease-out"
            />
        </g>
        <text x="405" y="380" fill={signalQuality > 50 ? "#00f3ff" : "#ff9e00"} fontSize="10" fontFamily="monospace" fontWeight="bold" textAnchor="start" style={{ textShadow: '0 0 2px black' }}>GPS_LINK</text>
        <text x="405" y="392" fill="#94a3b8" fontSize="9" fontFamily="monospace" textAnchor="start" style={{ textShadow: '0 0 2px black' }}>{Math.round(signalQuality)}%</text>


        {/* --- Center: G-BOWL Display (The Dot) --- */}
        <g transform="translate(0, 0)">
            <circle cx="250" cy="390" r="40" fill="#0f172a" stroke="#334155" strokeWidth="2" opacity="0.8" />
            <line x1="250" y1="350" x2="250" y2="430" stroke="#1e293b" strokeWidth="1" />
            <line x1="210" y1="390" x2="290" y2="390" stroke="#1e293b" strokeWidth="1" />
            <circle cx="250" cy="390" r="20" fill="none" stroke="#1e293b" strokeWidth="1" strokeDasharray="2 2" />
            <circle cx={gPlotX} cy={gPlotY} r="4" fill="#ff2a6d" className="transition-all duration-100 ease-linear" filter="url(#glow)" />
            <line x1="250" y1="390" x2={gPlotX} y2={gPlotY} stroke="#ff2a6d" strokeWidth="1" opacity="0.4" />
        </g>
        <text x="250" y="445" fill="#94a3b8" fontSize="8" fontFamily="monospace" textAnchor="middle" style={{ textShadow: '0 0 2px black' }}>INERTIAL VECTOR</text>

        <text x="250" y="310" fill={activeColor} fontSize="12" fontFamily="monospace" textAnchor="middle" letterSpacing="4" className={`transition-colors duration-300 font-bold ${isHighSpeed ? 'animate-pulse' : ''}`} style={{ textShadow: '0 0 10px black' }}>
            [{statusLabel}]
        </text>

      </svg>

      {/* --- HUD Info Overlays (Inside the ring) --- */}
      <div className="absolute inset-0 z-20 pointer-events-none">
          {/* HDG at Top Center inside Ring */}
          <div className="absolute top-[85px] left-1/2 -translate-x-1/2 text-[10px] font-mono text-slate-300/80 bg-black/40 px-2 rounded backdrop-blur-sm shadow-sm border border-white/5">
            HDG <span className="text-white">{Math.round(currentHeading).toString().padStart(3, '0')}°</span>
         </div>
         
         {/* TRIP at Bottom Center inside Ring */}
         <div className="absolute bottom-[160px] left-1/2 -translate-x-1/2 text-[10px] font-mono text-slate-300/80 tracking-wider bg-black/40 px-2 rounded backdrop-blur-sm shadow-sm border border-white/5">
             TRIP: <span className="text-white">{distance.toFixed(1)}</span>
         </div>
      </div>

      {/* --- Main Speed Text --- */}
      <div className="absolute -top-32 sm:-top-40 left-0 w-full flex flex-col items-center justify-center z-30 pointer-events-none">
         <div 
            className="text-8xl sm:text-9xl font-bold font-mono tracking-tighter transition-colors duration-300"
            style={{ 
                color: activeColor,
                textShadow: `0 0 40px ${activeColor}60, 0 0 10px black`
            }}
         >
            {Math.round(speed)}
         </div>
         
         <div className="flex items-center gap-3 mt-[-5px] bg-black/40 px-6 py-1 rounded-full backdrop-blur-sm border border-white/5">
            <div className="h-[2px] w-8 sm:w-16 bg-slate-800 relative overflow-hidden">
                <div className="absolute inset-0 bg-slate-600 w-full animate-pulse"></div>
            </div>
            <span className="text-slate-200 font-mono text-xl tracking-[0.2em] uppercase">{unit}</span>
            <div className="h-[2px] w-8 sm:w-16 bg-slate-800 relative overflow-hidden">
                 <div className="absolute inset-0 bg-slate-600 w-full animate-pulse"></div>
            </div>
         </div>
      </div>
    </div>
  );
};

export default Speedometer;