import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import { createAdminClient } from "@/lib/supabase/server";
import { sendEmail } from "@/lib/services/resendService";
import { generateVerificationEmailHtml } from "@/lib/services/verificationEmailTemplate";
import webpush from "web-push";

if (process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
  webpush.setVapidDetails(
    "mailto:support@blindside.in",
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
    process.env.VAPID_PRIVATE_KEY
  );
}

export async function POST(request: NextRequest) {
  const isAuth = await verifyAdminRequest(request);
  if (!isAuth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { verification_id, action, admin_notes } = body as {
      verification_id?: string;
      action?: "approve" | "reject" | "revoke";
      admin_notes?: string;
    };

    if (!verification_id || !action || !["approve", "reject", "revoke"].includes(action)) {
      return NextResponse.json(
        { error: "verification_id and valid action (approve | reject | revoke) are required." },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();

    // 1. Fetch verification record with user + university
    const { data: verif, error: fetchErr } = await supabase
      .from("university_id_verifications")
      .select(`
        *,
        user:users (
          id,
          first_name,
          last_name,
          email
        ),
        university:universities (
          id,
          name
        )
      `)
      .eq("id", verification_id)
      .single();

    if (fetchErr || !verif) {
      return NextResponse.json({ error: "Verification record not found." }, { status: 404 });
    }

    const nowIso = new Date().toISOString();
    const cleanedNotes = typeof admin_notes === "string" && admin_notes.trim() ? admin_notes.trim() : null;

    // 2. If approving, check duplicate verified roll number conflict
    if (action === "approve" && verif.barcode_roll_number) {
      const { data: conflict } = await supabase
        .from("university_id_verifications")
        .select("id, user_id")
        .eq("university_id", verif.university_id)
        .eq("barcode_roll_number", verif.barcode_roll_number)
        .in("status", ["auto_verified", "approved"])
        .neq("user_id", verif.user_id)
        .maybeSingle();

      if (conflict) {
        return NextResponse.json(
          {
            error: `Roll number ${verif.barcode_roll_number} is already actively verified on another account (${conflict.user_id}). Revoke that verification first if this is a legitimate transfer.`,
          },
          { status: 409 }
        );
      }
    }

    const targetStatus =
      action === "approve" ? "approved" : action === "reject" ? "rejected" : "revoked";
    const isVerifiedNow = action === "approve";

    // 3. Update university_id_verifications
    const { error: verifUpdateErr } = await supabase
      .from("university_id_verifications")
      .update({
        status: targetStatus,
        admin_notes: cleanedNotes,
        reviewed_at: nowIso,
        updated_at: nowIso,
      })
      .eq("id", verification_id);

    if (verifUpdateErr) {
      console.error("Failed to update verification status:", verifUpdateErr);
      return NextResponse.json(
        { error: "Database error updating verification status: " + verifUpdateErr.message },
        { status: 500 }
      );
    }

    // 4. Update public.users verification flag
    const userUpdate: Record<string, unknown> = {
      is_university_verified: isVerifiedNow,
      updated_at: nowIso,
    };
    if (isVerifiedNow) {
      userUpdate.university_id = verif.university_id;
    }

    const { error: userUpdateErr } = await supabase
      .from("users")
      .update(userUpdate)
      .eq("id", verif.user_id);

    if (userUpdateErr) {
      console.error("Failed to update user verification flag:", userUpdateErr);
      return NextResponse.json(
        { error: "Verification updated, but failed to update user record." },
        { status: 500 }
      );
    }

    // 5. Notify user via Email (Resend) & Web Push (non-blocking)
    const userObj = verif.user as { id: string; first_name?: string; email?: string } | null;
    const uniObj = verif.university as { id: string; name?: string } | null;
    const firstName = userObj?.first_name || "there";
    const uniName = uniObj?.name || "your university";
    let emailSent = false;

    if (userObj?.email) {
      try {
        const origin = request.headers.get("origin") || "https://blindside.in";
        const emailContent = generateVerificationEmailHtml({
          firstName,
          universityName: uniName,
          outcome: targetStatus as "approved" | "rejected" | "revoked",
          adminNotes: cleanedNotes,
          appUrl: `${origin}/dashboard`,
        });

        emailSent = await sendEmail({
          to: userObj.email,
          subject: emailContent.subject,
          html: emailContent.html,
          text: emailContent.text,
        });
      } catch (emailErr) {
        console.warn("Failed to send verification outcome email:", emailErr);
      }
    }

    try {
      const { data: subs } = await supabase
        .from("push_subscriptions")
        .select("*")
        .eq("user_id", verif.user_id);

      if (subs && subs.length > 0) {
        const pushPayload = JSON.stringify({
          title:
            action === "approve"
              ? "Campus Verified! 🎓"
              : action === "revoke"
              ? "Campus Verification Updated"
              : "ID Verification Needs Attention",
          body:
            action === "approve"
              ? `Your ${uniName} ID is verified. You can now start matching on BlindSide!`
              : cleanedNotes ||
                "Please open BlindSide and submit a clear photo of your student ID card.",
          url: "/dashboard",
          tag: `id-verif-${verification_id}`,
        });

        await Promise.allSettled(
          subs.map(async (sub) => {
            try {
              await webpush.sendNotification(
                { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
                pushPayload
              );
            } catch (err: unknown) {
              const statusCode = (err as { statusCode?: number })?.statusCode;
              if (statusCode === 410 || statusCode === 404) {
                await supabase.from("push_subscriptions").delete().eq("id", sub.id);
              }
            }
          })
        );
      }
    } catch (pushErr) {
      console.warn("Push notification error for verification update:", pushErr);
    }

    return NextResponse.json({
      success: true,
      status: targetStatus,
      is_university_verified: isVerifiedNow,
      email_sent: emailSent,
    });
  } catch (err: unknown) {
    console.error("Admin id-verification route error:", err);
    return NextResponse.json(
      { error: (err as Error)?.message || "Internal server error." },
      { status: 500 }
    );
  }
}
