import { NextResponse } from "next/server";
import { db, getUserFromRequest } from "@/lib/dataStore";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const numId = parseInt(id);
  const resource = db.resources.find((r) => r.id === numId);

  if (!resource) {
    return NextResponse.json({ detail: "Resource not found" }, { status: 404 });
  }

  const user = getUserFromRequest(req.headers.get("authorization"));
  if (!user) {
    // Public preview: return outer header/summary only (hide full statutory text & PDF URL)
    return NextResponse.json({
      id: resource.id,
      title: resource.title,
      category: resource.category,
      summary: resource.summary,
      author: resource.author,
      read_time: resource.read_time,
      jurisdiction: resource.jurisdiction,
      created_at: resource.created_at,
      page_count: resource.page_count,
      has_pdf: Boolean(resource.pdf_url),
      locked: true,
    });
  }

  return NextResponse.json({ ...resource, has_pdf: Boolean(resource.pdf_url), locked: false });
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = getUserFromRequest(req.headers.get("authorization"));
    if (!user || user.role !== "admin") {
      return NextResponse.json(
        { detail: "Unauthorized" },
        { status: user ? 403 : 401 }
      );
    }
    const { id } = await params;
    const numId = parseInt(id);
    const resource = db.resources.find((r) => r.id === numId);

    if (!resource) {
      return NextResponse.json({ detail: "Resource not found" }, { status: 404 });
    }

    const body = await req.json();
    Object.assign(resource, body);

    return NextResponse.json(resource);
  } catch (err: any) {
    return NextResponse.json({ detail: err.message || "Failed to update" }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const numId = parseInt(id);
  const idx = db.resources.findIndex((r) => r.id === numId);

  if (idx === -1) {
    return NextResponse.json({ detail: "Resource not found" }, { status: 404 });
  }

  db.resources.splice(idx, 1);
  return new NextResponse(null, { status: 204 });
}
