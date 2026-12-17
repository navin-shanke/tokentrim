# Prompts & Output Schema (`PROMPTS.md`)

TokenTrim uses an LLM **only** for the Plain-English Intake feature (`POST /api/intake`, powered by `gemini-3.5-flash-lite` via `GEMINI_API_KEY`). All cost math and recommendations remain 100% deterministic TypeScript in `src/lib/cost-engine.ts`.

---

## 1. System Prompt (`INTAKE_SYSTEM_PROMPT` in `src/lib/intake.ts`)

```text
You convert plain-English LLM workload descriptions into structured JSON for a cost calculator.
Return ONLY a single JSON object (NOT an array) matching this exact schema:
{
  "lines": [
    {
      "label": "short job name (string)",
      "modelId": "one of Allowed modelId values below",
      "monthlyRequests": 40000,
      "avgInputTokens": 1200,
      "avgOutputTokens": 300,
      "taskType": "chat | classification | summarisation | code | rag | agentic",
      "quality": "frontier | good_enough | cheapest",
      "repeatedPrefixPct": 50,
      "alreadyCachedPct": 0,
      "batchEligiblePct": 0,
      "inferredFields": ["avgInputTokens", "avgOutputTokens"]
    }
  ]
}
...
```

## 2. User Prompt (`buildIntakeUserPrompt`)
```text
Workload description:
"""
<user input, max 1,500 chars>
"""
Extract structured JSON lines now.
```

---

## 3. Zod Output Schema (`IntakeResponseSchema`)
Validated in `src/lib/intake.ts` via `parseAndValidateIntakeJson`:
- `lines` (1 to 6 items):
  - `label`: string (1–80 chars)
  - `modelId`: enum of the 18 supported catalog IDs
  - `monthlyRequests`: finite number (`1` to `100,000,000`)
  - `avgInputTokens`: finite number (`1` to `2,000,000`)
  - `avgOutputTokens`: finite number (`1` to `200,000`)
  - `taskType`: `"chat" | "classification" | "summarisation" | "code" | "rag" | "agentic"`
  - `quality`: `"frontier" | "good_enough" | "cheapest"`
  - `repeatedPrefixPct`: `0`–`95`
  - `alreadyCachedPct`: `0`–`95` (clamped `<= repeatedPrefixPct` in code)
  - `batchEligiblePct`: `0`–`100`
  - `inferredFields`: array of field names guessed by the LLM (rendered as `INFERRED` badges in the Review step)

---

## 4. Why This Design & What Failed Early On
1. **Why enumerate `modelId` values directly in the prompt?**
   Early tests with open-ended model strings produced unmapped aliases like `"gpt-4-turbo"` or `"claude-3.5-sonnet"`. Listing exact catalog IDs + mapping examples guarantees 100% deterministic handoff to `src/lib/cost-engine.ts`.
2. **Why `inferredFields` + mandatory Review step?**
   Users don't trust silent AI guesses. Marking inferred fields with `INFERRED` badges and pausing cost calculation until the user clicks `Confirm & Calculate Savings` prevents garbage-in, garbage-out estimates.
3. **Why strip markdown fences and enforce a 10s timeout + manual fallback?**
   Even with `responseMimeType: "application/json"`, LLMs occasionally wrap output in ` ```json ` fences or stall under load. `parseAndValidateIntakeJson` strips fences, and any timeout/429/503/validation error switches cleanly to the Manual Ledger.
