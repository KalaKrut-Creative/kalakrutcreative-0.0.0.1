const functions = require('firebase-functions');

exports.server = functions.https.onRequest(async (req, res) => {
  const { default: app } = await import('../server.js');
  return app(req, res);
});
