import React, { useState } from 'react';

const FilterModal = ({ isOpen, onClose, currentFilters, onApply, uniqueAreas }) => {
    const [tempFilters, setTempFilters] = useState(currentFilters);

    if (!isOpen) return null;

    const handleChange = (field, value) => {
        setTempFilters(prev => ({ ...prev, [field]: value }));
    };

    const handleApply = () => {
        onApply(tempFilters);
        onClose();
    };

    const handleClear = () => {
        const resetFilters = {
            type: 'All',
            status: 'All',
            priority: 'All',
            area: 'All',
            dateRange: { start: '', end: '' }
        };
        setTempFilters(resetFilters);
        onApply(resetFilters); // Optional: Apply immediately on clear? Or just let user click apply? 
        // Usually "Clear" resets the form, user clicks apply. 
        // But for "Clear Filters" button it usually acts immediately. 
        // Let's reset form state only, user must click Apply to confirm clearing if they want, 
        // OR we can hav a specific "Reset" button.
        // Let's make "Clear All" reset locally.
    };

    // Better Clear UX: Reset to defaults and close? Or just reset values?
    // Let's just reset values.

    return (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-[100] animate-fade-in">
            <div className="bg-slate-900 border border-slate-700 rounded-xl w-full max-w-lg shadow-2xl overflow-hidden animate-scale-up">

                {/* Header */}
                <div className="flex justify-between items-center p-4 border-b border-slate-800 bg-slate-800/50">
                    <h3 className="text-lg font-bold text-white flex items-center gap-2">
                        <i className="fas fa-filter text-cyan-400"></i>
                        Filter Issues
                    </h3>
                    <button
                        onClick={onClose}
                        className="text-slate-400 hover:text-white transition-colors"
                    >
                        <i className="fas fa-times text-lg"></i>
                    </button>
                </div>

                {/* Body */}
                <div className="p-6 space-y-4">

                    {/* Row 1: Type & Status */}
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs uppercase text-slate-500 font-semibold mb-2">Issue Type</label>
                            <select
                                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white text-sm outline-none focus:border-cyan-500 transition-colors"
                                value={tempFilters.type}
                                onChange={(e) => handleChange('type', e.target.value)}
                            >
                                <option value="All">All Types</option>
                                <option value="Water Supply">Water Supply</option>
                                <option value="Power Cut">Power Cut</option>
                                <option value="Drain Overflow">Drain Overflow</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs uppercase text-slate-500 font-semibold mb-2">Status</label>
                            <select
                                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white text-sm outline-none focus:border-cyan-500 transition-colors"
                                value={tempFilters.status}
                                onChange={(e) => handleChange('status', e.target.value)}
                            >
                                <option value="All">All Statuses</option>
                                <option value="Pending">Pending</option>
                                <option value="In Progress">In Progress</option>
                                <option value="Resolved">Resolved</option>
                            </select>
                        </div>
                    </div>

                    {/* Row 2: Priority & Area */}
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs uppercase text-slate-500 font-semibold mb-2">Priority</label>
                            <select
                                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white text-sm outline-none focus:border-cyan-500 transition-colors"
                                value={tempFilters.priority}
                                onChange={(e) => handleChange('priority', e.target.value)}
                            >
                                <option value="All">All Priorities</option>
                                <option value="Critical">Critical</option>
                                <option value="High">High</option>
                                <option value="Medium">Medium</option>
                                <option value="Low">Low</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs uppercase text-slate-500 font-semibold mb-2">Area / Sector</label>
                            <select
                                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white text-sm outline-none focus:border-cyan-500 transition-colors"
                                value={tempFilters.area}
                                onChange={(e) => handleChange('area', e.target.value)}
                            >
                                {uniqueAreas.map(area => (
                                    <option key={area} value={area}>{area}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {/* Row 3: Date Range */}
                    <div>
                        <label className="block text-xs uppercase text-slate-500 font-semibold mb-2">Date Range</label>
                        <div className="flex gap-2">
                            <input
                                type="date"
                                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white text-sm outline-none focus:border-cyan-500 placeholder-slate-500"
                                value={tempFilters.dateRange.start}
                                onChange={(e) => handleChange('dateRange', { ...tempFilters.dateRange, start: e.target.value })}
                            />
                            <span className="self-center text-slate-500">-</span>
                            <input
                                type="date"
                                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white text-sm outline-none focus:border-cyan-500 placeholder-slate-500"
                                value={tempFilters.dateRange.end}
                                onChange={(e) => handleChange('dateRange', { ...tempFilters.dateRange, end: e.target.value })}
                            />
                        </div>
                    </div>

                </div>

                {/* Footer */}
                <div className="p-4 bg-slate-800/50 border-t border-slate-800 flex justify-between">
                    <button
                        onClick={handleClear}
                        className="px-4 py-2 text-slate-400 hover:text-white text-sm font-medium transition-colors"
                    >
                        Clear All
                    </button>
                    <div className="flex gap-3">
                        <button
                            onClick={onClose}
                            className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white text-sm font-medium rounded-lg transition-colors border border-slate-600"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={handleApply}
                            className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-medium rounded-lg transition-colors shadow-lg shadow-cyan-900/20"
                        >
                            Apply Filters
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default FilterModal;
