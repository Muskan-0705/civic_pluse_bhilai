
import { useState, useEffect } from 'react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';

export function useAdminSettings() {
    const { currentUser } = useAuth();
    const [settings, setSettings] = useState({
        itemsPerPage: 10, // Default
        emailAlerts: true,
        repeatedAlerts: true
    });
    const [loading, setLoading] = useState(true);

    // Load Settings
    useEffect(() => {
        if (!currentUser) return;

        const fetchSettings = async () => {
            try {
                const docRef = doc(db, "adminSettings", currentUser.uid);
                const docSnap = await getDoc(docRef);

                if (docSnap.exists()) {
                    setSettings(prev => ({ ...prev, ...docSnap.data() }));
                } else {
                    // Create default if not exists
                    await setDoc(docRef, settings);
                }
            } catch (err) {
                console.error("Error loading admin settings:", err);
            } finally {
                setLoading(false);
            }
        };

        fetchSettings();
    }, [currentUser]);

    // Save Settings
    const saveSettings = async (newSettings) => {
        if (!currentUser) return;
        try {
            const docRef = doc(db, "adminSettings", currentUser.uid);
            await setDoc(docRef, newSettings, { merge: true });
            setSettings(newSettings); // Optimistic update
            return true;
        } catch (err) {
            console.error("Error saving settings:", err);
            return false;
        }
    };

    return { settings, saveSettings, loading };
}
