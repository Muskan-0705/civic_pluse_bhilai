import React, { useState, useEffect, useRef } from 'react';
import { Chart } from 'chart.js/auto';
import './UserDashboard.css';
import logo from '../assets/logo.jpg';
import { LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db } from '../firebase';
import { collection, addDoc, query, where, onSnapshot, serverTimestamp, orderBy } from 'firebase/firestore';
import { useUserLocation } from '../hooks/useUserLocation';
import useSpeechToText from '../hooks/useSpeechToText';
import MapLegend from '../components/dashboard/MapLegend';
import IssueDetailPanel from '../components/dashboard/IssueDetailPanel';
import MyIssuesModal from '../components/dashboard/MyIssuesModal';
import AreaSnapshotCard from '../components/dashboard/AreaSnapshotCard';


const UserDashboard = ({ onNavigate }) => {
    // State
    const [mapLoaded, setMapLoaded] = useState(false);
    const [showReportModal, setShowReportModal] = useState(false);
    const [showDashboardPanel, setShowDashboardPanel] = useState(false);
    const [aiBadgeVisible, setAiBadgeVisible] = useState(false);
    const [stats, setStats] = useState({ totalContextReports: 0, topIssue: '-', hotspotArea: '-' });
    const [notifications, setNotifications] = useState([]);
    const [showNotifications, setShowNotifications] = useState(false);
    const [highPriorityAlert, setHighPriorityAlert] = useState(null);
    const [complaints, setComplaints] = useState([]);
    const [userReports, setUserReports] = useState([]); // Personal reports history
    const [formData, setFormData] = useState({
        type: 'Water Supply', // default
        area: '',
        description: ''
    });

    // Voice Input Hook for Description
    const {
        isListening: isDescListening,
        transcript: descTranscript,
        startListening: startDescListening,
        stopListening: stopDescListening,
        isSupported: voiceSupported
    } = useSpeechToText();

    // Voice Input Hook for Address
    const {
        isListening: isAddrListening,
        transcript: addrTranscript,
        startListening: startAddrListening,
        stopListening: stopAddrListening
    } = useSpeechToText();

    // Effect to append description transcript
    useEffect(() => {
        if (descTranscript) {
            setFormData(prev => ({
                ...prev,
                description: prev.description ? `${prev.description} ${descTranscript}` : descTranscript
            }));
        }
    }, [descTranscript]);

    // Effect to set address transcript
    useEffect(() => {
        if (addrTranscript) {
            setFormData(prev => ({
                ...prev,
                area: prev.area ? `${prev.area} ${addrTranscript}` : addrTranscript
            }));
        }
    }, [addrTranscript]);


    // Alert System
    const [activeAlerts, setActiveAlerts] = useState([]);
    const [criticalPopup, setCriticalPopup] = useState(null);

    // New State for Dashboard Upgrade
    const [selectedIssue, setSelectedIssue] = useState(null);
    const [showMyIssues, setShowMyIssues] = useState(false);
    const [currentAreaName, setCurrentAreaName] = useState('Sector 6, Bhilai');
    const [currentWard, setCurrentWard] = useState('');
    const [showOnboardingHint, setShowOnboardingHint] = useState(true);

    // Area Snapshot State
    const [snapshotExpanded, setSnapshotExpanded] = useState(true);
    const [areaStats, setAreaStats] = useState({
        issueCount: 0,
        highSeverityCount: 0,
        healthScore: 85,
        prevHealthScore: 85 // Track previous score for trend
    });

    // Location Hook
    const { location: userCoords, areaData, loading: locationLoading } = useUserLocation();

    // Effect to update area based on detection
    useEffect(() => {
        if (areaData && areaData.name) {
            setCurrentAreaName(areaData.name);
            if (areaData.ward) setCurrentWard(areaData.ward);
        }
    }, [areaData]);

    // --- NOTIFICATION LISTENER ---
    useEffect(() => {
        // Fetch all announcements and filter client-side to match AdminDashboard behavior & avoid index issues
        const q = query(collection(db, "announcements"), orderBy("createdAt", "desc"));
        const unsubscribe = onSnapshot(q, (snapshot) => {
            const now = new Date();

            // Standardize User Area for matching (Normalize against Admin default Areas)
            // If user behaves as "Sector 6, Bhilai", we want to match "Sector 6"
            // If Admin targets "Sector 6", we want to match user at "Sector 6" or "Sector 6, Bhilai"
            let normalizedUserArea = (currentAreaName || '').toLowerCase().trim();

            const relevantDocs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))
                .filter(ann => {
                    // Active Check (Explicitly filter out false, allow undefined if legacy)
                    if (ann.isActive === false) return false;

                    // Expiration Check
                    if (ann.expiresAt && new Date(ann.expiresAt) < now) return false;

                    // GLOBAL BROADCAST: All users receive all announcements
                    return true;
                });

            // Local Sort by Priority (High first) - stable sort
            relevantDocs.sort((a, b) => {
                const pMap = { 'High': 3, 'Normal': 2, 'Low': 1 };
                if (pMap[b.priority] !== pMap[a.priority]) return pMap[b.priority] - pMap[a.priority];
                return 0; // Maintain createdAt order from query
            });

            setNotifications(relevantDocs);

            // Check for High Priority Banner (only show if not dismissed this session)
            const highPri = relevantDocs.find(n => n.priority === 'High');
            // Only set if different to avoid loop, and check dismissal if you add that later
            if (highPri?.id !== highPriorityAlert?.id) {
                setHighPriorityAlert(highPri || null);
            }

        }, (err) => console.error("Notification Error:", err));

        return () => unsubscribe();
    }, [currentAreaName]);

    // Compute Area Stats when complaints or area changes
    useEffect(() => {
        if (!currentAreaName) return;

        // Mock logic: Filter complaints roughly by area string matching
        // In a real app, filtering logic would be more robust
        const areaComplaints = complaints.filter(c =>
            c.area && c.area.toLowerCase().includes(currentAreaName.toLowerCase())
        );

        const issueCount = areaComplaints.length;
        const highSeverityCount = areaComplaints.filter(c => c.priority === 'Critical' || c.priority === 'High').length;

        // Simple algorithm for health score
        // Base 100, subtract 5 for each issue, 10 for high risk. Floor 0.
        let newScore = 100 - (issueCount * 5) - (highSeverityCount * 10);
        if (newScore < 0) newScore = 0;

        setAreaStats(prev => {
            // Only update if score changed to avoid unnecessary re-renders,
            // but we need to update counts anyway so we always set state.
            // We capture the OLD score as 'prevHealthScore' for the trend indicator.
            return {
                issueCount,
                highSeverityCount,
                healthScore: newScore,
                prevHealthScore: prev.healthScore
            };
        });

    }, [complaints, currentAreaName]);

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
        let userReportsUnsubscribe = null;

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
        // Load Firestore Data (Real-time listener)
        if (currentUser) {
            // 1. PUBLIC MAP DATA: Load ALL active reports for map & heatmap
            const q = query(collection(db, "reports"));

            unsubscribeReports = onSnapshot(q, (snapshot) => {
                const loadedComplaints = snapshot.docs
                    .map(doc => ({ id: doc.id, ...doc.data() }))
                    .filter(c => c.status !== 'Resolved'); // FILTER OUT RESOLVED REPORTS GLOBALLY

                // --- AI PRIORITY LOGIC START ---
                // 1. Group by Area + Issue Type
                const areaCounts = {};
                loadedComplaints.forEach(c => {
                    const key = `${c.area}-${c.type}`;
                    areaCounts[key] = (areaCounts[key] || 0) + 1;
                });

                // Find Max Count for "Critical" relative scoring
                const maxCount = Math.max(...Object.values(areaCounts), 0);

                // 2. Assign Priority
                const enrichedComplaints = loadedComplaints.map(c => {
                    const count = areaCounts[`${c.area}-${c.type}`] || 0;
                    let priority = 'Low';
                    let score = count; // Simple score = frequency

                    if (count === maxCount && count > 1) priority = 'Critical';
                    else if (count >= 4) priority = 'High';
                    else if (count >= 2) priority = 'Medium';

                    return { ...c, priority, aiScore: score };
                });
                // --- AI PRIORITY LOGIC END ---

                setComplaints(enrichedComplaints);
                setStats(prev => ({ ...prev, totalContextReports: enrichedComplaints.length }));
            }, (error) => {
                console.error("Error fetching reports:", error);
            });

            // 2. PERSONAL DASHBOARD DATA: Load MY reports (Active + Resolved)
            const myQ = query(
                collection(db, "reports"),
                where("userId", "==", currentUser.uid)
                // orderBy("timestamp", "desc") // requires index, perform client sort for now
            );

            userReportsUnsubscribe = onSnapshot(myQ, (snapshot) => {
                const myReports = snapshot.docs
                    .map(doc => ({ id: doc.id, ...doc.data() }))
                    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)); // Client-side sort

                setUserReports(myReports);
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
            if (unsubscribeReports) unsubscribeReports();
            if (userReportsUnsubscribe) userReportsUnsubscribe();
            if (alertsUnsubscribe) alertsUnsubscribe();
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

        // Visual Priority Indicators
        let iconUrl = "http://maps.google.com/mapfiles/ms/icons/green-dot.png"; // Low (Default)

        if (complaint.priority === 'Critical') iconUrl = "http://maps.google.com/mapfiles/ms/icons/red-dot.png";
        else if (complaint.priority === 'High') iconUrl = "http://maps.google.com/mapfiles/ms/icons/orange-dot.png";
        else if (complaint.priority === 'Medium') iconUrl = "http://maps.google.com/mapfiles/ms/icons/yellow-dot.png";

        const marker = new window.google.maps.Marker({
            position: { lat: complaint.lat, lng: complaint.lng },
            map: mapInstance.current,
            title: `${complaint.type} (${complaint.priority || 'Low'})`,
            icon: iconUrl,
            animation: complaint.priority === 'Critical' ? window.google.maps.Animation.BOUNCE : window.google.maps.Animation.DROP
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

    // Removed detectLocation - now using manual input only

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

            // Refresh analytics if needed (implicit via snapshot listener)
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

            {/* Area Snapshot Card - RESTORED & UPGRADED */}
            <AreaSnapshotCard
                area={currentAreaName}
                subtext={currentWard}
                issueCount={areaStats.issueCount}
                highSeverityCount={areaStats.highSeverityCount}
                healthScore={areaStats.healthScore}
                prevHealthScore={areaStats.prevHealthScore}
                expanded={snapshotExpanded}
                onToggle={() => setSnapshotExpanded(!snapshotExpanded)}
                isLiveLocation={!!userCoords}
            />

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



            {/* HIGH PRIORITY BANNER */}
            {highPriorityAlert && (
                <div className="bg-red-600 text-white px-6 py-3 shadow-lg flex items-center justify-between animate-pulse-slow z-40 relative">
                    <div className="flex items-center gap-3">
                        <i className="fas fa-bullhorn text-xl animate-bounce"></i>
                        <div>
                            <span className="font-bold uppercase tracking-wider text-xs bg-black/20 px-2 py-0.5 rounded mr-2">Civil Alert</span>
                            <span className="font-semibold">{highPriorityAlert.title}: {highPriorityAlert.message}</span>
                        </div>
                    </div>
                    <button onClick={() => setHighPriorityAlert(null)} className="text-white/80 hover:text-white"><i className="fas fa-times"></i></button>
                </div>
            )}
            {/* UI Overlay */}
            <div className="ui-overlay">
                <header className="app-header glass-panel">
                    <div className="logo flex items-center gap-2">
                        <img src={logo} alt="CivicPulse Logo" className="w-8 h-8 rounded-full object-cover shadow-[0_0_10px_#2dd4bf]" />
                        <span className="text-sm font-semibold tracking-widest text-slate-300 uppercase">CivicPulse Bhilai</span>
                    </div>

                    {/* Notification Bell (Integrated) */}
                    <div className="relative mr-4">
                        <button
                            className="text-slate-300 hover:text-white transition-colors relative"
                            onClick={() => setShowNotifications(!showNotifications)}
                        >
                            <i className="fas fa-bell text-xl"></i>
                            {notifications.length > 0 && (
                                <span className="absolute -top-1 -right-1 flex h-4 w-4">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                                    <span className="relative inline-flex rounded-full h-4 w-4 bg-red-500 text-[10px] items-center justify-center text-white font-bold">{notifications.length}</span>
                                </span>
                            )}
                        </button>

                        {/* Notification Panel */}
                        {showNotifications && (
                            <div className="absolute left-0 top-10 w-80 bg-slate-900/95 backdrop-blur-xl border border-slate-700 rounded-xl shadow-2xl overflow-hidden z-50 animate-fade-in-up">
                                <div className="p-3 border-b border-slate-800 bg-slate-800/50 flex justify-between items-center">
                                    <h4 className="font-semibold text-sm text-white">Notifications</h4>
                                    <span className="text-xs text-slate-400">{notifications.length} Active</span>
                                </div>
                                <div className="max-h-80 overflow-y-auto">
                                    {notifications.length === 0 ? (
                                        <div className="p-6 text-center text-slate-500 text-sm">No new announcements</div>
                                    ) : (
                                        notifications.map(note => (
                                            <div key={note.id} className={`p-3 border-b border-slate-800 hover:bg-slate-800/50 transition-colors ${note.priority === 'High' ? 'bg-red-500/10' : ''}`}>
                                                <div className="flex justify-between items-start mb-1">
                                                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${note.priority === 'High' ? 'bg-red-500/20 text-red-400' : 'bg-cyan-500/20 text-cyan-400'
                                                        }`}>{note.type}</span>
                                                    <span className="text-[10px] text-slate-400 ml-auto border border-slate-700 px-1 rounded bg-slate-800">{note.area}</span>
                                                </div>
                                                <h5 className="text-sm font-bold text-slate-200 mb-1">{note.title}</h5>
                                                <p className="text-xs text-slate-400 leading-relaxed mb-2">{note.message}</p>
                                                <div className="text-[10px] text-slate-600 flex justify-end">
                                                    {new Date(note.expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        )}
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

                            {/* MANUAL ADDRESS INPUT with VOICE SUPPORT */}
                            <div className="form-group">
                                <label className="flex justify-between items-center">
                                    Address / Landmark of Issue
                                    {voiceSupported && (
                                        <button
                                            type="button"
                                            onClick={isAddrListening ? stopAddrListening : startAddrListening}
                                            className={`text-xs px-2 py-1 rounded flex items-center gap-1 ${isAddrListening ? 'bg-red-500/20 text-red-400 animate-pulse' : 'bg-white/10 text-gray-400 hover:text-cyan-400'}`}
                                            title="Speak address"
                                        >
                                            <i className={`fas ${isAddrListening ? 'fa-stop' : 'fa-microphone'}`}></i>
                                            {isAddrListening ? 'Listening...' : 'Voice Input'}
                                        </button>
                                    )}
                                </label>
                                <input
                                    type="text"
                                    id="area-input"
                                    placeholder="e.g. Near Supela Market, Bhilai"
                                    required
                                    value={formData.area}
                                    onChange={(e) => setFormData({ ...formData, area: e.target.value })}
                                />
                            </div>

                            <div className="form-group">
                                <label className="flex justify-between items-center">
                                    Description
                                    {voiceSupported && (
                                        <button
                                            type="button"
                                            onClick={isDescListening ? stopDescListening : startDescListening}
                                            className={`text-xs px-2 py-1 rounded flex items-center gap-1 ${isDescListening ? 'bg-red-500/20 text-red-400 animate-pulse' : 'bg-white/10 text-gray-400 hover:text-cyan-400'}`}
                                            title="Speak to describe"
                                        >
                                            <i className={`fas ${isDescListening ? 'fa-stop' : 'fa-microphone'}`}></i>
                                            {isDescListening ? 'Listening...' : 'Voice Input'}
                                        </button>
                                    )}
                                </label>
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

                        {/* PERSONALIZED STATS GRID */}
                        <div className="stats-grid">
                            <div className="stat-card">
                                <h3>Total Reports</h3>
                                <p className="stat-number" id="total-reports">{userReports.length}</p>
                            </div>
                            <div className="stat-card status-card">
                                <h3>Pending</h3>
                                <p className="stat-number text-yellow-400">
                                    {userReports.filter(r => r.status === 'Pending').length}
                                </p>
                            </div>
                            <div className="stat-card status-card">
                                <h3>In Progress</h3>
                                <p className="stat-number text-blue-400">
                                    {userReports.filter(r => r.status === 'In Progress').length}
                                </p>
                            </div>
                            <div className="stat-card status-card">
                                <h3>Resolved</h3>
                                <p className="stat-number text-green-400">
                                    {userReports.filter(r => r.status === 'Resolved').length}
                                </p>
                            </div>
                        </div>

                        {/* PERSONALIZED ACTIVITY FEED */}
                        <div className="recent-list mt-4">
                            <h3><i className="fas fa-history"></i> My Recent Activity</h3>
                            {userReports.length === 0 ? (
                                <p className="text-gray-400 text-sm mt-2 text-center">No reports yet. Start by clicking "Report Issue".</p>
                            ) : (
                                <ul id="activity-feed">
                                    {userReports.map((report) => (
                                        <li key={report.id} style={{ padding: "12px", borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                                            <div className="flex justify-between items-start">
                                                <div>
                                                    <span className={`inline-block w-2 h-2 rounded-full mr-2 ${report.status === 'Resolved' ? 'bg-green-500' : report.status === 'In Progress' ? 'bg-blue-500' : 'bg-yellow-500'}`}></span>
                                                    <strong>{report.type}</strong>
                                                    <span className="text-xs text-gray-400 ml-2">
                                                        {new Date(report.timestamp).toLocaleDateString()}
                                                    </span>
                                                </div>
                                                <span className={`text-xs px-2 py-1 rounded-full ${report.status === 'Resolved' ? 'bg-green-500/20 text-green-400' :
                                                    report.status === 'In Progress' ? 'bg-blue-500/20 text-blue-400' :
                                                        'bg-yellow-500/20 text-yellow-400'
                                                    }`}>
                                                    {report.status}
                                                </span>
                                            </div>
                                            <div className="mt-1 text-sm text-gray-300">
                                                {report.area}
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            )}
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
