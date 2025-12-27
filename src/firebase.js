import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getAnalytics } from "firebase/analytics";

// Your web app's Firebase configuration
const firebaseConfig = {
    apiKey: "AIzaSyApfdwo-Vo6_uLa6i7asaiFQcJEwBX0Cb0",
    authDomain: "civicpulse-4179c.firebaseapp.com",
    projectId: "civicpulse-4179c",
    storageBucket: "civicpulse-4179c.firebasestorage.app",
    messagingSenderId: "382558814832",
    appId: "1:382558814832:web:8b25ec91f2909c1ad96ab5",
    measurementId: "G-QG9736BST1"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize services
export const auth = getAuth(app);
export const db = getFirestore(app);

let analytics;
try {
    analytics = getAnalytics(app);
} catch (error) {
    console.warn("Firebase Analytics failed to initialize (likely blocked by ad blocker):", error);
}
export { analytics };

export default app;
