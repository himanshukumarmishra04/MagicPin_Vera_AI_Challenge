const express = require("express");

function createContextRouter({ store }) {
  const router = express.Router();

  router.post("/v1/context", (req, res) => {
    const { scope, context_id, version, payload } = req.body ?? {};
    const result = store.upsertContext({
      scope,
      context_id,
      version: Number(version),
      payload,
    });
    return res.status(result.httpStatus).json(result.body);
  });

  return router;
}

module.exports = { createContextRouter };
