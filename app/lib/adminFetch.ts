// fetch() for the admin area: sends the signed-in user's token, and returns to the sign-in page
// when the server no longer accepts it.
export async function adminFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  let token: string | undefined;
  try { token = JSON.parse(localStorage.getItem("admin_user") ?? "null")?.token; } catch { /* storage blocked */ }
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const res = await fetch(url, { ...init, headers });
  if (res.status === 401 && window.location.pathname.startsWith("/admin")) {
    try { localStorage.removeItem("admin_user"); } catch { /* storage blocked */ }
    window.location.assign("/admin/login");
  }
  return res;
}
