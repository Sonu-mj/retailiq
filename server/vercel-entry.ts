import { Actions } from "./src/actions";
import { privilegedHandlers } from "./src/privileged";

type VercelRequest = {
  method?: string;
  body?: unknown;
};

type VercelResponse = {
  setHeader(name: string, value: string): void;
  status(code: number): VercelResponse;
  json(value: unknown): unknown;
};

type PrivilegedContract = {
  name: string;
  request: { parse(value: unknown): unknown };
  response: { parse(value: unknown): unknown };
};

type ActionDefinition = {
  request: { parse(value: unknown): unknown };
  response: { parse(value: unknown): unknown };
  handler: (ctx: ActionContext, args: unknown) => Promise<unknown> | unknown;
};

type InferenceSchema = {
  parse: (value: unknown) => unknown;
  shape?: Record<string, unknown>;
};

type InferenceOptions = {
  system?: string;
  schema: InferenceSchema;
  timeout_secs?: number;
};

type ActionContext = {
  executePrivileged: (contract: PrivilegedContract, args: unknown) => Promise<unknown>;
  inference: {
    complete: (prompt: string, options: InferenceOptions) => Promise<unknown>;
  };
  invalidateQueries: () => void;
};

const privilegedByName = new Map(
  privilegedHandlers.entries.map((entry) => [entry.contract.name, entry] as const),
);

function parseModelJson(text: string): unknown {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("Model did not return JSON.");
  return JSON.parse(cleaned.slice(start, end + 1)) as unknown;
}

async function completeInference(prompt: string, options: InferenceOptions): Promise<unknown> {
  const fields = options.schema.shape ? Object.keys(options.schema.shape) : [];
  const instruction = [
    options.system ?? "",
    "Return only one valid JSON object. Do not wrap it in markdown.",
    fields.length ? `The JSON object must contain exactly these top-level fields: ${fields.join(", ")}.` : "",
  ].filter(Boolean).join("\n\n");
  const timeoutMs = Math.max(5, Math.min(options.timeout_secs ?? 60, 60)) * 1000;

  const geminiKey = (process.env.GEMINI_API_KEY ?? process.env.GOOGLE_GENERATIVE_AI_API_KEY ?? "").trim();
  if (geminiKey) {
    const model = (process.env.GEMINI_MODEL ?? "gemini-2.5-flash").trim();
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": geminiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: instruction }] },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.2, responseMimeType: "application/json" },
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) throw new Error(`Gemini request failed with HTTP ${response.status}.`);
    const payload = await response.json() as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
    const text = payload.candidates?.[0]?.content?.parts?.map(part => part.text ?? "").join("") ?? "";
    return options.schema.parse(parseModelJson(text));
  }

  const openAiKey = (process.env.OPENAI_API_KEY ?? "").trim();
  if (openAiKey) {
    const model = (process.env.OPENAI_MODEL ?? "gpt-4o-mini").trim();
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${openAiKey}` },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: instruction },
          { role: "user", content: prompt },
        ],
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) throw new Error(`OpenAI request failed with HTTP ${response.status}.`);
    const payload = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
    return options.schema.parse(parseModelJson(payload.choices?.[0]?.message?.content ?? ""));
  }

  throw new Error("No external model is configured for this deployment.");
}

function readableError(error: unknown): string {
  if (error && typeof error === "object" && "issues" in error) {
    return "The request was not valid.";
  }
  if (error instanceof Error && error.message.trim()) return error.message;
  return "The action could not be completed.";
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const body = req.body as { action?: unknown; args?: unknown } | undefined;
  const actionName = typeof body?.action === "string" ? body.action : "";
  const action = (Actions as unknown as Record<string, ActionDefinition>)[actionName];
  if (!action) return res.status(404).json({ error: "Action not found" });

  const ctx: ActionContext = {
    async executePrivileged(contract, rawArgs) {
      const entry = privilegedByName.get(contract.name);
      if (!entry) throw new Error(`Server capability ${contract.name} is unavailable.`);
      const args = contract.request.parse(rawArgs);
      const result = await entry.handler(args as never);
      return contract.response.parse(result);
    },
    inference: {
      complete: completeInference,
    },
    invalidateQueries() {
      // Browser mutations update or refetch local state. RetailIQ's scoped
      // polling keeps other signed-in devices fresh.
    },
  };

  try {
    const args = action.request.parse(body?.args ?? {});
    const data = action.response.parse(await action.handler(ctx, args));
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({ data });
  } catch (error) {
    const status = error && typeof error === "object" && "issues" in error ? 400 : 500;
    return res.status(status).json({ error: readableError(error) });
  }
}
