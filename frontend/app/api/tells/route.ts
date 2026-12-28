export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const incoming = new URL(request.url).searchParams;
  const forwarded = new URLSearchParams();
  for (const name of ["team", "map", "patch"]) {
    const value = incoming.get(name);
    if (value) forwarded.set(name, value);
  }
  if (!forwarded.has("team") || !forwarded.has("map")) {
    return Response.json({ detail: "Both team and map are required" }, { status: 400 });
  }
  const backendUrl = process.env.BACKEND_URL ?? "http://backend:8000";
  try {
    const response = await fetch(`${backendUrl}/tells?${forwarded}`, { cache: "no-store" });
    return Response.json(await response.json(), { status: response.status });
  } catch {
    return Response.json({ detail: "Backend unavailable" }, { status: 503 });
  }
}
