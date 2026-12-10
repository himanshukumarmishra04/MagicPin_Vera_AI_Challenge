const express = require("express");
const { createHealthRouter } = require("./routes/health");
const { createContextRouter } = require("./routes/context");
const { createTickRouter } = require("./routes/tick");
const { createReplyRouter } = require("./routes/reply");

function createApp({ store, composer, startTime, metaConfig }) {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  app.use(createHealthRouter({ store, startTime, metaConfig }));
  app.use(createContextRouter({ store }));
  app.use(createTickRouter({ store, composer, maxActions: 20 }));
  app.use(createReplyRouter({ store, composer }));

  return app;
}

module.exports = { createApp };
