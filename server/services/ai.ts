import { GoogleGenerativeAI } from '@google/generative-ai';

interface AIResult {
  title_es: string;
  summary_es: string;
  take_home_message: string;
  pico_structure: {
    population: string;
    intervention: string;
    comparator: string;
    outcome: string;
  };
  evidence_level: string;
  limitations: string;
}

/**
 * Service to generate clinical summaries in Spanish using Gemini API
 */
export async function generateClinicalSummary(
  title: string,
  abstract: string,
  journal: string,
  apiKey: string
): Promise<AIResult | null> {
  if (!apiKey) {
    console.warn('Gemini API key is missing. Skipping AI summary generation.');
    return null;
  }

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    // Using gemini-2.5-flash which is the state-of-the-art model in 2026, highly fast and structured-JSON compatible
    const model = genAI.getGenerativeModel({
      model: 'gemini-2.5-flash',
      generationConfig: {
        responseMimeType: 'application/json',
      },
    });

    const prompt = `
    Actúa como un experto editor médico y metodólogo de investigación clínica.
    Analiza el siguiente artículo médico (Título y Abstract) publicado en la revista "${journal}".
    
    Genera un análisis y resumen médico riguroso, estructurado y de alta fidelidad clínica en ESPAÑOL.
    Debes devolver un objeto JSON que coincida exactamente con este esquema TypeScript:
    
    {
      "title_es": "Traducción médica precisa del título al español",
      "summary_es": "Un resumen narrativo estructurado de 4 párrafos cortos. Párrafo 1: Objetivo. Párrafo 2: Métodos (diseño, dosis, duración). Párrafo 3: Resultados principales (incluye números clave, HR, OR, IC 95% o p-valores). Párrafo 4: Conclusiones del estudio.",
      "take_home_message": "Mensaje contundente de 2-3 líneas para la práctica clínica diaria (¿Qué cambia mañana en mi consulta?).",
      "pico_structure": {
        "population": "Población estudiada (criterios de inclusión principales, tamaño muestral, edad promedio)",
        "intervention": "Intervención analizada (fármaco, dosis, procedimiento)",
        "comparator": "Grupo comparador (placebo, tratamiento estándar, dosis)",
        "outcome": "Resultado principal (variable primaria evaluada y resultado estadístico)"
      },
      "evidence_level": "Nivel de evidencia sugerido (ej: GRADE Alta/Moderada/Baja, o Nivel I/II/III con justificación corta)",
      "limitations": "Principales sesgos o limitaciones metodológicas del estudio (pérdidas de seguimiento, patrocinio, subgrupos, etc.)"
    }

    DATOS DEL ARTÍCULO:
    Título: ${title}
    Abstract: ${abstract}
    `;

    const result = await model.generateContent(prompt);
    const responseText = result.response.text();
    
    if (!responseText) {
      throw new Error('Received empty response from Gemini API');
    }

    const parsedResult: AIResult = JSON.parse(responseText);
    return parsedResult;
  } catch (error) {
    console.error('Error generating AI clinical summary:', error);
    return null;
  }
}
