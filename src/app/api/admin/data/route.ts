import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import { createAdminClient } from "@/lib/supabase/server";
import Razorpay from "razorpay";

export async function GET(request: NextRequest) {
  const isAuth = await verifyAdminRequest(request);
  if (!isAuth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const supabase = createAdminClient();

    // 1. Fetch Users with joined profiles, universities, wallets
    const { data: users, error: usersErr } = await supabase
      .from("users")
      .select(`
        id,
        first_name,
        last_name,
        email,
        gender,
        date_of_birth,
        height_cm,
        is_onboarding_complete,
        is_university_verified,
        is_suspended,
        is_first_match_used,
        created_at,
        updated_at,
        university_id,
        universities (
          id,
          name,
          city,
          state
        ),
        profiles (
          photo_url,
          dietary,
          drinking,
          smoking,
          fitness,
          hobbies,
          relationship_intent
        ),
        wallets (
          id,
          balance,
          updated_at
        )
      `)
      .order("created_at", { ascending: false });

    if (usersErr) throw usersErr;

    // 2. Batch-sign profile photos
    const signedPhotoMap: Record<string, string> = {};
    if (users && users.length > 0) {
      const photoPromises = users.map(async (u) => {
        const rawPhoto = (u.profiles as any)?.photo_url;
        if (rawPhoto && typeof rawPhoto === "string" && !rawPhoto.startsWith("http")) {
          try {
            const { data } = await supabase.storage
              .from("photos")
              .createSignedUrl(rawPhoto, 3600 * 24);
            if (data?.signedUrl) {
              signedPhotoMap[u.id] = data.signedUrl;
            }
          } catch {
            // Ignore individual signing failure
          }
        } else if (rawPhoto && rawPhoto.startsWith("http")) {
          signedPhotoMap[u.id] = rawPhoto;
        }
      });
      await Promise.all(photoPromises);
    }

    // 2.1 Fetch Auth user sign-in times and recent activity timestamps
    const authSignInMap: Record<string, string> = {};
    try {
      const { data: authList } = await supabase.auth.admin.listUsers({ perPage: 1000 });
      if (authList?.users) {
        authList.users.forEach((au) => {
          if (au.last_sign_in_at) {
            authSignInMap[au.id] = au.last_sign_in_at;
          }
        });
      }
    } catch (authErr) {
      console.warn("Could not fetch auth sign-in times:", authErr);
    }

    // Latest message timestamp per user
    const latestMessageMap: Record<string, string> = {};
    try {
      const { data: latestMsgs } = await supabase
        .from("messages")
        .select("sender_id, created_at")
        .order("created_at", { ascending: false })
        .limit(1000);
      (latestMsgs || []).forEach((m) => {
        if (m.sender_id && !latestMessageMap[m.sender_id]) {
          latestMessageMap[m.sender_id] = m.created_at;
        }
      });
    } catch {}

    // Latest match request timestamp per user
    const latestReqMap: Record<string, string> = {};
    try {
      const { data: latestReqs } = await supabase
        .from("match_requests")
        .select("user_id, created_at")
        .order("created_at", { ascending: false })
        .limit(1000);
      (latestReqs || []).forEach((r) => {
        if (r.user_id && !latestReqMap[r.user_id]) {
          latestReqMap[r.user_id] = r.created_at;
        }
      });
    } catch {}

    // Attach signedPhotoUrl, wallet_balance, and calculated last_active_at
    const enrichedUsers = (users || []).map((u) => {
      const timestamps = [
        u.created_at,
        u.updated_at,
        authSignInMap[u.id],
        latestMessageMap[u.id],
        latestReqMap[u.id],
      ].filter(Boolean) as string[];

      let lastActiveAt = u.created_at;
      if (timestamps.length > 0) {
        const maxTime = Math.max(...timestamps.map((t) => new Date(t).getTime()));
        if (!isNaN(maxTime) && maxTime > 0) {
          lastActiveAt = new Date(maxTime).toISOString();
        }
      }

      return {
        ...u,
        wallet_balance: parseFloat((u.wallets as any)?.balance ?? 0),
        signed_photo_url: signedPhotoMap[u.id] || "",
        last_active_at: lastActiveAt,
      };
    });

    // 3. Fetch Match Requests (Active and Historical)
    const { data: requests, error: reqsErr } = await supabase
      .from("match_requests")
      .select(`
        *,
        user:users (
          id,
          first_name,
          last_name,
          gender,
          date_of_birth,
          height_cm,
          universities (
            name,
            city
          ),
          profiles (
            photo_url,
            hobbies,
            dietary,
            drinking,
            smoking,
            fitness
          )
        )
      `)
      .order("created_at", { ascending: false });

    if (reqsErr) throw reqsErr;

    const enrichedRequests = (requests || []).map((r) => ({
      ...r,
      user_photo_url: signedPhotoMap[r.user_id] || "",
    }));

    const activeRequests = enrichedRequests.filter((r) => r.status === "active");

    // 4. Fetch Matches
    const { data: matches, error: matchesErr } = await supabase
      .from("matches")
      .select(`
        *,
        user_a:users!matches_user_a_id_fkey (
          id,
          first_name,
          last_name,
          gender,
          date_of_birth,
          universities (
            name,
            city
          )
        ),
        user_b:users!matches_user_b_id_fkey (
          id,
          first_name,
          last_name,
          gender,
          date_of_birth,
          universities (
            name,
            city
          )
        ),
        date_proposals (
          id,
          status,
          proposed_date,
          proposed_time,
          location_text
        )
      `)
      .order("created_at", { ascending: false });

    if (matchesErr) throw matchesErr;

    const enrichedMatches = (matches || []).map((m) => ({
      ...m,
      user_a_photo: signedPhotoMap[m.user_a_id] || "",
      user_b_photo: signedPhotoMap[m.user_b_id] || "",
    }));

    // 5. Fetch Reports
    const { data: reports, error: reportsErr } = await supabase
      .from("reports")
      .select(`
        *,
        reporter:users!reports_reporter_id_fkey (
          id,
          first_name,
          last_name,
          email
        ),
        reported:users!reports_reported_id_fkey (
          id,
          first_name,
          last_name,
          email,
          is_suspended
        )
      `)
      .order("created_at", { ascending: false });

    if (reportsErr) throw reportsErr;

    // 6. Fetch Universities
    const { data: universities } = await supabase
      .from("universities")
      .select("*")
      .order("name", { ascending: true });

    // 6.1 Fetch All Student ID Card Verifications (pending, auto_verified, approved, rejected, revoked)
    let enrichedIdVerifications: Array<Record<string, unknown>> = [];
    try {
      const { data: idVerifs, error: idVerifsErr } = await supabase
        .from("university_id_verifications")
        .select(`
          *,
          user:users (
            id,
            first_name,
            last_name,
            email,
            gender,
            date_of_birth,
            is_university_verified,
            is_onboarding_complete,
            is_suspended
          ),
          university:universities (
            id,
            name,
            city,
            state,
            id_roll_length
          )
        `)
        .order("created_at", { ascending: false });

      if (!idVerifsErr && idVerifs) {
        const signedIdMap: Record<string, string> = {};
        await Promise.all(
          idVerifs.map(async (v) => {
            if (v.id_card_image_path) {
              try {
                const { data } = await supabase.storage
                  .from("student-ids")
                  .createSignedUrl(v.id_card_image_path, 3600 * 24);
                if (data?.signedUrl) {
                  signedIdMap[v.id] = data.signedUrl;
                }
              } catch {
                // Ignore individual signing errors
              }
            }
          })
        );

        enrichedIdVerifications = idVerifs.map((v) => ({
          ...v,
          signed_id_card_url: signedIdMap[v.id] || "",
          user_photo_url: signedPhotoMap[v.user_id] || "",
        }));
      }
    } catch (idVerifCatchErr) {
      console.warn("Could not fetch university_id_verifications:", idVerifCatchErr);
    }

    // 7. Compute High-Level Statistics
    const totalUsers = enrichedUsers.length;
    const onboardedUsers = enrichedUsers.filter((u) => u.is_onboarding_complete).length;
    const suspendedUsers = enrichedUsers.filter((u) => u.is_suspended).length;
    const maleUsers = enrichedUsers.filter((u) => u.gender === "male").length;
    const femaleUsers = enrichedUsers.filter((u) => u.gender === "female").length;
    const otherUsers = enrichedUsers.filter((u) => u.gender !== "male" && u.gender !== "female").length;

    const totalWalletBalance = enrichedUsers.reduce((acc, u) => acc + (u.wallet_balance || 0), 0);
    const totalMatchFeesPaid = (requests || []).reduce(
      (acc, r) => acc + (parseFloat(r.fee_paid) || 0),
      0
    );

    // 7.1 Real Money Collected via Razorpay (per-user / per-university attribution)
    let totalRazorpayRevenue = 0;
    let razorpaySuccessCount = 0;
    let fetchedFromRazorpayApi = false;

    const userUniMap: Record<string, string | null> = {};
    enrichedUsers.forEach((u) => {
      userUniMap[u.id] = u.university_id || null;
    });

    // Fetch DB payments with status = 'paid' (strictly real Razorpay money, NEVER promo/admin credits)
    let dbPaidRevenue = 0;
    let dbPaidCount = 0;
    let paidPayments: Array<{
      id: string;
      user_id: string;
      university_id: string | null;
      amount: number;
      purpose: string;
      created_at: string;
    }> = [];
    try {
      const { data: dbPayments } = await supabase
        .from("payments")
        .select("id, user_id, amount, purpose, status, created_at")
        .eq("status", "paid")
        .order("created_at", { ascending: false });

      paidPayments = (dbPayments || []).map((p: any) => ({
        id: p.id,
        user_id: p.user_id,
        university_id: userUniMap[p.user_id] ?? null,
        amount: parseFloat(p.amount) || 0,
        purpose: p.purpose || "match_payment",
        created_at: p.created_at,
      }));
      dbPaidCount = paidPayments.length;
      dbPaidRevenue = paidPayments.reduce((acc, p) => acc + p.amount, 0);
    } catch (dbErr) {
      console.warn("Could not fetch DB payments:", dbErr);
    }

    // Fetch promotional & manual admin credits separately (strictly EXCLUDED from partner commission)
    let promoCredits: Array<{
      id: string;
      user_id: string | null;
      university_id: string | null;
      amount: number;
      category: string;
      created_at: string;
    }> = [];
    try {
      const { data: promoTxs } = await supabase
        .from("wallet_transactions")
        .select("id, amount, category, created_at, wallets ( user_id )")
        .in("category", ["promo_credit", "admin_credit"])
        .eq("direction", "credit")
        .order("created_at", { ascending: false });

      promoCredits = (promoTxs || []).map((t: any) => {
        const uid = (t.wallets as any)?.user_id || null;
        return {
          id: t.id,
          user_id: uid,
          university_id: uid ? (userUniMap[uid] ?? null) : null,
          amount: parseFloat(t.amount) || 0,
          category: t.category,
          created_at: t.created_at,
        };
      });
    } catch (promoErr) {
      console.warn("Could not fetch promotional credit ledger rows:", promoErr);
    }

    // Try fetching from Razorpay API directly to reconcile gateway settlements
    const razorpayKeyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
    const razorpayKeySecret = process.env.RAZORPAY_KEY_SECRET;

    if (razorpayKeyId && razorpayKeySecret) {
      try {
        const razorpay = new Razorpay({
          key_id: razorpayKeyId,
          key_secret: razorpayKeySecret,
        });
        const rzpResponse = await razorpay.payments.all({ count: 100 });
        const captured = (rzpResponse?.items || []).filter((p: any) => p.status === "captured");
        const rzpCapturedRevenue = captured.reduce((acc: number, p: any) => acc + (p.amount / 100), 0);
        totalRazorpayRevenue = Math.max(rzpCapturedRevenue, dbPaidRevenue);
        razorpaySuccessCount = Math.max(captured.length, dbPaidCount);
        fetchedFromRazorpayApi = true;
      } catch (rzpErr) {
        console.warn("Could not fetch directly from Razorpay API, falling back to DB payments table:", rzpErr);
      }
    }

    if (!fetchedFromRazorpayApi) {
      totalRazorpayRevenue = dbPaidRevenue;
      razorpaySuccessCount = dbPaidCount;
    }

    const totalRequests = enrichedRequests.length;
    const totalActiveRequests = activeRequests.length;
    const totalMatchedRequests = enrichedRequests.filter((r) => r.status === "matched").length;
    const totalExpiredRequests = enrichedRequests.filter((r) => r.status === "expired" || r.status === "credited").length;

    const totalMatches = enrichedMatches.length;
    const activeChats = enrichedMatches.filter((m) => m.status === "active").length;
    const plannedDates = enrichedMatches.filter((m) => m.status === "date_planned" || m.status === "date_confirmed").length;
    const declinedMatches = enrichedMatches.filter((m) => m.status === "declined").length;

    const stats = {
      totalUsers,
      onboardedUsers,
      suspendedUsers,
      maleUsers,
      femaleUsers,
      otherUsers,
      totalWalletBalance: Math.round(totalWalletBalance * 100) / 100,
      totalMatchFeesPaid: Math.round(totalMatchFeesPaid * 100) / 100,
      totalRazorpayRevenue: Math.round(totalRazorpayRevenue * 100) / 100,
      razorpaySuccessCount,
      totalRequests,
      activeRequestsCount: totalActiveRequests,
      matchedRequestsCount: totalMatchedRequests,
      expiredRequestsCount: totalExpiredRequests,
      totalMatches,
      activeChats,
      plannedDates,
      declinedMatches,
      pendingReports: (reports || []).filter((rep) => rep.status === "pending").length,
      pendingVerifications: enrichedIdVerifications.filter((v) => v.status === "pending").length,
      totalIdVerifications: enrichedIdVerifications.length,
    };

    return NextResponse.json({
      success: true,
      stats,
      users: enrichedUsers,
      requests: enrichedRequests,
      activeRequests,
      matches: enrichedMatches,
      reports: reports || [],
      universities: universities || [],
      idVerifications: enrichedIdVerifications,
      paidPayments,
      promoCredits,
    });
  } catch (err: any) {
    console.error("Admin data fetch error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to fetch admin data." },
      { status: 500 }
    );
  }
}
