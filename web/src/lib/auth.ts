const TOKEN_KEY = "artex_token";

export interface CurrentUser {
  id: string;
  name: string;
  username: string;
  email: string;
  avatar: string;
  role: string;
}

export const auth = {
  getToken(): string | null {
    if (typeof window === "undefined") return null;
    return process.env.NEXT_PUBLIC_MOCK === "1" ? (localStorage.getItem(TOKEN_KEY) ?? "mock-demo") : null;
  },

  setToken(token: string): void {
    if (process.env.NEXT_PUBLIC_MOCK === "1") localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY); // retire any legacy JavaScript-readable token
  },

  async clearToken(): Promise<void> {
    localStorage.removeItem(TOKEN_KEY);
    if (process.env.NEXT_PUBLIC_MOCK !== "1") {
      const response = await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
      if (!response.ok) throw new Error("Sign-out failed");
    }
  },

  // 从 JWT payload 的 sub 字段解析当前用户，仅用于展示，不做签名验证。
  getCurrentUser(): CurrentUser | null {
    if (process.env.NEXT_PUBLIC_MOCK !== "1") return null;
    const token = this.getToken();
    if (!token) return null;
    try {
      const parts = token.split(".");
      if (parts.length !== 3) return null;
      // base64url → base64
      const payload = JSON.parse(atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")));
      const username: string = payload.sub ?? "ARTEX";
      const role: string = payload.role ?? "viewer";
      return { id: "1", name: username, username, email: "", avatar: "", role };
    } catch {
      return null;
    }
  },
};
