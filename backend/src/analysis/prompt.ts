export function buildPrompt(transcript: string): string {
  return `You are analyzing a transcribed voice memo. Produce a strict JSON object with exactly two fields:

  "summary":     a 2-4 sentence summary of the memo.
  "actionItems": an array of strings, each a concrete action item from the memo. Empty array if none.

Do not include any other fields. Do not wrap the JSON in markdown code fences. Do not include reasoning or commentary outside the JSON.

Transcript:
"""
${transcript}
"""`;
}
