import { NextRequest, NextResponse } from "next/server";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { evaluateIdCardVerification } from "@/lib/id-card-parser";

/**
 * GET /api/verification/id-card
 * Returns the authenticated user's current university verification status
 * and latest ID card submission (with signed preview URL).
 */
export async function GET() {
  try {
    const userSupabase = await createClient();
    const {
      data: { user },
    } = await userSupabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ message: "Unauthorized." }, { status: 401 });
    }

    const supabase = createAdminClient();

    const { data: userRecord, error: userErr } = await supabase
      .from("users")
      .select(`
        id,
        first_name,
        last_name,
        university_id,
        university_email,
        is_university_verified,
        universities (
          id,
          name,
          email_domain,
          verification_method,
          id_roll_length,
          id_card_keywords,
          city,
          state
        )
      `)
      .eq("id", user.id)
      .single();

    if (userErr || !userRecord) {
      return NextResponse.json({ message: "User record not found." }, { status: 404 });
    }

    const { data: latestVerif } = await supabase
      .from("university_id_verifications")
      .select(`
        id,
        university_id,
        id_card_image_path,
        status,
        barcode_roll_number,
        extracted_name,
        extracted_course,
        extracted_valid_upto,
        extracted_enrollment_code,
        check_name_matched,
        check_barcode_valid,
        check_not_expired,
        check_university_matched,
        check_details,
        admin_notes,
        reviewed_at,
        created_at,
        updated_at,
        universities (
          id,
          name,
          verification_method
        )
      `)
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    let signedImageUrl: string | null = null;
    if (latestVerif?.id_card_image_path) {
      const { data: signed } = await supabase.storage
        .from("student-ids")
        .createSignedUrl(latestVerif.id_card_image_path, 3600);
      if (signed?.signedUrl) {
        signedImageUrl = signed.signedUrl;
      }
    }

    return NextResponse.json({
      success: true,
      isUniversityVerified: Boolean(userRecord.is_university_verified),
      university: userRecord.universities || null,
      universityEmail: userRecord.university_email || null,
      firstName: userRecord.first_name || "",
      latestVerification: latestVerif
        ? {
            ...latestVerif,
            signed_image_url: signedImageUrl,
          }
        : null,
    });
  } catch (err: unknown) {
    console.error("Error in GET /api/verification/id-card:", err);
    return NextResponse.json({ message: "Internal server error." }, { status: 500 });
  }
}

/**
 * POST /api/verification/id-card
 * Records an uploaded student ID card, evaluates OCR + barcode checks server-side,
 * auto-verifies if all criteria pass (and roll number is unique), otherwise queues
 * for admin review.
 */
