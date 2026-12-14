"use client";

import { useEffect, useState } from "react";

import { api } from "@/lib/api";
import { auth, type CurrentUser } from "@/lib/auth";

const FALLBACK: CurrentUser = { id: "1", name: "ARTEX", username: "artex", email: "", avatar: "", role: "operator" };

export function useCurrentUser(): CurrentUser {
  const [user, setUser] = useState<CurrentUser>(FALLBACK);

  useEffect(() => {
    const u = auth.getCurrentUser();
    if (u) setUser(u);
    else
      void api
        .me()
        .then((me) =>
          setUser({ id: "1", name: me.username, username: me.username, role: me.role, email: "", avatar: "" }),
        )
        .catch(() => setUser(FALLBACK));
  }, []);

  return user;
}
