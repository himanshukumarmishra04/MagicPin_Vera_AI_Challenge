function selectPrimarySignal({ category = {}, merchant = {}, trigger = {}, customer = null }) {
  const kind = trigger?.kind ?? "general_update";
  const payload = trigger?.payload ?? {};
  const signals = Array.isArray(merchant?.signals) ? merchant.signals : [];
  const activeOffers = Array.isArray(merchant?.offers)
    ? merchant.offers.filter((o) => o.status === "active")
    : [];
  const catalogOffers = Array.isArray(category?.offer_catalog) ? category.offer_catalog : [];

  let factAnchor = null;

  if (payload.top_item_id && Array.isArray(category?.digest)) {
    const digestMatch = category.digest.find((d) => d.id === payload.top_item_id);
    if (digestMatch) {
      factAnchor = `${digestMatch.title}${digestMatch.source ? ` (${digestMatch.source})` : ""}`;
    }
  }

  if (!factAnchor && kind.includes("perf") && merchant?.performance) {
    const p = merchant.performance;
    const ctr = typeof p.ctr === "number" ? `${(p.ctr * 100).toFixed(1)}%` : null;
    const peerCtr =
      typeof category?.peer_stats?.avg_ctr === "number"
        ? `${(category.peer_stats.avg_ctr * 100).toFixed(1)}%`
        : null;
    factAnchor = `30d views=${p.views ?? "n/a"}, calls=${p.calls ?? "n/a"}${ctr ? `, CTR=${ctr}` : ""}${
      peerCtr ? ` (peer avg ${peerCtr})` : ""
    }`;
  }

  if (!factAnchor && signals.length > 0) {
    factAnchor = signals[0];
  }

  if (!factAnchor && Object.keys(payload).length > 0) {
    factAnchor = Object.entries(payload)
      .map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : v}`)
      .join(", ");
  }

  const offerAnchor = activeOffers[0]?.title ?? catalogOffers[0]?.title ?? null;

  const customerAnchor = customer
    ? `${customer.identity?.name ?? "customer"} [state=${customer.state ?? "unknown"}, slot=${
        customer.preferences?.preferred_slots ?? "any"
      }]`
    : null;

  return {
    primary_signal: kind,
    fact_anchor: factAnchor,
    offer_anchor: offerAnchor,
    customer_anchor: customerAnchor,
  };
}

module.exports = { selectPrimarySignal };
