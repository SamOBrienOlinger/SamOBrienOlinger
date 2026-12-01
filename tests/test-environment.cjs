const port = Number(process.env.PORT || 4173);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be a valid TCP port.');
}

const externalURL = process.env.TEST_BASE_URL || process.env.BASE_URL;
const target = new URL(externalURL || `http://127.0.0.1:${port}/`);
if (!['http:', 'https:'].includes(target.protocol)) {
  throw new Error('TEST_BASE_URL must be an HTTP or HTTPS site address.');
}
target.search = '';
target.hash = '';
if (!target.pathname.endsWith('/')) target.pathname += '/';

module.exports = { baseURL: target.href, port, useExistingServer: Boolean(externalURL) };
