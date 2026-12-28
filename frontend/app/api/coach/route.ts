export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const backendUrl = process.env.BACKEND_URL ?? "http://backend:8000";
  try {
    const response = await fetch(`${backendUrl}/coach`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: await request.text(),
      cache: "no-store",
    });
    return Response.json(await response.json(), { status: response.status });
  } catch {
    return Response.json({ detail: "Backend unavailable" }, { status: 503 });
  }
}
