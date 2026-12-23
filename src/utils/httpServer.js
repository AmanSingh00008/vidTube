export function configureHttpServer(server) {
  // Bound header and body receive time without timing out response generation.
  server.headersTimeout = 15_000;
  server.requestTimeout = 300_000;
  server.keepAliveTimeout = 5_000;
  return server;
}
