// Opened from the server (npm start in backend/) the pages use the real database.
// Opened by double-clicking index.html they run as a demo with sample data in the browser.
window.CONFIG = { USE_MOCK: location.protocol === "file:", API_URL: location.origin + "/api" };
