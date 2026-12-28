export const dynamic = "force-dynamic";

export async function GET() {
  const backendUrl = process.env.BACKEND_URL ?? "http://backend:8000";

  try {
    const response = await fetch(`${backendUrl}/utility-map/filters`, {
      cache: "no-store",
    });
    const body = await response.json();

    return Response.json(body, { status: response.status });
  } catch {
    return Response.json(
      { detail: "Backend unavailable" },
      { status: 503 },
    );
  }
}