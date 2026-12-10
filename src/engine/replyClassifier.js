const AUTO_REPLY_PATTERNS = [
  /thank(s| you) for (contacting|messaging|reaching out)/i,
  /we are currently closed/i,
  /auto(-|\s)?reply/i,
  /out of office/i,
  /automated assistant/i,
  /aapki jaankari ke liye.*shukriya/i,
];

const HOSTILE_OR_OPTOUT_PATTERNS = [
  /\b(stop|unsubscribe|not interested|don't message|do not contact|remove me|useless spam)\b/i,
  /\b(idiot|stupid|shut up|bakwas|spam)\b/i,
];

const OFF_TOPIC_PATTERNS = [
  /\b(gst|tax|income tax|itr|loan|payroll|legal advice|file my)\b/i,
];

const COMMITMENT_PATTERNS = [
  /\b(ok|okay|yes|haan|sure|let's do it|lets do it|go ahead|do it|what's next|whats next|send me)\b/i,
];

function classifyReply(message, conv) {
  const text = String(message ?? "").trim();
  const norm = text.toLowerCase();

  const priorInbound = conv.turns
    .filter((t) => t.from === "merchant")
    .map((t) => t.body.trim().toLowerCase());
  const repeatedSameMessage = priorInbound.filter((m) => m === norm).length >= 1;

  if (repeatedSameMessage || AUTO_REPLY_PATTERNS.some((rx) => rx.test(text))) {
    return "auto_reply";
  }
  if (HOSTILE_OR_OPTOUT_PATTERNS.some((rx) => rx.test(text))) {
    return "hostile_or_opt_out";
  }
  if (OFF_TOPIC_PATTERNS.some((rx) => rx.test(text))) {
    return "off_topic";
  }
  if (COMMITMENT_PATTERNS.some((rx) => rx.test(text))) {
    return "commitment";
  }
  return "general";
}

module.exports = { classifyReply };
