const API_KEY = import.meta.env.VITE_GEMINI_API_KEY;

export const analyzeComplaint = async (complaint) => {
    if (!API_KEY) {
        console.error("Gemini API Key missing");
        return null; // Fallback to mocks handled in component
    }

    const prompt = `
    Analyze this civic issue report for a city dashboard.
    
    Issue Type: ${complaint.type}
    Description: ${complaint.description}
    Location: ${complaint.area}
    
    Provide a JSON response with:
    1. "insight": A 1-2 sentence technical explanation of why this might be happening (e.g., mention infrastructure aging, grid load, seasonal factors). Sound professional.
    2. "preventive_action": A specific, actionable step for the municipal team to prevent this in future.
    3. "severity_score": A number 0-100 based on urgency.
    4. "recurrence_likely": boolean.
    5. "confidence_score": number 80-99 (simulated confidence).
    
    Return ONLY raw JSON. No markdown formatting.
    `;

    try {
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${API_KEY}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                contents: [{
                    parts: [{ text: prompt }]
                }]
            })
        });

        const data = await response.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;

        // Clean markdown code blocks if present
        const jsonStr = text.replace(/```json/g, '').replace(/```/g, '').trim();
        return JSON.parse(jsonStr);

    } catch (error) {
        console.error("Gemini analysis failed:", error);
        return null;
    }
};
