import { NextResponse } from "next/server";
import { db, getUserFromRequest, LegalResource } from "@/lib/dataStore";

export async function GET(req: Request) {
  const user = getUserFromRequest(req.headers.get("authorization"));
  if (!user) {
    // Public preview: return outer metadata only (hide full content & PDF URLs until signed in)
    const previewList = db.resources.map((r) => ({
      id: r.id,
      title: r.title,
      category: r.category,
      summary: r.summary,
      author: r.author,
      read_time: r.read_time,
      jurisdiction: r.jurisdiction,
      created_at: r.created_at,
      page_count: r.page_count,
      has_pdf: Boolean(r.pdf_url),
      locked: true,
    }));
    return NextResponse.json(previewList);
  }
  return NextResponse.json(
    db.resources.map((r) => ({ ...r, has_pdf: Boolean(r.pdf_url), locked: false }))
  );
}

export async function POST(req: Request) {
  try {
    const user = getUserFromRequest(req.headers.get("authorization"));
    if (!user || user.role !== "admin") {
      return NextResponse.json(
        { detail: "Unauthorized" },
        { status: user ? 403 : 401 }
      );
    }
    const body = await req.json();
    const newRes: LegalResource = {
      id: db.resources.length ? Math.max(...db.resources.map((r) => r.id)) + 1 : 1,
      title: body.title || "Untitled Document",
      category: body.category || "General",
      summary: body.summary || "",
      content: body.content || "",
      author: body.author || "Legal Desk",
      read_time: body.read_time || "5 min read",
      jurisdiction: body.jurisdiction || "National",
      created_at: new Date().toISOString(),
    };

    db.resources.push(newRes);
    return NextResponse.json(newRes, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ detail: err.message || "Failed to create resource" }, { status: 500 });
  }
}
