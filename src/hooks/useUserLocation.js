import { useState, useEffect } from 'react';

export const useUserLocation = () => {
    const [location, setLocation] = useState(null);
    const [areaName, setAreaName] = useState(null);
    const [error, setError] = useState(null);
    const [loading, setLoading] = useState(true);

    const MOCK_AREAS = [
        { lat: 21.1938, lng: 81.3509, name: "Sector 6, Bhilai" },
        { lat: 21.2000, lng: 81.3400, name: "Nehru Nagar, Bhilai" },
        { lat: 21.1800, lng: 81.3600, name: "Sector 10, Bhilai" },
        { lat: 21.2100, lng: 81.3300, name: "Smriti Nagar, Bhilai" }
    ];

    const getClosestMockArea = (lat, lng) => {
        // Simple distance check to find closest mock area
        let closest = MOCK_AREAS[0];
        let minDiff = 1000;

        MOCK_AREAS.forEach(area => {
            const diff = Math.abs(area.lat - lat) + Math.abs(area.lng - lng);
            if (diff < minDiff) {
                minDiff = diff;
                closest = area;
            }
        });
        return closest.name;
    };

    useEffect(() => {
        if (!navigator.geolocation) {
            setError("Geolocation is not supported by your browser");
            setLoading(false);
            return;
        }

        const success = (position) => {
            const { latitude, longitude } = position.coords;
            setLocation({ lat: latitude, lng: longitude });

            // Reverse Geocoding
            if (window.google && window.google.maps && window.google.maps.Geocoder) {
                const geocoder = new window.google.maps.Geocoder();
                geocoder.geocode({ location: { lat: latitude, lng: longitude } })
                    .then((response) => {
                        if (response.results[0]) {
                            // Try to find a locality or sublocality
                            const address = response.results[0].formatted_address;
                            // Simplify address for dashboard (take first 2 parts)
                            const parts = address.split(',');
                            setAreaName(parts.slice(0, 2).join(', '));
                        } else {
                            setAreaName(getClosestMockArea(latitude, longitude));
                        }
                        setLoading(false);
                    })
                    .catch((e) => {
                        console.warn("Geocoder failed", e);
                        setAreaName(getClosestMockArea(latitude, longitude));
                        setLoading(false);
                    });
            } else {
                // Fallback if Google Maps API not loaded yet
                setAreaName(getClosestMockArea(latitude, longitude));
                setLoading(false);
            }
        };

        const errorCallback = (err) => {
            console.warn("Location access denied or failed", err);
            setError("Location access denied");
            setAreaName("Sector 6, Bhilai"); // Default fallback
            setLoading(false);
        };

        navigator.geolocation.getCurrentPosition(success, errorCallback);

    }, []);

    return { location, areaName, error, loading };
};
