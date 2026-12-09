import { isValidMatchCode, normalizeMatchCode } from '../engine/matchCode.js';

export function registerMatchSocketHandlers(io) {
  io.on('connection', (socket) => {
    socket.on('match:join-room', (payload) => {
      const code = normalizeMatchCode(payload?.matchCode);
      if (!isValidMatchCode(code)) return;
      socket.join(`match:${code}`);
    });

    socket.on('match:leave-room', (payload) => {
      const code = normalizeMatchCode(payload?.matchCode);
      if (!isValidMatchCode(code)) return;
      socket.leave(`match:${code}`);
    });
  });
}
