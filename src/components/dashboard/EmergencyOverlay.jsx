import React from 'react';

const EmergencyOverlay = ({ active }) => {
    if (!active) return null;

    return (
        <div className="pointer-events-none fixed inset-0 z-40">
            {/* Red Tint */}
            <div className="absolute inset-0 bg-red-900/10 mix-blend-overlay pointer-events-none animate-pulse-slow"></div>

            {/* Vignette */}
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_50%,rgba(255,0,0,0.2)_100%)] pointer-events-none"></div>

            {/* Banner */}
            <div className="absolute top-0 w-full bg-gradient-to-r from-red-600 to-red-800 text-white py-2 px-4 shadow-lg flex justify-center items-center gap-3 animate-slide-down pointer-events-auto">
                <span className="animate-ping absolute inline-flex h-3 w-3 rounded-full bg-white opacity-75 left-4"></span>
                <i className="fas fa-broadcast-tower animate-bounce"></i>
                <span className="font-bold tracking-wider uppercase text-sm md:text-base">⚠️ System Alert: High-Risk Situation Detected</span>
            </div>

            {/* Scan Lines Effect */}
            <div className="absolute inset-0 bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.1)_50%),linear-gradient(90deg,rgba(255,0,0,0.06),rgba(0,255,0,0.02),rgba(0,0,255,0.06))] bg-[length:100%_2px,3px_100%] pointer-events-none opacity-20"></div>
        </div>
    );
};

export default EmergencyOverlay;
