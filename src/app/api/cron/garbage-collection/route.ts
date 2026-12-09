import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";

/**
 * GET /api/cron/garbage-collection
 * Triggered daily by Supabase pg_cron (`blindside-daily-garbage-collection`).
 * Safely removes expired student ID card images from the private `student-ids`
 * Supabase Storage bucket via the Storage API (preventing orphaned S3 objects),
 * while preserving the DB audit row and unique `barcode_roll_number`.
 */
export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get("authorization");
    const { searchParams } = new URL(request.url);
    const secretParam = searchParams.get("secret") || searchParams.get("key");
    const cronSecret = process.env.CRON_SECRET;

    if (cronSecret && authHeader !== `Bearer ${cronSecret}` && secretParam !== cronSecret) {
      return NextResponse.json({ message: "Unauthorized." }, { status: 401 });
    }

    const supabase = createAdminClient();
    const now = new Date().toISOString();

    const verifiedRetentionDays = Number(process.env.ID_CARD_VERIFIED_RETENTION_DAYS || 7);
    const closedRetentionDays = Number(process.env.ID_CARD_CLOSED_RETENTION_DAYS || 3);

    const verifiedCutoff = new Date(
      Date.now() - verifiedRetentionDays * 24 * 60 * 60 * 1000
    ).toISOString();
    const closedCutoff = new Date(
      Date.now() - closedRetentionDays * 24 * 60 * 60 * 1000
    ).toISOString();

    const [{ data: staleVerified, error: errV }, { data: staleClosed, error: errC }] =
      await Promise.all([
        supabase
          .from("university_id_verifications")
          .select("id, id_card_image_path")
          .in("status", ["auto_verified", "approved"])
          .not("id_card_image_path", "is", null)
          .lt("reviewed_at", verifiedCutoff),
        supabase
          .from("university_id_verifications")
          .select("id, id_card_image_path")
          .in("status", ["rejected", "revoked"])
          .not("id_card_image_path", "is", null)
          .lt("updated_at", closedCutoff),
      ]);

    if (errV || errC) {
      console.error("Failed to query stale ID card images:", errV || errC);
      return NextResponse.json(
        { message: "Failed to query expired ID card records." },
        { status: 500 }
      );
    }

    const toPurge = [...(staleVerified || []), ...(staleClosed || [])].filter((row) =>
      Boolean(row.id_card_image_path)
    );

    let idCardImagesPurged = 0;

    if (toPurge.length > 0) {
      const paths = toPurge.map((r) => r.id_card_image_path as string);
      const ids = toPurge.map((r) => r.id);

      const { error: removeErr } = await supabase.storage
        .from("student-ids")
        .remove(paths);

      if (removeErr) {
        console.error("Failed to remove expired ID card files from storage:", removeErr);
        return NextResponse.json(
          { message: "Storage removal failed.", error: removeErr.message },
          { status: 500 }
        );
      }

      const { error: clearErr } = await supabase
        .from("university_id_verifications")
        .update({
          id_card_image_path: null,
          image_purged_at: now,
          updated_at: now,
        })
        .in("id", ids);

      if (clearErr) {
        console.error("Files removed from storage, but failed to update DB rows:", clearErr);
        return NextResponse.json(
          { message: "Storage files removed, DB update failed." },
          { status: 500 }
        );
      }

      idCardImagesPurged = ids.length;
    }

    return NextResponse.json({
      success: true,
      idCardImagesPurged,
      verifiedRetentionDays,
      closedRetentionDays,
    });
  } catch (err: unknown) {
    console.error("Error in garbage-collection cron handler:", err);
    return NextResponse.json({ message: "Internal server error." }, { status: 500 });
  }
}
