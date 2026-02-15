const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const EXTRACTION_PROMPT = `Look at the attached invoice (image or PDF). Extract:
1. Total/grand total amount as a number (no currency symbols, no commas), or null if not found
2. Invoice number if visible (string or null)
3. Brief description of work or services if visible (string or null)
4. confidence: "high", "medium", or "low"

Return only a single JSON object with keys: amount, invoice_number, description, confidence. No other text.`;

interface GeminiGenerateContentResponse {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
}

/** Inline base64 encode to avoid Deno std module resolution issues in Supabase runtime. */
function toBase64(bytes: Uint8Array): string {
  const bin = Array.from(bytes, (b) => String.fromCharCode(b)).join("");
  return btoa(bin);
}

function mimeFromUrl(url: string): string {
  const u = (url.split("?")[0] ?? url).toLowerCase();
  if (u.endsWith(".pdf")) return "application/pdf";
  if (u.endsWith(".png")) return "image/png";
  if (u.endsWith(".jpg") || u.endsWith(".jpeg")) return "image/jpeg";
  if (u.endsWith(".webp")) return "image/webp";
  return "application/pdf";
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  try {
    const apiKey = Deno.env.get("GEMINI_API_KEY");
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is not configured");
    }

    const body = (await req.json()) as { fileUrl?: string };
    const fileUrl = body.fileUrl;

    if (!fileUrl || typeof fileUrl !== "string") {
      return new Response(
        JSON.stringify({ error: "fileUrl is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Fetch file and convert to base64 (Gemini requires inline data, not URL)
    const fileRes = await fetch(fileUrl);
    if (!fileRes.ok) {
      console.error("Failed to fetch file:", fileRes.status);
      return new Response(
        JSON.stringify({ error: "Failed to fetch invoice file" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const contentType = fileRes.headers.get("content-type") || "";
    const mimeType = contentType.includes("pdf")
      ? "application/pdf"
      : contentType.includes("png")
        ? "image/png"
        : contentType.includes("jpeg") || contentType.includes("jpg")
          ? "image/jpeg"
          : mimeFromUrl(fileUrl);

    const arrayBuffer = await fileRes.arrayBuffer();
    const dataBase64 = toBase64(new Uint8Array(arrayBuffer));

    const modelId = "gemini-3-flash-preview";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent?key=${apiKey}`;

    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [
              {
                inlineData: {
                  mimeType,
                  data: dataBase64,
                },
              },
              {
                text:
                  EXTRACTION_PROMPT +
                  "\n\nExtract the total amount, invoice number, and description from this invoice.",
              },
            ],
          },
        ],
        generationConfig: {
          maxOutputTokens: 512,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error("Gemini API error:", response.status, errText);
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded, please try again later." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      // Return detailed error for debugging
      return new Response(
        JSON.stringify({ error: "Failed to process invoice", geminiStatus: response.status, geminiError: errText.slice(0, 500) }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const data = (await response.json()) as GeminiGenerateContentResponse;
    const textPart = data.candidates?.[0]?.content?.parts?.[0];
    const content = textPart?.text?.trim();

    if (!content) {
      return new Response(
        JSON.stringify({ amount: null, confidence: "low" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    function tryParseJson(raw: string): Record<string, unknown> | null {
      const cleaned = raw.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
      try {
        return JSON.parse(cleaned) as Record<string, unknown>;
      } catch {
        const repaired = cleaned.replace(/,\s*$/, ', "confidence": "medium"}');
        try {
          return JSON.parse(repaired) as Record<string, unknown>;
        } catch {
          return null;
        }
      }
    }

    const parsed = tryParseJson(content);
    if (parsed && typeof parsed === "object") {
      const result = {
        amount: typeof parsed.amount === "number" ? parsed.amount : parsed.amount === null ? null : undefined,
        invoice_number: typeof parsed.invoice_number === "string" ? parsed.invoice_number : parsed.invoice_number === null ? null : undefined,
        description: typeof parsed.description === "string" ? parsed.description : parsed.description === null ? null : undefined,
        confidence: parsed.confidence === "high" || parsed.confidence === "medium" || parsed.confidence === "low" ? parsed.confidence : "medium",
      };
      return new Response(JSON.stringify(result), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    console.error("Failed to parse Gemini response:", content);
    return new Response(
      JSON.stringify({ amount: null, confidence: "low", raw: content }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (e) {
    console.error("extract-invoice-amount error:", e);
    const errorMessage = e instanceof Error ? e.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
