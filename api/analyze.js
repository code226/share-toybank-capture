export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'Server missing GEMINI_API_KEY' });
  }

  try {
    const { imageBase64, mimeType = 'image/jpeg' } = req.body || {};
    if (!imageBase64) {
      return res.status(400).json({ error: 'Missing imageBase64 payload' });
    }

    const prompt = `Identify the donated toy, game, or book in this image for a holiday toy drive intake log.
Return ONLY valid JSON with these exact keys:
- "description": concise item name (max 45 characters)
- "quantity": integer count of identical items visible (default 1)
- "ageGroup": strictly one of "0-3", "3-5", "6-9", "9-12", "12-17"
- "valueBracket": strictly one of "$5-15", "$15-25", "$25-35", "$35-50", "$50+"
- "estimatedPrice": realistic retail estimate in CAD as a number (e.g., 14.99)`;

    const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                { inlineData: { mimeType, data: imageBase64 } }
              ]
            }
          ],
          generationConfig: {
            responseMimeType: 'application/json'
          }
        })
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`Gemini API error (${response.status}) for model ${model}:`, errorText);
      return res.status(response.status).json({ error: errorText });
    }

    const data = await response.json();
    const parts = data?.candidates?.[0]?.content?.parts || [];
    const rawText = parts.find((p) => !p.thought && typeof p.text === 'string')?.text || '{}';
    const parsed = JSON.parse(rawText);

    return res.status(200).json(parsed);
  } catch (err) {
    console.error('Vision analysis failed:', err);
    return res.status(500).json({ error: err.message || 'Vision analysis failed' });
  }
}