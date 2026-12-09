import { apiRequest } from './http.js';

export function fetchMatches() {
  return apiRequest('/api/matches');
}

export function fetchMatchByCode(code) {
  return apiRequest(`/api/matches/${encodeURIComponent(code)}`);
}

export function createMatch(payload) {
  return apiRequest('/api/matches', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateMatchSettings(code, payload) {
  return apiRequest(`/api/matches/${encodeURIComponent(code)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function joinMatchByLink(code, payload) {
  return apiRequest(`/api/matches/${encodeURIComponent(code)}/join`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function addPlayerManually(code, payload) {
  return apiRequest(`/api/matches/${encodeURIComponent(code)}/players`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function movePlayerTeam(code, playerId) {
  return apiRequest(
    `/api/matches/${encodeURIComponent(code)}/players/${encodeURIComponent(playerId)}/move`,
    { method: 'PATCH' }
  );
}

export function removePlayerFromMatch(code, playerId) {
  return apiRequest(
    `/api/matches/${encodeURIComponent(code)}/players/${encodeURIComponent(playerId)}`,
    { method: 'DELETE' }
  );
}

export function flipMatchToss(code, payload) {
  return apiRequest(`/api/matches/${encodeURIComponent(code)}/toss/flip`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function submitTossDecision(code, payload) {
  return apiRequest(`/api/matches/${encodeURIComponent(code)}/toss/decision`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function startMatchInnings(code, payload) {
  return apiRequest(`/api/matches/${encodeURIComponent(code)}/start`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function recordBall(code, payload) {
  return apiRequest(`/api/matches/${encodeURIComponent(code)}/balls`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function assignNextBatter(code, playerId) {
  return apiRequest(`/api/matches/${encodeURIComponent(code)}/next-batter`, {
    method: 'POST',
    body: JSON.stringify({ playerId }),
  });
}

export function assignNextBowler(code, playerId) {
  return apiRequest(`/api/matches/${encodeURIComponent(code)}/next-bowler`, {
    method: 'POST',
    body: JSON.stringify({ playerId }),
  });
}

export function undoLastBall(code) {
  return apiRequest(`/api/matches/${encodeURIComponent(code)}/balls/last`, {
    method: 'DELETE',
  });
}
