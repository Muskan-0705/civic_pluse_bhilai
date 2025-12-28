import React from 'react';

const AreaSnapshotCard = ({ area, subtext, issueCount, highSeverityCount, healthScore, prevHealthScore, expanded, onToggle, isLiveLocation }) => {
    const getHealthColor = (score) => {
        if (score >= 80) return 'text-green-400';
        if (score >= 50) return 'text-yellow-400';
        return 'text-red-400';
    };

    return (
        <div className={`fixed top-20 left-4 z-20 bg-gray-900/80 backdrop-blur-md border border-gray-700/50 rounded-xl p-4 shadow-xl text-white transition-all duration-300 ${expanded ? 'w-64' : 'w-12 h-12 rounded-full p-0 flex items-center justify-center cursor-pointer hover:scale-110'}`}>

            {!expanded ? (
                <button onClick={onToggle} className="w-full h-full flex items-center justify-center text-cyan-400">
                    <i className="fas fa-chart-area text-lg"></i>
                </button>
            ) : (
                <div className="relative">
                    <button onClick={onToggle} className="absolute -top-1 -right-1 text-gray-400 hover:text-white">
                        <i className="fas fa-chevron-up"></i>
                    </button>

                    <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Area Snapshot</h3>

                    <div className="mb-3">
                        <h2 className="text-lg font-bold text-white leading-tight flex items-center gap-2">
                            <i className="fas fa-map-marker-alt text-cyan-400"></i>
                            {area || "Detecting..."}
                        </h2>
                        {subtext && (
                            <p className="text-xs text-gray-400 ml-6 mb-1">{subtext}</p>
                        )}
                        {isLiveLocation && (
                            <p className="text-[10px] text-green-400 mt-1 flex items-center gap-1 animate-pulse">
                                <i className="fas fa-satellite-dish text-[8px]"></i> 🟢 Live data synced
                            </p>
                        )}
                    </div>

                    <div className="grid grid-cols-2 gap-2 mb-3">
                        <div className="bg-white/5 rounded-lg p-2 text-center">
                            <span className="block text-xl font-bold text-white">{issueCount}</span>
                            <span className="text-[10px] text-gray-400 uppercase">Active Issues</span>
                        </div>
                        <div className="bg-white/5 rounded-lg p-2 text-center">
                            <span className="block text-xl font-bold text-red-500">{highSeverityCount}</span>
                            <span className="text-[10px] text-gray-400 uppercase">High Risk</span>
                        </div>
                    </div>

                    <div className="border-t border-gray-700 pt-2 flex justify-between items-center">
                        <span className="text-xs text-gray-300">Area Health</span>
                        <div className="text-right">
                            <span className={`text-xl font-bold ${getHealthColor(healthScore)}`}>{healthScore}</span>
                            <span className="text-xs text-gray-500">/100</span>
                            <div className="flex items-center justify-end gap-1 mt-1">
                                {prevHealthScore !== undefined && prevHealthScore !== healthScore ? (
                                    healthScore < prevHealthScore ? (
                                        <span className="text-[10px] text-red-400 flex items-center gap-0.5">
                                            <i className="fas fa-arrow-down"></i> Down from {prevHealthScore}
                                        </span>
                                    ) : (
                                        <span className="text-[10px] text-green-400 flex items-center gap-0.5">
                                            <i className="fas fa-arrow-up"></i> Up from {prevHealthScore}
                                        </span>
                                    )
                                ) : (
                                    <span className="text-[10px] text-gray-500">Stable</span>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="w-full bg-gray-700 h-1 mt-1 rounded-full overflow-hidden">
                        <div className={`h-full ${healthScore >= 80 ? 'bg-green-500' : healthScore >= 50 ? 'bg-yellow-500' : 'bg-red-500'}`} style={{ width: `${healthScore}%` }}></div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AreaSnapshotCard;
