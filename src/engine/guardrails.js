const ALLOWED_CTAS = new Set(["open_ended", "binary_yes_stop", "none"]);

function applyGuardrails({ body, cta, category, disallowBody }) {
  let cleanBody = typeof body === "string" ? body.trim() : "";
  if (!cleanBody) {
    return { valid: false, body: "", cta: "none" };
  }

  const taboos = Array.isArray(category?.voice?.taboos) ? category.voice.taboos : [];
  for (const word of taboos) {
    if (typeof word === "string" && word.trim()) {
      const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      cleanBody = cleanBody
        .replace(new RegExp(`\\b${escaped}\\b`, "gi"), "")
        .replace(/\s{2,}/g, " ")
        .trim();
    }
  }

  if (disallowBody && cleanBody.toLowerCase() === disallowBody.trim().toLowerCase()) {
    cleanBody = `${cleanBody} Let me know if you'd like to proceed with this step.`;
  }

  const normalizedCta = ALLOWED_CTAS.has(cta) ? cta : "open_ended";

  return {
    valid: cleanBody.length > 0,
    body: cleanBody,
    cta: normalizedCta,
  };
}

module.exports = { applyGuardrails };
