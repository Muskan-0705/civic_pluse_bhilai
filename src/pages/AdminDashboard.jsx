import React, { useState, useEffect, useRef } from 'react';
import './AdminDashboard.css';
import Chart from 'chart.js/auto';
import logo from '../assets/logo.jpg';
import { db } from '../firebase';
import { collection, query, onSnapshot, updateDoc, doc, addDoc, serverTimestamp, orderBy, deleteDoc } from 'firebase/firestore';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import useSpeechToText from '../hooks/useSpeechToText';
import { useAuth } from '../context/AuthContext';

import { useAdminSettings } from '../hooks/useAdminSettings';
import FilterModal from '../components/dashboard/FilterModal';
import ShareModal from '../components/dashboard/ShareModal';
import autoTable from 'jspdf-autotable';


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
    const [selectedIssue, setSelectedIssue] = useState(null); // For Map Interaction
    const [searchTerm, setSearchTerm] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');

    const { currentUser, logout } = useAuth();
    const { settings, saveSettings, loading: settingsLoading } = useAdminSettings();
    const [localSettings, setLocalSettings] = useState({ itemsPerPage: 10, emailAlerts: true, repeatedAlerts: true });

    // Filter & Share State
    const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
    const [isShareModalOpen, setIsShareModalOpen] = useState(false);
    const [filterState, setFilterState] = useState({
        type: 'All',
        status: 'All',
        priority: 'All',
        area: 'All',
        dateRange: { start: '', end: '' }
    });

    // New State for Reports Today View
    const [showTodaysReports, setShowTodaysReports] = useState(false);

    // Sync local settings with remote when loaded
    useEffect(() => {
        if (!settingsLoading && settings) {
            setLocalSettings(settings);
        }
    }, [settings, settingsLoading]);

    // Calculate Display Name and Initials
    const displayName = currentUser?.displayName || currentUser?.email?.split('@')[0] || 'Admin User';
    const initials = displayName
        .split(' ')
        .map(n => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2);

    // Debounce Search
    useEffect(() => {
        const timer = setTimeout(() => setDebouncedSearch(searchTerm), 300);
        return () => clearTimeout(timer);
    }, [searchTerm]);

    // Global Search Filter
    // Global Search & Advanced Filter Logic
    const filteredIssues = React.useMemo(() => {
        return issues.filter(issue => {
            // 1. Text Search
            if (debouncedSearch) {
                const lowerTerm = debouncedSearch.toLowerCase().trim();
                const matchesSearch = issue.id.toLowerCase().includes(lowerTerm) ||
                    (issue.area && issue.area.toLowerCase().includes(lowerTerm));
                if (!matchesSearch) return false;
            }

            // 2. Type Filter
            if (filterState.type !== 'All' && issue.type !== filterState.type) return false;

            // 3. Status Filter
            if (filterState.status !== 'All' && issue.status !== filterState.status) return false;

            // 4. Priority Filter
            if (filterState.priority !== 'All' && issue.priority !== filterState.priority) return false;

            // 5. Area Filter
            if (filterState.area !== 'All' && issue.area !== filterState.area) return false;

            // 6. Date Range Filter
            if (filterState.dateRange.start && filterState.dateRange.end) {
                const issueDate = new Date(issue.rawTimestamp || issue.date);
                const start = new Date(filterState.dateRange.start);
                const end = new Date(filterState.dateRange.end);
                end.setHours(23, 59, 59, 999);
                if (issueDate < start || issueDate > end) return false;
            }

            return true;
        });
    }, [issues, debouncedSearch, filterState]);

    // Voice Input Hook
    const { isListening, transcript, startListening, stopListening, isSupported } = useSpeechToText();

    // Effect for Voice Transcript
    useEffect(() => {
        if (transcript) {
            setNewAlert(prev => ({
                ...prev,
                message: prev.message ? `${prev.message} ${transcript}` : transcript
            }));
        }
    }, [transcript]);

    // Dynamic Areas Logic
    const uniqueAreas = React.useMemo(() => {
        const reportAreas = [...new Set(issues.map(i => i.area).filter(Boolean))];
        const defaultAreas = [
            'Sector 1', 'Sector 2', 'Sector 3', 'Sector 4', 'Sector 5',
            'Sector 6', 'Sector 7', 'Sector 8', 'Sector 9', 'Sector 10',
            'Civic Centre', 'Nehru Nagar', 'Supela', 'Risali', 'Smriti Nagar', 'Vaishali Nagar'
        ];
        // Merge and Deduplicate
        return ['All Areas', ...new Set([...reportAreas, ...defaultAreas])].sort();
    }, [issues]);

    // Reports State
    const [dateRange, setDateRange] = useState({ start: '', end: '' });
    const [showDatePicker, setShowDatePicker] = useState(false);
    const [filteredReportData, setFilteredReportData] = useState([]);

    // Alerts State
    const [alerts, setAlerts] = useState([]);
    const [newAlert, setNewAlert] = useState({
        title: '',
        message: '',
        type: 'General',
        priority: 'Normal',
        area: 'All',
        durationHours: 24
    });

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

            // --- AI PRIORITY LOGIC ---
            const areaCounts = {};
            allIssues.forEach(c => {
                if (c.status !== 'Resolved') {
                    const key = `${c.area}-${c.type}`;
                    areaCounts[key] = (areaCounts[key] || 0) + 1;
                }
            });
            const maxCount = Math.max(...Object.values(areaCounts), 0);

            const enrichedIssues = allIssues.map(c => {
                // Default priority if not exists
                if (c.status === 'Resolved') return { ...c, priority: c.priority || 'Low' };

                const count = areaCounts[`${c.area}-${c.type}`] || 0;
                let priority = 'Low';
                if (count === maxCount && count > 1) priority = 'Critical';
                else if (count >= 4) priority = 'High';
                else if (count >= 2) priority = 'Medium';

                return { ...c, priority };
            });

            setIssues(enrichedIssues);

            // Calculate trends and stats (Real-time Week-over-Week)
            const now = new Date();
            const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
            const twoWeeksAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);

            // Helper to get count by status
            const getCount = (list, status) => status ? list.filter(i => i.status === status).length : list.length;

            // Helper to calculate percentage trend
            const calcTrend = (curr, prev) => {
                if (prev === 0) return curr > 0 ? 100 : 0;
                return Math.round(((curr - prev) / prev) * 100);
            };

            // Filter data into periods
            const currentWeekIssues = enrichedIssues.filter(i => {
                // Ensure date parsing works for both Timestamp objects and strings
                const d = i.rawTimestamp && i.rawTimestamp.toDate ? i.rawTimestamp.toDate() : new Date(i.rawTimestamp);
                return d >= oneWeekAgo && d <= now;
            });

            const prevWeekIssues = enrichedIssues.filter(i => {
                const d = i.rawTimestamp && i.rawTimestamp.toDate ? i.rawTimestamp.toDate() : new Date(i.rawTimestamp);
                return d >= twoWeeksAgo && d < oneWeekAgo;
            });

            // Calculate Stats
            setStats({
                total: enrichedIssues.length,
                totalTrend: calcTrend(currentWeekIssues.length, prevWeekIssues.length),

                pending: getCount(enrichedIssues, 'Pending'),
                pendingTrend: calcTrend(getCount(currentWeekIssues, 'Pending'), getCount(prevWeekIssues, 'Pending')),

                inProgress: getCount(enrichedIssues, 'In Progress'),
                inProgressTrend: calcTrend(getCount(currentWeekIssues, 'In Progress'), getCount(prevWeekIssues, 'In Progress')),

                resolved: getCount(enrichedIssues, 'Resolved'),
                resolvedTrend: calcTrend(getCount(currentWeekIssues, 'Resolved'), getCount(prevWeekIssues, 'Resolved')),

                reportsToday: enrichedIssues.filter(i => {
                    const d = i.rawTimestamp && i.rawTimestamp.toDate ? i.rawTimestamp.toDate() : new Date(i.rawTimestamp);
                    return d.toDateString() === now.toDateString();
                }).length
            });

            // Notifications logic could be here
        }, (error) => {
            console.error("Error fetching admin data:", error);
        });

        return () => unsubscribe();
    }, []);

    // Fetch Announcements
    useEffect(() => {
        const q = query(collection(db, "announcements"), orderBy("createdAt", "desc"));
        const unsubscribe = onSnapshot(q, (snapshot) => {
            const loadedAlerts = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
            // Filter out expired (optional for admin admin view, but good for cleanup)
            // For now, show all to admin so they can manage history
            setAlerts(loadedAlerts);
        }, (error) => {
            console.error("Error fetching announcements:", error);
        });
        return () => unsubscribe();
    }, []);

    const handleCreateAlert = async (e) => {
        e.preventDefault();
        try {
            const endTime = new Date();
            endTime.setHours(endTime.getHours() + parseInt(newAlert.durationHours || 24));

            await addDoc(collection(db, "announcements"), {
                ...newAlert,
                createdAt: serverTimestamp(),
                expiresAt: endTime.toISOString(),
                createdBy: 'Admin',
                isActive: true
            });

            setNewAlert({
                title: '',
                message: '',
                type: 'General',
                priority: 'Normal',
                area: 'All Areas',
                durationHours: 24
            });
            alert("Announcement Published Successfully!");
        } catch (error) {
            console.error("Error creating announcement:", error);
            alert("Failed to publish announcement.");
        }
    };

    const handleDeleteAlert = async (id) => {
        if (window.confirm("Are you sure you want to delete this announcement?")) {
            try {
                await deleteDoc(doc(db, "announcements", id));
            } catch (error) {
                console.error("Error deleting announcement:", error);
            }
        }
    };

    // Initialize Charts
    useEffect(() => {
        if (activeSection === 'overview' && trendChartRef.current && distributionChartRef.current && issues.length > 0) {
            // Destroy existing charts if they exist
            if (trendChartInstance.current) trendChartInstance.current.destroy();
            if (distributionChartInstance.current) distributionChartInstance.current.destroy();

            // Process Data for Trend Chart (Last 7 Days)
            const last7Days = [...Array(7)].map((_, i) => {
                const d = new Date();
                d.setDate(d.getDate() - (6 - i));
                return d.toLocaleDateString('en-US', { weekday: 'short' });
            });

            const dayCounts = {
                'Water Supply': [0, 0, 0, 0, 0, 0, 0],
                'Power Cut': [0, 0, 0, 0, 0, 0, 0],
                'Drain Overflow': [0, 0, 0, 0, 0, 0, 0]
            };

            issues.forEach(issue => {
                const issueDate = new Date(issue.rawTimestamp);
                const today = new Date();
                const diffTime = Math.abs(today - issueDate);
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

                if (diffDays <= 7) {
                    // Find index (0-6)
                    // Simplified: just match day name or mock for now? 
                    // Better: map to last7Days array index
                    const dayName = issueDate.toLocaleDateString('en-US', { weekday: 'short' });
                    const index = last7Days.indexOf(dayName);
                    if (index !== -1 && dayCounts[issue.type]) {
                        dayCounts[issue.type][index]++;
                    }
                }
            });

            // Trend Chart
            trendChartInstance.current = new Chart(trendChartRef.current, {
                type: 'line',
                data: {
                    labels: last7Days,
                    datasets: [
                        {
                            label: 'Water',
                            data: dayCounts['Water Supply'],
                            borderColor: '#0ea5e9',
                            backgroundColor: 'rgba(14, 165, 233, 0.1)',
                            tension: 0.4
                        },
                        {
                            label: 'Power',
                            data: dayCounts['Power Cut'],
                            borderColor: '#f59e0b',
                            backgroundColor: 'rgba(245, 158, 11, 0.1)',
                            tension: 0.4
                        },
                        {
                            label: 'Drain',
                            data: dayCounts['Drain Overflow'],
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

            // Calculate Monthly Data
            const monthCounts = new Array(12).fill(0);
            issues.forEach(issue => {
                const d = new Date(issue.rawTimestamp);
                monthCounts[d.getMonth()]++;
            });
            // Slice to current Month or just show first 6? 
            // Dashboard shows Jan-Jun labels hardcoded, let's fix labels too
            const monthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

            // Monthly Chart
            monthlyChartInstance.current = new Chart(monthlyChartRef.current, {
                type: 'bar',
                data: {
                    labels: monthLabels,
                    datasets: [{
                        label: 'Issues Reported',
                        data: monthCounts,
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

            // Resolution Chart -> REPLACED with "Status Reports by Date" (since we have status and date)
            // Group by Date + Status? Or just Status Split?
            // Let's do Monthly Status Distribution (Pending vs Resolved)
            const resolvedCounts = new Array(12).fill(0);
            const pendingCounts = new Array(12).fill(0);

            issues.forEach(issue => {
                const d = new Date(issue.rawTimestamp);
                if (issue.status === 'Resolved') resolvedCounts[d.getMonth()]++;
                else pendingCounts[d.getMonth()]++;
            });

            resolutionChartInstance.current = new Chart(resolutionChartRef.current, {
                type: 'line',
                data: {
                    labels: monthLabels,
                    datasets: [
                        {
                            label: 'Resolved Issues',
                            data: resolvedCounts,
                            borderColor: '#22c55e',
                            backgroundColor: 'rgba(34, 197, 94, 0.1)',
                            tension: 0.4,
                            fill: true
                        },
                        {
                            label: 'Pending/Active',
                            data: pendingCounts,
                            borderColor: '#ef4444',
                            backgroundColor: 'rgba(239, 68, 68, 0.1)',
                            tension: 0.4,
                            fill: true
                        }
                    ]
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
    }, [activeSection, issues]);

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
                    { featureType: "administrative.locality", elementType: "labels.text.fill", stylers: [{ color: "#d59563" }] }
                ]
            });

            // Add markers (Filter out Resolved issues for the map)
            const activeIssues = filteredIssues.filter(i => i.status !== 'Resolved');

            activeIssues.forEach(issue => {
                if (issue.lat && issue.lng) {
                    const marker = new window.google.maps.Marker({
                        position: { lat: issue.lat, lng: issue.lng },
                        map: map,
                        title: `${issue.type} - ${issue.area}`, // Better tooltip
                        icon: {
                            path: window.google.maps.SymbolPath.CIRCLE,
                            scale: issue.priority === 'Critical' ? 8 : 6, // Larger for critical
                            fillColor: issue.priority === 'Critical' ? '#dc2626' :
                                issue.priority === 'High' ? '#ea580c' :
                                    issue.priority === 'Medium' ? '#ca8a04' : '#16a34a', // Priority Colors
                            fillOpacity: 0.9,
                            strokeColor: '#ffffff',
                            strokeWeight: 2
                        },
                        animation: issue.priority === 'Critical' ? window.google.maps.Animation.BOUNCE : null
                    });

                    // Add Click Listener
                    marker.addListener("click", () => {
                        setSelectedIssue(issue);
                    });
                }
            });
        }
    }, [activeSection, issues]);

    const handleLogout = async () => {
        try {
            await logout(); // Real Firebase Logout
            sessionStorage.removeItem('isLoggedIn'); // Keep for legacy if needed
            sessionStorage.removeItem('userRole');
            onNavigate('login');
        } catch (error) {
            console.error("Logout failed", error);
        }
    };

    // Helper to get Issues for tables
    const getFilteredIssues = () => {
        if (activeSection === 'water') return filteredIssues.filter(i => i.type === 'Water Supply');
        if (activeSection === 'power') return filteredIssues.filter(i => i.type === 'Power Cut');
        if (activeSection === 'drain') return filteredIssues.filter(i => i.type === 'Drain Overflow');
        return filteredIssues;
    };

    // --- RECENT ISSUES TABLE ACTIONS ---
    const handleRecentsExport = (format) => {
        const dataToExport = filteredIssues.map(i => ({
            ID: i.id,
            Type: i.type,
            Area: i.area,
            Status: i.status,
            Priority: i.priority,
            Date: i.date
        }));

        if (format === 'csv') {
            const ws = XLSX.utils.json_to_sheet(dataToExport);
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, "Filtered_Reports");
            XLSX.writeFile(wb, "CivicPulse_Filtered_Reports.xlsx");
        } else if (format === 'pdf') {
            const doc = new jsPDF();
            doc.text("CivicPulse Bhilai - Filtered Report", 14, 15);

            // Add user info
            doc.setFontSize(10);
            doc.text(`Generated by: ${displayName}`, 14, 22);
            doc.text(`Date: ${new Date().toLocaleDateString()}`, 14, 27);

            const tableColumn = ["ID", "Type", "Area", "Status", "Priority", "Date"];
            const tableRows = [];
            dataToExport.forEach(issue => {
                tableRows.push([
                    issue.ID.substring(0, 8),
                    issue.Type,
                    issue.Area,
                    issue.Status,
                    issue.Priority,
                    issue.Date
                ]);
            });

            autoTable(doc, { head: [tableColumn], body: tableRows, startY: 35 });
            doc.save("CivicPulse_Filtered_Reports.pdf");
        }
    };

    const handleShareReport = ({ method, email }) => {
        // Prepare summary
        const summary = `Report Summary:\nTotal Issues: ${filteredIssues.length}\nPending: ${filteredIssues.filter(i => i.status === 'Pending').length}\nResolved: ${filteredIssues.filter(i => i.status === 'Resolved').length}`;

        if (method === 'email') {
            const subject = encodeURIComponent("CivicPulse Bhilai Report");
            const body = encodeURIComponent(`Here is the report summary:\n\n${summary}\n\nPlease find the detailed report attached (if applicable).\n\nBest,\n${displayName}`);
            window.location.href = `mailto:${email}?subject=${subject}&body=${body}`;
        } else {
            // Copy Link (Simulated)
            navigator.clipboard.writeText(`https://civicpulse.app/report?id=gen_${Date.now()}`);
            alert("Link copied to clipboard!");
        }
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

    // --- REPORTING FUNCTIONS ---

    // Filter Logic
    useEffect(() => {
        if (dateRange.start && dateRange.end) {
            const start = new Date(dateRange.start);
            const end = new Date(dateRange.end);
            end.setHours(23, 59, 59, 999); // End of day

            const filtered = issues.filter(i => {
                const d = new Date(i.rawTimestamp || i.date);
                return d >= start && d <= end;
            });
            setFilteredReportData(filtered);
        } else {
            setFilteredReportData(issues);
        }
    }, [issues, dateRange]);

    const handleExportExcel = () => {
        const dataToExport = filteredReportData.map(i => ({
            ID: i.id,
            Type: i.type,
            Area: i.area,
            Ward: i.ward,
            Status: i.status,
            Priority: i.priority,
            Date: i.date,
            Description: i.description
        }));

        const ws = XLSX.utils.json_to_sheet(dataToExport);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Reports");
        XLSX.writeFile(wb, "CivicPulse_Reports.xlsx");
    };

    const handleExportPDF = () => {
        const doc = new jsPDF();
        doc.text("CivicPulse Bhilai - Detailed Report", 14, 15);

        const tableColumn = ["ID", "Type", "Area", "Status", "Priority", "Date"];
        const tableRows = [];

        filteredReportData.forEach(issue => {
            const issueData = [
                issue.id.substring(0, 8),
                issue.type,
                issue.area,
                issue.status,
                issue.priority,
                issue.date
            ];
            tableRows.push(issueData);
        });

        autoTable(doc, {
            head: [tableColumn],
            body: tableRows,
            startY: 20,
        });

        doc.save("CivicPulse_Reports.pdf");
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
                        <button className={`nav-item ${activeSection === 'alerts' ? 'active' : ''}`} onClick={() => setActiveSection('alerts')}>
                            <i className="fas fa-bullhorn"></i>
                            <span>Announcements</span>
                        </button>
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
                            <input
                                type="text"
                                placeholder="Search Issue ID or Area..."
                                id="searchInput"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                            {searchTerm && (
                                <button
                                    onClick={() => setSearchTerm('')}
                                    className="text-slate-500 hover:text-white ml-2"
                                >
                                    <i className="fas fa-times"></i>
                                </button>
                            )}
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
                                <div className="user-name">{displayName}</div>
                                <div className="user-role">Super Admin</div>
                            </div>
                            <div className="user-avatar">{initials}</div>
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
                                        <button
                                            className={`btn btn-secondary ${Object.values(filterState).some(v => v !== 'All' && v !== '') && JSON.stringify(filterState.dateRange) !== JSON.stringify({ start: '', end: '' }) ? 'bg-cyan-900/50 border-cyan-500 text-cyan-400' : ''}`}
                                            onClick={() => setIsFilterModalOpen(true)}
                                        >
                                            <i className="fas fa-filter"></i>
                                            Filter
                                        </button>
                                        <button
                                            className="btn btn-secondary"
                                            onClick={() => handleRecentsExport('csv')}
                                            disabled={filteredIssues.length === 0}
                                            style={{ opacity: filteredIssues.length === 0 ? 0.5 : 1 }}
                                        >
                                            <i className="fas fa-file-csv"></i>
                                            CSV
                                        </button>
                                        <button
                                            className="btn btn-secondary"
                                            onClick={() => handleRecentsExport('pdf')}
                                            disabled={filteredIssues.length === 0}
                                            style={{ opacity: filteredIssues.length === 0 ? 0.5 : 1 }}
                                        >
                                            <i className="fas fa-file-pdf"></i>
                                            PDF
                                        </button>
                                        <button
                                            className="btn btn-secondary"
                                            onClick={() => setIsShareModalOpen(true)}
                                            disabled={filteredIssues.length === 0}
                                            style={{ opacity: filteredIssues.length === 0 ? 0.5 : 1 }}
                                        >
                                            <i className="fas fa-share-alt"></i>
                                            Share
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
                                            {filteredIssues.slice(0, settings.itemsPerPage).map((issue, index) => (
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
                            <div style={{ height: '600px', background: 'rgba(30, 41, 59, 0.5)', border: '1px solid rgba(71, 85, 105, 0.3)', borderRadius: '16px', overflow: 'hidden', position: 'relative' }}>
                                <div id="adminMap" style={{ width: '100%', height: '100%' }}></div>

                                {/* ADMIN HIGH IMPACT ALERT */}
                                {issues.some(i => i.priority === 'Critical') && (
                                    <div className="absolute top-4 right-4 bg-red-600 text-white px-4 py-3 rounded-lg shadow-xl animate-pulse z-10 flex items-center gap-3 border border-red-400">
                                        <i className="fas fa-exclamation-triangle text-2xl"></i>
                                        <div>
                                            <h3 className="font-bold text-sm uppercase tracking-wider">High Impact Area Detected</h3>
                                            <p className="text-xs opacity-90">Attention Needed: Multiple reports in one sector.</p>
                                        </div>
                                    </div>
                                )}

                                {/* ISSUE DETAILS PANEL (Overlay) */}
                                {selectedIssue && (
                                    <div className="absolute top-4 left-4 bottom-4 w-80 bg-slate-900/95 backdrop-blur-md border border-slate-700 rounded-xl shadow-2xl p-4 overflow-y-auto z-20 flex flex-col animate-fade-in-right">

                                        {/* Header */}
                                        <div className="flex justify-between items-start mb-4">
                                            <div>
                                                <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full mb-2 inline-block ${selectedIssue.priority === 'Critical' ? 'bg-red-500/20 text-red-400' :
                                                    selectedIssue.priority === 'High' ? 'bg-orange-500/20 text-orange-400' :
                                                        'bg-green-500/20 text-green-400'
                                                    }`}>
                                                    {selectedIssue.priority} Priority
                                                </span>
                                                <h3 className="text-lg font-bold text-white leading-tight">{selectedIssue.type}</h3>
                                            </div>
                                            <button onClick={() => setSelectedIssue(null)} className="text-slate-400 hover:text-white p-1">
                                                <i className="fas fa-times"></i>
                                            </button>
                                        </div>

                                        {/* Content */}
                                        <div className="space-y-4 flex-1">
                                            {/* Status Badge */}
                                            <div className="bg-slate-800 p-3 rounded-lg flex items-center justify-between">
                                                <span className="text-xs text-slate-400">Current Status</span>
                                                <span className={`badge ${selectedIssue.status.toLowerCase().replace(' ', '-')}`}>{selectedIssue.status}</span>
                                            </div>

                                            {/* Details */}
                                            <div className="text-sm space-y-3">
                                                <div>
                                                    <label className="text-xs text-slate-500 uppercase font-semibold">Location</label>
                                                    <p className="text-slate-200">{selectedIssue.address || selectedIssue.area}</p>
                                                    <p className="text-xs text-slate-400 mt-0.5">{selectedIssue.area}, Ward {selectedIssue.ward || 'N/A'}</p>
                                                </div>

                                                <div>
                                                    <label className="text-xs text-slate-500 uppercase font-semibold">Description</label>
                                                    <p className="text-slate-300 italic">"{selectedIssue.description || 'No description provided.'}"</p>
                                                </div>

                                                <div className="grid grid-cols-2 gap-2">
                                                    <div>
                                                        <label className="text-xs text-slate-500 uppercase font-semibold">Reported</label>
                                                        <p className="text-slate-300">{selectedIssue.date}</p>
                                                    </div>
                                                    <div>
                                                        <label className="text-xs text-slate-500 uppercase font-semibold">ID</label>
                                                        <p className="text-slate-300 mono text-xs">{selectedIssue.id.slice(0, 8)}...</p>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Actions */}
                                        <div className="mt-4 pt-4 border-t border-slate-700 grid grid-cols-2 gap-3">
                                            <button
                                                className="bg-amber-600 hover:bg-amber-500 text-white py-2 rounded-lg text-sm font-semibold transition-colors"
                                                onClick={async () => {
                                                    try {
                                                        await updateDoc(doc(db, "reports", selectedIssue.id), { status: 'In Progress', updatedAt: serverTimestamp() });
                                                        setSelectedIssue(prev => ({ ...prev, status: 'In Progress' })); // Optimistic Update
                                                    } catch (e) { console.error(e); alert('Update failed'); }
                                                }}
                                            >
                                                Processing
                                            </button>
                                            <button
                                                className="bg-green-600 hover:bg-green-500 text-white py-2 rounded-lg text-sm font-semibold transition-colors shadow-lg shadow-green-900/20"
                                                onClick={async () => {
                                                    if (!window.confirm('Mark this issue as Resolved? It will be removed from the map.')) return;
                                                    try {
                                                        await updateDoc(doc(db, "reports", selectedIssue.id), { status: 'Resolved', updatedAt: serverTimestamp() });
                                                        setSelectedIssue(null); // Close panel, marker will vanish via React Effect
                                                    } catch (e) { console.error(e); alert('Update failed'); }
                                                }}
                                            >
                                                <i className="fas fa-check mr-2"></i>
                                                Resolve
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                            <div className="stats-grid" style={{ marginTop: '1.5rem' }}>
                                <div className="stat-card">
                                    <div className="stat-info">
                                        <h3>Issues on Map</h3>
                                        <div className="stat-value">{filteredIssues.length}</div>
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
                                    <div className="chart-header">Resolution Status</div>
                                    <div className="chart-container">
                                        <canvas ref={resolutionChartRef}></canvas>
                                    </div>
                                </div>
                            </div>

                            {/* DETAILED ANALYTICS REPORT SECTION */}
                            <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-6 mb-6">
                                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
                                    <h2 className="text-xl font-bold text-white">Detailed Analytics Report</h2>

                                    <div className="flex flex-wrap gap-2 relative">
                                        <button
                                            className="bg-slate-700 hover:bg-slate-600 text-slate-200 px-4 py-2 rounded-lg text-sm flex items-center gap-2 border border-slate-600 transition-colors"
                                            onClick={() => setShowDatePicker(!showDatePicker)}
                                        >
                                            <i className="fas fa-calendar-alt"></i>
                                            {dateRange.start && dateRange.end ? `${dateRange.start} - ${dateRange.end}` : 'Date Range'}
                                        </button>

                                        {showDatePicker && (
                                            <div className="absolute top-12 right-0 bg-slate-800 border border-slate-700 rounded-xl shadow-2xl p-4 z-50 w-72 animate-fade-in-up">
                                                <div className="space-y-3">
                                                    <div>
                                                        <label className="text-xs text-slate-400 block mb-1">Start Date</label>
                                                        <input
                                                            type="date"
                                                            className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-sm text-white"
                                                            onChange={(e) => setDateRange(prev => ({ ...prev, start: e.target.value }))}
                                                        />
                                                    </div>
                                                    <div>
                                                        <label className="text-xs text-slate-400 block mb-1">End Date</label>
                                                        <input
                                                            type="date"
                                                            className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-sm text-white"
                                                            onChange={(e) => setDateRange(prev => ({ ...prev, end: e.target.value }))}
                                                        />
                                                    </div>
                                                    <button
                                                        className="w-full bg-cyan-600 hover:bg-cyan-500 text-white py-2 rounded text-sm font-semibold"
                                                        onClick={() => setShowDatePicker(false)}
                                                    >
                                                        Apply Filter
                                                    </button>
                                                </div>
                                            </div>
                                        )}

                                        <button
                                            className="bg-slate-700 hover:bg-slate-600 text-slate-200 px-4 py-2 rounded-lg text-sm flex items-center gap-2 border border-slate-600 transition-colors"
                                            onClick={handleExportExcel}
                                        >
                                            <i className="fas fa-file-excel text-green-500"></i>
                                            Export to Excel
                                        </button>
                                        <button
                                            className="bg-slate-700 hover:bg-slate-600 text-slate-200 px-4 py-2 rounded-lg text-sm flex items-center gap-2 border border-slate-600 transition-colors"
                                            onClick={handleExportPDF}
                                        >
                                            <i className="fas fa-file-pdf text-red-500"></i>
                                            Export to PDF
                                        </button>
                                    </div>
                                </div>

                                {/* Placeholder / Charts Area */}
                                {!dateRange.start || !dateRange.end ? (
                                    <div className="flex flex-col items-center justify-center py-20 text-center animate-fade-in">
                                        <i className="fas fa-chart-line text-6xl text-slate-700 mb-4"></i>
                                        <p className="text-slate-400 text-sm">Select date range and export format to generate analytics report</p>
                                    </div>
                                ) : (
                                    <div className="animate-fade-in">
                                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                                            <div className="bg-slate-900/50 p-4 rounded-lg border border-slate-700/50">
                                                <div className="text-slate-400 text-sm mb-1">Period Total</div>
                                                <div className="text-2xl font-bold text-white">{filteredReportData.length}</div>
                                            </div>
                                            <div className="bg-slate-900/50 p-4 rounded-lg border border-slate-700/50">
                                                <div className="text-slate-400 text-sm mb-1">Resolved</div>
                                                <div className="text-2xl font-bold text-green-400">{filteredReportData.filter(i => i.status === 'Resolved').length}</div>
                                            </div>
                                            <div className="bg-slate-900/50 p-4 rounded-lg border border-slate-700/50">
                                                <div className="text-slate-400 text-sm mb-1">Pending</div>
                                                <div className="text-2xl font-bold text-red-400">{filteredReportData.filter(i => i.status === 'Pending').length}</div>
                                            </div>
                                        </div>

                                        <div className="bg-slate-900 rounded-xl overflow-hidden border border-slate-700">
                                            <div className="overflow-x-auto">
                                                <table className="w-full text-sm text-left text-slate-400">
                                                    <thead className="bg-slate-800 text-slate-200 uppercase text-xs">
                                                        <tr>
                                                            <th className="px-6 py-3">ID</th>
                                                            <th className="px-6 py-3">Type</th>
                                                            <th className="px-6 py-3">Area</th>
                                                            <th className="px-6 py-3">Date</th>
                                                            <th className="px-6 py-3">Status</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {filteredReportData.slice(0, 10).map(item => (
                                                            <tr key={item.id} className="border-b border-slate-800 hover:bg-slate-800/50">
                                                                <td className="px-6 py-3 font-mono">{item.id.slice(0, 8)}</td>
                                                                <td className="px-6 py-3">{item.type}</td>
                                                                <td className="px-6 py-3">{item.area}</td>
                                                                <td className="px-6 py-3">{item.date}</td>
                                                                <td className="px-6 py-3">
                                                                    <span className={`badge ${item.status.toLowerCase().replace(' ', '-')}`}>{item.status}</span>
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                            {filteredReportData.length > 10 && (
                                                <div className="p-3 text-center text-xs text-slate-500 border-t border-slate-800">
                                                    Showing top 10 of {filteredReportData.length} records. Export to see full list.
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}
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


                    {/* ALERTS SECTION */}
                    {activeSection === 'alerts' && (
                        <div id="alerts-section" className="content-section">
                            <div className="charts-container" style={{ gridTemplateColumns: '1fr 1fr' }}>
                                {/* Create Alert Form */}
                                <div className="chart-card">
                                    <div className="chart-header">Create Announcement</div>
                                    <form onSubmit={handleCreateAlert} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                        <div>
                                            <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.875rem', marginBottom: '0.5rem' }}>Title</label>
                                            <input
                                                type="text"
                                                required
                                                className="w-full bg-slate-700/50 border border-slate-600 rounded px-3 py-2 text-white outline-none focus:border-cyan-500"
                                                value={newAlert.title}
                                                onChange={e => setNewAlert({ ...newAlert, title: e.target.value })}
                                                placeholder="e.g. Water Supply Maintenance"
                                            />
                                        </div>

                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                            <div>
                                                <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.875rem', marginBottom: '0.5rem' }}>Type</label>
                                                <select
                                                    className="w-full bg-slate-700/50 border border-slate-600 rounded px-3 py-2 text-white outline-none focus:border-cyan-500"
                                                    value={newAlert.type}
                                                    onChange={e => setNewAlert({ ...newAlert, type: e.target.value })}
                                                >
                                                    <option value="General">General</option>
                                                    <option value="Water Supply">Water Supply</option>
                                                    <option value="Power Cut">Power Cut</option>
                                                    <option value="Emergency">Emergency</option>
                                                </select>
                                            </div>
                                            <div>
                                                <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.875rem', marginBottom: '0.5rem' }}>Priority</label>
                                                <select
                                                    className="w-full bg-slate-700/50 border border-slate-600 rounded px-3 py-2 text-white outline-none focus:border-cyan-500"
                                                    value={newAlert.priority}
                                                    onChange={e => setNewAlert({ ...newAlert, priority: e.target.value })}
                                                >
                                                    <option value="Low">Low (Info)</option>
                                                    <option value="Normal">Normal</option>
                                                    <option value="High">High (Banner)</option>
                                                </select>
                                            </div>
                                        </div>

                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                            <div>
                                                <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.875rem', marginBottom: '0.5rem' }}>Target Area</label>
                                                <select
                                                    className="w-full bg-slate-700/50 border border-slate-600 rounded px-3 py-2 text-white outline-none focus:border-cyan-500"
                                                    value={newAlert.area}
                                                    onChange={(e) => setNewAlert({ ...newAlert, area: e.target.value })}
                                                >
                                                    {uniqueAreas.map(area => (
                                                        <option key={area} value={area}>{area}</option>
                                                    ))}
                                                </select>
                                            </div>
                                            <div>
                                                <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.875rem', marginBottom: '0.5rem' }}>Duration (Hrs)</label>
                                                <input
                                                    type="number"
                                                    min="1"
                                                    className="w-full bg-slate-700/50 border border-slate-600 rounded px-3 py-2 text-white outline-none focus:border-cyan-500"
                                                    value={newAlert.durationHours}
                                                    onChange={e => setNewAlert({ ...newAlert, durationHours: e.target.value })}
                                                />
                                            </div>
                                        </div>

                                        <div className="relative">
                                            <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.875rem', marginBottom: '0.5rem' }}>Message</label>
                                            <textarea
                                                required
                                                rows="3"
                                                className="w-full bg-slate-700/50 border border-slate-600 rounded px-3 py-2 text-white outline-none focus:border-cyan-500 pr-10"
                                                placeholder="Enter announcement details..."
                                                value={newAlert.message}
                                                onChange={(e) => setNewAlert({ ...newAlert, message: e.target.value })}
                                            ></textarea>
                                            {isSupported && (
                                                <button
                                                    type="button"
                                                    className={`absolute bottom-3 right-2 p-2 rounded-full transition-all ${isListening ? 'bg-red-500/20 text-red-500 animate-pulse' : 'hover:bg-slate-800 text-slate-400 hover:text-cyan-400'
                                                        }`}
                                                    onClick={isListening ? stopListening : startListening}
                                                    title="Voice Input"
                                                >
                                                    <i className={`fas fa-microphone${isListening ? '-slash' : ''}`}></i>
                                                </button>
                                            )}
                                        </div>

                                        <button className="w-full bg-cyan-600 hover:bg-cyan-500 text-white py-2 rounded font-semibold transition-colors">
                                            Publish Announcement
                                        </button>
                                    </form>
                                </div>

                                {/* Active Alerts List */}
                                <div className="chart-card">
                                    <div className="chart-header">Active Announcements ({alerts.length})</div>
                                    <div className="table-wrapper" style={{ maxHeight: '500px', overflowY: 'auto' }}>
                                        {alerts.length === 0 ? (
                                            <p style={{ color: '#64748b', textAlign: 'center', padding: '2rem' }}>No active announcements</p>
                                        ) : (
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                                {alerts.map(alert => (
                                                    <div key={alert.id} style={{
                                                        padding: '1rem',
                                                        borderRadius: '8px',
                                                        background: 'rgba(51, 65, 85, 0.3)',
                                                        borderLeft: `4px solid ${alert.priority === 'Critical' ? '#ef4444' : alert.priority === 'High' ? '#f59e0b' : '#3b82f6'}`
                                                    }}>
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
                                                            <h4 style={{ color: 'white', fontWeight: '600', marginBottom: '0.25rem' }}>{alert.title}</h4>
                                                            <button onClick={() => handleDeleteAlert(alert.id)} style={{ color: '#ef4444', background: 'transparent', border: 'none', cursor: 'pointer' }}>
                                                                <i className="fas fa-trash"></i>
                                                            </button>
                                                        </div>
                                                        <p style={{ color: '#cbd5e1', fontSize: '0.875rem', marginBottom: '0.5rem' }}>{alert.message}</p>
                                                        <div style={{ display: 'flex', gap: '0.75rem', fontSize: '0.75rem', color: '#94a3b8' }}>
                                                            <span><i className="fas fa-bullhorn"></i> {alert.type}</span>
                                                            <span><i className="fas fa-map-marker-alt"></i> {alert.area}</span>
                                                            <span><i className="fas fa-clock"></i> Exp: {new Date(alert.endTime).toLocaleDateString()}</span>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div >
                        </div >
                    )}

                    {/* USERS SECTION */}
                    {
                        activeSection === 'users' && (
                            <div id="users-section" className="content-section">
                                {(() => {
                                    // Calculate Unique Users logic
                                    const uniqueUsers = [...new Set(issues.map(i => i.userEmail))].filter(Boolean);

                                    return (
                                        <>
                                            <div className="stats-grid" style={{ marginBottom: '1.5rem' }}>
                                                <div className="stat-card">
                                                    <div className="stat-info">
                                                        <h3>Active Users</h3>
                                                        <div className="stat-value">{uniqueUsers.length}</div>
                                                    </div>
                                                    <div className="stat-icon blue">
                                                        <i className="fas fa-users"></i>
                                                    </div>
                                                </div>
                                                <div
                                                    className="stat-card"
                                                    onClick={() => setShowTodaysReports(true)}
                                                    style={{ cursor: 'pointer', transition: 'transform 0.2s', ':hover': { transform: 'translateY(-2px)' } }}
                                                >
                                                    <div className="stat-info">
                                                        <h3>Reports Today</h3>
                                                        <div className="stat-value">{stats.reportsToday}</div>
                                                    </div>
                                                    <div className="stat-icon green">
                                                        <i className="fas fa-file-alt"></i>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Toggle between User Log and Today's Reports */}
                                            {!showTodaysReports ? (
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
                                                    <div className="table-wrapper">
                                                        <table>
                                                            <thead>
                                                                <tr>
                                                                    <th>User Email</th>
                                                                    <th>Total Reports</th>
                                                                    <th>Last Active</th>
                                                                </tr>
                                                            </thead>
                                                            <tbody>
                                                                {uniqueUsers.slice(0, settings.itemsPerPage).map((email, idx) => {
                                                                    const userReports = issues.filter(i => i.userEmail === email);
                                                                    const lastReport = userReports.sort((a, b) => new Date(b.rawTimestamp) - new Date(a.rawTimestamp))[0];

                                                                    return (
                                                                        <tr key={idx}>
                                                                            <td style={{ color: '#e2e8f0', fontWeight: 500 }}>{email}</td>
                                                                            <td><span className="badge pending">{userReports.length} Reports</span></td>
                                                                            <td>{lastReport ? lastReport.date : 'N/A'}</td>
                                                                        </tr>
                                                                    )
                                                                })}
                                                                {uniqueUsers.length === 0 && (
                                                                    <tr>
                                                                        <td colSpan="3" style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>No active users found.</td>
                                                                    </tr>
                                                                )}
                                                            </tbody>
                                                        </table>
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="table-card">
                                                    <div className="table-header">
                                                        <div className="flex items-center gap-3">
                                                            <button
                                                                onClick={() => setShowTodaysReports(false)}
                                                                className="text-slate-400 hover:text-white transition-colors"
                                                            >
                                                                <i className="fas fa-arrow-left"></i>
                                                            </button>
                                                            <h3 className="table-title">Today's Reports ({stats.reportsToday})</h3>
                                                        </div>
                                                        <div className="table-actions">
                                                            <button className="btn btn-secondary">
                                                                <i className="fas fa-download"></i>
                                                                Export Today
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
                                                                    <th>Time</th>
                                                                </tr>
                                                            </thead>
                                                            <tbody>
                                                                {issues.filter(i => {
                                                                    const d = i.rawTimestamp && i.rawTimestamp.toDate ? i.rawTimestamp.toDate() : new Date(i.rawTimestamp);
                                                                    return d.toDateString() === new Date().toDateString();
                                                                }).map((issue, index) => (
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
                                                                        <td>{new Date(issue.rawTimestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</td>
                                                                    </tr>
                                                                ))}
                                                                {issues.filter(i => {
                                                                    const d = i.rawTimestamp && i.rawTimestamp.toDate ? i.rawTimestamp.toDate() : new Date(i.rawTimestamp);
                                                                    return d.toDateString() === new Date().toDateString();
                                                                }).length === 0 && (
                                                                        <tr>
                                                                            <td colSpan="6" style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>No reports received today.</td>
                                                                        </tr>
                                                                    )}
                                                            </tbody>
                                                        </table>
                                                    </div>
                                                </div>
                                            )}
                                        </>
                                    )
                                })()}
                            </div>
                        )
                    }

                    {/* SETTINGS SECTION */}
                    {
                        activeSection === 'settings' && (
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
                                            <select
                                                value={localSettings.itemsPerPage}
                                                onChange={(e) => setLocalSettings(prev => ({ ...prev, itemsPerPage: Number(e.target.value) }))}
                                                style={{ width: '100%', padding: '0.5rem', background: 'rgba(51, 65, 85, 0.5)', border: '1px solid rgba(71, 85, 105, 0.5)', color: '#e2e8f0', borderRadius: '8px', marginBottom: '1rem', outline: 'none' }}
                                            >
                                                <option value={5}>5</option>
                                                <option value={10}>10</option>
                                                <option value={20}>20</option>
                                                <option value={50}>50</option>
                                                <option value={100}>100</option>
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
                                        <button
                                            className="btn btn-secondary"
                                            style={{ background: 'rgba(6, 182, 212, 0.2)', color: '#06b6d4', borderColor: '#06b6d4' }}
                                            onClick={async () => {
                                                const success = await saveSettings(localSettings);
                                                if (success) alert('Display settings updated successfully');
                                                else alert('Failed to save settings');
                                            }}
                                        >
                                            <i className="fas fa-save"></i>
                                            Save Settings
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )
                    }
                </div >
            </main >

            <FilterModal
                isOpen={isFilterModalOpen}
                onClose={() => setIsFilterModalOpen(false)}
                currentFilters={filterState}
                onApply={setFilterState}
                uniqueAreas={uniqueAreas}
            />
            <ShareModal
                isOpen={isShareModalOpen}
                onClose={() => setIsShareModalOpen(false)}
                onShare={handleShareReport}
                stats={{
                    total: filteredIssues.length,
                    pending: filteredIssues.filter(i => i.status === 'Pending').length,
                    resolved: filteredIssues.filter(i => i.status === 'Resolved').length
                }}
            />
        </div >
    );
};

export default AdminDashboard;

