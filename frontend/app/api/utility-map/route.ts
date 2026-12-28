export const dynamic = "force-dynamic";

const allowedParameters = [
  "team",
  "map",
  "side",
  "agent",
  "player",
  "skill",
  "patch",
  "second",
] as const;

export async function GET(request: Request) {
  const incomingParameters = new URL(request.url).searchParams;
  const forwardedParameters = new URLSearchParams();

  for (const name of allowedParameters) {
    const value = incomingParameters.get(name);
    if (value) forwardedParameters.set(name, value);
  }

  if (!forwardedParameters.has("team") || !forwardedParameters.has("map")) {
    return Response.json(
      { detail: "Both team and map are required" },
      { status: 400 },
    );
  }

  const backendUrl = process.env.BACKEND_URL ?? "http://backend:8000";

  try {
    const response = await fetch(
      `${backendUrl}/utility-map?${forwardedParameters.toString()}`,
      { cache: "no-store" },
    );
    const body = await response.json();

    return Response.json(body, { status: response.status });
  } catch {
    return Response.json(
      { detail: "Backend unavailable" },
      { status: 503 },
    );
  }
}