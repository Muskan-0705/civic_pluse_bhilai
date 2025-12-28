import React, { useState } from 'react';

const ShareModal = ({ isOpen, onClose, onShare, stats }) => {
    const [email, setEmail] = useState('');
    const [method, setMethod] = useState('email'); // 'email' | 'link'
    const [loading, setLoading] = useState(false);

    if (!isOpen) return null;

    const handleShare = async (e) => {
        e.preventDefault();
        setLoading(true);

        // Simulate API delay
        await new Promise(resolve => setTimeout(resolve, 1000));

        onShare({ method, email });
        setLoading(false);
        onClose();
    };

    return (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-[100] animate-fade-in">
            <div className="bg-slate-900 border border-slate-700 rounded-xl w-full max-w-md shadow-2xl overflow-hidden animate-scale-up">

                {/* Header */}
                <div className="flex justify-between items-center p-4 border-b border-slate-800 bg-slate-800/50">
                    <h3 className="text-lg font-bold text-white flex items-center gap-2">
                        <i className="fas fa-share-alt text-amber-400"></i>
                        Share Report
                    </h3>
                    <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors">
                        <i className="fas fa-times text-lg"></i>
                    </button>
                </div>

                {/* Tabs */}
                <div className="flex border-b border-slate-800">
                    <button
                        onClick={() => setMethod('email')}
                        className={`flex-1 py-3 text-sm font-medium transition-colors ${method === 'email' ? 'text-amber-400 border-b-2 border-amber-400 bg-amber-400/5' : 'text-slate-400 hover:text-slate-200'}`}
                    >
                        <i className="fas fa-envelope mr-2"></i> Email
                    </button>
                    <button
                        onClick={() => setMethod('link')}
                        className={`flex-1 py-3 text-sm font-medium transition-colors ${method === 'link' ? 'text-amber-400 border-b-2 border-amber-400 bg-amber-400/5' : 'text-slate-400 hover:text-slate-200'}`}
                    >
                        <i className="fas fa-link mr-2"></i> Get Link
                    </button>
                </div>

                {/* Body */}
                <form onSubmit={handleShare} className="p-6">

                    {/* Summary Preview */}
                    <div className="bg-slate-800/50 rounded-lg p-3 mb-4 border border-slate-700/50">
                        <div className="text-xs text-slate-400 uppercase font-semibold mb-2">Report Summary</div>
                        <div className="flex justify-between text-sm text-slate-300">
                            <span>Total Issues:</span>
                            <span className="font-bold text-white">{stats.total}</span>
                        </div>
                        <div className="flex justify-between text-sm text-slate-300">
                            <span>Pending:</span>
                            <span className="font-bold text-red-400">{stats.pending}</span>
                        </div>
                        <div className="flex justify-between text-sm text-slate-300">
                            <span>Resolved:</span>
                            <span className="font-bold text-green-400">{stats.resolved}</span>
                        </div>
                    </div>

                    {method === 'email' ? (
                        <div className="space-y-3">
                            <label className="block text-sm text-slate-300">Recipient Email</label>
                            <input
                                type="email"
                                required
                                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-3 text-white outline-none focus:border-amber-500 transition-colors"
                                placeholder="colleague@example.com"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                            />
                            <p className="text-xs text-slate-500">
                                This will open your default email client with a generated summary. You can then attach the exported file.
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-3 text-center py-4">
                            <div className="w-16 h-16 bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-2 text-2xl text-amber-500">
                                <i className="fas fa-link"></i>
                            </div>
                            <p className="text-slate-300 text-sm">
                                Generate a shareable link for this filtered view.
                            </p>
                            <div className="bg-slate-950 p-2 rounded text-xs text-slate-500 font-mono break-all border border-slate-800">
                                https://civicpulse.app/report?id=gen_{Math.floor(Math.random() * 10000)}
                            </div>
                        </div>
                    )}

                    <button
                        disabled={loading}
                        className="w-full mt-6 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white py-3 rounded-lg font-bold shadow-lg shadow-orange-900/20 transition-all transform active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                        {loading ? (
                            <>
                                <i className="fas fa-spinner fa-spin"></i> Processing...
                            </>
                        ) : (
                            <>
                                {method === 'email' ? 'Draft Email' : 'Copy Link'}
                            </>
                        )}
                    </button>
                </form>
            </div>
        </div>
    );
};

export default ShareModal;
