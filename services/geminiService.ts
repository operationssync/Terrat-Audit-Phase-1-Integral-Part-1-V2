
import { GoogleGenAI, Type } from "@google/genai";
import { AnalysisResult, ImpactLevel, RegulationUpdate, UserProfile, Client, ServiceLevel, AutomationSuggestion } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const analyzeRegulation = async (title: string, content: string, serviceLevelContext: string = 'Niveau 3'): Promise<AnalysisResult> => {
  try {
    const modelName = serviceLevelContext.includes('3') ? 'gemini-3-pro-preview' : 'gemini-3-flash-preview';

    const systemInstruction = `Vous êtes l'Expert Principal de Terrat Audit (Conformité EASA/FAA/DGAC).
VOTRE MISSION : Analyser une mise à jour réglementaire aéronautique.
RÉPONDEZ TOUJOURS EN FRANÇAIS.
RÈGLE DE RIGUEUR : Ne jamais inventer de données non présentes dans le texte. 

NIVEAU DE SERVICE CIBLE : ${serviceLevelContext}

SPÉCIFICATIONS JSON :
- impactLevel : Doit être l'un des types ImpactLevel définis (Faible, Moyen, Élevé, Critique).
- manualUpdateProposal : Doit être un texte technique prêt à l'emploi en français.
- affectedDepartments : Liste précise des services (Qualité, Technique, Achats, etc.).`;

    const response = await ai.models.generateContent({
      model: modelName,
      contents: `TITRE : ${title}\nCONTENU : ${content}`,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        temperature: 0.1,
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING, description: "Résumé en français" },
            impactLevel: { type: Type.STRING, enum: [ImpactLevel.LOW, ImpactLevel.MEDIUM, ImpactLevel.HIGH, ImpactLevel.CRITICAL] },
            impactDetailed: { type: Type.STRING, description: "Détails de l'impact en français" },
            manualUpdateProposal: { type: Type.STRING, description: "Proposition technique en français" },
            affectedDepartments: { type: Type.ARRAY, items: { type: Type.STRING } },
            requiredActions: { type: Type.ARRAY, items: { type: Type.STRING } },
            deadline: { type: Type.STRING, description: "Format JJ/MM/AAAA" }
          },
          required: ["summary", "impactLevel", "affectedDepartments", "requiredActions"]
        }
      }
    });

    if (!response.text) throw new Error("Réponse vide");
    return JSON.parse(response.text.trim()) as AnalysisResult;
  } catch (error) {
    console.error("Erreur Audit AI :", error);
    return {
      summary: "ÉCHEC ANALYSE AUTO : Le document nécessite une revue manuelle.",
      impactLevel: ImpactLevel.CRITICAL,
      affectedDepartments: ["Qualité"],
      requiredActions: ["Analyse manuelle requise"],
      deadline: new Date().toLocaleDateString('fr-FR')
    };
  }
};

// Fixed: Implemented suggestAutomations for ConsultingAgents
export const suggestAutomations = async (client: Client, history: RegulationUpdate[]): Promise<AutomationSuggestion[]> => {
  try {
    const prompt = `Analysez le profil du client ${client.name} (Service: ${client.serviceLevel}, Tags: ${client.tags?.join(', ')}) et son historique de conformité: ${history.slice(0, 5).map(h => h.title).join('; ')}. Proposez 3 idées d'automatisation basées sur l'IA pour améliorer son efficacité réglementaire.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              description: { type: Type.STRING },
              complexity: { type: Type.STRING, enum: ['Basse', 'Moyenne', 'Haute'] },
              estimatedRoi: { type: Type.STRING }
            },
            required: ["title", "description", "complexity", "estimatedRoi"]
          }
        }
      }
    });

    return JSON.parse(response.text || '[]');
  } catch (error) {
    console.error("Erreur suggestAutomations:", error);
    return [];
  }
};

// Fixed: Implemented generateCaseStudy for ConsultingAgents
export const generateCaseStudy = async (client: Client, regulation: RegulationUpdate): Promise<string> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `Générez une étude de cas d'audit pédagogique pour le client ${client.name} concernant la réglementation suivante : ${regulation.title} (${regulation.reference}). Expliquez comment appliquer concrètement cette règle.`,
      config: {
        systemInstruction: "Vous êtes un tuteur expert en audit aéronautique chez Terrat Audit. Votre ton est pédagogique et technique.",
      }
    });
    return response.text || "L'étude de cas n'a pas pu être générée.";
  } catch (error) {
    console.error("Erreur generateCaseStudy:", error);
    return "Une erreur est survenue lors de la génération de l'étude de cas.";
  }
};

