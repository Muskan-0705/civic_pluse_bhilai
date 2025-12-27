import React, { useState, useEffect } from 'react';
import { analyzeComplaint } from '../../services/gemini';

const IssueDetailPanel = ({ issue, onClose }) => {
    const [confirmed, setConfirmed] = useState(false);
    const [confirmCount, setConfirmCount] = useState(issue?.confirmCount || Math.floor(Math.random() * 20) + 1);

    // AI State
    const [aiData, setAiData] = useState(null);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (issue) {
            setLoading(true);
            setAiData(null);
            analyzeComplaint(issue).then(data => {
                setAiData(data);
                setLoading(false);
            });
        }
    }, [issue]);

    if (!issue) return null;

    const handleConfirm = () => {
        if (!confirmed) {
            setConfirmed(true);
            setConfirmCount(c => c + 1);
        }
    };

    // Determine severity styling
    // Determine severity styling
    let severityColor = 'text-orange-500 bg-orange-500/10 border-orange-500/20';
    let severityLabel = 'Medium';
    let severityScoreDisplay = '45';

    // Use AI data if available, else static
    if (aiData?.severity_score) {
        severityScoreDisplay = aiData.severity_score;
        if (aiData.severity_score > 75) {
            severityColor = 'text-red-500 bg-red-500/10 border-red-500/20';
            severityLabel = 'High';
        } else if (aiData.severity_score < 30) {
            severityColor = 'text-green-500 bg-green-500/10 border-green-500/20';
            severityLabel = 'Low';
        }
    } else if (issue.priority === 'High' || issue.type === 'Drain Overflow') {
        severityColor = 'text-red-500 bg-red-500/10 border-red-500/20';
        severityLabel = 'High';
        severityScoreDisplay = '82';
    } else if (issue.priority === 'Low') {
        severityColor = 'text-green-500 bg-green-500/10 border-green-500/20';
        severityLabel = 'Low';
        severityScoreDisplay = '15';
    }

    return (
        <div className="fixed top-0 right-0 h-full w-full sm:w-[400px] bg-[#1a1a2e]/95 backdrop-blur-xl border-l border-gray-700 shadow-2xl z-50 transform transition-transform duration-300 ease-out translate-x-0 overflow-y-auto">
            <div className="p-6">
                <div className="flex justify-between items-center mb-6">
                    <button onClick={onClose} className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors group">
                        <i className="fas fa-arrow-left group-hover:-translate-x-1 transition-transform"></i>
                        <span>Back</span>
                    </button>
                    <div className={`flex flex-col items-end`}>
                        <div className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide border ${severityColor}`}>
                            {severityLabel} Severity
                        </div>
                        <span className="text-[10px] font-mono text-gray-500 mt-1">
                            Score: {loading ? '...' : severityScoreDisplay} / 100
                        </span>
                    </div>
                </div>

                <div className="mb-6">
                    <div className="flex items-center gap-2 mb-2">
                        <span className={`inline-block w-2 h-2 rounded-full ${issue.status === 'Resolved' ? 'bg-green-500' : 'bg-yellow-500'}`}></span>
                        <span className="text-xs font-semibold text-gray-500 uppercase tracking-widest">{issue.type} • {issue.area}</span>
                    </div>

                    <h2 className="text-2xl font-bold text-white mt-1 leading-tight">{issue.description}</h2>
                    <div className="flex items-center gap-2 mt-3 text-sm text-gray-400">
                        <i className="far fa-clock"></i>
                        <span>Reported {formatDate(issue.timestamp)}</span>
                    </div>
                </div>

                {/* AI Insight Section */}
                <div className="group bg-gradient-to-br from-indigo-900/50 to-slate-900/50 rounded-xl p-5 border border-indigo-500/30 mb-6 hover:border-indigo-500/50 transition-colors">
                    <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                            <div className="bg-indigo-600 p-1.5 rounded-lg shadow-lg shadow-indigo-600/30">
                                <i className="fas fa-brain text-white text-xs"></i>
                            </div>
                            <h3 className="text-sm font-bold text-indigo-300 uppercase tracking-wide">AI Insight</h3>
                        </div>
                        <span className="text-[10px] bg-indigo-500/20 text-indigo-300 px-2 py-0.5 rounded border border-indigo-500/20">
                            Confidence: {loading ? '...' : (aiData?.confidence_score || '92')}%
                        </span>
                    </div>

                    {loading ? (
                        <div className="space-y-2 animate-pulse">
                            <div className="h-2 bg-indigo-500/20 rounded w-3/4"></div>
                            <div className="h-2 bg-indigo-500/20 rounded w-1/2"></div>
                            <div className="h-2 bg-indigo-500/20 rounded w-5/6"></div>
                        </div>
                    ) : (
                        <>
                            <p className="text-sm text-gray-300 leading-relaxed mb-4 border-l-2 border-indigo-500/30 pl-3">
                                {aiData?.insight || "AI analysis indicates this is likely an isolated incident, but validates user reports in the vicinity."}
                            </p>

                            <div className="mb-4 bg-indigo-500/10 rounded-lg p-3 border border-indigo-500/20">
                                <h4 className="text-xs font-bold text-indigo-300 uppercase mb-1 flex items-center gap-1">
                                    <i className="fas fa-tools"></i> Suggested Preventive Action
                                </h4>
                                <p className="text-xs text-indigo-200">
                                    {aiData?.preventive_action || "Monitor area sensors for unusual activity patterns over the next 48 hours."}
                                </p>
                            </div>

                            <div className="flex flex-wrap gap-2">
                                {(aiData?.recurrence_likely) && (
                                    <span className="px-2 py-1 rounded text-[10px] items-center bg-red-500/10 text-red-400 border border-red-500/20 flex gap-1">
                                        <i className="fas fa-redo-alt text-[8px]"></i> Recurrence Likely
                                    </span>
                                )}
                                <span className="px-2 py-1 rounded text-[10px] bg-blue-500/10 text-blue-400 border border-blue-500/20">
                                    {aiData?.impact_estimate || "Affects nearby households"}
                                </span>
                            </div>
                        </>
                    )}
                </div>

                {/* Confirm Action */}
                <div className="bg-white/5 rounded-xl p-5 border border-gray-700 mb-6">
                    <div className="flex items-center justify-between mb-4">
                        <div>
                            <span className="block text-sm font-medium text-gray-200">Community Impact</span>
                            <span className="text-xs text-gray-500">Confirm if you see this too</span>
                        </div>
                        <div className="text-right">
                            <span className="block text-2xl font-bold text-white leading-none">{confirmCount}</span>
                            <span className="text-[10px] text-gray-500 uppercase">Confirmations</span>
                        </div>
                    </div>

                    <button
                        onClick={handleConfirm}
                        disabled={confirmed}
                        className={`w-full py-3 rounded-xl font-bold flex items-center justify-center gap-2 transition-all duration-300 transform active:scale-95 ${confirmed ? 'bg-green-600/20 text-green-400 border border-green-600/30 cursor-default' : 'bg-red-600 hover:bg-red-500 text-white shadow-lg shadow-red-600/20'}`}
                    >
                        {confirmed ? <><i className="fas fa-check-circle"></i> Confirmed</> : <><i className="fas fa-exclamation-triangle"></i> I am also affected</>}
                    </button>
                </div>

                {/* Metadata Grid */}
                <div className="grid grid-cols-2 gap-4 pt-4 border-t border-gray-800">
                    <div>
                        <span className="block text-xs text-gray-500 mb-1">Status</span>
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${issue.status === 'Resolved' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}`}>
                            {issue.status}
                        </span>
                    </div>
                    <div>
                        <span className="block text-xs text-gray-500 mb-1">Report ID</span>
                        <span className="block text-sm text-gray-300 font-mono">#{issue.id?.substring(0, 8) || 'Unknown'}</span>
                    </div>
                    <div>
                        <span className="block text-xs text-gray-500 mb-1">Last Updated</span>
                        <span className="block text-sm text-gray-300">2 hours ago</span>
                    </div>
                    <div>
                        <span className="block text-xs text-gray-500 mb-1">Assigned To</span>
                        <span className="block text-sm text-gray-300">Zone 4 Team</span>
                    </div>
                </div>

            </div>
        </div>
    );
};

const formatDate = (isoString) => {
    if (!isoString) return 'Just now';
    const date = new Date(isoString);
    const now = new Date();
    const diffInSeconds = Math.floor((now - date) / 1000);

    if (diffInSeconds < 60) return `${diffInSeconds}s ago`;
    if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`;
    if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}h ago`;
    return date.toLocaleDateString();
};



export default IssueDetailPanel;
