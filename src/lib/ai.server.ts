import { streamResponse, GatewayError } from "@lovable.dev/ai-gateway";

const MODEL = "openai/gpt-6.1-sol";

export type Attachment = { mimeType: string; dataBase64: string; filename?: string | undefined };

/** Runs one prompt (optionally with an image or PDF) and returns the full text answer. */
export async function runAI(prompt: string, attachment?: Attachment): Promise<string> {
  const url = attachment ? `data:${attachment.mimeType};base64,${attachment.dataBase64}` : "";
  const extra = !attachment
    ? []
    : attachment.mimeType.startsWith("image/")
      ? [{ type: "input_image" as const, image_url: url, detail: "high" as const }]
      : [{ type: "input_file" as const, file_data: url, filename: attachment.filename ?? "file.pdf" }];
  try {
    const stream = await streamResponse({
      model: MODEL,
      input: [{ role: "user", content: [{ type: "input_text", text: prompt }, ...extra] }],
    });
    let text = "";
    for await (const event of stream) {
      if (event.type === "response.output_text.delta") text += event.delta;
    }
    text = text.trim();
    if (!text) throw new Error("The AI returned an empty response.");
    return text;
  } catch (error) {
    if (error instanceof GatewayError) {
      console.error("AI gateway error", error.code, error.httpStatus);
      if (error.httpStatus === 429) throw new Error("Adaptive AI is busy right now. Please try again in a moment.");
      if (error.httpStatus === 402) throw new Error("AI credits have run out for this app.");
      throw new Error("The AI service is temporarily unavailable. Please try again shortly.");
    }
    throw error;
  }
}

export function parseJson(raw: string): unknown {
  const stripped = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  try {
    return JSON.parse(stripped);
  } catch {
    const s = stripped.indexOf("{");
    const e = stripped.lastIndexOf("}");
    if (s >= 0 && e > s) return JSON.parse(stripped.slice(s, e + 1));
    throw new Error("The AI returned an unexpected format. Please try again.");
  }
}
