import React from 'react';

const MapLegend = () => {
    return (
        <div className="fixed bottom-6 left-6 z-20 bg-gray-900/90 backdrop-blur-md border border-gray-700/50 rounded-lg p-3 shadow-lg pointer-events-auto">
            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Severity Legend</h4>
            <div className="space-y-2">
                <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-green-500 shadow-[0_0_8px_#22c55e]"></span>
                    <span className="text-xs text-gray-300">Low Severity</span>
                </div>
                <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-orange-500 shadow-[0_0_8px_#f97316]"></span>
                    <span className="text-xs text-gray-300">Medium Severity</span>
                </div>
                <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-red-600 shadow-[0_0_8px_#dc2626]"></span>
                    <span className="text-xs text-gray-300">High Severity</span>
                </div>
                <div className="flex items-center gap-2 relative">
                    <div className="relative w-3 h-3 flex items-center justify-center mr-1">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-500 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-red-600"></span>
                    </div>
                    <span className="text-xs text-gray-300 font-semibold">Chronic Issue Zone</span>
                </div>
            </div>
        </div>
    );
};

export default MapLegend;
