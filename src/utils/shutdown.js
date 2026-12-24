function installShutdown(server, disconnect, {
  signals = process, timeoutMs = 10000,
  onFailure = () => { process.exitCode = 1; },
} = {}) {
  let pending;
  function shutdown() {
    if (pending) return pending;
    pending = (async () => {
      const timer = setTimeout(() => server.closeAllConnections?.(), timeoutMs);
      timer.unref?.();
      try {
        await new Promise((resolve, reject) => {
          server.close(error => error && error.code !== "ERR_SERVER_NOT_RUNNING" ? reject(error) : resolve());
          // On runtimes that do not drain idle keep-alive sockets automatically,
          // close them after stopping acceptance; active responses still drain.
          server.closeIdleConnections?.();
        });
      } catch (error) { onFailure(error); }
      finally {
        clearTimeout(timer);
        try { await disconnect(); } catch (error) { onFailure(error); }
        signals.off("SIGINT", shutdown);
        signals.off("SIGTERM", shutdown);
      }
    })();
    return pending;
  }
  signals.on("SIGINT", shutdown);
  signals.on("SIGTERM", shutdown);
  return shutdown;
}
export { installShutdown };
