const COLLECTIONS = new Set(["expenses", "budgets", "savings-goals", "debts", "recurring-expenses"]);

function createSupabaseService(options = {}) {
  const rawUrl = options.url ?? process.env.SUPABASE_URL ?? "";
  const apiKey = options.apiKey ??
    options.anonKey ??
    (process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || "");
  if (Boolean(rawUrl) !== Boolean(apiKey)) {
    throw new Error("Configure SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY (or SUPABASE_ANON_KEY).");
  }
  const baseUrl = rawUrl.replace(/\/+$/, "");
  const fetchImpl = options.fetch || globalThis.fetch;
  const enabled = Boolean(baseUrl && apiKey);

  if (enabled) {
    const parsedUrl = new URL(baseUrl);
    if (parsedUrl.protocol !== "https:" && parsedUrl.hostname !== "localhost" && parsedUrl.hostname !== "127.0.0.1") {
      throw new Error("SUPABASE_URL must use HTTPS.");
    }
  }

  async function parseBody(response) {
    const text = await response.text();
    if (!text) return null;
    try {
      return JSON.parse(text);
    } catch {
      const error = new Error("Supabase returned an invalid response.");
      error.statusCode = 502;
      throw error;
    }
  }

  async function callAuth(path, { method = "GET", body, accessToken } = {}) {
    const response = await fetchImpl(`${baseUrl}/auth/v1/${path}`, {
      method,
      headers: {
        apikey: apiKey,
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const result = await parseBody(response);
    if (!response.ok) {
      const error = new Error(
        response.status === 401
          ? "Invalid email or password."
          : result?.msg || result?.message || result?.error_description || "Authentication request failed.",
      );
      error.statusCode = response.status === 429 ? 429 : response.status >= 500 ? 503 : response.status;
      throw error;
    }
    return result;
  }

  async function callDatabase(path, { method = "GET", body, accessToken } = {}) {
    const response = await fetchImpl(`${baseUrl}/rest/v1/${path}`, {
      method,
      headers: {
        apikey: apiKey,
        Authorization: `Bearer ${accessToken}`,
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(method === "POST" || method === "PATCH"
          ? { Prefer: "return=representation" }
          : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const result = await parseBody(response);
    if (!response.ok) {
      const error = new Error(
        response.status === 409 || response.status === 412
          ? "This data changed on another device. Reload and try again."
          : response.status === 401 || response.status === 403
            ? "Your session has expired. Sign in again to continue."
            : "Cloud data storage is unavailable. Check the Supabase migration and configuration.",
      );
      error.statusCode = response.status === 409 || response.status === 412
        ? 409
        : response.status === 401 || response.status === 403
          ? 401
          : 503;
      throw error;
    }
    return result;
  }

  function collectionPath(userId, collection, select = "items,revision") {
    if (!COLLECTIONS.has(collection)) throw new Error("Unknown SpendWise data collection.");
    const query = new URLSearchParams({
      select,
      user_id: `eq.${userId}`,
      collection: `eq.${collection}`,
    });
    return `spendwise_user_collections?${query}`;
  }

  return {
    enabled,
    async signUp(email, password, redirectTo) {
      const query = redirectTo ? `?redirect_to=${encodeURIComponent(redirectTo)}` : "";
      const result = await callAuth(`signup${query}`, {
        method: "POST",
        body: { email, password },
      });
      return {
        user: result?.user || null,
        session: result?.access_token && result?.refresh_token ? result : null,
      };
    },
    async signIn(email, password) {
      const result = await callAuth("token?grant_type=password", {
        method: "POST",
        body: { email, password },
      });
      return { user: result?.user || null, session: result };
    },
    verifyEmailToken(tokenHash) {
      return callAuth("verify", {
        method: "POST",
        body: { token_hash: tokenHash, type: "email" },
      });
    },
    async refreshSession(refreshToken) {
      try {
        const result = await callAuth("token?grant_type=refresh_token", {
          method: "POST",
          body: { refresh_token: refreshToken },
        });
        return result?.access_token && result?.refresh_token ? result : null;
      } catch (error) {
        if (error.statusCode === 400 || error.statusCode === 401) return null;
        throw error;
      }
    },
    getUser(accessToken) {
      return callAuth("user", { accessToken });
    },
    async signOut(accessToken) {
      await callAuth("logout", { method: "POST", accessToken });
    },
    async readCollection(userId, collection, accessToken) {
      const rows = await callDatabase(collectionPath(userId, collection), { accessToken });
      if (!Array.isArray(rows) || rows.length === 0) return { items: [], revision: 0 };
      if (!Array.isArray(rows[0].items) || !Number.isInteger(rows[0].revision)) {
        throw Object.assign(new Error("Cloud data has an invalid format."), { statusCode: 503 });
      }
      return rows[0];
    },
    async writeCollection(userId, collection, items, accessToken, previousRevision) {
      if (!COLLECTIONS.has(collection)) throw new Error("Unknown SpendWise data collection.");
      const body = {
        user_id: userId,
        collection,
        items,
        revision: previousRevision + 1,
        updated_at: new Date().toISOString(),
      };
      if (previousRevision === 0) {
        return callDatabase("spendwise_user_collections", {
          method: "POST",
          body,
          accessToken,
        });
      }
      const query = new URLSearchParams({
        user_id: `eq.${userId}`,
        collection: `eq.${collection}`,
        revision: `eq.${previousRevision}`,
      });
      const rows = await callDatabase(`spendwise_user_collections?${query}`, {
        method: "PATCH",
        body,
        accessToken,
      });
      if (!Array.isArray(rows) || rows.length === 0) {
        throw Object.assign(
          new Error("This data changed on another device. Reload and try again."),
          { statusCode: 409 },
        );
      }
      return rows;
    },
  };
}

function createSupabaseCollectionStorage(supabase, userId, collection, tokenState) {
  let revision = 0;
  return {
    async read() {
      const row = await supabase.readCollection(userId, collection, tokenState.accessToken);
      revision = row.revision;
      return row.items;
    },
    async write(items) {
      await supabase.writeCollection(
        userId,
        collection,
        items,
        tokenState.accessToken,
        revision,
      );
      revision += 1;
    },
  };
}

module.exports = { createSupabaseService, createSupabaseCollectionStorage };
