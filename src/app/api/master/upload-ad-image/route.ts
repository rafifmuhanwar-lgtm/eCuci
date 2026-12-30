import { NextResponse } from "next/server";
import { getAuthenticatedMasterAdmin } from "@/lib/supabase/master-auth";

const BUCKET = "announcements";

export async function POST(request: Request) {
  const ctx = await getAuthenticatedMasterAdmin();
  if (!ctx) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const formData = await request.formData();
  const file = formData.get("file");
  if (!(file instanceof Blob)) {
    return NextResponse.json(
      { error: "File gambar tidak ditemukan." },
      { status: 400 }
    );
  }

  const { data: bucket } = await ctx.admin.storage.getBucket(BUCKET);
  if (!bucket) {
    const { error: createErr } = await ctx.admin.storage.createBucket(BUCKET, {
      public: true,
      allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
      fileSizeLimit: 2 * 1024 * 1024,
    });
    if (createErr) {
      return NextResponse.json({ error: createErr.message }, { status: 500 });
    }
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const filePath = `ad-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 7)}.jpg`;

  const { error: uploadErr } = await ctx.admin.storage
    .from(BUCKET)
    .upload(filePath, buffer, {
      contentType: file.type || "image/jpeg",
      upsert: false,
    });

  if (uploadErr) {
    return NextResponse.json({ error: uploadErr.message }, { status: 500 });
  }

  const { data: pub } = ctx.admin.storage.from(BUCKET).getPublicUrl(filePath);
  return NextResponse.json({ url: pub.publicUrl });
}
