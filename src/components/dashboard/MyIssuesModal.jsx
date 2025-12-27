import React from 'react';

const MyIssuesModal = ({ issues, onClose }) => {
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
            <div className="bg-[#1e1e32] border border-gray-700 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden animate-slide-up">
                <div className="p-4 border-b border-gray-700 flex justify-between items-center bg-[#252540]">
                    <h2 className="text-lg font-bold text-white flex items-center gap-2">
                        <i className="fas fa-clipboard-list text-cyan-400"></i> My Reports
                    </h2>
                    <button onClick={onClose} className="text-gray-400 hover:text-white transition-colors">
                        <i className="fas fa-times"></i>
                    </button>
                </div>

                <div className="max-h-[60vh] overflow-y-auto p-2">
                    {issues.length === 0 ? (
                        <div className="text-center py-10 text-gray-500">
                            <i className="fas fa-inbox text-4xl mb-3 opacity-30"></i>
                            <p>No issues reported yet.</p>
                        </div>
                    ) : (
                        <div className="space-y-2">
                            {issues.map((issue) => (
                                <div key={issue.id} className="bg-white/5 hover:bg-white/10 p-3 rounded-lg border border-white/5 transition-colors cursor-pointer group">
                                    <div className="flex justify-between items-start mb-1">
                                        <span className="font-semibold text-white group-hover:text-cyan-400 transition-colors">{issue.type}</span>
                                        <span className={`text-[10px] px-2 py-0.5 rounded-full uppercase font-bold tracking-wide ${issue.status === 'Resolved' ? 'bg-green-500/20 text-green-400' : 'bg-yellow-500/20 text-yellow-400'}`}>
                                            {issue.status}
                                        </span>
                                    </div>
                                    <p className="text-sm text-gray-400 truncate mb-2">{issue.description}</p>
                                    <div className="flex justify-between items-center text-xs text-gray-500">
                                        <span><i className="fas fa-map-pin mr-1"></i> {issue.area}</span>
                                        <span>{new Date(issue.timestamp).toLocaleDateString()}</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <div className="p-3 border-t border-gray-700 bg-[#252540] text-center">
                    <button onClick={onClose} className="text-sm text-cyan-400 hover:text-cyan-300 font-medium">
                        Close
                    </button>
                </div>
            </div>
        </div>
    );
};

export default MyIssuesModal;
