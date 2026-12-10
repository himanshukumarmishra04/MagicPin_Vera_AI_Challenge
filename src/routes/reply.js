const express = require("express");
const { classifyReply } = require("../engine/replyClassifier");

function createReplyRouter({ store, composer }) {
  const router = express.Router();

  router.post("/v1/reply", async (req, res) => {
    const { conversation_id, merchant_id, customer_id, from_role, message, received_at, turn_number } =
      req.body ?? {};

    if (!conversation_id) {
      return res.status(400).json({ error: "conversation_id is required" });
    }

    const conv = store.getOrCreateConversation(conversation_id, {
      merchant_id: merchant_id ?? null,
      customer_id: customer_id ?? null,
    });

    const inboundText = String(message ?? "").trim();
    const categoryKind = classifyReply(inboundText, conv);
    conv.turns.push({
      from: from_role ?? "merchant",
      body: inboundText,
      turn_number: turn_number ?? conv.turns.length + 1,
      at: received_at ?? new Date().toISOString(),
    });

    if (categoryKind === "auto_reply") {
      return res.status(200).json({
        action: "end",
        rationale: "Detected automated or repeated canned reply; ending conversation without burning extra turns.",
      });
    }

    if (categoryKind === "hostile_or_opt_out") {
      return res.status(200).json({
        action: "end",
        rationale: "Merchant opted out or sent hostile message; exiting politely.",
      });
    }

    const merchant = store.getContext("merchant", conv.merchant_id);
    const trigger = store.getContext("trigger", conv.trigger_id);
    const categorySlug = merchant?.category_slug ?? trigger?.payload?.category ?? null;
    const category = store.getContext("category", categorySlug);
    const customer = conv.customer_id ? store.getContext("customer", conv.customer_id) : null;

    const composed = await composer.composeReply({
      category,
      merchant,
      trigger,
      customer,
      conversation: conv,
      inboundText,
      intent: categoryKind,
      disallowBody: conv.last_bot_body,
    });

    if (!composed?.body || composed.body.trim() === conv.last_bot_body) {
      return res.status(200).json({
        action: "end",
        rationale: "Avoiding duplicate body or empty reply.",
      });
    }

    conv.last_bot_body = composed.body.trim();
    conv.turns.push({ from: "vera", body: conv.last_bot_body, at: new Date().toISOString() });

    return res.status(200).json({
      action: "send",
      body: conv.last_bot_body,
      cta: composed.cta ?? "open_ended",
      rationale: composed.rationale,
    });
  });

  return router;
}

module.exports = { createReplyRouter };
