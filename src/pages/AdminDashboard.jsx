import React, { useState, useEffect, useRef } from 'react';
import './AdminDashboard.css';
import Chart from 'chart.js/auto';
import logo from '../assets/logo.jpg';
import { db } from '../firebase';
import { collection, query, onSnapshot, updateDoc, doc } from 'firebase/firestore';

const AdminDashboard = ({ onNavigate }) => {
    const [activeSection, setActiveSection] = useState('overview');
    const [sidebarVisible, setSidebarVisible] = useState(false);
    const [stats, setStats] = useState({
        total: 0, totalTrend: 0,
        pending: 0, pendingTrend: 0,
        inProgress: 0, inProgressTrend: 0,
        resolved: 0, resolvedTrend: 0,
        reportsToday: 0
    });
    const [issues, setIssues] = useState([]);
    const [notifications, setNotifications] = useState([]);
    const [showNotifications, setShowNotifications] = useState(false);

    // Refs for chart retention
    const trendChartRef = useRef(null);
    const distributionChartRef = useRef(null);
    const trendChartInstance = useRef(null);
    const distributionChartInstance = useRef(null);

    // Refs for new charts
    const monthlyChartRef = useRef(null);
    const resolutionChartRef = useRef(null);
    const monthlyChartInstance = useRef(null);
    const resolutionChartInstance = useRef(null);

    // Initial Data (Firestore)
    useEffect(() => {
        const q = query(collection(db, "reports"));
        const unsubscribe = onSnapshot(q, (snapshot) => {
            const allIssues = snapshot.docs.map(doc => {
                const data = doc.data();
                return {
                    id: doc.id,
                    ...data,
                    date: data.timestamp ? new Date(data.timestamp).toLocaleDateString() : 'N/A',
                    rawTimestamp: data.timestamp
                };
            });
            setIssues(allIssues);

            // Calculate trends and stats
            const calculateTrend = (issues, statusFilter = null) => {
                // Simplified trend logic (placeholders allowed)
                return 0;
            };

            const total = allIssues.length;
            const pending = allIssues.filter(i => i.status === 'Pending').length;
            const inProgress = allIssues.filter(i => i.status === 'In Progress').length;
            const resolved = allIssues.filter(i => i.status === 'Resolved').length;

            setStats({
                total,
                totalTrend: 5, // Mock trend
                pending,
                pendingTrend: 0,
                inProgress,
                inProgressTrend: 0,
                resolved,
                resolvedTrend: 0,
                reportsToday: allIssues.filter(i => new Date(i.rawTimestamp).toDateString() === new Date().toDateString()).length
            });

            // Notifications logic could be here
        }, (error) => {
            console.error("Error fetching admin data:", error);
        });

        return () => unsubscribe();
    }, []);

    // Initialize Charts
    useEffect(() => {
        if (activeSection === 'overview' && trendChartRef.current && distributionChartRef.current && issues.length > 0) {
            // Destroy existing charts if they exist
            if (trendChartInstance.current) trendChartInstance.current.destroy();
            if (distributionChartInstance.current) distributionChartInstance.current.destroy();

            // Trend Chart
            trendChartInstance.current = new Chart(trendChartRef.current, {
                type: 'line',
                data: {
                    labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
                    datasets: [
                        {
                            label: 'Water',
                            data: [0, 0, 0, 0, 0, 0, 0],
                            borderColor: '#0ea5e9',
                            backgroundColor: 'rgba(14, 165, 233, 0.1)',
                            tension: 0.4
                        },
                        {
                            label: 'Power',
                            data: [0, 0, 0, 0, 0, 0, 0],
                            borderColor: '#f59e0b',
                            backgroundColor: 'rgba(245, 158, 11, 0.1)',
                            tension: 0.4
                        },
                        {
                            label: 'Drain',
                            data: [0, 0, 0, 0, 0, 0, 0],
                            borderColor: '#14b8a6',
                            backgroundColor: 'rgba(20, 184, 166, 0.1)',
                            tension: 0.4
                        }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { labels: { color: '#94a3b8' } }
                    },
                    scales: {
                        y: { ticks: { color: '#94a3b8' }, grid: { color: '#334155' } },
                        x: { ticks: { color: '#94a3b8' }, grid: { color: '#334155' } }
                    }
                }
            });

            // Distribution Chart
            const waterCount = issues.filter(i => i.type === 'Water Supply').length;
            const powerCount = issues.filter(i => i.type === 'Power Cut').length;
            const drainCount = issues.filter(i => i.type === 'Drain Overflow').length;

            distributionChartInstance.current = new Chart(distributionChartRef.current, {
                type: 'doughnut',
                data: {
                    labels: ['Water Supply', 'Power Cut', 'Drain Overflow'],
                    datasets: [{
                        data: [waterCount, powerCount, drainCount],
                        backgroundColor: ['#0ea5e9', '#f59e0b', '#14b8a6'],
                        borderWidth: 0
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { position: 'bottom', labels: { color: '#94a3b8', padding: 15 } }
                    }
                }
            });
        }

        // Cleanup function
        return () => {
            if (trendChartInstance.current) trendChartInstance.current.destroy();
            if (distributionChartInstance.current) distributionChartInstance.current.destroy();
        };
    }, [activeSection, issues]);

    // Initialize Reports Charts
    useEffect(() => {
        if (activeSection === 'reports' && monthlyChartRef.current && resolutionChartRef.current) {
            if (monthlyChartInstance.current) monthlyChartInstance.current.destroy();
            if (resolutionChartInstance.current) resolutionChartInstance.current.destroy();

            // Monthly Chart
            monthlyChartInstance.current = new Chart(monthlyChartRef.current, {
                type: 'bar',
                data: {
                    labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
                    datasets: [{
                        label: 'Issues Reported',
                        data: [0, 0, 0, 0, 0, 0],
                        backgroundColor: '#0ea5e9',
                        borderRadius: 4
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { labels: { color: '#94a3b8' } } },
                    scales: {
                        y: { ticks: { color: '#94a3b8' }, grid: { color: '#334155' } },
                        x: { ticks: { color: '#94a3b8' }, grid: { color: '#334155' } }
                    }
                }
            });

            // Resolution Chart
            resolutionChartInstance.current = new Chart(resolutionChartRef.current, {
                type: 'line',
                data: {
                    labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
                    datasets: [{
                        label: 'Avg Resolution Time (Hrs)',
                        data: [0, 0, 0, 0, 0, 0],
                        borderColor: '#22c55e',
                        backgroundColor: 'rgba(34, 197, 94, 0.1)',
                        tension: 0.4,
                        fill: true
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { labels: { color: '#94a3b8' } } },
                    scales: {
                        y: { ticks: { color: '#94a3b8' }, grid: { color: '#334155' } },
                        x: { ticks: { color: '#94a3b8' }, grid: { color: '#334155' } }
                    }
                }
            });
        }
        return () => {
            if (monthlyChartInstance.current) monthlyChartInstance.current.destroy();
            if (resolutionChartInstance.current) resolutionChartInstance.current.destroy();
        }
    }, [activeSection]);

    // Initialize Map (Google Maps)
    useEffect(() => {
        if (activeSection === 'map' && window.google && document.getElementById('adminMap')) {
            const map = new window.google.maps.Map(document.getElementById('adminMap'), {
                center: { lat: 21.1938, lng: 81.3509 }, // Bhilai
                zoom: 13,
                styles: [
                    { elementType: "geometry", stylers: [{ color: "#242f3e" }] },
                    { elementType: "labels.text.stroke", stylers: [{ color: "#242f3e" }] },
                    { elementType: "labels.text.fill", stylers: [{ color: "#746855" }] },
                    { featureType: "administrative.locality", elementType: "labels.text.fill", stylers: [{ color: "#d59563" }] },
                    { featureType: "poi", elementType: "labels.text.fill", stylers: [{ color: "#d59563" }] },
                    { featureType: "poi.park", elementType: "geometry", stylers: [{ color: "#263c3f" }] },
                    { featureType: "poi.park", elementType: "labels.text.fill", stylers: [{ color: "#6b9a76" }] },
                    { featureType: "road", elementType: "geometry", stylers: [{ color: "#38414e" }] },
                    { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: "#212a37" }] },
                    { featureType: "road", elementType: "labels.text.fill", stylers: [{ color: "#9ca5b3" }] },
                    { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#746855" }] },
                    { featureType: "road.highway", elementType: "geometry.stroke", stylers: [{ color: "#1f2835" }] },
                    { featureType: "road.highway", elementType: "labels.text.fill", stylers: [{ color: "#f3d19c" }] },
                    { featureType: "water", elementType: "geometry", stylers: [{ color: "#17263c" }] },
                    { featureType: "water", elementType: "labels.text.fill", stylers: [{ color: "#515c6d" }] },
                    { featureType: "water", elementType: "labels.text.stroke", stylers: [{ color: "#17263c" }] }
                ]
            });

            // Add markers
            issues.forEach(issue => {
                // Random offset for demo if no real coordinates
                const lat = 21.1938 + (Math.random() - 0.5) * 0.1;
                const lng = 81.3509 + (Math.random() - 0.5) * 0.1;

                new window.google.maps.Marker({
                    position: { lat, lng },
                    map: map,
                    title: issue.type,
                    icon: {
                        path: window.google.maps.SymbolPath.CIRCLE,
                        scale: 5,
                        fillColor: issue.type === 'Power Cut' ? '#f59e0b' : issue.type === 'Drain Overflow' ? '#14b8a6' : '#06b6d4',
                        fillOpacity: 1,
                        strokeColor: '#ffffff',
                        strokeWeight: 1
                    }
                });
            });
        }
    }, [activeSection, issues]);

    const handleLogout = () => {
        sessionStorage.removeItem('isLoggedIn');
        sessionStorage.removeItem('userRole');
        onNavigate('login');
    };

    // Helper to get Issues for tables
    const getFilteredIssues = () => {
        if (activeSection === 'water') return issues.filter(i => i.type === 'Water Supply');
        if (activeSection === 'power') return issues.filter(i => i.type === 'Power Cut');
        if (activeSection === 'drain') return issues.filter(i => i.type === 'Drain Overflow');
        return issues;
    };

    // Stats for specific sections
    const getSectionStats = (type) => {
        const sectionIssues = issues.filter(i => i.type === type);
        return {
            total: sectionIssues.length,
            pending: sectionIssues.filter(i => i.status === 'Pending').length,
            resolved: sectionIssues.filter(i => i.status === 'Resolved').length
        }
    };

    return (
        <div className="admin-dashboard-container">
            {/* Sidebar */}
            <aside className={`sidebar ${sidebarVisible ? 'visible' : ''}`} id="sidebar">
                <div className="sidebar-header" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <img src={logo} alt="CivicPulse Logo" className="w-8 h-8 rounded-full object-cover shadow-[0_0_10px_#2dd4bf]" style={{ width: '32px', height: '32px', borderRadius: '50%', objectFit: 'cover', boxShadow: '0 0 10px #2dd4bf' }} />
                    <div className="logo-text" style={{ fontSize: '0.875rem', fontWeight: '600', letterSpacing: '0.1em', color: '#cbd5e1', textTransform: 'uppercase' }}>CivicPulse Bhilai</div>
                </div>

                <nav className="sidebar-nav">
                    <div className="nav-section">
                        <div className="nav-section-title">Main Menu</div>
                        <button className={`nav-item ${activeSection === 'overview' ? 'active' : ''}`} onClick={() => setActiveSection('overview')}>
                            <i className="fas fa-th-large"></i>
                            <span>Dashboard</span>
                        </button>
                        <button className={`nav-item ${activeSection === 'map' ? 'active' : ''}`} onClick={() => setActiveSection('map')}>
                            <i className="fas fa-map-marked-alt"></i>
                            <span>Map View</span>
                        </button>
                        <button className={`nav-item ${activeSection === 'reports' ? 'active' : ''}`} onClick={() => setActiveSection('reports')}>
                            <i className="fas fa-file-alt"></i>
                            <span>Reports & Analytics</span>
                        </button>
                    </div>

                    <div className="nav-section">
                        <div className="nav-section-title">Issue Management</div>
                        <button className={`nav-item ${activeSection === 'water' ? 'active' : ''}`} onClick={() => setActiveSection('water')}>
                            <i className="fas fa-faucet"></i>
                            <span>Water Supply</span>
                        </button>
                        <button className={`nav-item ${activeSection === 'power' ? 'active' : ''}`} onClick={() => setActiveSection('power')}>
                            <i className="fas fa-bolt"></i>
                            <span>Power Cut</span>
                        </button>
                        <button className={`nav-item ${activeSection === 'drain' ? 'active' : ''}`} onClick={() => setActiveSection('drain')}>
                            <i className="fas fa-water"></i>
                            <span>Drain Overflow</span>
                        </button>
                    </div>

                    <div className="nav-section">
                        <div className="nav-section-title">Admin</div>
                        <button className={`nav-item ${activeSection === 'users' ? 'active' : ''}`} onClick={() => setActiveSection('users')}>
                            <i className="fas fa-users"></i>
                            <span>User Reports</span>
                        </button>
                        <button className={`nav-item ${activeSection === 'settings' ? 'active' : ''}`} onClick={() => setActiveSection('settings')}>
                            <i className="fas fa-cog"></i>
                            <span>Settings</span>
                        </button>
                        <button className="nav-item" onClick={handleLogout} style={{ marginTop: '1rem', color: '#ef4444' }}>
                            <i className="fas fa-sign-out-alt"></i>
                            <span>Logout</span>
                        </button>
                    </div>
                </nav>
            </aside>

            {/* Main Content */}
            <main className="main-content" id="mainContent">
                {/* Header */}
                <header className="header">
                    <div className="header-left">
                        <button className="menu-toggle" id="menuToggle" onClick={() => setSidebarVisible(!sidebarVisible)}>
                            <i className="fas fa-bars"></i>
                        </button>
                        <h1 className="page-title">{activeSection.charAt(0).toUpperCase() + activeSection.slice(1)}</h1>
                    </div>

                    <div className="header-right">
                        <div className="search-box">
                            <i className="fas fa-search"></i>
                            <input type="text" placeholder="Search Issue ID or Area..." id="searchInput" />
                        </div>

                        <div className="relative">
                            <button className="notification-btn" onClick={() => setShowNotifications(!showNotifications)}>
                                <i className="fas fa-bell"></i>
                                {notifications.filter(n => !n.read).length > 0 && (
                                    <span className="notification-badge">{notifications.filter(n => !n.read).length}</span>
                                )}
                            </button>

                            {/* Notification Dropdown */}
                            {showNotifications && (
                                <div className="absolute right-0 mt-3 w-80 bg-slate-900 border border-slate-700 rounded-lg shadow-xl overflow-hidden z-50">
                                    <div className="px-4 py-3 border-b border-slate-700 flex justify-between items-center bg-slate-800">
                                        <h3 className="text-sm font-semibold text-white">Notifications</h3>
                                        <button
                                            onClick={() => setNotifications(notifications.map(n => ({ ...n, read: true })))}
                                            className="text-xs text-teal-400 hover:text-teal-300"
                                        >
                                            Mark all read
                                        </button>
                                    </div>
                                    <div className="max-h-96 overflow-y-auto">
                                        {notifications.length === 0 ? (
                                            <div className="p-4 text-center text-slate-500 text-sm">No notifications</div>
                                        ) : (
                                            notifications.map(note => (
                                                <div key={note.id} className={`p-4 border-b border-slate-800 hover:bg-slate-800/50 transition-colors ${!note.read ? 'bg-slate-800/30' : ''}`}>
                                                    <div className="flex gap-3">
                                                        <div className={`mt-1 w-2 h-2 rounded-full flex-shrink-0 ${!note.read ? 'bg-red-500' : 'bg-transparent'}`}></div>
                                                        <div className="flex-1">
                                                            <p className="text-sm text-slate-200 mb-1">{note.message}</p>
                                                            <span className="text-xs text-slate-500">{note.time}</span>
                                                        </div>
                                                    </div>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                    <div className="p-2 bg-slate-800 text-center border-t border-slate-700">
                                        <button onClick={() => setActiveSection('reports')} className="text-xs text-slate-400 hover:text-white pb-1">View All Activity</button>
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="user-profile">
                            <div className="user-info">
                                <div className="user-name">Admin User</div>
                                <div className="user-role">Super Admin</div>
                            </div>
                            <div className="user-avatar">AU</div>
                        </div>
                    </div>
                </header>

                {/* Content */}
                <div className="content" id="contentArea">
                    {/* OVERVIEW SECTION */}
                    {activeSection === 'overview' && (
                        <div id="overview-section" className="content-section">
                            <div className="stats-grid">
                                <div className="stat-card">
                                    <div className="stat-info">
                                        <h3>Total Reported</h3>
                                        <div className="stat-value">{stats.total}</div>
                                        <div className={`stat-trend ${stats.totalTrend >= 0 ? 'positive' : 'negative'}`}>
                                            {stats.totalTrend > 0 ? '+' : ''}{stats.totalTrend}% from last week
                                        </div>
                                    </div>
                                    <div className="stat-icon blue">
                                        <i className="fas fa-file-alt"></i>
                                    </div>
                                </div>

                                <div className="stat-card">
                                    <div className="stat-info">
                                        <h3>Pending Issues</h3>
                                        <div className="stat-value">{stats.pending}</div>
                                        <div className={`stat-trend ${stats.pendingTrend >= 0 ? 'positive' : 'negative'}`}>
                                            {stats.pendingTrend > 0 ? '+' : ''}{stats.pendingTrend}% from last week
                                        </div>
                                    </div>
                                    <div className="stat-icon red">
                                        <i className="fas fa-clock"></i>
                                    </div>
                                </div>

                                <div className="stat-card">
                                    <div className="stat-info">
                                        <h3>In Progress</h3>
                                        <div className="stat-value">{stats.inProgress}</div>
                                        <div className={`stat-trend ${stats.inProgressTrend >= 0 ? 'positive' : 'negative'}`}>
                                            {stats.inProgressTrend > 0 ? '+' : ''}{stats.inProgressTrend}% from last week
                                        </div>
                                    </div>
                                    <div className="stat-icon amber">
                                        <i className="fas fa-exclamation-triangle"></i>
                                    </div>
                                </div>

                                <div className="stat-card">
                                    <div className="stat-info">
                                        <h3>Resolved</h3>
                                        <div className="stat-value">{stats.resolved}</div>
                                        <div className={`stat-trend ${stats.resolvedTrend >= 0 ? 'positive' : 'negative'}`}>
                                            {stats.resolvedTrend > 0 ? '+' : ''}{stats.resolvedTrend}% from last week
                                        </div>
                                    </div>
                                    <div className="stat-icon green">
                                        <i className="fas fa-check-circle"></i>
                                    </div>
                                </div>
                            </div>

                            <div className="charts-container">
                                <div className="chart-card">
                                    <div className="chart-header">Weekly Reporting Trend</div>
                                    <div className="chart-container">
                                        <canvas ref={trendChartRef}></canvas>
                                    </div>
                                </div>

                                <div className="chart-card">
                                    <div className="chart-header">Issue Distribution</div>
                                    <div className="chart-container">
                                        <canvas ref={distributionChartRef}></canvas>
                                    </div>
                                </div>
                            </div>

                            <div className="table-card">
                                <div className="table-header">
                                    <h3 className="table-title">Recent Issues</h3>
                                    <div className="table-actions">
                                        <button className="btn btn-secondary">
                                            <i className="fas fa-filter"></i>
                                            Filter
                                        </button>
                                        <button className="btn btn-secondary">
                                            <i className="fas fa-download"></i>
                                            Export
                                        </button>
                                    </div>
                                </div>
                                <div className="table-wrapper">
                                    <table>
                                        <thead>
                                            <tr>
                                                <th>Issue ID</th>
                                                <th>Type</th>
                                                <th>Area / Sector</th>
                                                <th>Status</th>
                                                <th>Priority</th>
                                                <th>Date</th>
                                                <th style={{ textAlign: 'right' }}>Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {issues.slice(0, 10).map((issue, index) => (
                                                <tr key={index}>
                                                    <td style={{ color: '#e2e8f0', fontWeight: 500 }}>{issue.id}</td>
                                                    <td>
                                                        <div className="issue-type">
                                                            <i className={`fas ${issue.type === 'Power Cut' ? 'fa-bolt' : issue.type === 'Drain Overflow' ? 'fa-water' : 'fa-faucet'}`}
                                                                style={{ color: issue.type === 'Power Cut' ? '#f59e0b' : issue.type === 'Drain Overflow' ? '#14b8a6' : '#06b6d4' }}></i>
                                                            {issue.type}
                                                        </div>
                                                    </td>
                                                    <td>{issue.area}</td>
                                                    <td><span className={`badge ${issue.status.toLowerCase().replace(' ', '-')}`}>{issue.status}</span></td>
                                                    <td>
                                                        <span className={`priority-badge ${issue.priority.toLowerCase()}`}>
                                                            <i className="fas fa-exclamation-triangle"></i>
                                                            {issue.priority}
                                                        </span>
                                                    </td>
                                                    <td>{issue.date}</td>
                                                    <td style={{ textAlign: 'right' }}>
                                                        <select
                                                            className="bg-slate-700 text-white text-xs p-1 rounded border border-slate-600 outline-none"
                                                            value={issue.status}
                                                            onChange={async (e) => {
                                                                try {
                                                                    await updateDoc(doc(db, "reports", issue.id), {
                                                                        status: e.target.value
                                                                    });
                                                                } catch (err) {
                                                                    console.error("Error updating status:", err);
                                                                    alert("Failed to update status");
                                                                }
                                                            }}
                                                        >
                                                            <option value="Pending">Pending</option>
                                                            <option value="In Progress">In Progress</option>
                                                            <option value="Resolved">Resolved</option>
                                                        </select>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* MAP SECTION */}
                    {activeSection === 'map' && (
                        <div id="map-section" className="content-section">
                            <div style={{ marginBottom: '1.5rem' }}>
                                <p style={{ color: '#94a3b8' }}>Interactive map showing all reported issues across Bhilai</p>
                            </div>
                            <div style={{ height: '600px', background: 'rgba(30, 41, 59, 0.5)', border: '1px solid rgba(71, 85, 105, 0.3)', borderRadius: '16px', overflow: 'hidden' }}>
                                <div id="adminMap" style={{ width: '100%', height: '100%' }}></div>
                            </div>
                            <div className="stats-grid" style={{ marginTop: '1.5rem' }}>
                                <div className="stat-card">
                                    <div className="stat-info">
                                        <h3>Issues on Map</h3>
                                        <div className="stat-value">{issues.length}</div>
                                    </div>
                                    <div className="stat-icon blue">
                                        <i className="fas fa-map-marker-alt"></i>
                                    </div>
                                </div>
                                <div className="stat-card">
                                    <div className="stat-info">
                                        <h3>Hotspot Area</h3>
                                        <div className="stat-value" style={{ fontSize: '1.5rem' }}>Supela</div>
                                    </div>
                                    <div className="stat-icon amber">
                                        <i className="fas fa-fire"></i>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* REPORTS SECTION */}
                    {activeSection === 'reports' && (
                        <div id="reports-section" className="content-section">
                            <div className="charts-container" style={{ marginBottom: '1.5rem' }}>
                                <div className="chart-card">
                                    <div className="chart-header">Monthly Comparison</div>
                                    <div className="chart-container">
                                        <canvas ref={monthlyChartRef}></canvas>
                                    </div>
                                </div>
                                <div className="chart-card">
                                    <div className="chart-header">Resolution Time</div>
                                    <div className="chart-container">
                                        <canvas ref={resolutionChartRef}></canvas>
                                    </div>
                                </div>
                            </div>
                            <div className="table-card">
                                <div className="table-header">
                                    <h3 className="table-title">Detailed Analytics Report</h3>
                                    <div className="table-actions">
                                        <button className="btn btn-secondary">
                                            <i className="fas fa-calendar"></i>
                                            Date Range
                                        </button>
                                        <button className="btn btn-secondary">
                                            <i className="fas fa-file-excel"></i>
                                            Export to Excel
                                        </button>
                                        <button className="btn btn-secondary">
                                            <i className="fas fa-file-pdf"></i>
                                            Export to PDF
                                        </button>
                                    </div>
                                </div>
                                <div style={{ padding: '2rem', textAlign: 'center', color: '#94a3b8' }}>
                                    <i className="fas fa-chart-line" style={{ fontSize: '4rem', marginBottom: '1rem', opacity: 0.3 }}></i>
                                    <p>Select date range and export format to generate analytics report</p>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* SECTOR SECTIONS (Water, Power, Drain) */}
                    {(['water', 'power', 'drain'].includes(activeSection)) && (
                        <div id={`${activeSection}-section`} className="content-section">
                            {(() => {
                                const typeMap = { 'water': 'Water Supply', 'power': 'Power Cut', 'drain': 'Drain Overflow' };
                                const typeStr = typeMap[activeSection];
                                const secStats = getSectionStats(typeStr);
                                const secIssues = getFilteredIssues();

                                return (
                                    <>
                                        <div className="stats-grid" style={{ marginBottom: '1.5rem' }}>
                                            <div className="stat-card">
                                                <div className="stat-info">
                                                    <h3>Total {activeSection.charAt(0).toUpperCase() + activeSection.slice(1)} Issues</h3>
                                                    <div className="stat-value">{secStats.total}</div>
                                                </div>
                                                <div className={`stat-icon ${activeSection === 'water' ? 'blue' : activeSection === 'power' ? 'amber' : 'green'}`}>
                                                    <i className={`fas ${activeSection === 'water' ? 'fa-faucet' : activeSection === 'power' ? 'fa-bolt' : 'fa-water'}`}></i>
                                                </div>
                                            </div>
                                            <div className="stat-card">
                                                <div className="stat-info">
                                                    <h3>Pending</h3>
                                                    <div className="stat-value">{secStats.pending}</div>
                                                </div>
                                                <div className="stat-icon red">
                                                    <i className="fas fa-clock"></i>
                                                </div>
                                            </div>
                                            <div className="stat-card">
                                                <div className="stat-info">
                                                    <h3>Resolved</h3>
                                                    <div className="stat-value">{secStats.resolved}</div>
                                                </div>
                                                <div className="stat-icon green">
                                                    <i className="fas fa-check"></i>
                                                </div>
                                            </div>
                                        </div>
                                        <div className="table-card">
                                            <div className="table-header">
                                                <h3 className="table-title">{typeStr} Issues</h3>
                                            </div>
                                            <div className="table-wrapper">
                                                <table>
                                                    <thead>
                                                        <tr>
                                                            <th>Issue ID</th>
                                                            <th>Area</th>
                                                            <th>Status</th>
                                                            <th>Priority</th>
                                                            <th>Date</th>
                                                            <th style={{ textAlign: 'right' }}>Actions</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {secIssues.map((issue, index) => (
                                                            <tr key={index}>
                                                                <td style={{ color: '#e2e8f0', fontWeight: 500 }}>{issue.id}</td>
                                                                <td>{issue.area}</td>
                                                                <td><span className={`badge ${issue.status.toLowerCase().replace(' ', '-')}`}>{issue.status}</span></td>
                                                                <td>
                                                                    <span className={`priority-badge ${issue.priority.toLowerCase()}`}>
                                                                        <i className="fas fa-exclamation-triangle"></i>
                                                                        {issue.priority}
                                                                    </span>
                                                                </td>
                                                                <td>{issue.date}</td>
                                                                <td style={{ textAlign: 'right' }}>
                                                                    <select
                                                                        className="bg-slate-700 text-white text-xs p-1 rounded border border-slate-600 outline-none"
                                                                        value={issue.status}
                                                                        onChange={async (e) => {
                                                                            try {
                                                                                await updateDoc(doc(db, "reports", issue.id), {
                                                                                    status: e.target.value
                                                                                });
                                                                            } catch (err) {
                                                                                console.error("Error updating status:", err);
                                                                            }
                                                                        }}
                                                                    >
                                                                        <option value="Pending">Pending</option>
                                                                        <option value="In Progress">In Progress</option>
                                                                        <option value="Resolved">Resolved</option>
                                                                    </select>
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>
                                    </>
                                );
                            })()}
                        </div>
                    )}

                    {/* USERS SECTION */}
                    {activeSection === 'users' && (
                        <div id="users-section" className="content-section">
                            <div className="stats-grid" style={{ marginBottom: '1.5rem' }}>
                                <div className="stat-card">
                                    <div className="stat-info">
                                        <h3>Active Users</h3>
                                        <div className="stat-value">-</div>
                                    </div>
                                    <div className="stat-icon blue">
                                        <i className="fas fa-users"></i>
                                    </div>
                                </div>
                                <div className="stat-card">
                                    <div className="stat-info">
                                        <h3>Reports Today</h3>
                                        <div className="stat-value">{stats.reportsToday}</div>
                                    </div>
                                    <div className="stat-icon green">
                                        <i className="fas fa-file-alt"></i>
                                    </div>
                                </div>
                            </div>
                            <div className="table-card">
                                <div className="table-header">
                                    <h3 className="table-title">User Activity Log</h3>
                                    <div className="table-actions">
                                        <button className="btn btn-secondary">
                                            <i className="fas fa-search"></i>
                                            Search Users
                                        </button>
                                    </div>
                                </div>
                                <div style={{ padding: '2rem', textAlign: 'center', color: '#94a3b8' }}>
                                    <i className="fas fa-users" style={{ fontSize: '4rem', marginBottom: '1rem', opacity: 0.3 }}></i>
                                    <p>User management and activity tracking coming soon</p>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* SETTINGS SECTION */}
                    {activeSection === 'settings' && (
                        <div id="settings-section" className="content-section">
                            <div className="chart-card" style={{ maxWidth: '800px', margin: '0 auto' }}>
                                <div className="chart-header">Admin Settings</div>
                                <div style={{ padding: '1.5rem' }}>
                                    <div style={{ marginBottom: '2rem' }}>
                                        <h4 style={{ color: '#e2e8f0', marginBottom: '1rem' }}>Notification Preferences</h4>
                                        <label style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '0.75rem', color: '#94a3b8' }}>
                                            <input type="checkbox" defaultChecked />
                                            Email alerts for new issues
                                        </label>
                                        <label style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '0.75rem', color: '#94a3b8' }}>
                                            <input type="checkbox" defaultChecked />
                                            Alert on repeated issues
                                        </label>
                                        <label style={{ display: 'flex', alignItems: 'center', gap: '1rem', color: '#94a3b8' }}>
                                            <input type="checkbox" />
                                            Daily summary reports
                                        </label>
                                    </div>
                                    <div style={{ marginBottom: '2rem' }}>
                                        <h4 style={{ color: '#e2e8f0', marginBottom: '1rem' }}>Display Settings</h4>
                                        <label style={{ display: 'block', color: '#94a3b8', marginBottom: '0.5rem' }}>Items per page</label>
                                        <select style={{ width: '100%', padding: '0.5rem', background: 'rgba(51, 65, 85, 0.5)', border: '1px solid rgba(71, 85, 105, 0.5)', color: '#e2e8f0', borderRadius: '8px', marginBottom: '1rem', outline: 'none' }}>
                                            <option>10</option>
                                            <option defaultValue>25</option>
                                            <option>50</option>
                                            <option>100</option>
                                        </select>
                                    </div>
                                    <div style={{ marginBottom: '2rem' }}>
                                        <h4 style={{ color: '#e2e8f0', marginBottom: '1rem' }}>Data Management</h4>
                                        <div style={{ display: 'flex', gap: '0.75rem' }}>
                                            <button className="btn btn-secondary">
                                                <i className="fas fa-download"></i>
                                                Export All Data
                                            </button>
                                            <button className="btn btn-secondary" style={{ background: 'rgba(239, 68, 68, 0.2)', borderColor: '#ef4444', color: '#ef4444' }}>
                                                <i className="fas fa-trash"></i>
                                                Clear Old Records
                                            </button>
                                        </div>
                                    </div>
                                    <button className="btn btn-secondary" style={{ background: 'rgba(6, 182, 212, 0.2)', color: '#06b6d4', borderColor: '#06b6d4' }}>
                                        <i className="fas fa-save"></i>
                                        Save Settings
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                </div>
            </main>
        </div>
    );
};

export default AdminDashboard;
