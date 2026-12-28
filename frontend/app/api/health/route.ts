export const dynamic = "force-dynamic";

export async function GET() {
  const backendUrl = process.env.BACKEND_URL ?? "http://backend:8000";

  try {
    const response = await fetch(`${backendUrl}/health`, { cache: "no-store" });
    const body = await response.json();

    return Response.json(body, { status: response.status });
  } catch {
    return Response.json(
      { status: "error", detail: "Backend unavailable" },
      { status: 503 },
    );
  }
}