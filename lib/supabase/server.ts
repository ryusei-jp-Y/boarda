type SupabaseRequestOptions = {
  method?: "GET" | "POST";
  query?: string;
  body?: unknown;
};

export type SupabaseRestError = {
  code?: string;
  details?: string;
  hint?: string;
  message?: string;
};

function getSupabaseServerConfig() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("Supabase server environment variables are not configured.");
  }

  return {
    supabaseUrl: supabaseUrl.replace(/\/$/, ""),
    serviceRoleKey,
  };
}

export async function requestSupabaseRest<T>(
  path: string,
  options: SupabaseRequestOptions = {},
): Promise<T> {
  const { supabaseUrl, serviceRoleKey } = getSupabaseServerConfig();
  const query = options.query ? `?${options.query}` : "";
  const response = await fetch(`${supabaseUrl}/rest/v1/${path}${query}`, {
    method: options.method ?? "GET",
    headers: {
      apikey: serviceRoleKey,
      authorization: `Bearer ${serviceRoleKey}`,
      "content-type": "application/json",
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    cache: "no-store",
  });

  if (!response.ok) {
    let payload: SupabaseRestError = {};

    try {
      payload = (await response.json()) as SupabaseRestError;
    } catch {
      payload = {
        message: response.statusText,
      };
    }

    throw new Error(payload.message ?? "Supabase request failed.", {
      cause: payload,
    });
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export async function callSupabaseRpc<T>(
  functionName: string,
  body: Record<string, unknown>,
): Promise<T> {
  return requestSupabaseRest<T>(`rpc/${functionName}`, {
    method: "POST",
    body,
  });
}

export function isMissingServerConfig(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.message === "Supabase server environment variables are not configured." ||
      error.message === "ANONYMOUS_ID_HASH_SECRET is not configured.")
  );
}

export function getSupabaseErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    const cause = error.cause as SupabaseRestError | undefined;

    return cause?.message ?? error.message;
  }

  return "Unknown Supabase error.";
}
