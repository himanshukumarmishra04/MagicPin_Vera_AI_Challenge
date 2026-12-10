const express = require("express");
const crypto = require("crypto");

function createTickRouter({ store, composer, maxActions = 20 }) {
  const router = express.Router();

  router.post("/v1/tick", async (req, res) => {
    const now = req.body?.now ? new Date(req.body.now) : new Date();
    const availableTriggers = Array.isArray(req.body?.available_triggers)
      ? req.body.available_triggers
      : [];

    const actions = [];

    for (const trgId of availableTriggers) {
      if (actions.length >= maxActions) break;

      const trg = store.getContext("trigger", trgId);
      if (!trg) continue;

      if (trg.expires_at && new Date(trg.expires_at) <= now) {
        continue;
      }

      const merchantId = trg.merchant_id ?? trg.payload?.merchant_id ?? null;
      const customerId = trg.customer_id ?? trg.payload?.customer_id ?? null;
      const merchant = store.getContext("merchant", merchantId);
      if (!merchant) continue;

      const categorySlug = merchant.category_slug ?? trg.payload?.category ?? null;
      const category = store.getContext("category", categorySlug);
      if (!category) continue;

      const customer = customerId ? store.getContext("customer", customerId) : null;
      const suppressionKey = trg.suppression_key ?? `trg:${trg.id ?? trgId}`;

      if (store.suppressions.has(suppressionKey)) {
        continue;
      }

      const sendAs = trg.scope === "customer" || customer ? "merchant_on_behalf" : "vera";
      const composed = await composer.composeProactive({
        category,
        merchant,
        trigger: trg,
        customer,
        sendAs,
        now: now.toISOString(),
      });

      if (!composed?.body || !composed.body.trim()) continue;

      const conversationId = `conv_${trgId}_${crypto.randomUUID().slice(0, 8)}`;
      const conv = store.getOrCreateConversation(conversationId, {
        merchant_id: merchantId,
        customer_id: customerId,
        trigger_id: trg.id ?? trgId,
        send_as: sendAs,
      });
      conv.last_bot_body = composed.body;
      conv.turns.push({ from: "vera", body: composed.body, at: now.toISOString() });
      store.suppressions.set(suppressionKey, conversationId);

      actions.push({
        conversation_id: conversationId,
        merchant_id: merchantId,
        customer_id: customerId,
        send_as: sendAs,
        trigger_id: trg.id ?? trgId,
        template_name: composed.template_name ?? "vera_proactive_v1",
        template_params: composed.template_params ?? [],
        body: composed.body,
        cta: composed.cta ?? "open_ended",
        suppression_key: suppressionKey,
        rationale: composed.rationale,
      });
    }

    return res.status(200).json({ actions });
  });

  return router;
}

module.exports = { createTickRouter };
