// Process-wide singletons wired up in server.js (kept tiny on purpose).
export const ctx = {
  bus: null, // pub/sub (local or Redis)
  hub: null, // WebSocket hub
  commentary: null, // CommentaryQueue
  simulator: null, // SimulatorManager
  chatLimiter: null,
};