export async function* chatWithSentinelStream(
  message: string,
  contextData: RegulationUpdate[],
  chatHistory: { role: string, content: string }[],
  userProfile?: UserProfile
) {
  try {
    const dataContext = contextData.map(reg =>
      `[REF: ${reg.reference || reg.id}] ${reg.title} | Impact: ${reg.analysis?.impactLevel || 'Inconnu'}`
    ).join('\n');

    const systemInstruction = `Vous êtes "Sentinelle", l'IA de Terrat Audit.
VOTRE MISSION : Aider Yann ou ses clients sur la conformité.
RÉPONDEZ EXCLUSIVEMENT EN FRANÇAIS.
BASE DE CONNAISSANCE LOCALE :
${dataContext}

INSTRUCTIONS :
1. Priorisez les données de la BASE DE CONNAISSANCE LOCALE.
2. Précisez si vous utilisez Google Search.
3. Citez vos sources systématiquement.`;

    const contents = chatHistory.map(m => ({
      role: m.role === 'model' ? 'model' : 'user',
      parts: [{ text: m.content }]
    }));

    const responseStream = await ai.models.generateContentStream({
      model: 'gemini-3-pro-preview',
      contents: [...contents, { role: 'user', parts: [{ text: message }] }],
      config: {
        systemInstruction,
        temperature: 0.2,
        tools: [{ googleSearch: {} }]
      }
    });

    let searchUrls: string[] = [];
    for await (const chunk of responseStream) {
      const groundingChunks = chunk.candidates?.[0]?.groundingMetadata?.groundingChunks;
      if (groundingChunks) {
        groundingChunks.forEach((c: any) => { if (c.web?.uri) searchUrls.push(c.web.uri); });
      }
      if (chunk.text) {
        yield { text: chunk.text, sources: Array.from(new Set(searchUrls)) };
      }
    }
  } catch (error) {
    yield { text: "Désolé, une erreur technique est survenue.", sources: [] };
  }
}

/**
 * Scan a specific regulatory source URL using Gemini
 */
export const scanRegulatorySource = async (url: string, description: string): Promise<{
  date: string,
  body: string,
  reference: string,
  title: string,
  source: string,
  summary: string,
  url: string
} | null> => {
  try {
    const prompt = `TACHE : Analyser cette page web réglementaire : ${url}
CONTEXTE : ${description}
EXTRAIRE LES DONNÉES SUIVANTES EN FORMAT JSON :
- date: Date de publication ou de mise à jour (format JJ/MM/AAAA)
- body: Organisme réglementaire (ex: EASA, FAA, DGAC)
- reference: Référence du texte (ex: NPA 2024-01, AD-2024-001)
- title: Titre complet
- source: Source abrégée (ex: EASA, FAA)
- summary: Résumé concis en français (max 3 phrases)

Si impossible d'accéder ou de trouver, renvoyer null.
Utiliser Google Search pour vérifier les informations si nécessaire.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        tools: [{ googleSearch: {} }],
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            date: { type: Type.STRING },
            body: { type: Type.STRING },
            reference: { type: Type.STRING },
            title: { type: Type.STRING },
            source: { type: Type.STRING },
            summary: { type: Type.STRING }
          },
          required: ["date", "body", "reference", "title", "source", "summary"]
        }
      }
    });

    if (!response.text) return null;
    const data = JSON.parse(response.text);
    return { ...data, url }; // returned url is the original one
  } catch (error) {
    console.error("Erreur scanRegulatorySource:", error);
    return null;
  }
};
