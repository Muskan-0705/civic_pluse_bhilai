import { useState, useEffect } from 'react';

export const useUserLocation = () => {
    const [location, setLocation] = useState(null);
    const [areaData, setAreaData] = useState({ name: null, ward: null });
    const [error, setError] = useState(null);
    const [loading, setLoading] = useState(true);

    const MOCK_AREAS = [
        { lat: 21.1938, lng: 81.3509, name: "Sector 6", ward: "Ward 14, Bhilai East" },
        { lat: 21.2000, lng: 81.3400, name: "Nehru Nagar", ward: "Ward 22, Bhilai West" },
        { lat: 21.1800, lng: 81.3600, name: "Sector 10", ward: "Ward 09, Bhilai Central" },
        { lat: 21.2100, lng: 81.3300, name: "Smriti Nagar", ward: "Ward 31, Bhilai North" }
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
        return { name: closest.name, ward: closest.ward };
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
                            const addressComponents = response.results[0].address_components;
                            let areaName = "Unknown Area";
                            let subLocality = "";
                            let locality = "Bhilai";

                            // Try to extract relevant parts
                            addressComponents.forEach(comp => {
                                if (comp.types.includes("sublocality") || comp.types.includes("sublocality_level_1")) {
                                    areaName = comp.long_name;
                                }
                                if (comp.types.includes("neighborhood")) {
                                    subLocality = comp.long_name;
                                }
                                if (comp.types.includes("locality")) {
                                    locality = comp.long_name;
                                }
                            });

                            // If areaName is still generic, try formatted address logic or fallback
                            if (areaName === "Unknown Area") {
                                // Fallback to first part of formatted address if specific types not found
                                const parts = response.results[0].formatted_address.split(',');
                                areaName = parts[0];
                            }

                            // Mock Ward info if real API doesn't allow granular "Ward" data easily
                            // (Google Maps usually doesn't show "Ward 14")
                            // So we append a plausible mock Ward based on sublocality hash or random for demo
                            const wardNum = (areaName.length % 50) + 1; 

                            setAreaData({
                                name: areaName,
                                ward: subLocality ? `Ward ${wardNum}, ${subLocality}` : `Ward ${wardNum}, ${locality}`
                            });
                        } else {
                            setAreaData(getClosestMockArea(latitude, longitude));
                        }
                        setLoading(false);
                    })
                    .catch((e) => {
                        console.warn("Geocoder failed", e);
                        setAreaData(getClosestMockArea(latitude, longitude));
                        setLoading(false);
                    });
            } else {
                // Fallback if Google Maps API not loaded yet
                setAreaData(getClosestMockArea(latitude, longitude));
                setLoading(false);
            }
        };

        const errorCallback = (err) => {
            console.warn("Location access denied or failed", err);
            setError("Location access denied");
            setAreaData({ name: "Sector 6", ward: "Ward 14, Bhilai East" }); // Default fallback
            setLoading(false);
        };

        navigator.geolocation.getCurrentPosition(success, errorCallback);

    }, []);

    // Return areaData instead of just areaName
    return { location, areaData, error, loading };
};
