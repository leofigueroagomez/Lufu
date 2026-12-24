import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const ATTR_COOKIE = "lf_attr";
const ATTR_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid", "ttclid", "gclid", "promo", "ref"];

/** Refresca la sesión de Supabase y guarda la atribución de marketing (primer toque, 90 días). */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (url && key) {
    const supabase = createServerClient(url, key, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    });
    await supabase.auth.getUser();
  }

  const params = request.nextUrl.searchParams;
  if (!request.cookies.get(ATTR_COOKIE) && ATTR_KEYS.some((k) => params.has(k))) {
    const attr: Record<string, string> = { landing: request.nextUrl.pathname, ts: new Date().toISOString() };
    for (const k of ATTR_KEYS) { const v = params.get(k); if (v) attr[k] = v.slice(0, 120); }
    const ref = request.headers.get("referer");
    if (ref) attr.referrer = ref.slice(0, 200);
    response.cookies.set(ATTR_COOKIE, JSON.stringify(attr), { maxAge: 60 * 60 * 24 * 90, sameSite: "lax", path: "/" });
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/webhooks|api/cron|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml)$).*)"],
};
