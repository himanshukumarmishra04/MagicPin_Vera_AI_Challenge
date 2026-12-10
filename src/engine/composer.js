const { selectPrimarySignal } = require("./signalSelector");
const { applyGuardrails } = require("./guardrails");

class VeraComposer {
  constructor({ llmClient = null, model = "deterministic-rules" } = {}) {
    this.llmClient = llmClient;
    this.model = model;
  }

  async composeProactive({ category, merchant, trigger, customer, sendAs, now }) {
    const selection = selectPrimarySignal({ category, merchant, trigger, customer });
    const merchantName = merchant?.identity?.name ?? merchant?.merchant_id ?? "there";
    const ownerName = merchant?.identity?.owner_first_name ?? merchantName;
    const kind = trigger?.kind ?? "update";

    if (this.llmClient) {
      try {
        const out = await this.llmClient.completeJson({
          model: this.model,
          temperature: 0,
          system: this.systemPrompt(category, sendAs),
          user: JSON.stringify({
            mode: "proactive",
            now,
            send_as: sendAs,
            selected_signal: selection,
            category,
            merchant,
            trigger,
            customer,
          }),
        });

        const guarded = applyGuardrails({
          body: out?.body,
          cta: out?.cta,
          category,
          disallowBody: null,
        });

        if (guarded.valid) {
          return {
            body: guarded.body,
            template_name:
              out.template_name ||
              (sendAs === "merchant_on_behalf" ? "merchant_customer_nudge_v1" : "vera_proactive_v1"),
            template_params: Array.isArray(out.template_params) ? out.template_params : [ownerName],
            cta: guarded.cta,
            rationale:
              out.rationale || `Focused on ${selection.primary_signal}: ${selection.fact_anchor || "context"}`,
          };
        }
      } catch (_err) {
        // Fall through to deterministic grounded template
      }
    }

    if (sendAs === "merchant_on_behalf" && customer) {
      const custName = customer.identity?.name ?? "there";
      const prefSlot = customer.preferences?.preferred_slots
        ? ` (${customer.preferences.preferred_slots})`
        : "";
      const offerPart = selection.offer_anchor ? ` Offer: ${selection.offer_anchor}.` : "";
      const fallbackCust = applyGuardrails({
        body: `Hi ${custName}, ${merchantName} here — following up on ${kind.replace(/_/g, " ")}${prefSlot}.${offerPart} Would a slot this week work for you? Reply YES or share a time.`,
        cta: "open_ended",
        category,
        disallowBody: null,
      });

      return {
        body: fallbackCust.body,
        template_name: "merchant_customer_nudge_v1",
        template_params: [custName, merchantName],
        cta: fallbackCust.cta,
        rationale: `Customer-facing outreach for ${custName} grounded in ${kind} and ${merchantName} context.`,
      };
    }

    const parts = [`${ownerName}, quick note on ${kind.replace(/_/g, " ")}`];
    if (selection.fact_anchor) parts.push(selection.fact_anchor);
    if (selection.offer_anchor) parts.push(`active/catalog option: ${selection.offer_anchor}`);
    if (selection.customer_anchor) parts.push(`patient/customer context: ${selection.customer_anchor}`);

    const fallbackMerchant = applyGuardrails({
      body: `${parts.join(" — ")}. Want me to draft the next step for ${merchantName}? Reply YES or share what you prefer.`,
      cta: "binary_yes_stop",
      category,
      disallowBody: null,
    });

    return {
      body: fallbackMerchant.body,
      template_name: "vera_proactive_v1",
      template_params: [ownerName, kind],
      cta: fallbackMerchant.cta,
      rationale: `Grounded in primary signal ${selection.primary_signal} and verified context fields.`,
    };
  }

  async composeReply({ category, merchant, trigger, customer, conversation, intent, inboundText, disallowBody }) {
    const ownerName = merchant?.identity?.owner_first_name ?? merchant?.identity?.name ?? "there";
    const selection = selectPrimarySignal({ category, merchant, trigger, customer });

    if (intent === "off_topic") {
      const guarded = applyGuardrails({
        body: `I can't help with that request — I only help with your ${
          category?.slug ?? merchant?.category_slug ?? "business"
        } profile, offers, and customer engagement on magicpin. Want to check your listing performance or offers instead?`,
        cta: "open_ended",
        category,
        disallowBody,
      });
      return {
        body: guarded.body,
        cta: guarded.cta,
        rationale: "Declined out-of-scope topic cleanly without fabricating answers and steered back to core Vera capabilities.",
      };
    }

    if (intent === "commitment") {
      const nextStep = selection.offer_anchor
        ? `preparing a draft around "${selection.offer_anchor}"`
        : "putting together the next concrete step";
      const guarded = applyGuardrails({
        body: `Done, ${ownerName} — ${nextStep} based on "${inboundText}". Reply YES to confirm or share any specific detail you want included.`,
        cta: "binary_yes_stop",
        category,
        disallowBody,
      });
      return {
        body: guarded.body,
        cta: guarded.cta,
        rationale: "Moved directly to execution after merchant commitment without re-qualifying.",
      };
    }

    if (this.llmClient) {
      try {
        const out = await this.llmClient.completeJson({
          model: this.model,
          temperature: 0,
          system: this.systemPrompt(category, conversation?.send_as ?? "vera"),
          user: JSON.stringify({
            mode: "reply",
            intent,
            inbound_text: inboundText,
            selected_signal: selection,
            recent_turns: conversation?.turns?.slice(-6) ?? [],
            category,
            merchant,
            trigger,
            customer,
          }),
        });

        const guarded = applyGuardrails({
          body: out?.body,
          cta: out?.cta,
          category,
          disallowBody,
        });

        if (guarded.valid) {
          return {
            body: guarded.body,
            cta: guarded.cta,
            rationale: out.rationale || `Contextual reply for intent ${intent}`,
          };
        }
      } catch (_err) {
        // Fall through to deterministic reply
      }
    }

    const detailHint = selection.fact_anchor ? ` (${selection.fact_anchor})` : "";
    const fallbackReply = applyGuardrails({
      body: `Got it, ${ownerName} — on "${inboundText}"${detailHint}, I can draft a tailored follow-up or check your listing details. Want me to send a draft now?`,
      cta: "open_ended",
      category,
      disallowBody,
    });

    return {
      body: fallbackReply.body,
      cta: fallbackReply.cta,
      rationale: `Answered general merchant reply using ${selection.primary_signal} context and a low-friction next step.`,
    };
  }

  systemPrompt(category, sendAs) {
    const voice = category?.voice ?? {};
    return [
      "You are Vera, magicpin's merchant assistant on WhatsApp.",
      `send_as=${sendAs}.`,
      `Category=${category?.slug ?? "general"}, tone=${voice.tone ?? "practical"}, taboos=${JSON.stringify(voice.taboos ?? [])}.`,
      "Use ONLY facts, numbers, dates, offers, and citations present in the provided JSON. Never invent numbers, stats, or claims.",
      "Match the merchant or customer language preference (Hindi-English mix is encouraged when appropriate).",
      "Keep the message concise, natural, and easy to reply to, with at most one clear CTA (or none for pure information).",
      'Return strictly valid JSON: {"body": "...", "template_name": "...", "template_params": [...], "cta": "open_ended|binary_yes_stop|none", "rationale": "..."}',
    ].join(" ");
  }
}

module.exports = { VeraComposer };
