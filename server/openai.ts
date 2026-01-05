import OpenAI from "openai";
import { storage } from "./storage";

let openai: OpenAI | null = null;

if (process.env.OPENAI_API_KEY) {
  openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
} else {
  console.warn("OPENAI_API_KEY not set. AI features will be disabled.");
}

export async function generateAiResponse(
  systemPrompt: string,
  userMessage: string,
  history: { role: "user" | "assistant"; content: string }[],
  userId?: number
): Promise<string> {
  if (!openai) {
    return "AI is not configured. Please set OPENAI_API_KEY.";
  }

  try {
    let fullPrompt = systemPrompt;
    
    if (userId) {
      const docs = await storage.getAiDocuments(userId);
      if (docs.length > 0) {
        const docsContext = docs.map(d => `--- Documento: ${d.originalName} ---\n${d.textContent.substring(0, 10000)}`).join("\n\n");
        fullPrompt = `${systemPrompt}\n\n=== BASE DE CONHECIMENTO ===\nUse as informações abaixo como referência para responder:\n\n${docsContext}\n\n=== FIM DA BASE DE CONHECIMENTO ===`;
      }
    }
    
    console.log(`[OpenAI] System prompt (first 500 chars): ${fullPrompt.substring(0, 500)}`);
    console.log(`[OpenAI] Full prompt length: ${fullPrompt.length} chars`);
    
    const messages = [
      { role: "system" as const, content: fullPrompt },
      ...history,
      { role: "user" as const, content: userMessage },
    ];

    const completion = await openai.chat.completions.create({
      model: "gpt-4o",
      messages,
      max_tokens: 1000,
      temperature: 0.7,
    });

    return completion.choices[0].message.content || "Sorry, I couldn't generate a response.";
  } catch (error) {
    console.error("OpenAI API Error:", error);
    return "I'm having trouble connecting to my brain right now.";
  }
}
