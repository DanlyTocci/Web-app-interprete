
import { GoogleGenAI, Type } from "@google/genai";
import { GlossaryTerm, Language, LANGUAGES } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function generateGlossary(
  domain: string,
  sourceLang: Language,
  targetLang: Language,
  count: number
): Promise<GlossaryTerm[]> {
  const sourceName = LANGUAGES[sourceLang].name;
  const targetName = LANGUAGES[targetLang].name;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `Genera un glossario di ${count} termini tecnici nel dominio "${domain}".
    Lingua di partenza: ${sourceName}.
    Lingua di arrivo: ${targetName}.
    Per ogni termine, fornisci:
    1. Il termine nella lingua di partenza.
    2. La traduzione nella lingua di arrivo.
    3. Un contesto d'uso nella lingua di arrivo.
    4. La definizione.
    5. Una fonte verosimile (URL) del contesto d'uso.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            term: { type: Type.STRING },
            translation: { type: Type.STRING },
            context: { type: Type.STRING },
            definition: { type: Type.STRING },
            source: { type: Type.STRING }
          },
          required: ["term", "translation", "context", "definition", "source"]
        }
      }
    }
  });

  const terms = JSON.parse(response.text) as any[];
  return terms.map((t, index) => ({
    ...t,
    id: `generated-${index}-${Date.now()}`
  }));
}

export async function generateDialogue(
  glossary: GlossaryTerm[],
  sourceLang: Language,
  targetLang: Language
): Promise<{ speaker: string, text: string }[]> {
  const sourceName = LANGUAGES[sourceLang].name;
  const targetName = LANGUAGES[targetLang].name;
  const glossaryText = glossary.map(t => `${t.term} -> ${t.translation}`).join(', ');

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `Genera una simulazione di interpretazione dialogica professionale tra due persone.
    Lingua A: ${sourceName}.
    Lingua B: ${targetName}.
    Utilizza i seguenti termini del glossario: ${glossaryText}.
    Il dialogo deve essere realistico, con turni di parola naturali ed equilibrati tra le due lingue.
    Ritorna una lista di oggetti con "speaker" (es. "Persona A", "Persona B") e "text" (il testo nella lingua corrispondente).`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            speaker: { type: Type.STRING },
            text: { type: Type.STRING }
          },
          required: ["speaker", "text"]
        }
      }
    }
  });

  return JSON.parse(response.text);
}

export async function analyzeDocument(content: string, mimeType: string = 'text/plain'): Promise<{ terms: string[], speakers: string[] }> {
  let parts: any[] = [];
  
  if (mimeType === 'text/plain') {
    parts.push({ text: `Analizza il seguente testo e:
    1. Estrai i termini tecnici/chiave più importanti (massimo 15).
    2. Estrai i nomi dei relatori o delle persone presenti citate.
    
    Testo:
    ${content.slice(0, 10000)}` });
  } else {
    parts.push({
      inlineData: {
        data: content,
        mimeType: mimeType
      }
    });
    parts.push({ text: `Analizza questo documento (PDF, PPTX o XLSX) e:
    1. Estrai i termini tecnici/chiave più importanti (massimo 15).
    2. Estrai i nomi dei relatori o delle persone presenti citate.
    Ritorna i risultati nel formato JSON specificato.` });
  }

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: parts,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          terms: { 
            type: Type.ARRAY,
            items: { type: Type.STRING }
          },
          speakers: { 
            type: Type.ARRAY,
            items: { type: Type.STRING }
          }
        },
        required: ["terms", "speakers"]
      }
    }
  });

  return JSON.parse(response.text);
}
