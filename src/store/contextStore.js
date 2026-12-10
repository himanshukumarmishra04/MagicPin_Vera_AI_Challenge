const VALID_SCOPES = new Set(["category", "merchant", "customer", "trigger"]);

class ContextStore {
  constructor() {
    this.reset();
  }

  reset() {
    // `${scope}:${context_id}` -> { version, payload, stored_at }
    this.contexts = new Map();
    // suppression_key -> conversation_id
    this.suppressions = new Map();
    // conversation_id -> state object
    this.conversations = new Map();
  }

  upsertContext({ scope, context_id, version, payload }) {
    if (
      !VALID_SCOPES.has(scope) ||
      !context_id ||
      typeof version !== "number" ||
      Number.isNaN(version) ||
      !payload ||
      typeof payload !== "object"
    ) {
      return {
        httpStatus: 400,
        body: {
          accepted: false,
          reason: "invalid_scope",
          details:
            "Expected scope in [category, merchant, customer, trigger], string context_id, numeric version, and object payload.",
        },
      };
    }

    const key = `${scope}:${context_id}`;
    const existing = this.contexts.get(key);

    if (existing && version <= existing.version) {
      return {
        httpStatus: 409,
        body: {
          accepted: false,
          reason: "stale_version",
          current_version: existing.version,
        },
      };
    }

    const storedAt = new Date().toISOString();
    this.contexts.set(key, { version, payload, stored_at: storedAt });

    return {
      httpStatus: 200,
      body: {
        accepted: true,
        ack_id: `ack_${context_id}_v${version}`,
        stored_at: storedAt,
      },
    };
  }

  getContext(scope, contextId) {
    if (!contextId) return null;
    return this.contexts.get(`${scope}:${contextId}`)?.payload ?? null;
  }

  getCountsByScope() {
    const counts = { category: 0, merchant: 0, customer: 0, trigger: 0 };
    for (const key of this.contexts.keys()) {
      const scope = key.split(":")[0];
      if (Object.prototype.hasOwnProperty.call(counts, scope)) {
        counts[scope] += 1;
      }
    }
    return counts;
  }

  getOrCreateConversation(conversationId, seed = {}) {
    if (!this.conversations.has(conversationId)) {
      this.conversations.set(conversationId, {
        conversation_id: conversationId,
        merchant_id: seed.merchant_id ?? null,
        customer_id: seed.customer_id ?? null,
        trigger_id: seed.trigger_id ?? null,
        send_as: seed.send_as ?? "vera",
        last_bot_body: null,
        turns: [],
      });
    }
    const conv = this.conversations.get(conversationId);
    if (seed.merchant_id && !conv.merchant_id) conv.merchant_id = seed.merchant_id;
    if (seed.customer_id && !conv.customer_id) conv.customer_id = seed.customer_id;
    if (seed.trigger_id && !conv.trigger_id) conv.trigger_id = seed.trigger_id;
    if (seed.send_as) conv.send_as = seed.send_as;
    return conv;
  }
}

module.exports = { ContextStore };
