export const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
// Pages rendered on the server cannot use a relative address such as "/api".
const BASE = typeof window === "undefined" && API.startsWith("/")
  ? (process.env.API_INTERNAL_URL ?? "http://127.0.0.1:8000") : API;

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

function detail(body: unknown): string | null {
  if (typeof body !== "object" || body === null || !("detail" in body)) return null;
  const value = body.detail;
  return typeof value === "string" ? value : JSON.stringify(value);
}

/** Fetch JSON from the API; throws ApiError with the server's reason. */
export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${BASE}${path}`, { cache: "no-store", ...init });
  } catch {
    throw new ApiError(`Cannot reach the API at ${API}. Is the backend running?`, 0);
  }
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(detail(body) ?? response.statusText, response.status);
  return body as T;
}

export function postJson<T>(path: string, data: unknown): Promise<T> {
  return api<T>(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(data),
  });
}

/** POST a form and report the upload share (0 to 1), which fetch cannot do. */
export function upload<T>(path: string, body: FormData, onProgress: (done: number) => void): Promise<T> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", `${API}${path}`);
    request.responseType = "json";
    request.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(e.loaded / e.total); };
    request.onerror = () => reject(new ApiError("The upload failed. Check your connection and try again.", 0));
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) resolve(request.response as T);
      else reject(new ApiError(detail(request.response) ?? "The upload failed.", request.status));
    };
    request.send(body);
  });
}
