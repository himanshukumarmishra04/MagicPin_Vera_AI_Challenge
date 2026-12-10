const { ContextStore } = require("./store/contextStore");
const { OpenAICompatibleAdapter } = require("./engine/openaiAdapter");
const { VeraComposer } = require("./engine/composer");
const { createApp } = require("./app");

const PORT = Number(process.env.PORT || 8080);
const startTime = Date.now();
const store = new ContextStore();

const modelName = process.env.MODEL_NAME || (process.env.LLM_API_KEY ? "gpt-4o-mini" : "deterministic-rules");
const llmClient = process.env.LLM_API_KEY
  ? new OpenAICompatibleAdapter({
      apiKey: process.env.LLM_API_KEY,
      model: modelName,
      baseUrl: process.env.LLM_BASE_URL || "https://api.openai.com/v1/chat/completions",
      timeoutMs: 12000,
    })
  : null;

const composer = new VeraComposer({
  llmClient,
  model: modelName,
});

const metaConfig = {
  team_name: process.env.TEAM_NAME || "Vera Express Team",
  team_members: (process.env.TEAM_MEMBERS || "Developer").split(",").map((s) => s.trim()),
  model: modelName,
  approach: "4-context deterministic composer with signal selection, guardrails, and multi-turn intent routing",
  contact_email: process.env.CONTACT_EMAIL || "dev@example.com",
  version: "1.0.0",
  submitted_at: new Date().toISOString(),
};

const app = createApp({ store, composer, startTime, metaConfig });
app.listen(PORT, "0.0.0.0", () => {
  console.log(`Vera Express bot listening on :${PORT} (model=${modelName})`);
});
