import { cookies } from "next/headers";

export const dynamic = "force-dynamic";

async function forward(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const backendUrl = process.env.BACKEND_URL ?? "http://backend:8000";
  const owner = (await cookies()).get("gs_workspace")?.value;
  if (!owner) return Response.json({ detail: "Reload the page, then try again." }, { status: 400 });
  const path = (await params).path.map(encodeURIComponent).join("/");
  try {
    const response = await fetch(`${backendUrl}/store/${path}`, {
      method: request.method,
      headers: { "Content-Type": "application/json", "X-Workspace-Id": owner },
      body: request.method === "POST" || request.method === "PATCH" ? await request.text() : undefined,
      cache: "no-store",
    });
    return Response.json(await response.json(), { status: response.status });
  } catch {
    return Response.json({ detail: "Backend unavailable" }, { status: 503 });
  }
}

export { forward as DELETE, forward as GET, forward as PATCH, forward as POST };
