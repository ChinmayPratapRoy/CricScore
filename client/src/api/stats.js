import { apiRequest } from './http.js';

export function fetchCareerStats() {
  return apiRequest('/api/stats');
}

export function claimPlayerProfile(playerName) {
  return apiRequest('/api/stats/claim', {
    method: 'POST',
    body: JSON.stringify({ playerName }),
  });
}
