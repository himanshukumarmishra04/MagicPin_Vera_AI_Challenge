const express = require("express");

function createHealthRouter({ store, startTime, metaConfig }) {
  const router = express.Router();

  router.get("/v1/healthz", (_req, res) => {
    res.status(200).json({
      status: "ok",
      uptime_seconds: Math.floor((Date.now() - startTime) / 1000),
      contexts_loaded: store.getCountsByScope(),
    });
  });

  router.get("/v1/metadata", (_req, res) => {
    res.status(200).json({
      team_name: metaConfig.team_name,
      team_members: metaConfig.team_members,
      model: metaConfig.model,
      approach: metaConfig.approach,
      contact_email: metaConfig.contact_email,
      version: metaConfig.version,
      submitted_at: metaConfig.submitted_at,
    });
  });

  router.post("/v1/teardown", (_req, res) => {
    store.reset();
    res.status(200).json({ ok: true, wiped: true });
  });

  return router;
}

module.exports = { createHealthRouter };
