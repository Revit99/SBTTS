async function request(path: string, token?: string, method = "GET", data?: unknown): Promise<Response> {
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
  return response;
}

export async function api<T>(path: string, token?: string, method = "GET", data?: unknown): Promise<T> {
  return (await request(path, token, method, data)).json();
}

export async function downloadEmployeeSummaries(query: string, token: string) {
  const response = await request("/reports/employees.xlsx" + query, token);
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = "employee-summaries.xlsx";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong.";
}
