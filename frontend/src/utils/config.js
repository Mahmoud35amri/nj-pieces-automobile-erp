// Backend origin (the API base is `${API_ORIGIN}/api`, matching src/api.js).
export const API_ORIGIN = 'http://localhost:5000';

// Resolve an uploaded asset path (e.g. "/uploads/logo.png") to an absolute URL.
export const assetUrl = (path) => (path ? `${API_ORIGIN}${path}` : null);
