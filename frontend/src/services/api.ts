export async function api<T>(path: string, token?: string, method = "GET", data?: unknown): Promise<T> {
  const headers = new Headers({ Accept: "application/json" });
  if (token) headers.set("Authorization", "Bearer " + token);
  if (data !== undefined) headers.set("Content-Type", "application/json");

  const response = await fetch("/api" + path, {
    method,
    headers,
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  if (response.status === 401 && token) window.dispatchEvent(new Event("sptts:signout"));
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    const detail = payload?.detail;
    const message = Array.isArray(detail) ? detail.map(entry => entry.msg).join(". ") : detail;
    throw new Error(typeof message === "string" ? message : "Request failed (" + response.status + ")");
  }
  return response.json();
}

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong.";
}
