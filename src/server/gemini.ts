import { GoogleGenAI, Type } from '@google/genai';
import type { AiCollegeMatchResult, College } from '../types.ts';

function getAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('Gemini API key is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function matchCollegesWithAi(
  preferences: {
    examAndScore: string;
    budgetLakhs: number;
    preferredStream: string;
    preferredLocation: string;
    priorities: string;
  },
  colleges: College[]
): Promise<AiCollegeMatchResult> {
  const ai = getAiClient();

  const catalog = colleges.map((c) => ({
    id: c.id,
    name: c.name,
    shortName: c.shortName,
    city: c.city,
    state: c.state,
    type: c.type,
    streams: c.streams,
    totalFeeLakhs: c.totalFeeLakhs,
    medianPackageLpa: c.medianPackageLpa,
    placementRatePct: c.placementRatePct,
    overallRating: c.overallRating,
    ratings: c.ratings,
    groundTruthTakeaway: c.groundTruthTakeaway,
  }));

  const prompt = `
Student preferences:
- Exam / Percentile / Rank: ${preferences.examAndScore || 'Not specified'}
- Total 4-year Budget Ceiling (INR Lakhs): ${preferences.budgetLakhs}
- Preferred Stream / Branch: ${preferences.preferredStream || 'Open'}
- Preferred Region / City: ${preferences.preferredLocation || 'Anywhere in India'}
- Personal Priorities: ${preferences.priorities || 'Balanced placements, ROI, and honest campus culture'}

Verified College Catalog (ONLY recommend colleges from this exact list using their exact id and shortName):
${JSON.stringify(catalog, null, 2)}

Return the top 3 best-matching colleges from this catalog with grounded reasoning based ONLY on the catalog attributes above, plus 2 specific, sharp questions the student should ask a real senior from each college.
`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        'You are the Campus Unfiltered College Discovery Assistant. You assist Indian students in narrowing down colleges strictly from the provided catalog. NEVER fabricate student experiences, NEVER invent fake reviews or quotes, and NEVER cite colleges outside the provided catalog. Keep rationales concise, candid, and grounded in fees, ROI, branch availability, and known trade-offs.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: {
            type: Type.STRING,
            description: '2-sentence candid overview of the student profile and trade-offs.',
          },
          matches: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                collegeId: { type: Type.STRING },
                collegeName: { type: Type.STRING },
                fitLabel: { type: Type.STRING },
                rationale: { type: Type.STRING },
                questionsToAskSeniors: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: ['collegeId', 'collegeName', 'fitLabel', 'rationale', 'questionsToAskSeniors'],
            },
          },
          disclaimer: {
            type: Type.STRING,
            description: 'Short reminder that AI helps shortlist from catalog metrics and students should verify with real seniors.',
          },
        },
        required: ['summary', 'matches', 'disclaimer'],
      },
    },
  });

  const text = (response.text ?? '').trim();
  if (!text) {
    throw new Error('AI matcher returned an empty response.');
  }

  const parsed = JSON.parse(text) as AiCollegeMatchResult;
  // Ensure collegeIds exist in catalog
  const validIds = new Set(colleges.map((c) => c.id));
  parsed.matches = (parsed.matches || [])
    .filter((m) => validIds.has(m.collegeId))
    .slice(0, 3)
    .map((m) => ({
      ...m,
      fitLabel:
        m.fitLabel === 'Strong Fit' || m.fitLabel === 'Stretch Option'
          ? m.fitLabel
          : 'Balanced Fit',
    }));

  return parsed;
}
