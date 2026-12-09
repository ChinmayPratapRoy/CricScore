import { useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import { getApiBaseUrl } from '../api/http.js';

export function useMatchSocket(matchCode, { onMatchUpdated, onToss, onReconnectFetch, onCelebration }) {
  const handlersRef = useRef({ onMatchUpdated, onToss, onReconnectFetch, onCelebration });
  handlersRef.current = { onMatchUpdated, onToss, onReconnectFetch, onCelebration };

  useEffect(() => {
    if (!matchCode) return undefined;

    const baseUrl = getApiBaseUrl();
    const socket = io(baseUrl || undefined, {
      transports: ['websocket', 'polling'],
      reconnection: true,
    });

    const joinRoom = () => {
      socket.emit('match:join-room', { matchCode });
    };

    let hasConnectedOnce = false;
    socket.on('connect', () => {
      joinRoom();
      if (hasConnectedOnce && handlersRef.current.onReconnectFetch) {
        handlersRef.current.onReconnectFetch();
      }
      hasConnectedOnce = true;
    });

    socket.on('match:updated', (payload) => {
      if (payload?.match && handlersRef.current.onMatchUpdated) {
        handlersRef.current.onMatchUpdated(payload);
      }
    });

    socket.on('match:toss', (payload) => {
      if (payload && handlersRef.current.onToss) {
        handlersRef.current.onToss(payload);
      }
    });

    socket.on('match:celebration', (payload) => {
      if (payload && handlersRef.current.onCelebration) {
        handlersRef.current.onCelebration(payload);
      }
    });

    return () => {
      socket.emit('match:leave-room', { matchCode });
      socket.disconnect();
    };
  }, [matchCode]);
}