export async function POST(request: NextRequest) {
  try {
    const userSupabase = await createClient();
    const {
      data: { user },
    } = await userSupabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ message: "Unauthorized." }, { status: 401 });
    }

    const body = await request.json();
    const {
      universityId,
      imagePath,
      barcodeRollNumber,
      barcodeFormat,
      ocrRawText,
    } = body as {
      universityId?: string;
      imagePath?: string;
      barcodeRollNumber?: string | null;
      barcodeFormat?: string | null;
      ocrRawText?: string;
    };

    if (!universityId || !imagePath) {
      return NextResponse.json(
        { message: "University and uploaded ID card image are required." },
        { status: 400 }
      );
    }

    // Enforce ownership of the uploaded path inside private `student-ids` bucket
    const normalizedPath = imagePath.trim();
    if (!normalizedPath.startsWith(`${user.id}/`) || normalizedPath.includes("..")) {
      return NextResponse.json(
        { message: "Invalid ID card storage path." },
        { status: 403 }
      );
    }

    const supabase = createAdminClient();

    // Verify the file actually exists in storage
    const fileName = normalizedPath.slice(user.id.length + 1);
    const { data: listedFiles } = await supabase.storage
      .from("student-ids")
      .list(user.id, { search: fileName });

    if (!listedFiles || !listedFiles.some((f) => f.name === fileName)) {
      return NextResponse.json(
        { message: "Uploaded ID card image could not be found. Please re-upload." },
        { status: 400 }
      );
    }

    // Fetch authoritative university & user records
    const [{ data: uni, error: uniErr }, { data: userRecord, error: userErr }] = await Promise.all([
      supabase
        .from("universities")
        .select("id, name, verification_method, id_roll_length, id_card_keywords, is_active")
        .eq("id", universityId)
        .eq("is_active", true)
        .maybeSingle(),
      supabase
        .from("users")
        .select("id, first_name, last_name")
        .eq("id", user.id)
        .single(),
    ]);

    if (uniErr || !uni) {
      return NextResponse.json(
        { message: "Selected university was not found or is inactive." },
        { status: 404 }
      );
    }

    if (uni.verification_method === "email_otp") {
      return NextResponse.json(
        { message: `${uni.name} requires university email OTP verification.` },
        { status: 400 }
      );
    }

    if (userErr || !userRecord) {
      return NextResponse.json({ message: "User profile not found." }, { status: 404 });
    }

    // Run authoritative server-side evaluation of OCR + barcode results
    const evaluation = evaluateIdCardVerification({
      ocrRawText: typeof ocrRawText === "string" ? ocrRawText : "",
      barcodeRollNumber: typeof barcodeRollNumber === "string" ? barcodeRollNumber : null,
      barcodeFormat: typeof barcodeFormat === "string" ? barcodeFormat : null,
      profileFirstName: userRecord.first_name || "",
      profileLastName: userRecord.last_name || "",
      universityName: uni.name,
      expectedRollLength: uni.id_roll_length,
      universityKeywords: uni.id_card_keywords,
    });

    let finalAutoVerify = evaluation.shouldAutoVerify;
    const failureReasons = [...evaluation.failureReasons];
    let duplicateRollDetected = false;

    // Duplicate roll number protection across verified users at the same university
    if (evaluation.barcodeRollNumber) {
      const { data: existingRoll } = await supabase
        .from("university_id_verifications")
        .select("id, user_id")
        .eq("university_id", uni.id)
        .eq("barcode_roll_number", evaluation.barcodeRollNumber)
        .in("status", ["auto_verified", "approved"])
        .neq("user_id", user.id)
        .maybeSingle();

      if (existingRoll) {
        duplicateRollDetected = true;
        finalAutoVerify = false;
        failureReasons.push(
          "This roll number is already verified on another account. Sent to admin review."
        );
      }
    }

    // Mark any previous pending submission for this user as superseded/rejected so queue stays clean
    await supabase
      .from("university_id_verifications")
      .update({
        status: "rejected",
        admin_notes: "Superseded by a newer ID card submission.",
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", user.id)
      .eq("status", "pending");

    const nowIso = new Date().toISOString();
    const newStatus = finalAutoVerify ? "auto_verified" : "pending";

    const { data: inserted, error: insertErr } = await supabase
      .from("university_id_verifications")
      .insert({
        user_id: user.id,
        university_id: uni.id,
        id_card_image_path: normalizedPath,
        status: newStatus,
        barcode_roll_number: evaluation.barcodeRollNumber,
        extracted_name: evaluation.extractedName,
        extracted_course: evaluation.extractedCourse,
        extracted_valid_upto: evaluation.extractedValidUpto,
        extracted_enrollment_code: evaluation.extractedEnrollmentCode,
        ocr_raw_text: typeof ocrRawText === "string" ? ocrRawText.slice(0, 4000) : null,
        check_name_matched: evaluation.checkNameMatched,
        check_barcode_valid: evaluation.checkBarcodeValid,
        check_not_expired: evaluation.checkNotExpired,
        check_university_matched: evaluation.checkUniversityMatched,
        check_details: {
          ...evaluation.details,
          barcodeFormat: evaluation.barcodeFormat,
          duplicateRollDetected,
          failureReasons,
        },
        reviewed_at: finalAutoVerify ? nowIso : null,
        updated_at: nowIso,
      })
      .select("*")
      .single();

    if (insertErr) {
      console.error("Failed to insert university_id_verifications:", insertErr);
      return NextResponse.json(
        { message: "Could not save ID card verification request." },
        { status: 500 }
      );
    }

    // Update user's university assignment & verification status
    const userUpdate: Record<string, unknown> = {
      university_id: uni.id,
      university_email: null,
      updated_at: nowIso,
    };

    if (finalAutoVerify) {
      userUpdate.is_university_verified = true;
    } else {
      userUpdate.is_university_verified = false;
    }

    const { error: userUpdateErr } = await supabase
      .from("users")
      .update(userUpdate)
      .eq("id", user.id);

    if (userUpdateErr) {
      console.error("Failed to update user university status:", userUpdateErr);
      return NextResponse.json(
        { message: "ID card uploaded, but updating user verification state failed." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      autoVerified: finalAutoVerify,
      status: newStatus,
      verification: inserted,
      evaluation: {
        ...evaluation,
        shouldAutoVerify: finalAutoVerify,
        failureReasons,
      },
      message: finalAutoVerify
        ? `ID card verified instantly for ${uni.name}!`
        : "ID card submitted for admin verification. You can continue setup and track status on your dashboard.",
    });
  } catch (err: unknown) {
    console.error("Error in POST /api/verification/id-card:", err);
    return NextResponse.json({ message: "Internal server error." }, { status: 500 });
  }
}
