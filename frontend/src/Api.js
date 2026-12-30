const API_BASE_URL = "http://localhost:8080";

export async function apiFetch(url, options = {}) {
  const token = localStorage.getItem("token");

  const response = await fetch(url, {
    ...options,
    headers: {
      ...(options.headers || {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  // Handle expired or invalid JWT
  if (response.status === 401) {
    localStorage.removeItem("token");
    window.dispatchEvent(new Event("auth-expired"));
  }

  return response;
}

// Extract backend error messages
export async function getApiError(response, fallbackMessage) {
  try {
    const text = await response.text();

    if (!text) return fallbackMessage;

    try {
      const data = JSON.parse(text);
      return data.message || data.error || fallbackMessage;
    } catch {
      return text;
    }
  } catch {
    return fallbackMessage;
  }
}

export { API_BASE_URL };
