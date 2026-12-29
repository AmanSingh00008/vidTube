function installShutdown(server, disconnect, {
  signals = process, timeoutMs = 10000, onDrain = () => {},
  onFailure = () => { process.exitCode = 1; },
} = {}) {
  let pending;
  function reportFailure(error) {
    try {
      const reported = onFailure(error);
      // A diagnostics callback may use an asynchronous sink. Treat either
      // kind of failure as a nonzero exit without delaying cleanup.
      if (reported && typeof reported.then === "function") {
        Promise.resolve(reported).catch(() => { process.exitCode = 1; });
      }
    } catch { process.exitCode = 1; }
  }
  function shutdown() {
    if (pending) return pending;
    // Store the shared promise before invoking any callback. An onDrain
    // hook or server close callback may synchronously trigger shutdown again.
    let resolvePending, rejectPending;
    pending = new Promise((resolve, reject) => {
      resolvePending = resolve;
      rejectPending = reject;
    });
    (async () => {
      // Readiness must fail before beginning to drain existing connections.
      try {
        const reported = onDrain();
        // State changes that stop new work must happen synchronously. If the
        // hook also returns an asynchronous notification, observe its failure
        // without waiting for the sink or leaking an unhandled rejection.
        if (reported && typeof reported.then === "function") {
          Promise.resolve(reported).catch(reportFailure);
        }
      } catch (error) { reportFailure(error); }
      const timer = setTimeout(() => {
        try { server.closeAllConnections?.(); } catch (error) { reportFailure(error); }
      }, timeoutMs);
      timer.unref?.();
      try {
        await new Promise((resolve, reject) => {
          server.close(error => error && error.code !== "ERR_SERVER_NOT_RUNNING" ? reject(error) : resolve());
          // On runtimes that do not drain idle keep-alive sockets automatically,
          // close them after stopping acceptance; active responses still drain.
          // If idle cleanup fails, keep waiting for the actual close callback.
          try { server.closeIdleConnections?.(); } catch (error) { reportFailure(error); }
        });
      } catch (error) { reportFailure(error); }
      finally {
        clearTimeout(timer);
        try { await disconnect(); } catch (error) { reportFailure(error); }
        signals.off("SIGINT", shutdown);
        signals.off("SIGTERM", shutdown);
      }
    })().then(resolvePending, rejectPending);
    return pending;
  }
  signals.on("SIGINT", shutdown);
  signals.on("SIGTERM", shutdown);
  return shutdown;
}
export { installShutdown };
