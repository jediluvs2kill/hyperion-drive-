import React from 'react';
import { DriveStats } from '../types';

interface StatsProps {
  stats: DriveStats;
  speedUnit?: string;
  distUnit?: string;
}

const Stats: React.FC<StatsProps> = ({ stats, speedUnit = 'km/h' }) => {
  // Format duration into HH:MM:SS
  const formatTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="w-full max-w-2xl px-6 py-4 border-t border-slate-900 bg-cyber-black/80 backdrop-blur-sm mt-auto mb-4">
        <div className="flex flex-wrap justify-between items-center gap-4 font-mono text-xs sm:text-sm text-slate-500">
            
            <div className="flex flex-col items-start">
                <span className="text-[10px] uppercase tracking-widest text-slate-600 mb-1">Session_Time</span>
                <span className="text-neon-blue">{formatTime(stats.duration)}</span>
            </div>

            <div className="h-8 w-[1px] bg-slate-800 hidden sm:block"></div>

            <div className="flex flex-col items-start">
                <span className="text-[10px] uppercase tracking-widest text-slate-600 mb-1">Avg_Velo</span>
                <span className="text-white">{Math.round(stats.avgSpeed)} {speedUnit}</span>
            </div>

            <div className="h-8 w-[1px] bg-slate-800 hidden sm:block"></div>

            <div className="flex flex-col items-start">
                <span className="text-[10px] uppercase tracking-widest text-slate-600 mb-1">Peak_Velo</span>
                <span className="text-alert-red">{Math.round(stats.maxSpeed)} {speedUnit}</span>
            </div>

             <div className="h-8 w-[1px] bg-slate-800 hidden sm:block"></div>

            <div className="flex flex-col items-start">
                <span className="text-[10px] uppercase tracking-widest text-slate-600 mb-1">Sys_Status</span>
                <span className="text-acid-green animate-pulse">RECORDING</span>
            </div>

        </div>
    </div>
  );
};

export default Stats;