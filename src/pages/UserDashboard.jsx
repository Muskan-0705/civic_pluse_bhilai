import React, { useState, useEffect, useRef } from 'react';
import { Chart } from 'chart.js/auto';
import './UserDashboard.css';
import logo from '../assets/logo.jpg';
import { LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db } from '../firebase';
import { collection, addDoc, query, where, onSnapshot, serverTimestamp } from 'firebase/firestore';

const UserDashboard = ({ onNavigate }) => {
    // State
    const [mapLoaded, setMapLoaded] = useState(false);
    const [showReportModal, setShowReportModal] = useState(false);
    const [showDashboardPanel, setShowDashboardPanel] = useState(false);
    const [showAlertBanner, setShowAlertBanner] = useState(false);
    const [alertData, setAlertData] = useState({ title: '', message: '' });
    const [aiBadgeVisible, setAiBadgeVisible] = useState(false);
    const [stats, setStats] = useState({ totalContextReports: 0, topIssue: '-', hotspotArea: '-' });
    const [complaints, setComplaints] = useState([]);
    const [formData, setFormData] = useState({
        type: 'Water Supply', // default
        area: '',
        description: ''
    });

    const { currentUser, logout } = useAuth();

    // Refs
    const mapRef = useRef(null);
    const mapInstance = useRef(null);
    const chartInstance = useRef(null);
    const activityFeedRef = useRef(null);

    // Initial Data & Map Load
    useEffect(() => {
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
            const unsubscribe = onSnapshot(q, (snapshot) => {
                const loadedComplaints = snapshot.docs.map(doc => ({
                    id: doc.id,
                    ...doc.data()
                }));
                setComplaints(loadedComplaints);
                setStats(prev => ({ ...prev, totalContextReports: loadedComplaints.length }));
            }, (error) => {
                console.error("Error fetching reports:", error);
            });

            return () => unsubscribe();
        }

        return () => {
            if (chartInstance.current) {
                chartInstance.current.destroy();
            }
        };
    }, [currentUser]);

    // Update markers when map is loaded and complaints change
    useEffect(() => {
        if (mapLoaded && mapInstance.current && complaints.length > 0) {
            // Re-add markers (simplified)
            complaints.forEach(c => addMarker(c));
        }
        updateChart(complaints);
    }, [mapLoaded, complaints]);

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

        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                (position) => {
                    const pos = {
                        lat: position.coords.latitude,
                        lng: position.coords.longitude,
                    };
                    mapInstance.current.setCenter(pos);
                    mapInstance.current.setZoom(15);
                    new window.google.maps.Marker({
                        position: pos,
                        map: mapInstance.current,
                        title: "Your Location",
                        icon: {
                            path: window.google.maps.SymbolPath.CIRCLE,
                            scale: 10,
                            fillColor: "#4285F4",
                            fillOpacity: 1,
                            strokeColor: "white",
                            strokeWeight: 2,
                        },
                    });
                },
                () => console.warn("Geolocation failed")
            );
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

        const contentString = `
            <div style="color: black; padding: 5px;">
                <h4 style="margin-bottom: 5px;">${complaint.type}</h4>
                <p><strong>Area:</strong> ${complaint.area}</p>
                <p><strong>Status:</strong> ${complaint.status}</p>
                <p>${complaint.description}</p>
            </div>
        `;

        const infowindow = new window.google.maps.InfoWindow({
            content: contentString,
        });

        marker.addListener("click", () => {
            infowindow.open({
                anchor: marker,
                map: mapInstance.current,
                shouldFocus: false,
            });
        });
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
        let count = allC.filter(c => c.type === newC.type && c.area === newC.area).length;
        if (count >= 3) {
            setAlertData({
                title: `High Alert: ${newC.type}`,
                message: `Repeated issue detected in ${newC.area} (${count} reports recently).`
            });
            setShowAlertBanner(true);
            setTimeout(() => setShowAlertBanner(false), 8000);
        }
    };

    const updateChart = (data) => {
        const ctx = document.getElementById('complaintsChart');
        if (!ctx) return;

        // Data processing
        const typeCounts = { 'Water Supply': 0, 'Power Cut': 0, 'Drain Overflow': 0 };
        data.forEach(c => {
            if (typeCounts[c.type] !== undefined) typeCounts[c.type]++;
        });

        // Update stats top issue
        const maxVal = Math.max(...Object.values(typeCounts));
        const topIssue = Object.keys(typeCounts).find(key => typeCounts[key] === maxVal) || '-';
        setStats(prev => ({ ...prev, totalContextReports: data.length, topIssue: topIssue !== '-' ? topIssue : '-' }));

        if (chartInstance.current) {
            chartInstance.current.data.datasets[0].data = [typeCounts['Water Supply'], typeCounts['Power Cut'], typeCounts['Drain Overflow']];
            chartInstance.current.update();
        } else {
            chartInstance.current = new Chart(ctx, {
                type: 'bar',
                data: {
                    labels: ['Water Supply', 'Power Cut', 'Drain Overflow'],
                    datasets: [{
                        label: '# of Reports',
                        data: [typeCounts['Water Supply'], typeCounts['Power Cut'], typeCounts['Drain Overflow']],
                        backgroundColor: ['rgba(255, 99, 132, 0.7)', 'rgba(54, 162, 235, 0.7)', 'rgba(75, 192, 192, 0.7)'],
                        borderColor: ['rgba(255, 99, 132, 1)', 'rgba(54, 162, 235, 1)', 'rgba(75, 192, 192, 1)'],
                        borderWidth: 1
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                        y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.1)' }, ticks: { color: 'white' } },
                        x: { grid: { display: false }, ticks: { color: 'white' } }
                    },
                    plugins: { legend: { labels: { color: 'white' } } }
                }
            });
        }
    };

    const loadDemoData = async () => {
        if (!currentUser) {
            alert("Please login to load demo data.");
            return;
        }

        const demoComplaints = [
            { type: "Water Supply", area: "Supela", description: "No water since 2 days", offset: { lat: 0.001, lng: 0.001 } },
            { type: "Water Supply", area: "Supela", description: "Dirty water coming", offset: { lat: 0.0012, lng: 0.0008 } },
            { type: "Water Supply", area: "Supela", description: "Low pressure", offset: { lat: 0.0008, lng: 0.0012 } },
            { type: "Power Cut", area: "Nehru Nagar", description: "Transformer sparked", offset: { lat: -0.002, lng: -0.002 } },
            { type: "Drain Overflow", area: "Sector 6", description: "Smelling bad", offset: { lat: 0.003, lng: -0.001 } }
        ];

        const baseLat = 21.1938;
        const baseLng = 81.3509;

        try {
            const batchPromises = demoComplaints.map(c => {
                const complaint = {
                    userId: currentUser.uid,
                    userEmail: currentUser.email,
                    type: c.type,
                    area: c.area,
                    description: c.description,
                    lat: baseLat + c.offset.lat,
                    lng: baseLng + c.offset.lng,
                    timestamp: new Date().toISOString(),
                    status: 'Pending',
                    priority: 'Medium'
                };
                return addDoc(collection(db, "reports"), complaint);
            });

            await Promise.all(batchPromises);
            alert("Demo data loaded to Firestore!");
        } catch (error) {
            console.error("Error loading demo data", error);
            alert("Failed to load demo data.");
        }
    };

    return (
        <div className="user-dashboard-container">
            {/* Alert Banner */}
            {showAlertBanner && (
                <div id="alert-banner" className="alert-banner">
                    <i className="fas fa-exclamation-triangle"></i>
                    <div className="alert-content">
                        <h4 id="alert-title">{alertData.title}</h4>
                        <span id="alert-message">{alertData.message}</span>
                    </div>
                    <button id="close-alert" onClick={() => setShowAlertBanner(false)}><i className="fas fa-times"></i></button>
                </div>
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
                            <h2>📊 Admin Dashboard</h2>
                            <div style={{ display: 'flex', gap: '10px' }}>
                                <button id="load-demo-btn" className="btn-secondary" style={{ fontSize: '0.8rem' }} onClick={loadDemoData}>Load Demo Data</button>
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
                                        <strong>{c.type}</strong> in {c.area} <br />
                                        <span style={{ fontSize: '0.8rem', opacity: 0.7 }}>{new Date(c.timestamp).toLocaleTimeString()}</span>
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
