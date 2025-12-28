import React, { useState, useEffect, useRef } from 'react';
import { Chart } from 'chart.js/auto';
import './UserDashboard.css';
import logo from '../assets/logo.jpg';
import { LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db } from '../firebase';
import { collection, addDoc, query, where, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { useUserLocation } from '../hooks/useUserLocation';
import MapLegend from '../components/dashboard/MapLegend';
import IssueDetailPanel from '../components/dashboard/IssueDetailPanel';
import MyIssuesModal from '../components/dashboard/MyIssuesModal';


const UserDashboard = ({ onNavigate }) => {
    // State
    const [mapLoaded, setMapLoaded] = useState(false);
    const [showReportModal, setShowReportModal] = useState(false);
    const [showDashboardPanel, setShowDashboardPanel] = useState(false);
    const [aiBadgeVisible, setAiBadgeVisible] = useState(false);
    const [stats, setStats] = useState({ totalContextReports: 0, topIssue: '-', hotspotArea: '-' });
    const [complaints, setComplaints] = useState([]);
    const [formData, setFormData] = useState({
        type: 'Water Supply', // default
        area: '',
        description: ''
    });

    // Alert System
    const [activeAlerts, setActiveAlerts] = useState([]);
    const [criticalPopup, setCriticalPopup] = useState(null);

    // New State for Dashboard Upgrade
    const [selectedIssue, setSelectedIssue] = useState(null);
    const [showMyIssues, setShowMyIssues] = useState(false);
    const [currentAreaName, setCurrentAreaName] = useState('Sector 6, Bhilai');
    const [showOnboardingHint, setShowOnboardingHint] = useState(true);

    // Location Hook
    const { location: userCoords, areaName: detectedArea, loading: locationLoading } = useUserLocation();

    // Effect to update area based on detection
    useEffect(() => {
        if (detectedArea) {
            setCurrentAreaName(detectedArea);
        }
    }, [detectedArea]);

    // Focus map on user location once loaded
    useEffect(() => {
        if (mapLoaded && mapInstance.current && userCoords && !selectedIssue) {
            mapInstance.current.panTo(userCoords);
            // Add "You are here" marker if not exists
            new window.google.maps.Marker({
                position: userCoords,
                map: mapInstance.current,
                title: "Your Location",
                icon: {
                    path: window.google.maps.SymbolPath.CIRCLE,
                    scale: 8,
                    fillColor: "#4285F4",
                    fillOpacity: 1,
                    strokeColor: "white",
                    strokeWeight: 2,
                },
            });
        }
    }, [mapLoaded, userCoords]);

    const { currentUser, logout } = useAuth();

    // Refs
    const mapRef = useRef(null);
    const mapInstance = useRef(null);
    const chartInstance = useRef(null);
    const activityFeedRef = useRef(null);
    const markersRef = useRef([]); // Track markers to clear them on updates

    // Initial Data & Map Load
    useEffect(() => {
        let unsubscribeReports = null;
        let alertsUnsubscribe = null;

        // Load Scripts for Google Maps if not present
        if (!window.google) {
            const script = document.createElement('script');
            script.src = `https://maps.googleapis.com/maps/api/js?key=AIzaSyDfen-ZjgXuwip910tTmJJaAQpwl_TLzzQ&libraries=places,visualization`;
            script.async = true;
            script.defer = true;
            script.onload = () => {
                initMap();
                setMapLoaded(true);
            };
            document.body.appendChild(script);
        } else {
            initMap();
            setMapLoaded(true);
        }

        // Load Firestore Data (Real-time listener)
        if (currentUser) {
            const q = query(collection(db, "reports"), where("userId", "==", currentUser.uid));
            unsubscribeReports = onSnapshot(q, (snapshot) => {
                const loadedComplaints = snapshot.docs
                    .map(doc => ({ id: doc.id, ...doc.data() }))
                    .filter(c => c.status !== 'Resolved'); // FILTER OUT RESOLVED REPORTS GLOBALLY

                setComplaints(loadedComplaints);
                setStats(prev => ({ ...prev, totalContextReports: loadedComplaints.length }));
            }, (error) => {
                console.error("Error fetching reports:", error);
            });

        }

        // Active Alerts Listener
        const alertsQuery = query(collection(db, "alerts"), where("isActive", "==", true));
        alertsUnsubscribe = onSnapshot(alertsQuery, (snapshot) => {
            const now = new Date();
            const validAlerts = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))
                .filter(a => new Date(a.endTime) > now); // Filter expired locally or use cloud function cleanup

            setActiveAlerts(validAlerts);

            // Find critical alert they haven't seen this session? (Simplified: just show latest critical)
            const critical = validAlerts.find(a => a.priority === 'Critical');
            if (critical) {
                // Ideally check local storage if already dismissed
                if (!sessionStorage.getItem(`alert_seen_${critical.id}`)) {
                    setCriticalPopup(critical);
                }
            }
        });

        return () => {
            if (unsubscribeReports) unsubscribeReports(); // unsubscribe reports if exists
            if (alertsUnsubscribe) alertsUnsubscribe(); // unsubscribe alerts
            if (chartInstance.current) {
                chartInstance.current.destroy();
            }
        };
    }, [currentUser]);

    // Update markers when map is loaded and complaints change
    useEffect(() => {
        if (mapLoaded && mapInstance.current) {
            // Clear existing markers
            if (markersRef.current.length > 0) {
                markersRef.current.forEach(marker => marker.setMap(null));
                markersRef.current = [];
            }

            // complaints are already filtered above, so we use them directly
            if (complaints.length > 0) {
                // Re-add markers
                complaints.forEach(c => {
                    const marker = addMarker(c);
                    if (marker) markersRef.current.push(marker);
                });

                // Markers updated
            }
        }
        updateChart(complaints);
    }, [mapLoaded, complaints]);

    // Random Risk Alert (Demo - System Driven) - REMOVED


    const initMap = () => {
        if (!window.google) return;

        const bhilai = { lat: 21.1938, lng: 81.3509 };
        const mapStyle = [
            { elementType: "geometry", stylers: [{ color: "#242f3e" }] },
            { elementType: "labels.text.stroke", stylers: [{ color: "#242f3e" }] },
            { elementType: "labels.text.fill", stylers: [{ color: "#746855" }] },
            { featureType: "administrative.locality", elementType: "labels.text.fill", stylers: [{ color: "#d59563" }] },
            { featureType: "road", elementType: "geometry", stylers: [{ color: "#38414e" }] },
            { featureType: "water", elementType: "geometry", stylers: [{ color: "#17263c" }] },
        ];

        mapInstance.current = new window.google.maps.Map(mapRef.current, {
            zoom: 13,
            center: bhilai,
            styles: mapStyle,
            disableDefaultUI: true,
            zoomControl: true,
        });

        // Initial center is set to Bhilai via constants above.
        // User location updates are handled by the useEffect dependent on `userCoords` hook.

        if (navigator.geolocation) {
            // Redundant handled by hook, but kept for legacy direct map init if hook is delayed
        }
    };

    const addMarker = (complaint) => {
        if (!mapInstance.current) return;

        const icons = {
            "Water Supply": "http://maps.google.com/mapfiles/ms/icons/red-dot.png",
            "Power Cut": "http://maps.google.com/mapfiles/ms/icons/blue-dot.png",
            "Drain Overflow": "http://maps.google.com/mapfiles/ms/icons/green-dot.png"
        };

        const marker = new window.google.maps.Marker({
            position: { lat: complaint.lat, lng: complaint.lng },
            map: mapInstance.current,
            title: complaint.type,
            icon: icons[complaint.type] ? icons[complaint.type] : null,
            animation: window.google.maps.Animation.DROP
        });

        // Click handler now opens the Side Panel
        marker.addListener("click", () => {
            setSelectedIssue({
                ...complaint,
                aiInsight: null // Force re-generation or use existing
            });
            mapInstance.current.panTo(marker.getPosition());
        });

        return marker;
    };

    const detectLocation = () => {
        if (!navigator.geolocation || !window.google) return;

        const btn = document.getElementById('detect-loc-btn');
        if (btn) btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> ...';

        navigator.geolocation.getCurrentPosition((position) => {
            const latlng = {
                lat: position.coords.latitude,
                lng: position.coords.longitude
            };

            const geocoder = new window.google.maps.Geocoder();
            geocoder.geocode({ location: latlng })
                .then((response) => {
                    if (response.results[0]) {
                        setFormData(prev => ({ ...prev, area: response.results[0].formatted_address }));
                        mapInstance.current.setCenter(latlng);
                        mapInstance.current.setZoom(16);
                    }
                    if (btn) btn.innerHTML = '<i class="fas fa-crosshairs"></i>';
                })
                .catch(() => {
                    setFormData(prev => ({ ...prev, area: `Lat: ${latlng.lat.toFixed(4)}, Lng: ${latlng.lng.toFixed(4)}` }));
                    if (btn) btn.innerHTML = '<i class="fas fa-crosshairs"></i>';
                });
        }, (error) => {
            console.error("Geolocation error:", error);
            if (btn) btn.innerHTML = '<i class="fas fa-crosshairs"></i>';
            alert("Unable to retrieve your location.");
        });
    };

    const detectIssueType = (desc) => {
        const text = desc.toLowerCase();
        if (text.includes('water') || text.includes('pipe') || text.includes('leak') || text.includes('supply')) return 'Water Supply';
        if (text.includes('power') || text.includes('light') || text.includes('electricity') || text.includes('current') || text.includes('cut')) return 'Power Cut';
        if (text.includes('drain') || text.includes('sewage') || text.includes('overflow') || text.includes('gutter') || text.includes('clog')) return 'Drain Overflow';
        return null;
    };

    const handleDescriptionChange = (e) => {
        const desc = e.target.value;
        setFormData(prev => ({ ...prev, description: desc }));
        const detected = detectIssueType(desc);
        if (detected) {
            setAiBadgeVisible(true);
            setFormData(prev => ({ ...prev, type: detected, description: desc }));
        } else {
            setAiBadgeVisible(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!currentUser) return;

        try {
            const complaint = {
                userId: currentUser.uid,
                userEmail: currentUser.email,
                ...formData,
                lat: mapInstance.current ? mapInstance.current.getCenter().lat() : 21.1938,
                lng: mapInstance.current ? mapInstance.current.getCenter().lng() : 81.3509,
                timestamp: new Date().toISOString(),
                status: 'Pending',
                priority: 'Medium'
            };

            // Add to Firestore
            await addDoc(collection(db, "reports"), complaint);

            // Show Alert if needed (optimistic check against local state)
            checkForRepeatedIssues(complaint, complaints);

            // Reset and Close
            setFormData({ type: 'Water Supply', area: '', description: '' });
            setShowReportModal(false);
            alert("Complaint Submitted Successfully!");

        } catch (error) {
            console.error("Error submitting report:", error);
            alert("Failed to submit report. Please try again.");
        }
    };

    const checkForRepeatedIssues = (newC, allC) => {
        // Alert logic removed
    };

    const updateChart = (data) => {
        const ctx = document.getElementById('complaintsChart');
        if (!ctx) return;

        // Data processing for Top Issue and Hotspot
        const typeCounts = {};
        const areaCounts = {};

        data.forEach(c => {
            const type = c.type || 'Other';
            typeCounts[type] = (typeCounts[type] || 0) + 1;

            if (c.area) {
                const area = c.area.trim();
                areaCounts[area] = (areaCounts[area] || 0) + 1;
            }
        });

        // Calculate Top Issue
        let topIssue = '-';
        if (Object.keys(typeCounts).length > 0) {
            const maxTypeVal = Math.max(...Object.values(typeCounts));
            topIssue = Object.keys(typeCounts).find(key => typeCounts[key] === maxTypeVal);
        }

        // Calculate Hotspot
        let hotspotArea = '-';
        if (Object.keys(areaCounts).length > 0) {
            const maxAreaVal = Math.max(...Object.values(areaCounts));
            hotspotArea = Object.keys(areaCounts).find(key => areaCounts[key] === maxAreaVal);
        }

        setStats(prev => ({
            ...prev,
            totalContextReports: data.length,
            topIssue: topIssue,
            hotspotArea: hotspotArea
        }));

        // Dynamic Bar Chart Data
        const chartLabels = Object.keys(typeCounts);
        const chartData = Object.values(typeCounts);

        // Custom colors for specific known types, fallback for others
        const getBarColor = (type) => {
            if (type.includes('Water')) return 'rgba(255, 99, 132, 0.7)'; // Red-ish
            if (type.includes('Power')) return 'rgba(54, 162, 235, 0.7)'; // Blue
            if (type.includes('Drain')) return 'rgba(75, 192, 192, 0.7)'; // Teal
            return 'rgba(153, 102, 255, 0.7)'; // Purple default
        };

        const barColors = chartLabels.map(label => getBarColor(label));
        const borderColors = barColors.map(c => c.replace('0.7', '1'));

        if (chartInstance.current) {
            chartInstance.current.config.type = 'bar'; // Ensure type is bar
            chartInstance.current.data = {
                labels: chartLabels,
                datasets: [{
                    label: '# of Reports',
                    data: chartData,
                    backgroundColor: barColors,
                    borderColor: borderColors,
                    borderWidth: 1
                }]
            };
            chartInstance.current.update();
        } else {
            chartInstance.current = new Chart(ctx, {
                type: 'bar',
                data: {
                    labels: chartLabels,
                    datasets: [{
                        label: '# of Reports',
                        data: chartData,
                        backgroundColor: barColors,
                        borderColor: borderColors,
                        borderWidth: 1
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                        y: {
                            beginAtZero: true,
                            grid: { color: 'rgba(255,255,255,0.1)' },
                            ticks: { color: 'white', stepSize: 1 }
                        },
                        x: {
                            grid: { display: false },
                            ticks: { color: 'white' }
                        }
                    },
                    plugins: {
                        legend: { display: false }, // Hide legend for clean bar look like screenshot
                        tooltip: {
                            callbacks: {
                                label: (context) => ` ${context.parsed.y} Reports`
                            }
                        }
                    }
                }
            });
        }

    };



    const dismissCritical = () => {
        if (criticalPopup) {
            sessionStorage.setItem(`alert_seen_${criticalPopup.id}`, 'true');
            setCriticalPopup(null);
        }
    };

    return (
        <div className="user-dashboard-container">
            {/* ALERT BANNER */}
            {activeAlerts.length > 0 && (
                <div className="alert-ticker">
                    {activeAlerts.map(alert => (
                        <div key={alert.id} className={`alert-item priority-${alert.priority.toLowerCase()}`}>
                            <i className={`fas ${alert.type === 'Water' ? 'fa-faucet' : alert.type === 'Power' ? 'fa-bolt' : 'fa-bullhorn'}`}></i>
                            <span><strong>{alert.title}:</strong> {alert.message} ({alert.area})</span>
                        </div>
                    ))}
                </div>
            )}

            {/* CRITICAL POPUP */}
            {criticalPopup && (
                <div className="critical-alert-overlay">
                    <div className="critical-alert-box">
                        <div className="alert-icon-large">
                            <i className="fas fa-exclamation-triangle"></i>
                        </div>
                        <h2>CRITICAL ALERT</h2>
                        <h3>{criticalPopup.title}</h3>
                        <p>{criticalPopup.message}</p>
                        <div className="alert-meta">
                            <span><i className="fas fa-map-marker-alt"></i> {criticalPopup.area}</span>
                        </div>
                        <button onClick={dismissCritical}>I Understand</button>
                    </div>
                </div>
            )}

            {/* UI Overlay */}

            {/* Map Legend */}
            <MapLegend />

            {/* Side Panel for Issue Details */}
            <IssueDetailPanel
                issue={selectedIssue}
                onClose={() => setSelectedIssue(null)}
            />

            {/* My Issues Modal */}
            {showMyIssues && (
                <MyIssuesModal
                    issues={complaints.filter(c => c.userId === currentUser?.uid)}
                    onClose={() => setShowMyIssues(false)}
                />
            )}



            {/* Map */}
            <div id="map" ref={mapRef}></div>

            {/* UI Overlay */}
            <div className="ui-overlay">
                <header className="app-header glass-panel">
                    <div className="logo flex items-center gap-2">
                        <img src={logo} alt="CivicPulse Logo" className="w-8 h-8 rounded-full object-cover shadow-[0_0_10px_#2dd4bf]" />
                        <span className="text-sm font-semibold tracking-widest text-slate-300 uppercase">CivicPulse Bhilai</span>
                    </div>
                    <div style={{ display: 'flex', gap: '10px' }}>
                        {/* Emergency Toggle Removed - System Controlled Only */}
                        <button className="btn-secondary" onClick={() => setShowMyIssues(true)}>
                            <i className="fas fa-clipboard-list"></i> My Issues
                        </button>
                        <button id="toggle-dashboard" className="btn-secondary" onClick={() => setShowDashboardPanel(true)}>
                            <i className="fas fa-chart-pie"></i> Dashboard
                        </button>
                        <button id="logout-btn" className="btn-secondary flex items-center gap-2" onClick={async () => {
                            try {
                                await logout();
                                onNavigate('login');
                            } catch (e) {
                                console.error("Logout failed", e);
                            }
                        }}>
                            <LogOut className="w-4 h-4" /> Logout
                        </button>
                    </div>
                </header>

                <button id="report-btn" className="fab" onClick={() => setShowReportModal(true)}>
                    <i className="fas fa-plus"></i>
                    <span>Report Issue</span>
                </button>
            </div>

            {/* First-Time User Guidance Overlay */}
            {showOnboardingHint && (
                <div className="absolute bottom-28 right-8 z-50 animate-bounce cursor-pointer max-w-xs" onClick={() => setShowOnboardingHint(false)}>
                    <div className="bg-cyan-500 text-white p-3 rounded-lg shadow-lg relative border border-cyan-400">
                        <div className="absolute -bottom-2 right-6 w-4 h-4 bg-cyan-500 transform rotate-45 border-b border-r border-cyan-400"></div>
                        <div className="flex items-start gap-3">
                            <i className="fas fa-lightbulb text-yellow-300 text-lg mt-0.5"></i>
                            <div>
                                <h4 className="font-bold text-sm">New to CivicPulse?</h4>
                                <p className="text-xs opacity-90 leading-tight mt-1">
                                    Click <strong>+ Report Issue</strong> to contribute, or tap any <span className="text-red-200 font-bold">● marker</span> on the map to see AI insights!
                                </p>
                            </div>
                            <button className="text-white/70 hover:text-white" onClick={(e) => { e.stopPropagation(); setShowOnboardingHint(false); }}>
                                <i className="fas fa-times"></i>
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Report Modal */}
            {showReportModal && (
                <div id="report-modal" className="modal">
                    <div className="modal-content glass-card">
                        <div className="modal-header">
                            <h2>📍 Report Issue</h2>
                            <button className="close-modal" onClick={() => setShowReportModal(false)}><i className="fas fa-times"></i></button>
                        </div>
                        <form id="complaint-form" onSubmit={handleSubmit}>
                            <div className="form-group">
                                <label>Issue Type
                                    {aiBadgeVisible && <span className="ai-badge" id="ai-badge"><i className="fas fa-robot"></i> Auto-Detected</span>}
                                </label>
                                <div className="issue-options">
                                    <label className={`issue-card water ${formData.type === 'Water Supply' ? 'selected-card' : ''}`} onClick={() => setFormData({ ...formData, type: 'Water Supply' })}>
                                        <i className="fas fa-faucet"></i> Water
                                    </label>
                                    <label className={`issue-card power ${formData.type === 'Power Cut' ? 'selected-card' : ''}`} onClick={() => setFormData({ ...formData, type: 'Power Cut' })}>
                                        <i className="fas fa-bolt"></i> Power
                                    </label>
                                    <label className={`issue-card drain ${formData.type === 'Drain Overflow' ? 'selected-card' : ''}`} onClick={() => setFormData({ ...formData, type: 'Drain Overflow' })}>
                                        <i className="fas fa-water"></i> Drain
                                    </label>
                                </div>
                            </div>

                            <div className="form-group">
                                <label>Location (Auto-Detected)</label>
                                <div className="input-with-icon">
                                    <i className="fas fa-map-marker-alt"></i>
                                    <input type="text" id="area-input" placeholder="Detecting location..." required value={formData.area} onChange={(e) => setFormData({ ...formData, area: e.target.value })} />
                                    <button type="button" id="detect-loc-btn" onClick={detectLocation}><i className="fas fa-crosshairs"></i></button>
                                </div>
                            </div>

                            <div className="form-group">
                                <label>Description</label>
                                <textarea id="desc-input" rows="3" placeholder="Describe the issue..." value={formData.description} onChange={handleDescriptionChange}></textarea>
                            </div>

                            <button type="submit" className="btn-primary">Submit Report <i className="fas fa-paper-plane"></i></button>
                        </form>
                    </div>
                </div>
            )}

            {/* Dashboard Overlay */}
            {showDashboardPanel && (
                <div id="dashboard-overlay" className="dashboard-panel">
                    <div className="dashboard-content glass-card large">
                        <div className="dashboard-header">
                            <h2>📊 Citizen (User) Dashboard</h2>
                            <div style={{ display: 'flex', gap: '10px' }}>
                                <button id="close-dashboard" onClick={() => setShowDashboardPanel(false)}><i className="fas fa-times"></i></button>
                            </div>
                        </div>

                        <div className="stats-grid">
                            <div className="stat-card">
                                <h3>Total Reports</h3>
                                <p className="stat-number" id="total-reports">{stats.totalContextReports}</p>
                            </div>
                            <div className="stat-card">
                                <h3>Top Issue</h3>
                                <p className="stat-value" id="top-issue">{stats.topIssue}</p>
                            </div>
                            <div className="stat-card">
                                <h3>Hotspot</h3>
                                <p className="stat-value" id="hotspot-area">{stats.hotspotArea}</p>
                            </div>
                        </div>

                        <div className="charts-area">
                            <canvas id="complaintsChart"></canvas>
                        </div>

                        <div className="recent-list">
                            <h3>Recent Activity</h3>
                            <ul id="activity-feed">
                                {complaints.slice().reverse().slice(0, 10).map((c, i) => (
                                    <li key={i} style={{ padding: "10px", borderBottom: "1px solid rgba(255,255,255,0.1)" }}>
                                        <strong>{c.type}</strong> <span style={{ fontSize: '0.8em', color: '#aaa' }}>on {new Date(c.timestamp).toLocaleDateString()}</span><br />
                                        <span style={{ fontSize: '0.9rem' }}>{c.area}</span>
                                        <div style={{ fontSize: '0.75rem', opacity: 0.7, marginTop: '2px' }}>
                                            {new Date(c.timestamp).toLocaleTimeString()}
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </div>
                </div>
            )}

            {/* Font Awesome Helper for Icons used in the HTML */}
            <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css" />
        </div>
    );
};

export default UserDashboard;
