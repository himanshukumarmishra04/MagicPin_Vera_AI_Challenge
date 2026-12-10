class OpenAICompatibleAdapter {
  constructor({
    apiKey,
    model = "gpt-4o-mini",
    baseUrl = "https://api.openai.com/v1/chat/completions",
    timeoutMs = 12000,
  }) {
    this.apiKey = apiKey;
    this.model = model;
    this.baseUrl = baseUrl;
    this.timeoutMs = timeoutMs;
  }

  async completeJson({ system, user, temperature = 0 }) {
    if (!this.apiKey) {
      throw new Error("Missing LLM API key");
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const headers = {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      };

      const res = await fetch(this.baseUrl, {
        method: "POST",
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          model: this.model,
          temperature,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: system },
            { role: "user", content: user },
          ],
        }),
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        throw new Error(`LLM HTTP ${res.status}: ${errText.slice(0, 200)}`);
      }

      const data = await res.json();
      const content = data?.choices?.[0]?.message?.content;
      if (!content || typeof content !== "string") {
        throw new Error("Empty LLM content");
      }

      return JSON.parse(content);
    } finally {
      clearTimeout(timer);
    }
  }
}

module.exports = { OpenAICompatibleAdapter };
