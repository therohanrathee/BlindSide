"use client";

import { useState, useEffect, useRef, useMemo, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { getMatchPricingForUser } from "@/lib/match-pricing";
import s from "./dashboard.module.css";
import SplashLoader from "@/components/SplashLoader";
import EyeLogo from "@/components/EyeLogo";
import IdCardUploader, {
  type IdCardUniversity,
  type IdCardSubmissionResponse,
} from "@/components/IdCardUploader";
// Minimal Icons
function HeartIcon({ size = 24, color = "currentColor" }: { size?: number, color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
    </svg>
  );
}

function StarIcon({ filled }: { filled?: boolean }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
    </svg>
  );
}

function SearchIcon({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="22" y1="2" x2="11" y2="13" />
      <polygon points="22 2 15 22 11 13 2 9 22 2" />
    </svg>
  );
}

// Preference SVG Icons
function MaleSVG({ fill }: { fill: string }) {
  return (
    <svg viewBox="0 0 80 120" fill={fill} className={s.genderIcon}>
      <circle cx="40" cy="18" r="13"/>
      <path d="M20 46 Q20 34 30 34 L50 34 Q60 34 60 46 L57 82 Q56 87 51 87 L29 87 Q24 87 23 82 Z"/>
      <rect x="25" y="89" width="11" height="28" rx="5"/>
      <rect x="44" y="89" width="11" height="28" rx="5"/>
    </svg>
  );
}

function FemaleSVG({ fill }: { fill: string }) {
  return (
    <svg viewBox="0 0 80 120" fill={fill} className={s.genderIcon}>
      <circle cx="40" cy="18" r="13"/>
      <path d="M28 46 Q28 34 34 34 L46 34 Q52 34 52 46 L54 60 Q54 65 48 68 L52 87 Q53 90 48 90 L32 90 Q27 90 28 87 L32 68 Q26 65 26 60 Z"/>
      <rect x="29" y="92" width="10" height="26" rx="5"/>
      <rect x="41" y="92" width="10" height="26" rx="5"/>
    </svg>
  );
}

function EveryoneSVG({ fill }: { fill: string }) {
  return (
    <svg viewBox="0 0 100 120" fill={fill} className={s.genderIcon}>
      {/* Figure 1 (Left, Female-ish) */}
      <g opacity="0.8" transform="translate(-8, 5) scale(0.9)">
        <circle cx="35" cy="18" r="12"/>
        <path d="M25 44 Q25 34 31 34 L39 34 Q45 34 45 44 L47 56 Q47 60 42 63 L45 78 Q46 81 41 81 L29 81 Q24 81 25 78 L29 63 Q23 60 23 56 Z"/>
      </g>
      {/* Figure 2 (Right, Male-ish) */}
      <g opacity="0.8" transform="translate(18, 5) scale(0.9)">
        <circle cx="45" cy="18" r="12"/>
        <path d="M29 44 Q29 34 37 34 L49 34 Q57 34 57 44 L55 74 Q54 78 50 78 L34 78 Q30 78 29 74 Z"/>
      </g>
      {/* Figure 3 (Center, Foreground) */}
      <g transform="translate(5, 0)">
        <circle cx="40" cy="18" r="13"/>
        <path d="M24 46 Q24 34 32 34 L48 34 Q56 34 56 46 L53 82 Q52 87 47 87 L33 87 Q28 87 27 82 Z"/>
      </g>
    </svg>
  );
}

function VegSVG({ fill }: { fill: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke={fill} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={s.prefIcon}>
      <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 1.35 4.3 0 10a8.9 8.9 0 0 1-8 8z" />
      <path d="M19 2c-2.26 4.33-5.27 7.14-8 10" />
    </svg>
  );
}

function NonVegSVG({ fill }: { fill: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke={fill} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={s.prefIcon}>
      <path d="M16 3c-2.5 0-5 1.5-6.5 3.5C8 8.5 7.5 11 8 13.5l-5.5 5.5c-.8.8-.8 2 0 2.8.8.8 2 .8 2.8 0L10.8 16c2.5.5 5 0 7-1.5 2-1.5 3.5-4 3.5-6.5C21.3 5 19 3 16 3z" />
      <circle cx="16" cy="8" r="2" fill={fill} />
    </svg>
  );
}

function VeganSVG({ fill }: { fill: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke={fill} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={s.prefIcon}>
      <path d="M2 22c1.25-3.87 3.55-7.07 6.55-9" />
      <path d="M8.5 13C12 9 17 8 22 6c-1 5-4.5 9.5-8.5 12.5" />
      <path d="M11 15.5c-2.5 1-4.7 2.8-6 5.5" />
      <path d="M16.5 11.5c1-2.5 2.5-4.5 4.5-6" />
    </svg>
  );
}

function DietNoPrefSVG({ fill }: { fill: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke={fill} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={s.prefIcon}>
      <path d="M6 3v7a3 3 0 0 0 6 0V3M9 3v7" />
      <path d="M18 3v13h-3v5" />
      <path d="M9 13v8" />
    </svg>
  );
}

function DrinkingSVG({ fill }: { fill: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke={fill} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={s.prefIcon}>
      <path d="M5 3h14l-7 8-7-8z" />
      <path d="M12 11v9" />
      <path d="M8 20h8" />
      <circle cx="12" cy="6" r="1" fill={fill} />
    </svg>
  );
}

function SoberSVG({ fill }: { fill: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke={fill} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={s.prefIcon}>
      <path d="M12 22a7 7 0 0 0 7-7c0-4.3-7-11-7-11S5 10.7 5 15a7 7 0 0 0 7 7z" />
    </svg>
  );
}

function DrinkNoPrefSVG({ fill }: { fill: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke={fill} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={s.prefIcon}>
      {/* Martini glass on the left */}
      <path d="M4 6h6l-3 3.5-3-3.5z" />
      <path d="M7 9.5v5.5" />
      <path d="M5 15h4" />
      
      {/* Water droplet on the right */}
      <path d="M17 17a3 3 0 0 0 3-3c0-1.85-3-4.71-3-4.71S14 12.15 14 14a3 3 0 0 0 3 3z" />
    </svg>
  );
}

function DrinkSociallySVG({ fill }: { fill: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke={fill} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={s.prefIcon}>
      {/* Left Mug */}
      <path d="M4 8h5v9H4V8z" />
      <path d="M4 10H2v4h2" />
      <line x1="4" y1="11" x2="9" y2="11" />
      <path d="M3.5 8c0-1 1-1.5 2-1s1 .5 1.5 0 1-.5 2 0S10 8 9.5 8" />

      {/* Right Mug */}
      <path d="M15 8h5v9h-5V8z" />
      <path d="M20 10h2v4h-2" />
      <line x1="15" y1="11" x2="20" y2="11" />
      <path d="M14.5 8c0-1 1-1.5 2-1s1 .5 1.5 0 1-.5 2 0S21 8 20.5 8" />

      {/* Splashes */}
      <path d="M11.5 4.5l1-1M13.5 4.5l-1-1" />
    </svg>
  );
}

function SmokingSVG({ fill }: { fill: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke={fill} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={s.prefIcon}>
      <path d="M18 12H3a1 1 0 0 0-1 1v2a1 1 0 0 0 1 1h15" />
      <path d="M14 12v4" />
      <path d="M18 12c1.5 0 2 1 2 2s-.5 2-2 2" />
      <path d="M22 8c-1-1.5-2-1.5-2 0s-1 1.5-2 0" />
    </svg>
  );
}

function SmokeOccasionallySVG({ fill }: { fill: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke={fill} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={s.prefIcon}>
      {/* Single cigarette */}
      <path d="M3 14h14v3H3z" />
      <path d="M6 14v3" />
      {/* Smoke */}
      <path d="M19 12c.5-1 1-1.5 2-1.5M18 14c.5-1 1-1.5 2-1.5" />
    </svg>
  );
}

function SmokeRegularlySVG({ fill }: { fill: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke={fill} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={s.prefIcon}>
      {/* Elegant pipe */}
      <path d="M15 9h4v4c0 2-1.5 3.5-3.5 3.5S14 15 14 13.5V9z" />
      <path d="M14 14.5H5c-1.5 0-2-1-2-2.5S4 10.5 5 10.5" />
      <path d="M3 11v3" />
      {/* Smoke */}
      <path d="M17 7c0-1.5.5-2 1-2.5M19 7c0-1.5.5-2 1-2.5" />
    </svg>
  );
}

function NonSmokingSVG({ fill }: { fill: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke={fill} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={s.prefIcon}>
      <circle cx="12" cy="12" r="10" stroke={fill} />
      <path d="M18 12H6v3h12v-3z" />
      <path d="M4.93 4.93l14.14 14.14" stroke={fill} strokeWidth="1.5" />
    </svg>
  );
}

function SmokeNoPrefSVG({ fill }: { fill: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke={fill} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={s.prefIcon}>
      <path d="M17.5 19A3.5 3.5 0 0 0 21 15.5c0-2.79-2.54-4.5-5-4.5-.42 0-.83.05-1.22.14a7 7 0 0 0-13.78 1.86 5 5 0 0 0 6.5 7h10" />
    </svg>
  );
}

function ScopeMyUniSVG({ fill }: { fill: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke={fill} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={s.prefIcon}>
      <path d="M22 10L12 5 2 10l10 5 10-5z" />
      <path d="M6 12v5c0 1.66 2.69 3 6 3s6-1.34 6-3v-5" />
      <path d="M22 10v6" />
    </svg>
  );
}

function ScopeNearbyUniSVG({ fill }: { fill: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke={fill} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={s.prefIcon}>
      <path d="M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10z" />
      <circle cx="12" cy="11" r="2.5" />
      <path d="M3 11a9 9 0 0 1 1.8-5.4" />
      <path d="M21 11a9 9 0 0 0-1.8-5.4" />
    </svg>
  );
}

function ScopeAllUniSVG({ fill }: { fill: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke={fill} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={s.prefIcon}>
      <circle cx="12" cy="12" r="9.5" />
      <path d="M2.5 12h19" />
      <path d="M12 2.5a14.5 14.5 0 0 1 0 19" />
      <path d="M12 2.5a14.5 14.5 0 0 0 0 19" />
    </svg>
  );
}

function BellIcon({ color = "currentColor", size = 24 }: { color?: string, size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </svg>
  );
}

function ShareIcon({ color = "currentColor", size = 24 }: { color?: string, size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
      <polyline points="16 6 12 2 8 6" />
      <line x1="12" y1="2" x2="12" y2="15" />
    </svg>
  );
}

function HamburgerIcon({ color = "currentColor", size = 24 }: { color?: string, size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="3" y1="12" x2="21" y2="12" />
      <line x1="3" y1="6" x2="21" y2="6" />
      <line x1="3" y1="18" x2="21" y2="18" />
    </svg>
  );
}

function BellOffIcon({ color = "currentColor", size = 24 }: { color?: string, size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8.7 3A6 6 0 0 1 18 8a21.3 21.3 0 0 0 .6 5" />
      <path d="M17 17H3s3-2 3-9a4.67 4.67 0 0 1 .3-1.7" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
      <path d="m2 2 20 20" />
    </svg>
  );
}

function PushGuidelinesModal({ onClose }: { onClose: () => void }) {
  const [platform, setPlatform] = useState<string>("desktop");
  const [browser, setBrowser] = useState<string>("unknown");

  useEffect(() => {
    const ua = navigator.userAgent;
    if (/android/i.test(ua)) setPlatform("android");
    else if (/iPad|iPhone|iPod/.test(ua)) setPlatform("ios");
    else setPlatform("desktop");

    if (/Edg/.test(ua)) setBrowser("edge");
    else if (/Chrome/.test(ua)) setBrowser("chrome");
    else if (/Safari/.test(ua)) setBrowser("safari");
    else if (/Firefox/.test(ua)) setBrowser("firefox");
  }, []);

  return (
    <div className={s.editOverlayModal} style={{ zIndex: 9999 }}>
      <div className={s.editModalContent} style={{ maxWidth: "450px", alignSelf: "center", justifySelf: "center", margin: "auto" }}>
        <h2 className={s.modalTitle} style={{ marginBottom: "1rem" }}>Unblock Notifications</h2>
        <p className={s.modalSubtitle} style={{ marginBottom: "1.5rem" }}>
          You've blocked notifications in your browser. You need to manually enable them to get match alerts!
        </p>
        
        <div style={{ background: "rgba(255,255,255,0.05)", padding: "1.5rem", borderRadius: "12px", textAlign: "left", marginBottom: "1.5rem" }}>
          {platform === "ios" && (
            <ol style={{ paddingLeft: "1.2rem", margin: 0, display: "flex", flexDirection: "column", gap: "0.8rem", color: "#ccc" }}>
              <li>Tap the <strong>aA</strong> icon in your address bar at the top or bottom of the screen.</li>
              <li>Tap <strong>Website Settings</strong>.</li>
              <li>Toggle <strong>Notifications</strong> to Allow.</li>
              <li>Refresh this page.</li>
            </ol>
          )}
          {platform === "android" && (
            <ol style={{ paddingLeft: "1.2rem", margin: 0, display: "flex", flexDirection: "column", gap: "0.8rem", color: "#ccc" }}>
              <li>Tap the <strong>Lock icon 🔒</strong> or Settings icon in your address bar.</li>
              <li>Tap <strong>Permissions</strong> or <strong>Site Settings</strong>.</li>
              <li>Set <strong>Notifications</strong> to Allow.</li>
              <li>Refresh this page.</li>
            </ol>
          )}
          {platform === "desktop" && browser === "safari" && (
            <ol style={{ paddingLeft: "1.2rem", margin: 0, display: "flex", flexDirection: "column", gap: "0.8rem", color: "#ccc" }}>
              <li>Open Safari Preferences (<strong>⌘,</strong>).</li>
              <li>Go to the <strong>Websites</strong> tab, then click <strong>Notifications</strong> on the left.</li>
              <li>Find this website in the list and select <strong>Allow</strong>.</li>
              <li>Refresh this page.</li>
            </ol>
          )}
          {platform === "desktop" && browser !== "safari" && (
            <ol style={{ paddingLeft: "1.2rem", margin: 0, display: "flex", flexDirection: "column", gap: "0.8rem", color: "#ccc" }}>
              <li>Click the <strong>Lock or Tune icon 🔒</strong> next to the URL in your address bar.</li>
              <li>Toggle <strong>Notifications</strong> on.</li>
              <li>Refresh this page.</li>
            </ol>
          )}
        </div>
        
        <button type="button" className="btn btn-primary btn-pill" style={{ width: "100%" }} onClick={onClose}>
          Got it
        </button>
      </div>
    </div>
  );
}

const HOBBIES_LIST = [
  { name: "Reading",      emoji: "📚" },
  { name: "Gaming",       emoji: "🎮" },
  { name: "Fitness",      emoji: "💪" },
  { name: "Travel",       emoji: "✈️" },
  { name: "Cooking",      emoji: "🍳" },
  { name: "Music",        emoji: "🎵" },
  { name: "Photography",  emoji: "📷" },
  { name: "Hiking",       emoji: "🥾" },
  { name: "Art",          emoji: "🎨" },
  { name: "Dancing",      emoji: "💃" },
  { name: "Movies",       emoji: "🎬" },
  { name: "Sports",       emoji: "⚽" },
  { name: "Yoga",         emoji: "🧘" },
  { name: "Coffee",       emoji: "☕" },
  { name: "Nightlife",    emoji: "🌃" },
  { name: "Pets",         emoji: "🐾" },
  { name: "Volunteering", emoji: "🤝" },
  { name: "Tech",         emoji: "💻" },
  { name: "Fashion",      emoji: "👗" },
  { name: "Foodie",       emoji: "🍕" },
  { name: "Writing",      emoji: "✍️" },
  { name: "Gardening",    emoji: "🌱" },
  { name: "Board Games",  emoji: "🎲" },
  { name: "Anime",        emoji: "🎌" },
  { name: "Singing",      emoji: "🎤" },
  { name: "Cycling",      emoji: "🚴" },
  { name: "Astronomy",    emoji: "🔭" },
];

export default function DashboardPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [userName, setUserName] = useState("");
  const [universityName, setUniversityName] = useState("");
  const [isUniversityVerified, setIsUniversityVerified] = useState(true);
  const [myUniversity, setMyUniversity] = useState<(IdCardUniversity & { verification_method?: string }) | null>(null);
  const [latestIdVerification, setLatestIdVerification] = useState<any | null>(null);
  const [showIdVerifModal, setShowIdVerifModal] = useState(false);
  const [idVerifModalMode, setIdVerifModalMode] = useState<"status" | "upload">("status");
  const [idVerifError, setIdVerifError] = useState("");
  const [walletBalance, setWalletBalance] = useState(0);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [showTransactions, setShowTransactions] = useState(false);
  const [showTopupModal, setShowTopupModal] = useState(false);
  const [topupAmount, setTopupAmount] = useState("");
  const [topupError, setTopupError] = useState("");
  const [isToppingUp, setIsToppingUp] = useState(false);
  const transactionCardRef = useRef<HTMLDivElement>(null);
  const [isFirstMatch, setIsFirstMatch] = useState(true);

  // Push notifications
  const [showPushPrompt, setShowPushPrompt] = useState(false);
  const [pushStatus, setPushStatus] = useState<"idle" | "subscribing" | "success" | "error">("idle");
  const [chatNotificationState, setChatNotificationState] = useState<"granted" | "denied" | "muted" | "default">("default");
  const [showGuidelineModal, setShowGuidelineModal] = useState(false);
  const [showIosInstallModal, setShowIosInstallModal] = useState(false);

  useEffect(() => {
    const checkNotificationStatus = async () => {
      if (typeof window !== "undefined" && "Notification" in window) {
        if (Notification.permission === "denied") {
          setChatNotificationState("denied");
        } else if (Notification.permission === "granted") {
          const isMuted = localStorage.getItem("blindside_push_muted");
          if (isMuted === "true") {
            setChatNotificationState("muted");
          } else {
            try {
              const registration = await navigator.serviceWorker.getRegistration();
              const subscription = registration ? await registration.pushManager.getSubscription() : null;
              if (subscription) {
                setChatNotificationState("granted");
              } else {
                setChatNotificationState("default"); // Show button if not actually subscribed
              }
            } catch (e) {
              console.error("Error checking subscription:", e);
              setChatNotificationState("default");
            }
          }
        } else {
          setChatNotificationState("default");
        }
      }
    };
    checkNotificationStatus();
  }, []);

  // Global PWA Install Banner
  const [showInstallBanner, setShowInstallBanner] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isIosDevice, setIsIosDevice] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const isInStandaloneMode = ('standalone' in window.navigator) && !!(window.navigator as any).standalone 
                              || window.matchMedia('(display-mode: standalone)').matches;
      
      const dismissed = localStorage.getItem("blindside_install_dismissed");
      const today = new Date().toISOString().split('T')[0];
      
      const ua = window.navigator.userAgent.toLowerCase();
      const isMobile = /android|webos|iphone|ipad|ipod|blackberry|iemobile|opera mini/i.test(ua);
      const isIos = /ipad|iphone|ipod/.test(ua);
      setIsIosDevice(isIos);

      if (isMobile && !isInStandaloneMode && dismissed !== today) {
        setShowInstallBanner(true);
      }

      const handleBeforeInstallPrompt = (e: any) => {
        e.preventDefault();
        setDeferredPrompt(e);
      };
      
      window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      
      return () => {
        window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      };
    }
  }, []);

  // Match State Machine
  const [dashboardState, setDashboardState] = useState<0 | 1 | 2 | 3 | 4>(0);
  const [activeRequest, setActiveRequest] = useState<any | null>(null);
  const [activeMatch, setActiveMatch] = useState<any | null>(null);
  const [partnerProfile, setPartnerProfile] = useState<any | null>(null);

  // Master Dashboard States (State 0)
  const [myFirstName, setMyFirstName] = useState("");
  const [myLastName, setMyLastName] = useState("");
  const [myDob, setMyDob] = useState("");
  const [myGender, setMyGender] = useState("male");
  const [myHeightCm, setMyHeightCm] = useState(170);
  const [myWeightKg, setMyWeightKg] = useState(65);
  const [myPhotoUrl, setMyPhotoUrl] = useState("");
  const [myPhotoSignedUrl, setMyPhotoSignedUrl] = useState("");
  const [myDietary, setMyDietary] = useState("no_preference");
  const [myDrinking, setMyDrinking] = useState("sober");
  const [mySmoking, setMySmoking] = useState("non_smoker");
  const [myFitness, setMyFitness] = useState("not_active");
  const [myHobbies, setMyHobbies] = useState<string[]>([]);
  const [matchStatus, setMatchStatus] = useState<"none" | "searching" | "matched" | "feedback" | "unpaid" | "unmatched">("none");

  // Profile Edit Modal States
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editModalSection, setEditModalSection] = useState<"overview" | "identity" | "stats" | "lifestyle" | "hobbies">("overview");
  const [editFirstName, setEditFirstName] = useState("");
  const [editLastName, setEditLastName] = useState("");
  const [editDob, setEditDob] = useState("");
  const [editGender, setEditGender] = useState("male");
  const [editHeightCm, setEditHeightCm] = useState(170);
  const [editWeightKg, setEditWeightKg] = useState(65);
  const [editDietary, setEditDietary] = useState("no_preference");
  const [editDrinking, setEditDrinking] = useState("sober");
  const [editSmoking, setEditSmoking] = useState("non_smoker");
  const [editFitness, setEditFitness] = useState("not_active");
  const [editHobbies, setEditHobbies] = useState<string[]>([]);
  const [editPhotoFile, setEditPhotoFile] = useState<File | null>(null);
  const [editCroppedBlob, setEditCroppedBlob] = useState<Blob | null>(null);
  const [editCroppedPreviewUrl, setEditCroppedPreviewUrl] = useState("");
  const [editPhotoDataUrl, setEditPhotoDataUrl] = useState("");
  const [editScale, setEditScale] = useState(1.0);
  const [editOffset, setEditOffset] = useState({ x: 0, y: 0 });
  const [editIsDragging, setEditIsDragging] = useState(false);
  const [editDragStart, setEditDragStart] = useState({ x: 0, y: 0 });
  const [editPhotoLoading, setEditPhotoLoading] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReason, setReportReason] = useState<string | null>(null);
  const [reportComments, setReportComments] = useState("");
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportSuccess, setReportSuccess] = useState(false);
  const [showMobileInfoDrawer, setShowMobileInfoDrawer] = useState(false);
  const [sheetState, setSheetState] = useState<"collapsed" | "expanded">("collapsed");
  
  const sheetRef = useRef<HTMLDivElement>(null);
  const leftColRef = useRef<HTMLDivElement>(null);
  const touchStartYRef = useRef(0);
  const startTranslateRef = useRef(0);
  const isDraggingRef = useRef(false);
  const currentTranslateRef = useRef(0);

  // Toggle `inert` on the desktop-only left column so iOS Safari
  // doesn't count its hidden inputs for keyboard accessory bar navigation.
  useEffect(() => {
    const mql = window.matchMedia("(max-width: 768px)");
    const sync = () => {
      if (!leftColRef.current) return;
      if (mql.matches) {
        leftColRef.current.setAttribute("inert", "");
      } else {
        leftColRef.current.removeAttribute("inert");
      }
    };
    sync();
    mql.addEventListener("change", sync);
    return () => {
      mql.removeEventListener("change", sync);
      // Clean up inert so it doesn't leak to a reused DOM node
      if (leftColRef.current) {
        leftColRef.current.removeAttribute("inert");
      }
    };
  }, [dashboardState]);

  const handleSheetTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    touchStartYRef.current = touch.clientY;
    isDraggingRef.current = true;

    const viewportHeight = window.innerHeight;
    const collapsedTranslate = viewportHeight * 0.22; // displacement (92vh - 70vh = 22vh)

    startTranslateRef.current = sheetState === "expanded" ? 0 : collapsedTranslate;
    currentTranslateRef.current = startTranslateRef.current;

    if (sheetRef.current) {
      sheetRef.current.style.transition = "none";
    }
  };

  const handleSheetTouchMove = (e: React.TouchEvent) => {
    if (!isDraggingRef.current || !sheetRef.current) return;
    const touch = e.touches[0];
    const diff = touch.clientY - touchStartYRef.current;

    const viewportHeight = window.innerHeight;
    const collapsedTranslate = viewportHeight * 0.22;
    const bodyEl = sheetRef.current.querySelector(`.${s.mobileInfoDrawerBody}`);
    const scrollTop = bodyEl ? bodyEl.scrollTop : 0;

    let currentTranslate = startTranslateRef.current + diff;
    currentTranslate = Math.max(0, currentTranslate); // clamp above expanded state (0)

    if (sheetState === "expanded") {
      if (diff > 0 && scrollTop <= 0) {
        currentTranslateRef.current = currentTranslate;
        sheetRef.current.style.setProperty("--sheet-translate", `${currentTranslate}px`);
      } else {
        currentTranslateRef.current = 0;
        sheetRef.current.style.setProperty("--sheet-translate", "0px");
        touchStartYRef.current = touch.clientY;
        startTranslateRef.current = 0;
      }
    } else {
      currentTranslateRef.current = currentTranslate;
      sheetRef.current.style.setProperty("--sheet-translate", `${currentTranslate}px`);
    }
  };

  const handleSheetTouchEnd = () => {
    if (!isDraggingRef.current || !sheetRef.current) return;
    isDraggingRef.current = false;

    sheetRef.current.style.transition = "transform 0.3s cubic-bezier(0.16, 1, 0.3, 1)";

    const viewportHeight = window.innerHeight;
    const collapsedTranslate = viewportHeight * 0.22;
    const releasedTranslate = currentTranslateRef.current;

    if (sheetState === "expanded") {
      if (releasedTranslate > collapsedTranslate / 2) {
        setSheetState("collapsed");
        sheetRef.current.style.setProperty("--sheet-translate", "22vh");
      } else {
        sheetRef.current.style.setProperty("--sheet-translate", "0px");
      }
    } else {
      if (releasedTranslate < collapsedTranslate / 2) {
        setSheetState("expanded");
        sheetRef.current.style.setProperty("--sheet-translate", "0px");
      } else if (releasedTranslate > collapsedTranslate + 80) {
        setShowMobileInfoDrawer(false);
      } else {
        sheetRef.current.style.setProperty("--sheet-translate", "22vh");
      }
    }
  };

  const handleBodyScroll = (e: React.UIEvent<HTMLDivElement>) => {
    if (sheetState === "collapsed" && e.currentTarget.scrollTop > 2) {
      e.currentTarget.scrollTop = 0;
      setSheetState("expanded");
      if (sheetRef.current) {
        sheetRef.current.style.setProperty("--sheet-translate", "0px");
      }
    }
  };

  // State 1: Search Preferences
  const [prefSlide, setPrefSlide] = useState(1);
  const [prefGender, setPrefGender] = useState<"male" | "female" | "everyone">("everyone");
  const [prefAgeMin, setPrefAgeMin] = useState(20);
  const [prefAgeMax, setPrefAgeMax] = useState(26);
  const [prefHeightNoPref, setPrefHeightNoPref] = useState(false);
  const [prefHeightMinCm, setPrefHeightMinCm] = useState(152);
  const [prefHeightMaxCm, setPrefHeightMaxCm] = useState(198);
  const [prefDietary, setPrefDietary] = useState("no_preference");
  const [prefDrinking, setPrefDrinking] = useState("no_preference");
  const [prefSmoking, setPrefSmoking] = useState("no_preference");
  const [prefScope, setPrefScope] = useState<"university" | "nearby" | "all">("university");
  const [requestId, setRequestId] = useState<string | null>(null);

  // Transition & range slider dragging states
  const [slideDir, setSlideDir] = useState<"forward" | "back">("forward");
  const [showMorph, setShowMorph] = useState(false);
  const [morphDir, setMorphDir] = useState<"v2h" | "h2v">("h2v");
  const [dragHeightActive, setDragHeightActive] = useState<"min" | "max" | null>(null);
  const [dragAgeActive, setDragAgeActive] = useState<"min" | "max" | null>(null);

  // Range Slider Refs and constants
  const heightRef = useRef<HTMLDivElement>(null);
  const ageRef = useRef<HTMLDivElement>(null);
  const editImgRef = useRef<HTMLImageElement>(null);
  const editContainerRef = useRef<HTMLDivElement>(null);

  const MIN_CM = 122;
  const MAX_CM = 213;

  const cmToFtIn = (cm: number) => {
    const totalInches = cm / 2.54;
    const ft = Math.floor(totalInches / 12);
    let inches = Math.round(totalInches % 12);
    if (inches === 12) {
      return { ft: ft + 1, inches: 0 };
    }
    return { ft, inches };
  };

  const changePrefSlide = (targetSlide: number) => {
    setActionError("");
    const currentSlide = prefSlide;

    if (targetSlide > currentSlide) {
      setSlideDir("forward");
    } else {
      setSlideDir("back");
    }

    // Morph animation check between Age (Slide 2) <-> Height (Slide 3)
    if (currentSlide === 2 && targetSlide === 3) {
      setMorphDir("h2v");
      setShowMorph(true);
      setTimeout(() => {
        setShowMorph(false);
        setPrefSlide(3);
      }, 580);
      return;
    }

    if (currentSlide === 3 && targetSlide === 2) {
      setMorphDir("v2h");
      setShowMorph(true);
      setTimeout(() => {
        setShowMorph(false);
        setPrefSlide(2);
      }, 580);
      return;
    }

    setPrefSlide(targetSlide);
  };

  const handleHeightStartDrag = (e: React.MouseEvent | React.TouchEvent) => {
    if (!heightRef.current) return;
    const rect = heightRef.current.getBoundingClientRect();
    const clientY = "touches" in e ? e.touches[0].clientY : e.clientY;
    const frac = 1 - (clientY - rect.top) / rect.height;
    const clampedFrac = Math.max(0, Math.min(1, frac));
    const cm = Math.round(MIN_CM + clampedFrac * (MAX_CM - MIN_CM));

    // Determine closer thumb
    const distMin = Math.abs(cm - prefHeightMinCm);
    const distMax = Math.abs(cm - prefHeightMaxCm);
    const target = distMin < distMax ? "min" : "max";

    setDragHeightActive(target);
    setPrefHeightNoPref(false); // dragging automatically opts-in

    if (target === "min") {
      setPrefHeightMinCm(Math.min(cm, prefHeightMaxCm - 1));
    } else {
      setPrefHeightMaxCm(Math.max(cm, prefHeightMinCm + 1));
    }
  };

  useEffect(() => {
    if (!dragHeightActive) return;

    const handleMouseMove = (e: MouseEvent) => {
      if (!heightRef.current) return;
      const rect = heightRef.current.getBoundingClientRect();
      const frac = 1 - (e.clientY - rect.top) / rect.height;
      const clampedFrac = Math.max(0, Math.min(1, frac));
      const cm = Math.round(MIN_CM + clampedFrac * (MAX_CM - MIN_CM));

      if (dragHeightActive === "min") {
        setPrefHeightMinCm(Math.min(cm, prefHeightMaxCm - 1));
      } else {
        setPrefHeightMaxCm(Math.max(cm, prefHeightMinCm + 1));
      }
    };

    const handleMouseUp = () => {
      setDragHeightActive(null);
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [dragHeightActive, prefHeightMinCm, prefHeightMaxCm]);

  useEffect(() => {
    if (!dragHeightActive) return;

    const handleTouchMove = (e: TouchEvent) => {
      if (!heightRef.current || e.touches.length === 0) return;
      const rect = heightRef.current.getBoundingClientRect();
      const frac = 1 - (e.touches[0].clientY - rect.top) / rect.height;
      const clampedFrac = Math.max(0, Math.min(1, frac));
      const cm = Math.round(MIN_CM + clampedFrac * (MAX_CM - MIN_CM));

      if (dragHeightActive === "min") {
        setPrefHeightMinCm(Math.min(cm, prefHeightMaxCm - 1));
      } else {
        setPrefHeightMaxCm(Math.max(cm, prefHeightMinCm + 1));
      }
    };

    const handleTouchEnd = () => {
      setDragHeightActive(null);
    };

    window.addEventListener("touchmove", handleTouchMove, { passive: false });
    window.addEventListener("touchend", handleTouchEnd);
    return () => {
      window.removeEventListener("touchmove", handleTouchMove);
      window.removeEventListener("touchend", handleTouchEnd);
    };
  }, [dragHeightActive, prefHeightMinCm, prefHeightMaxCm]);

  const handleAgeStartDrag = (e: React.MouseEvent | React.TouchEvent) => {
    if (!ageRef.current) return;
    const rect = ageRef.current.getBoundingClientRect();
    const clientX = "touches" in e ? e.touches[0].clientX : e.clientX;
    const frac = (clientX - rect.left) / rect.width;
    const clampedFrac = Math.max(0, Math.min(1, frac));
    const age = 18 + clampedFrac * 12; // range 18 to 30 is 12 broad

    const distMin = Math.abs(age - prefAgeMin);
    const distMax = Math.abs(age - prefAgeMax);
    const target = distMin < distMax ? "min" : "max";

    setDragAgeActive(target);

    if (target === "min") {
      setPrefAgeMin(Math.min(age, prefAgeMax - 1));
    } else {
      setPrefAgeMax(Math.max(age, prefAgeMin + 1));
    }
  };

  useEffect(() => {
    // Keep age state clamped between 18 and 30
    if (prefAgeMin > 30) setPrefAgeMin(30);
    if (prefAgeMax > 30) setPrefAgeMax(30);
    if (prefAgeMin < 18) setPrefAgeMin(18);
    if (prefAgeMax < 18) setPrefAgeMax(18);
  }, [prefAgeMin, prefAgeMax]);

  useEffect(() => {
    if (!dragAgeActive) return;

    const handleMouseMove = (e: MouseEvent) => {
      if (!ageRef.current) return;
      const rect = ageRef.current.getBoundingClientRect();
      const frac = (e.clientX - rect.left) / rect.width;
      const clampedFrac = Math.max(0, Math.min(1, frac));
      const age = 18 + clampedFrac * 12;

      if (dragAgeActive === "min") {
        setPrefAgeMin(Math.min(age, prefAgeMax - 1));
      } else {
        setPrefAgeMax(Math.max(age, prefAgeMin + 1));
      }
    };

    const handleMouseUp = () => {
      setDragAgeActive(null);
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [dragAgeActive, prefAgeMin, prefAgeMax]);

  useEffect(() => {
    if (!dragAgeActive) return;

    const handleTouchMove = (e: TouchEvent) => {
      if (!ageRef.current || e.touches.length === 0) return;
      const rect = ageRef.current.getBoundingClientRect();
      const frac = (e.touches[0].clientX - rect.left) / rect.width;
      const clampedFrac = Math.max(0, Math.min(1, frac));
      const age = 18 + clampedFrac * 12;

      if (dragAgeActive === "min") {
        setPrefAgeMin(Math.min(age, prefAgeMax - 1));
      } else {
        setPrefAgeMax(Math.max(age, prefAgeMin + 1));
      }
    };

    const handleTouchEnd = () => {
      setDragAgeActive(null);
    };

    window.addEventListener("touchmove", handleTouchMove, { passive: false });
    window.addEventListener("touchend", handleTouchEnd);
    return () => {
      window.removeEventListener("touchmove", handleTouchMove);
      window.removeEventListener("touchend", handleTouchEnd);
    };
  }, [dragAgeActive, prefAgeMin, prefAgeMax]);

  // State 2: Searching Timer
  const [countdownText, setCountdownText] = useState("7d 00h 00m 00s");

  // State 3: Active Match & Chat
  const [chatCountdownText, setChatCountdownText] = useState("48:00:00");
  const [chatMessages, setChatMessages] = useState<any[]>([]);
  const [newMessageText, setNewMessageText] = useState("");
  const [userWantsMeet, setUserWantsMeet] = useState(false);
  const [partnerWantsMeet, setPartnerWantsMeet] = useState(false);
  const [userSharesPhoto, setUserSharesPhoto] = useState(false);
  const [partnerSharesPhoto, setPartnerSharesPhoto] = useState(false);
  const [userSharesName, setUserSharesName] = useState(false);
  const [partnerSharesName, setPartnerSharesName] = useState(false);
  
  // State 3: Date Planning
  const [dateProposed, setDateProposed] = useState("");
  const [timeProposed, setTimeProposed] = useState("");
  const [locationProposed, setLocationProposed] = useState("");
  const [proposalStatus, setProposalStatus] = useState<"none" | "pending_them" | "pending_me" | "confirmed">("none");
  const [currentProposal, setCurrentProposal] = useState<any | null>(null);

  // State 4: Feedback
  const [feedbackAttended, setFeedbackAttended] = useState<boolean>(true);
  const [feedbackVibeRating, setFeedbackVibeRating] = useState(3);
  const [feedbackConversationRating, setFeedbackConversationRating] = useState(3);
  const [feedbackWouldMeet, setFeedbackWouldMeet] = useState<"yes" | "maybe" | "no">("maybe");
  const [feedbackComments, setFeedbackComments] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState("");

  // Timer Refs for clean interval management
  const searchingIntervalRef = useRef<any>(null);
  const chatIntervalRef = useRef<any>(null);
  const messagesAreaRef = useRef<HTMLDivElement | null>(null);
  const userIdRef = useRef<string | null>(null);
  userIdRef.current = userId;
  const activeMatchRef = useRef<any | null>(null);
  activeMatchRef.current = activeMatch;
  const lastSyncTimeRef = useRef<number>(0);

  // Auto-scroll chat to bottom
  useEffect(() => {
    if (messagesAreaRef.current) {
      messagesAreaRef.current.scrollTop = messagesAreaRef.current.scrollHeight;
    }
  }, [chatMessages, dashboardState]);

  // Clean up timers on unmount
  useEffect(() => {
    return () => {
      if (searchingIntervalRef.current) clearInterval(searchingIntervalRef.current);
      if (chatIntervalRef.current) clearInterval(chatIntervalRef.current);
    };
  }, []);

  // Load Razorpay script on mount
  useEffect(() => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    document.body.appendChild(script);
    return () => {
      if (document.body.contains(script)) {
        document.body.removeChild(script);
      }
    };
  }, []);


  // 1. Fetch User and Active Requests on Mount
  useEffect(() => {
    async function loadDashboard() {
      try {
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) {
          console.error("Session error:", sessionError);
        }
        
        if (!session) {
          window.location.href = "/auth";
          return;
        }

        setUserId(session.user.id);
        
        // Touch updated_at for active presence tracking
        supabase.from("users").update({ updated_at: new Date().toISOString() }).eq("id", session.user.id).then(() => {});
        
        // Load User info
        const { data: userRecord, error: userError } = await supabase
          .from("users")
          .select("first_name, last_name, is_onboarding_complete, is_university_verified, university_id, universities(id, name, verification_method, id_roll_length, id_card_keywords), date_of_birth, gender, height_cm, weight_kg")
          .eq("id", session.user.id)
          .single();

        if (userError) {
          console.error("User fetch error:", userError);
        }

        if (userRecord && !userRecord.is_onboarding_complete) {
          window.location.href = "/onboarding";
          return;
        }

        if (userRecord) {
          const fullName = `${userRecord.first_name || ""} ${userRecord.last_name || ""}`.trim();
          setUserName(fullName || "User");
          const uniObj = userRecord.universities as any;
          setUniversityName(uniObj?.name || "Campus");
          setIsUniversityVerified(Boolean(userRecord.is_university_verified));
          if (uniObj?.id) {
            setMyUniversity(uniObj);
          }

          setMyFirstName(userRecord.first_name || "");
          setMyLastName(userRecord.last_name || "");
          setMyDob(userRecord.date_of_birth || "");
          setMyGender(userRecord.gender || "male");
          setMyHeightCm(userRecord.height_cm || 170);
          setMyWeightKg(userRecord.weight_kg || 65);
        }

        // Load latest ID verification status (if user is unverified or has ID-card uni)
        await refreshVerificationStatus();

        // Load Profile
        const { data: profileRecord, error: profileError } = await supabase
          .from("profiles")
          .select("photo_url, dietary, drinking, smoking, fitness, hobbies")
          .eq("user_id", session.user.id)
          .single();

        if (profileError && profileError.code !== "PGRST116") {
          console.error("Profile fetch error:", profileError);
        }

        if (profileRecord) {
          setMyPhotoUrl(profileRecord.photo_url || "");
          setMyDietary(profileRecord.dietary || "no_preference");
          setMyDrinking(profileRecord.drinking || "sober");
          setMySmoking(profileRecord.smoking || "non_smoker");
          setMyFitness(profileRecord.fitness || "not_active");
          setMyHobbies(profileRecord.hobbies || []);

          if (profileRecord.photo_url) {
            const { data: signedData } = await supabase.storage
              .from("photos")
              .createSignedUrl(profileRecord.photo_url, 3600 * 24);
            if (signedData?.signedUrl) {
              setMyPhotoSignedUrl(signedData.signedUrl);
            }
          }
        }

        // Load Wallet & Transactions
        const { data: wallet, error: walletError } = await supabase
          .from("wallets")
          .select("id, balance")
          .eq("user_id", session.user.id)
          .single();
          
        if (walletError && walletError.code !== "PGRST116") {
          console.error("Wallet fetch error:", walletError);
        }
        
        if (wallet) {
          setWalletBalance(parseFloat(wallet.balance as any));
          const { data: txs } = await supabase
            .from("wallet_transactions")
            .select("*")
            .eq("wallet_id", wallet.id)
            .order("created_at", { ascending: false });
          if (txs) {
            setTransactions(txs);
          }
        }

        // Check first match eligibility (preserved until user actually matches)
        const pricing = await getMatchPricingForUser(supabase, session.user.id);
        setIsFirstMatch(pricing.isFirstMatch);

        await refreshMatchStatus(session.user.id);
      } catch (err) {
        console.error("Dashboard loading error:", err);
      } finally {
        setLoading(false);
      }
    }
    loadDashboard();
  }, [supabase, router]);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (
        showTransactions &&
        transactionCardRef.current &&
        !transactionCardRef.current.contains(e.target as Node) &&
        !(e.target as Element).closest("#wallet-trigger-btn")
      ) {
        setShowTransactions(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [showTransactions]);

  // Realtime subscription for chat messages, meet toggles, and date proposals
  useEffect(() => {
    if (!activeMatch?.id || !userId) return;

    console.log("Subscribing to realtime channels for match:", activeMatch.id);
    const channel = supabase
      .channel(`match:${activeMatch.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `match_id=eq.${activeMatch.id}`,
        },
        (payload) => {
          console.log("Realtime message received:", payload.new);
          setChatMessages((prev) => {
            if (prev.some((msg) => msg.id === payload.new.id)) return prev;
            return [...prev, payload.new];
          });
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "matches",
          filter: `id=eq.${activeMatch.id}`,
        },
        (payload) => {
          console.log("Realtime match update received:", payload.new);
          setActiveMatch(payload.new);
          const isUserA = payload.new.user_a_id === userId;
          setUserWantsMeet(isUserA ? payload.new.user_a_wants_meet : payload.new.user_b_wants_meet);
          setPartnerWantsMeet(isUserA ? payload.new.user_b_wants_meet : payload.new.user_a_wants_meet);
          setUserSharesPhoto(isUserA ? payload.new.user_a_shares_photo : payload.new.user_b_shares_photo);
          setPartnerSharesPhoto(isUserA ? payload.new.user_b_shares_photo : payload.new.user_a_shares_photo);
          setUserSharesName(isUserA ? payload.new.user_a_shares_name : payload.new.user_b_shares_name);
          setPartnerSharesName(isUserA ? payload.new.user_b_shares_name : payload.new.user_a_shares_name);

          loadPartnerDetails(payload.new, userId);
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "date_proposals",
          filter: `match_id=eq.${activeMatch.id}`,
        },
        (payload) => {
          console.log("Realtime date proposal event:", payload);
          loadDateProposal(activeMatch.id, userId);
        }
      )
      .subscribe();

    return () => {
      console.log("Unsubscribing from realtime channels for match:", activeMatch.id);
      supabase.removeChannel(channel);
    };
  }, [activeMatch?.id, userId, supabase]);

  // Refresh university ID card verification status
  const refreshVerificationStatus = async () => {
    try {
      const res = await fetch("/api/verification/id-card");
      if (!res.ok) return;
      const data = await res.json();
      if (data.success) {
        setIsUniversityVerified(Boolean(data.isUniversityVerified));
        if (data.university) {
          setMyUniversity(data.university);
          setUniversityName(data.university.name || "Campus");
        }
        setLatestIdVerification(data.latestVerification || null);
      }
    } catch (err) {
      console.warn("Could not refresh verification status:", err);
    }
  };

  const handleDashboardIdCardSubmitted = async (result: IdCardSubmissionResponse) => {
    setIdVerifError("");
    await refreshVerificationStatus();
    if (result.autoVerified) {
      setShowIdVerifModal(false);
    } else {
      setIdVerifModalMode("status");
    }
  };

  // Refresh match status machine
  const refreshMatchStatus = async (uid: string) => {
    const { data: request } = await supabase
      .from("match_requests")
      .select("*")
      .eq("user_id", uid)
      .in("status", ["unpaid", "active", "matched"])
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!request) {
      // Check if there is an active match pending feedback
      const { data: completedMatch } = await supabase
        .from("matches")
        .select("*")
        .or(`user_a_id.eq.${uid},user_b_id.eq.${uid}`)
        .eq("status", "active")
        .maybeSingle();

      if (completedMatch) {
        // Date timer passed or manually completed, need feedback
        setActiveMatch(completedMatch);
        setMatchStatus("feedback");
      } else {
        setMatchStatus("none");
      }
      return;
    }

    setActiveRequest(request);
    setRequestId(request.id);

    if (request.status === "unpaid") {
      setMatchStatus("unpaid");
      // Pre-fill fields from request
      setPrefGender(request.pref_gender);
      setPrefAgeMin(Math.max(18, Math.min(30, request.pref_age_min)));
      setPrefAgeMax(Math.max(18, Math.min(30, request.pref_age_max)));
      setPrefHeightNoPref(false);
      setPrefHeightMinCm(request.pref_height_min_cm || 152);
      setPrefHeightMaxCm(request.pref_height_max_cm || 198);
      setPrefDietary(request.pref_dietary);
      setPrefDrinking(request.pref_drinking);
      setPrefSmoking(request.pref_smoking);
      setPrefScope(
        request.scope === "all"
          ? "all"
          : request.scope === "nearby" || request.scope === "city"
          ? "nearby"
          : "university"
      );
    } else if (request.status === "active") {
      setMatchStatus("searching");
      startSearchingCountdown(request.expires_at);
    } else if (request.status === "matched") {
      // Find the associated match details
      const { data: match } = await supabase
        .from("matches")
        .select("*")
        .or(`request_a_id.eq.${request.id},request_b_id.eq.${request.id}`)
        .in("status", ["active", "date_planned", "date_confirmed"])
        .single();

      if (match) {
        const isChatExpired = new Date(match.chat_expires_at).getTime() < Date.now();
        if (isChatExpired) {
          setActiveMatch(match);
          setMatchStatus("feedback");
          return;
        }

        setActiveMatch(match);
        setMatchStatus("matched");

        const isUserA = match.user_a_id === uid;
        setUserWantsMeet(isUserA ? match.user_a_wants_meet : match.user_b_wants_meet);
        setPartnerWantsMeet(isUserA ? match.user_b_wants_meet : match.user_a_wants_meet);
        setUserSharesPhoto(isUserA ? match.user_a_shares_photo : match.user_b_shares_photo);
        setPartnerSharesPhoto(isUserA ? match.user_b_shares_photo : match.user_a_shares_photo);
        setUserSharesName(isUserA ? match.user_a_shares_name : match.user_b_shares_name);
        setPartnerSharesName(isUserA ? match.user_b_shares_name : match.user_a_shares_name);

        await loadPartnerDetails(match, uid);

        // Start Chat countdown
        startChatCountdown(match.chat_expires_at);
        // Load messages
        await loadMessages(match.id);
        // Load proposal
        await loadDateProposal(match.id, uid);

        // Auto-navigate to chat if requested by deep link (?tab=chat)
        if (typeof window !== "undefined") {
          const params = new URLSearchParams(window.location.search);
          if (params.get("tab") === "chat" || params.get("view") === "chat") {
            setDashboardState(3);
            const cleanUrl = window.location.pathname;
            window.history.replaceState({}, "", cleanUrl);
          }
        }
      } else {
        // Check if there is a declined match
        const { data: declinedMatch } = await supabase
          .from("matches")
          .select("id")
          .or(`request_a_id.eq.${request.id},request_b_id.eq.${request.id}`)
          .eq("status", "declined")
          .maybeSingle();
          
        if (declinedMatch) {
          setMatchStatus("unmatched");
        } else {
          setMatchStatus("searching");
          startSearchingCountdown(request.expires_at);
        }
      }
    }
  };

  // 2. State 2 countdown timer
  const startSearchingCountdown = (expiryStr: string) => {
    if (searchingIntervalRef.current) {
      clearInterval(searchingIntervalRef.current);
    }
    const expiry = new Date(expiryStr).getTime();
    searchingIntervalRef.current = setInterval(() => {
      const now = Date.now();
      const diff = expiry - now;
      if (diff <= 0) {
        if (searchingIntervalRef.current) {
          clearInterval(searchingIntervalRef.current);
          searchingIntervalRef.current = null;
        }
        setCountdownText("Search Expired");
        refreshMatchStatus(userId!);
      } else {
        const days = Math.floor(diff / (24 * 60 * 60 * 1000));
        const hours = Math.floor((diff % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
        const minutes = Math.floor((diff % (60 * 60 * 1000)) / (60 * 1000));
        const seconds = Math.floor((diff % (60 * 1000)) / 1000);
        setCountdownText(`${days}d ${hours.toString().padStart(2, "0")}h ${minutes.toString().padStart(2, "0")}m ${seconds.toString().padStart(2, "0")}s`);
      }
    }, 1000);
  };

  // 3. State 3 Chat countdown
  const startChatCountdown = (expiryStr: string) => {
    if (chatIntervalRef.current) {
      clearInterval(chatIntervalRef.current);
    }
    const expiry = new Date(expiryStr).getTime();
    
    // If the expiry is more than 30 days in the future, display infinite time for development
    if (expiry - Date.now() > 10 * 365 * 24 * 60 * 60 * 1000) {
        setChatCountdownText("∞");
        return;
    }

    chatIntervalRef.current = setInterval(() => {
      const now = Date.now();
      const diff = expiry - now;
      if (diff <= 0) {
        if (chatIntervalRef.current) {
          clearInterval(chatIntervalRef.current);
          chatIntervalRef.current = null;
        }
        setChatCountdownText("00:00:00");
        refreshMatchStatus(userId!);
      } else {
        const hours = Math.floor(diff / (60 * 60 * 1000));
        const minutes = Math.floor((diff % (60 * 60 * 1000)) / (60 * 1000));
        const seconds = Math.floor((diff % (60 * 1000)) / 1000);
        setChatCountdownText(`${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`);
      }
    }, 1000);
  };

  const loadMessages = async (matchId: string) => {
    const { data: msgs } = await supabase
      .from("messages")
      .select("*")
      .eq("match_id", matchId)
      .order("created_at", { ascending: true });
    if (msgs) setChatMessages(msgs);
  };

  const loadPartnerDetails = async (match: any, uid: string) => {
    const isUserA = match.user_a_id === uid;
    const partnerId = isUserA ? match.user_b_id : match.user_a_id;
    const isPhotoShared = isUserA ? match.user_b_shares_photo : match.user_a_shares_photo;
    const isNameShared = isUserA ? match.user_b_shares_name : match.user_a_shares_name;

    // Use secure RPC to prevent leaking private fields (latitude, longitude, email, unshared names)
    try {
      const { data: partnerData, error: rpcErr } = await supabase
        .rpc("get_match_partner_details", { p_match_id: match.id });

      if (!rpcErr && partnerData) {
        let partnerPhotoUrl = "";
        if (partnerData.photo_url) {
          const { data: signedData } = await supabase.storage
            .from("photos")
            .createSignedUrl(partnerData.photo_url, 3600);
          if (signedData?.signedUrl) {
            partnerPhotoUrl = signedData.signedUrl;
          }
        }

        setPartnerProfile({
          id: partnerData.id || partnerId,
          firstName: partnerData.first_name || "Your Blind Date",
          rawFirstName: partnerData.raw_first_name || "",
          age: partnerData.age || 21,
          university: partnerData.university_name || "Same Campus",
          hobbies: partnerData.hobbies && partnerData.hobbies.length > 0 ? partnerData.hobbies : ["Hobbies Hidden"],
          compatibility: partnerData.compatibility_score || match.compatibility_score || 55,
          photoUrl: partnerPhotoUrl,
        });
        return;
      }
    } catch (e) {
      console.warn("RPC partner fetch fallback:", e);
    }

    // Safe fallback if RPC unavailable
    setPartnerProfile({
      id: partnerId,
      firstName: isNameShared ? "Your Match" : "Your Blind Date",
      rawFirstName: "",
      age: 21,
      university: "Same Campus",
      hobbies: ["Hobbies Hidden"],
      compatibility: match.compatibility_score || 55,
      photoUrl: "",
    });
  };

  const loadDateProposal = async (matchId: string, uid: string) => {
    const { data: proposal } = await supabase
      .from("date_proposals")
      .select("*")
      .eq("match_id", matchId)
      .in("status", ["pending", "approved"])
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (proposal) {
      setCurrentProposal(proposal);
      if (proposal.status === "approved") {
        setProposalStatus("confirmed");
      } else {
        setProposalStatus(proposal.proposed_by === uid ? "pending_them" : "pending_me");
      }
    } else {
      setProposalStatus("none");
    }
  };

  // Automatic background/foreground sync and Service Worker notification click listener
  useEffect(() => {
    const handleSync = async () => {
      const now = Date.now();
      if (now - lastSyncTimeRef.current < 1500) return;
      lastSyncTimeRef.current = now;

      const uid = userIdRef.current;
      if (!uid) return;

      try {
        await refreshMatchStatus(uid);
        if (activeMatchRef.current?.id) {
          await loadMessages(activeMatchRef.current.id);
        }
      } catch (err) {
        console.error("Foreground sync error:", err);
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        handleSync();
      }
    };

    const onFocus = () => {
      handleSync();
    };

    const onServiceWorkerMessage = (event: MessageEvent) => {
      if (
        event.data?.type === "NOTIFICATION_CLICK" ||
        event.data?.type === "OPEN_CHAT" ||
        event.data?.type === "PUSH_RECEIVED"
      ) {
        handleSync();
        if (event.data?.action === "OPEN_CHAT" || event.data?.url?.includes("tab=chat")) {
          setDashboardState(3);
        }
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("focus", onFocus);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener("message", onServiceWorkerMessage);
    }

    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("focus", onFocus);
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.removeEventListener("message", onServiceWorkerMessage);
      }
    };
  }, []);

  // 4. Save preferences & checkout (State 1 triggers)
  const handleSavePreferences = async () => {
    setActionError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/match/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scope: prefScope,
          prefGender,
          prefAgeMin: Math.round(prefAgeMin),
          prefAgeMax: Math.round(prefAgeMax),
          prefHeightMinCm: prefHeightNoPref ? null : prefHeightMinCm,
          prefHeightMaxCm: prefHeightNoPref ? null : prefHeightMaxCm,
          prefDietary,
          prefDrinking,
          prefSmoking,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setRequestId(data.requestId);
        setPrefSlide(8); // Go to checkout slide
      } else {
        setActionError(data.message || "Failed to save preferences.");
      }
    } catch {
      setActionError("Network error.");
    } finally {
      setSubmitting(false);
    }
  };

  const handlePay = async () => {
    if (!requestId) return;
    setActionError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/match/pay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId }),
      });
      const data = await res.json();
      if (res.ok) {
        setWalletBalance(data.newBalance);
        setDashboardState(0);
        await refreshMatchStatus(userId!);
      } else {
        setActionError(data.message || "Payment processing failed.");
      }
    } catch {
      setActionError("Network error.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleWalletTopup = async () => {
    setTopupError("");
    const amount = parseFloat(topupAmount);
    
    if (isNaN(amount) || amount < 10) {
      setTopupError("Please enter a valid amount (minimum ₹10).");
      return;
    }
    
    if (amount > 5000) {
      setTopupError("Maximum top-up amount is ₹5000.");
      return;
    }

    setIsToppingUp(true);
    
    try {
      const res = await fetch("/api/payment/create-wallet-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount }),
      });

      const data = await res.json();
      
      if (!res.ok) {
        setTopupError(data.message || "Failed to create order.");
        setIsToppingUp(false);
        return;
      }

      const options = {
        key: data.key,
        amount: data.amount,
        currency: data.currency,
        name: "BlindSide",
        description: "Wallet Top-up",
        order_id: data.orderId,
        handler: async function (response: any) {
          try {
            const verifyRes = await fetch("/api/payment/verify-wallet", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              }),
            });
            const verifyData = await verifyRes.json();
            if (verifyRes.ok) {
              setWalletBalance(verifyData.newBalance);
              setShowTopupModal(false);
              setTopupAmount("");
              
              // Refresh wallet transactions silently
              const { data: newWallet } = await supabase.from("wallets").select("id").eq("user_id", userId).single();
              if (newWallet) {
                const { data: newTxs } = await supabase
                  .from("wallet_transactions")
                  .select("*")
                  .eq("wallet_id", newWallet.id)
                  .order("created_at", { ascending: false });
                if (newTxs) setTransactions(newTxs);
              }
              setIsToppingUp(false);
            } else {
              setTopupError(verifyData.message || "Payment verification failed.");
              setIsToppingUp(false);
            }
          } catch (e) {
            setTopupError("Network error during verification.");
            setIsToppingUp(false);
          }
        },
        prefill: {
          name: myFirstName,
        },
        theme: {
          color: "#ff719a",
        },
        modal: {
          ondismiss: function () {
            setIsToppingUp(false);
          },
        },
      };

      const razor = new (window as any).Razorpay(options);
      razor.on("payment.failed", function (response: any) {
        setTopupError(response.error.description);
        setIsToppingUp(false);
      });
      razor.open();
    } catch (err) {
      setTopupError("Network error. Please try again.");
      setIsToppingUp(false);
    }
  };


  const handleRazorpayPay = async () => {
    console.log("handleRazorpayPay called! Current state:", {
      requestId,
      windowRazorpayExists: typeof (window as any).Razorpay !== "undefined",
      submitting
    });

    if (!requestId) {
      console.warn("handleRazorpayPay: Cannot proceed because requestId is missing (null/undefined).");
      setActionError("Internal error: Request ID is missing. Please refresh and try again.");
      return;
    }

    setActionError("");

    if (typeof (window as any).Razorpay === "undefined") {
      setActionError("Razorpay payment gateway failed to load. Please check your internet connection or disable ad-blockers.");
      console.error("Razorpay SDK not found on window object.");
      return;
    }

    setSubmitting(true);

    try {
      // 1. Create order on backend
      const res = await fetch("/api/payment/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionError(data.message || "Failed to create payment order.");
        setSubmitting(false);
        return;
      }

      // 2. Open Razorpay checkout modal
      const options = {
        key: data.key,
        amount: data.amount,
        currency: data.currency,
        name: "BlindSide",
        description: "Campus Match Search Fee",
        order_id: data.orderId,
        handler: async (response: any) => {
          setSubmitting(true);
          try {
            // 3. Verify signature on backend
            const verifyRes = await fetch("/api/payment/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                requestId,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              }),
            });
            const verifyData = await verifyRes.json();
            if (verifyRes.ok) {
              setWalletBalance(verifyData.newBalance);
              setDashboardState(0);
              await refreshMatchStatus(userId!);
            } else {
              setActionError(verifyData.message || "Payment verification failed.");
            }
          } catch (err: any) {
            console.error("Payment verification failed:", err);
            setActionError("Payment verification network error.");
          } finally {
            setSubmitting(false);
          }
        },
        prefill: {
          name: userName,
        },
        theme: {
          color: "#e83a72",
        },
        modal: {
          ondismiss: () => {
            setSubmitting(false);
          }
        }
      };

      const rzp = new (window as any).Razorpay(options);
      rzp.open();
    } catch (err: any) {
      console.error("Failed to initiate Razorpay checkout:", err);
      setActionError("Failed to initiate Razorpay payment.");
      setSubmitting(false);
    }
  };


  // Chat Actions
  const handleSendMessage = async (e: FormEvent) => {
    e.preventDefault();
    if (!newMessageText.trim() || !activeMatch) return;

    const text = newMessageText.trim();

    // 3-Layer Content Moderation (Social handles, URLs, Phone numbers)
    const socialKeywords = /\b(instagram|insta|ig|snapchat|snap|whatsapp|wa|telegram|tg|twitter|x\.com|facebook|fb|dm me|hmu|hit me up|add me)\b/i;
    const urlPattern = /(https?:\/\/[^\s]+|www\.[^\s]+|[a-z0-9_-]+\.(com|in|org|net|co|io|me))/i;
    const phonePattern = /(\+?\d[\d\s-]{8,}\d)/;

    const containsContact = socialKeywords.test(text) || urlPattern.test(text) || phonePattern.test(text);
    if (containsContact) {
      const proceed = window.confirm(
        "🕵️ Notice: Your message may contain contact info or external links.\n\nBlindSide keeps conversations blind and safe inside the app until your confirmed date.\n\nAre you sure you want to send this?"
      );
      if (!proceed) return;
    }

    setNewMessageText("");

    // optimistic update using a real UUID
    const msgId = crypto.randomUUID();
    const tempMsg = {
      id: msgId,
      sender_id: userId,
      content: text,
      created_at: new Date().toISOString(),
    };
    setChatMessages([...chatMessages, tempMsg]);

    const { error } = await supabase.from("messages").insert({
      id: msgId,
      match_id: activeMatch.id,
      sender_id: userId,
      content: text,
      is_flagged: containsContact,
    });

    if (error) {
      console.error("Failed to send message:", error);
    } else {
      await loadMessages(activeMatch.id);
      
      // Fire-and-forget Push Notification
      const receiverId = activeMatch.user_a_id === userId ? activeMatch.user_b_id : activeMatch.user_a_id;
      if (receiverId) {
        const isUserA = activeMatch.user_a_id === userId;
        const senderSharesName = isUserA ? activeMatch.user_a_shares_name : activeMatch.user_b_shares_name;
        const pushTitle = (senderSharesName && myFirstName) ? `${myFirstName} 💌` : "Blind Chat 💌";

        fetch("/api/push/notify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            receiver_id: receiverId,
            title: pushTitle,
            body: text,
            url: "/dashboard?tab=chat",
            match_id: activeMatch.id,
          }),
        }).catch((err) => console.error("Push notify error:", err));
      }
    }
  };

  const handleToggleMeet = async () => {
    if (!activeMatch) return;
    const nextVal = !userWantsMeet;
    setUserWantsMeet(nextVal);

    // Call Supabase update matches table directly since user is authenticated
    const isUserA = activeMatch.user_a_id === userId;
    const updateObj: any = {};
    if (isUserA) updateObj.user_a_wants_meet = nextVal;
    else updateObj.user_b_wants_meet = nextVal;

    const { error } = await supabase
      .from("matches")
      .update(updateObj)
      .eq("id", activeMatch.id);

    if (error) {
      console.error("Meet toggle error:", error);
      setUserWantsMeet(!nextVal); // rollback
    } else {
      // Check if both want to meet
      const { data: updatedMatch } = await supabase
        .from("matches")
        .select("*")
        .eq("id", activeMatch.id)
        .single();
      if (updatedMatch) {
        setActiveMatch(updatedMatch);
        setPartnerWantsMeet(isUserA ? updatedMatch.user_b_wants_meet : updatedMatch.user_a_wants_meet);
      }
    }
  };

  const handleSharePhoto = async () => {
    if (!activeMatch || !userId) return;
    const isUserA = activeMatch.user_a_id === userId;
    const updateObj: any = {};
    const nextVal = !userSharesPhoto;

    if (isUserA) updateObj.user_a_shares_photo = nextVal;
    else updateObj.user_b_shares_photo = nextVal;

    setUserSharesPhoto(nextVal);

    const { data: updatedMatch, error } = await supabase
      .from("matches")
      .update(updateObj)
      .eq("id", activeMatch.id)
      .select()
      .single();

    if (error) {
      console.error("Error sharing photo:", error);
      setUserSharesPhoto(!nextVal); // rollback
    } else {
      setActiveMatch(updatedMatch);
      await loadPartnerDetails(updatedMatch, userId);
    }
  };

  const handleReportSubmit = async () => {
    if (!reportReason || !activeMatch || !partnerProfile || !userId) return;
    setReportSubmitting(true);
    
    const comments = reportComments.trim();

    // 1. If safety infraction, submit to reports table for moderation
    if (reportReason !== "vibe_not_matched") {
      const payload: any = {
        reporter_id: userId,
        reported_id: partnerProfile.id,
        match_id: activeMatch.id,
        category: reportReason,
        description: comments || null,
        status: "pending"
      };
      
      console.log("Submitting report payload:", payload);

      const { error: reportError } = await supabase
        .from("reports")
        .insert(payload);

      if (reportError) {
        console.error("Error submitting report:", JSON.stringify(reportError, null, 2), reportError.message, reportError.details);
        setReportSubmitting(false);
        return;
      }
    } else {
      // For "Vibe not matched", record in feedback table as quality feedback without penalizing the partner
      try {
        await supabase.from("feedback").insert({
          match_id: activeMatch.id,
          user_id: userId,
          attended: false,
          vibe_rating: 1,
          would_meet_again: "no",
          free_text: comments ? `[Vibe Not Matched] ${comments}` : "Vibe not matched",
        });
      } catch (feedbackErr) {
        console.warn("Feedback insert error on unmatch (non-fatal):", feedbackErr);
      }
    }

    // 2. Permanently block this user to ensure they are never matched again
    try {
      await supabase.from("user_blocks").insert({
        blocker_id: userId,
        blocked_id: partnerProfile.id,
      });
    } catch (blockErr) {
      console.warn("Failed to insert user block (may already exist):", blockErr);
    }

    // 3. Unmatch (decline current match)
    const { error: updateError } = await supabase
      .from("matches")
      .update({ status: "declined" })
      .eq("id", activeMatch.id);

    // 4. Release current user's match request so they can search again immediately
    if (requestId) {
      await supabase
        .from("match_requests")
        .update({ status: "expired" })
        .eq("id", requestId);
    }

    if (updateError) {
      console.error("Error unmatching:", updateError);
    } else {
      // 5. Notify the partner with verified match_id
      fetch("/api/push/notify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          receiver_id: partnerProfile.id,
          match_id: activeMatch.id,
          title: "You've been unmatched",
          body: "Your recent match has unmatched with you.",
          url: "/dashboard"
        })
      }).catch(console.error);
    }

    setReportSubmitting(false);
    setReportSuccess(true);
  };

  const handleShareName = async () => {
    if (!activeMatch || !userId) return;
    const isUserA = activeMatch.user_a_id === userId;
    const updateObj: any = {};
    const nextVal = !userSharesName;

    if (isUserA) updateObj.user_a_shares_name = nextVal;
    else updateObj.user_b_shares_name = nextVal;

    setUserSharesName(nextVal);

    const { data: updatedMatch, error } = await supabase
      .from("matches")
      .update(updateObj)
      .eq("id", activeMatch.id)
      .select()
      .single();

    if (error) {
      console.error("Error sharing name:", error);
      setUserSharesName(!nextVal); // rollback
    } else {
      setActiveMatch(updatedMatch);
      await loadPartnerDetails(updatedMatch, userId);
    }
  };

  // Propose Date
  const handleProposeDate = async (e: FormEvent) => {
    e.preventDefault();
    if (!dateProposed || !timeProposed || !locationProposed || !activeMatch) return;

    setActionError("");
    setSubmitting(true);

    const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(locationProposed)}`;

    const { error } = await supabase.from("date_proposals").insert({
      match_id: activeMatch.id,
      proposed_by: userId,
      proposed_date: dateProposed,
      proposed_time: timeProposed + ":00",
      location_text: locationProposed,
      google_maps_url: mapsUrl,
      status: "pending",
    });

    if (error) {
      console.error("Failed to insert proposal:", error);
      setActionError("Failed to submit proposal.");
    } else {
      await loadDateProposal(activeMatch.id, userId!);
      // send system message
      await supabase.from("messages").insert({
        match_id: activeMatch.id,
        sender_id: null,
        type: "date_proposal",
        content: `A date proposal has been suggested for ${dateProposed} at ${timeProposed} at ${locationProposed}.`,
      });
      await loadMessages(activeMatch.id);
    }
    setSubmitting(false);
  };

  const handleRespondProposal = async (approve: boolean) => {
    if (!currentProposal || !activeMatch) return;
    setSubmitting(true);

    if (approve) {
      // 1. Approve proposal in DB
      await supabase
        .from("date_proposals")
        .update({ status: "approved" })
        .eq("id", currentProposal.id);

      // 2. Set match status to date_planned
      await supabase
        .from("matches")
        .update({ status: "date_planned" })
        .eq("id", activeMatch.id);

      // 3. Create a confirmed date row
      const dateTimeStr = `${currentProposal.proposed_date}T${currentProposal.proposed_time}Z`;
      await supabase.from("confirmed_dates").insert({
        match_id: activeMatch.id,
        date_proposal_id: currentProposal.id,
        date_time: dateTimeStr,
        location_text: currentProposal.location_text,
        google_maps_url: currentProposal.google_maps_url,
      });

      // 4. Send system message
      await supabase.from("messages").insert({
        match_id: activeMatch.id,
        sender_id: null,
        type: "date_confirmed",
        content: `🎉 Date confirmed! Hauz Khas meets. Details locked in.`,
      });

      await loadDateProposal(activeMatch.id, userId!);
      await loadMessages(activeMatch.id);
    } else {
      // Reject proposal / suggest edit
      await supabase
        .from("date_proposals")
        .update({ status: "edited" })
        .eq("id", currentProposal.id);
      
      setProposalStatus("none");
      setCurrentProposal(null);
    }
    setSubmitting(false);
  };

  const handleEditConfirmedDate = async () => {
    if (!activeMatch || !currentProposal) return;
    setSubmitting(true);
    try {
      // 1. Delete confirmed date
      await supabase
        .from("confirmed_dates")
        .delete()
        .eq("match_id", activeMatch.id);

      // 2. Change proposal status from "approved" to "superseded"
      await supabase
        .from("date_proposals")
        .update({ status: "superseded" })
        .eq("id", currentProposal.id);

      // 3. Update matches status back to "active"
      await supabase
        .from("matches")
        .update({ status: "active" })
        .eq("id", activeMatch.id);

      // 4. Send system message
      await supabase.from("messages").insert({
        match_id: activeMatch.id,
        sender_id: null,
        type: "system",
        content: `🔄 Confirmed date was edited. Date planning unlocked.`,
      });

      // 5. Reload proposal status
      await loadDateProposal(activeMatch.id, userId!);
      await loadMessages(activeMatch.id);
    } catch (err) {
      console.error("Failed to edit confirmed date:", err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddToCalendar = () => {
    if (!currentProposal) return;
    const dateStr = currentProposal.proposed_date;
    const timeStr = currentProposal.proposed_time;
    const localDate = new Date(`${dateStr}T${timeStr}`);
    if (isNaN(localDate.getTime())) return;
    
    const formatGCalDate = (d: Date) => d.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
    const startGCal = formatGCalDate(localDate);
    const endGCal = formatGCalDate(new Date(localDate.getTime() + 60 * 60 * 1000));
    
    const title = encodeURIComponent("BlindSide Date");
    const location = encodeURIComponent(currentProposal.location_text);
    const details = encodeURIComponent("Your BlindSide Date is confirmed! Meet up and enjoy your blind date.");
    
    const gcalUrl = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${startGCal}/${endGCal}&details=${details}&location=${location}`;
    window.open(gcalUrl, "_blank");
  };

  // Feedback submit (State 4)
  const handleSubmitFeedback = async () => {
    if (!activeMatch) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/match/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          matchId: activeMatch.id,
          attended: feedbackAttended,
          vibeRating: feedbackVibeRating,
          conversationRating: feedbackConversationRating,
          wouldMeetAgain: feedbackWouldMeet,
          comments: feedbackComments,
        }),
      });

      if (res.ok) {
        // Trigger reset endpoint to release match status
        await fetch("/api/match/reset", { method: "POST" });
        await refreshMatchStatus(userId!);
      } else {
        setActionError("Failed to record feedback.");
      }
    } catch {
      setActionError("Network error.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteAccount = async () => {
    const confirm1 = window.confirm(
      "⚠️ Are you sure you want to delete your BlindSide account?\n\nThis will permanently remove your profile, photos, active matches, and wallet balance. This action cannot be undone."
    );
    if (!confirm1) return;

    const confirm2 = window.prompt("Type 'DELETE' to confirm permanent account deletion:");
    if (confirm2 !== "DELETE") {
      alert("Account deletion canceled.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/user/delete-account", {
        method: "POST",
      });
      const data = await res.json();
      if (res.ok) {
        alert(data.message || "Account successfully deleted.");
        await supabase.auth.signOut();
        window.location.href = "/";
      } else {
        alert(data.message || "Failed to delete account.");
      }
    } catch {
      alert("Network error while deleting account.");
    } finally {
      setSubmitting(false);
    }
  };

  // ==================================================
  // PROFILE EDITING HELPER METHODS
  // ==================================================
  const handleStartEditing = () => {
    setEditFirstName(myFirstName);
    setEditLastName(myLastName);
    setEditDob(myDob);
    setEditGender(myGender);
    setEditHeightCm(myHeightCm);
    setEditWeightKg(myWeightKg);
    setEditDietary(myDietary);
    setEditDrinking(myDrinking);
    setEditSmoking(mySmoking);
    setEditFitness(myFitness);
    setEditHobbies(myHobbies);

    // Reset photo crop
    setEditPhotoFile(null);
    setEditPhotoDataUrl("");
    setEditScale(1.0);
    setEditOffset({ x: 0, y: 0 });
    setIsEditingProfile(true);
    setEditModalSection("overview");
    setActionError("");
  };

  const handleToggleEditHobby = (hobbyName: string) => {
    if (editHobbies.includes(hobbyName)) {
      setEditHobbies(editHobbies.filter((h) => h !== hobbyName));
    } else {
      if (editHobbies.length >= 3) {
        // limit to exactly 3
        return;
      }
      setEditHobbies([...editHobbies, hobbyName]);
    }
  };

  const handleEditPhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setEditPhotoFile(file);

    const reader = new FileReader();
    reader.onload = () => {
      setEditPhotoDataUrl(reader.result as string);
      setEditScale(1.0);
      setEditOffset({ x: 0, y: 0 });
    };
    reader.readAsDataURL(file);
  };

  const handleApplyIdentityPhoto = async () => {
    if (editPhotoFile && editImgRef.current) {
      const img = editImgRef.current;
      const w = img.naturalWidth;
      const h = img.naturalHeight;

      const canvas = document.createElement("canvas");
      canvas.width = 500;
      canvas.height = 500;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        const ratio = 500 / 280;
        const destX = editOffset.x * ratio;
        const destY = editOffset.y * ratio;
        const destW = 500 * editScale;
        const destH = 500 * editScale * (h / w);

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, destX, destY, destW, destH);

        canvas.toBlob((blob) => {
          if (blob) {
            setEditCroppedBlob(blob);
            const previewUrl = URL.createObjectURL(blob);
            setEditCroppedPreviewUrl(previewUrl);
          }
        }, "image/jpeg", 0.8);
      }
    }
    setEditModalSection("overview");
  };

  // Drag constraints helper
  const clampEditOffset = (x: number, y: number, currentScale: number) => {
    if (!editImgRef.current) return { x, y };
    const w = editImgRef.current.naturalWidth;
    const h = editImgRef.current.naturalHeight;

    const cropRadius = 130; // radius of circle in crop box
    const viewportCenter = 140; // 280 / 2

    const renderW = 280 * currentScale;
    const renderH = 280 * currentScale * (h / w);

    const minX = viewportCenter - renderW + cropRadius;
    const maxX = viewportCenter - cropRadius;
    const minY = viewportCenter - renderH + cropRadius;
    const maxY = viewportCenter - cropRadius;

    return {
      x: Math.max(minX, Math.min(maxX, x)),
      y: Math.max(minY, Math.min(maxY, y)),
    };
  };

  const handleEditMouseDown = (e: React.MouseEvent) => {
    if (!editPhotoDataUrl) return;
    setEditIsDragging(true);
    setEditDragStart({
      x: e.clientX - editOffset.x,
      y: e.clientY - editOffset.y,
    });
  };

  const handleEditMouseMove = (e: React.MouseEvent) => {
    if (!editIsDragging) return;
    const newX = e.clientX - editDragStart.x;
    const newY = e.clientY - editDragStart.y;
    const clamped = clampEditOffset(newX, newY, editScale);
    setEditOffset(clamped);
  };

  const handleEditMouseUp = () => {
    setEditIsDragging(false);
  };

  const handleEditTouchStart = (e: React.TouchEvent) => {
    if (!editPhotoDataUrl || e.touches.length === 0) return;
    setEditIsDragging(true);
    setEditDragStart({
      x: e.touches[0].clientX - editOffset.x,
      y: e.touches[0].clientY - editOffset.y,
    });
  };

  const handleEditTouchMove = (e: React.TouchEvent) => {
    if (!editIsDragging || e.touches.length === 0) return;
    const newX = e.touches[0].clientX - editDragStart.x;
    const newY = e.touches[0].clientY - editDragStart.y;
    const clamped = clampEditOffset(newX, newY, editScale);
    setEditOffset(clamped);
  };

  const handleSaveProfileChanges = async () => {
    if (!editFirstName.trim()) {
      setActionError("First Name is required.");
      return;
    }
    if (editHobbies.length !== 3) {
      setActionError("Please select exactly 3 hobbies.");
      return;
    }

    setSubmitting(true);
    setActionError("");

    try {
      let finalPhotoUrl = myPhotoUrl;

      // 1. Process and upload profile image if a new one is selected
      if (editCroppedBlob) {
        setEditPhotoLoading(true);
        const filename = `${Date.now()}_profile.jpg`;
        const filePath = `${userId}/${filename}`;

        const { error: uploadError } = await supabase.storage
          .from("photos")
          .upload(filePath, editCroppedBlob, {
            contentType: "image/jpeg",
            upsert: true,
          });

        if (uploadError) throw uploadError;
        finalPhotoUrl = filePath;
      }

      // 2. Update users table details
      const { error: usersError } = await supabase
        .from("users")
        .update({
          first_name: editFirstName.trim(),
          last_name: editLastName.trim() || null,
          date_of_birth: editDob || null,
          gender: editGender,
          height_cm: editHeightCm,
          weight_kg: editWeightKg,
        })
        .eq("id", userId!);

      if (usersError) throw usersError;

      // 3. Update profiles table details
      const { error: profilesError } = await supabase
        .from("profiles")
        .update({
          photo_url: finalPhotoUrl,
          dietary: editDietary,
          drinking: editDrinking,
          smoking: editSmoking,
          fitness: editFitness,
          hobbies: editHobbies,
        })
        .eq("user_id", userId!);

      if (profilesError) throw profilesError;

      // 4. Update local component state
      setEditPhotoFile(null);
      setEditPhotoDataUrl("");
      setEditCroppedBlob(null);
      setEditCroppedPreviewUrl("");
      setMyFirstName(editFirstName.trim());
      setMyLastName(editLastName.trim());
      setMyDob(editDob);
      setMyGender(editGender);
      setMyHeightCm(editHeightCm);
      setMyWeightKg(editWeightKg);
      setMyPhotoUrl(finalPhotoUrl);
      setMyDietary(editDietary);
      setMyDrinking(editDrinking);
      setMySmoking(editSmoking);
      setMyFitness(editFitness);
      setMyHobbies(editHobbies);
      
      const fullName = `${editFirstName.trim()} ${editLastName.trim()}`.trim();
      setUserName(fullName || "User");

      // Regenerate signed url
      if (finalPhotoUrl) {
        const { data: signedData } = await supabase.storage
          .from("photos")
          .createSignedUrl(finalPhotoUrl, 3600 * 24);
        if (signedData?.signedUrl) {
          setMyPhotoSignedUrl(signedData.signedUrl);
        }
      }

      setIsEditingProfile(false);
    } catch (err: any) {
      console.error("Failed to save profile changes:", err);
      setActionError(err.message || "Failed to save changes. Please try again.");
    } finally {
      setSubmitting(false);
      setEditPhotoLoading(false);
    }
  };

  const handleResetMatch = async () => {
    const confirmed = window.confirm(
      "Are you sure you want to cancel your search?\n\nYour current search will be canceled. You will have to initiate a new search, and the fee you paid will be fully refunded to your wallet."
    );
    if (!confirmed) return;

    setSubmitting(true);
    try {
      // Clear timers immediately to avoid any ghost intervals running
      if (searchingIntervalRef.current) {
        clearInterval(searchingIntervalRef.current);
        searchingIntervalRef.current = null;
      }
      if (chatIntervalRef.current) {
        clearInterval(chatIntervalRef.current);
        chatIntervalRef.current = null;
      }

      const res = await fetch("/api/match/reset", { method: "POST" });
      const data = await res.json();
      
      if (res.ok && data.success) {
        if (data.newBalance !== null && data.newBalance !== undefined) {
          setWalletBalance(data.newBalance);
        }
        setDashboardState(0);
        await refreshMatchStatus(userId!);
      } else {
        setActionError(data.message || "Failed to cancel search.");
      }
    } catch {
      setActionError("Network error.");
    } finally {
      setSubmitting(false);
    }
  };

  const renderLeftColumnContent = () => {
    if (!partnerProfile) return null;
    return (
      <>
        {/* Match profile card with radial progress compatibility */}
        <div className={s.matchProfileCard}>
          <div className={s.chatProfilePhotoContainer}>
            {partnerProfile.photoUrl ? (
              <img 
                src={partnerProfile.photoUrl} 
                alt="Profile avatar" 
                className={s.chatProfilePhoto}
              />
            ) : (
              <div className={s.chatProfilePhotoPlaceholder}>👤</div>
            )}
          </div>

          <h1 className={s.matchName}>{partnerProfile.firstName}, {partnerProfile.age}</h1>
          <p className={s.matchUni}>🎓 Student at {partnerProfile.university}</p>

          <div className={s.hobbiesRow}>
            {partnerProfile.hobbies.map((h: string) => (
              <span key={h} className={s.hobbyBadge}>{h}</span>
            ))}
          </div>

          <div className={s.chatTimerBox}>
            <div className={s.timerLabel}>Chat window expires in</div>
            <div className={s.chatTimerVal}>{chatCountdownText}</div>
          </div>
        </div>

        {/* Meet toggle and Proposal Panel */}
        <div className={s.meetAndPlanCard}>
          <h2 className={s.sectionTitle}>Meet In-Person</h2>
          <p className={s.sectionText}>
            Ready to meet face-to-face? Once both of you agree, the date proposal scheduler will unlock.
          </p>

          <button
            className={`${s.primaryMeetBtn} ${userWantsMeet ? s.meetAgreed : ""}`}
            onClick={handleToggleMeet}
          >
            {userWantsMeet ? (
              <span>✓ Agreed to Meet</span>
            ) : (
              <span>Agree to Meet</span>
            )}
          </button>
          
          {userWantsMeet && !partnerWantsMeet && (
            <div className={s.meetWaitingAlert}>
              Waiting for your match to also agree...
            </div>
          )}

          {/* Date Proposal Status */}
          {userWantsMeet && partnerWantsMeet && (
            <div className={s.proposalBox}>
              {proposalStatus === "none" && (
                <form onSubmit={handleProposeDate} className={s.proposalForm}>
                  <h3 className={s.boxTitle}>Propose a Date</h3>
                  <div className={s.formGroup}>
                    <label className={s.label}>Meeting Date</label>
                    <input
                      type="date"
                      className={s.input}
                      required
                      value={dateProposed}
                      onChange={(e) => setDateProposed(e.target.value)}
                    />
                  </div>
                  <div className={s.formGroup}>
                    <label className={s.label}>Meeting Time</label>
                    <input
                      type="time"
                      className={s.input}
                      required
                      value={timeProposed}
                      onChange={(e) => setTimeProposed(e.target.value)}
                    />
                  </div>
                  <div className={s.formGroup}>
                    <label className={s.label}>Meeting Location</label>
                    <input
                      type="text"
                      className={s.input}
                      required
                      placeholder="e.g. Café Dori, Hauz Khas"
                      value={locationProposed}
                      onChange={(e) => setLocationProposed(e.target.value)}
                    />
                  </div>
                  <button type="submit" className="btn btn-primary btn-pill" disabled={submitting}>
                    {submitting ? "Sending..." : "Send Proposal →"}
                  </button>
                </form>
              )}

              {proposalStatus === "pending_them" && (
                <div className={s.proposalMessage}>
                  <h3 className={s.boxTitle}>Proposal Sent!</h3>
                  <p className={s.sectionText}>
                    Waiting for {partnerProfile.firstName} to approve or suggest edits:
                    <br />
                    <strong>{currentProposal.proposed_date}</strong> at <strong>{currentProposal.proposed_time.slice(0, 5)}</strong>
                    <br />
                    Location: <strong>{currentProposal.location_text}</strong>
                  </p>
                </div>
              )}

              {proposalStatus === "pending_me" && (
                <div className={s.proposalMessage}>
                  <h3 className={s.boxTitle}>Review Date Proposal</h3>
                  <p className={s.sectionText}>
                    {partnerProfile.firstName} proposed to meet on:
                    <br />
                    <strong>{currentProposal.proposed_date}</strong> at <strong>{currentProposal.proposed_time.slice(0, 5)}</strong>
                    <br />
                    Location: <strong>{currentProposal.location_text}</strong>
                  </p>
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem", marginTop: "1rem", width: "100%" }}>
                    <button className="btn btn-primary btn-pill" style={{ width: "100%" }} onClick={() => handleRespondProposal(true)} disabled={submitting}>
                      Approve Date
                    </button>
                    <button className="btn btn-ghost" style={{ width: "100%" }} onClick={() => handleRespondProposal(false)} disabled={submitting}>
                      Suggest Edit
                    </button>
                  </div>
                </div>
              )}

              {proposalStatus === "confirmed" && (
                <div className={s.proposalMessage} style={{ borderColor: "var(--success)" }}>
                  <h3 className={s.boxTitle} style={{ color: "var(--success)" }}>Date Locked!</h3>
                  <p className={s.sectionText}>
                    Meeting confirmed: <strong>{currentProposal.proposed_date}</strong> at <strong>{currentProposal.proposed_time.slice(0, 5)}</strong>.
                    <br />
                    Location: <strong>{currentProposal.location_text}</strong>
                  </p>
                  
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem", marginTop: "1rem" }}>
                    <a
                      href={currentProposal.google_maps_url}
                      target="_blank"
                      rel="noreferrer"
                      className={s.mapsLink}
                      style={{ width: "100%", textAlign: "center", display: "block" }}
                    >
                      📍 View on Google Maps
                    </a>

                    <button
                      type="button"
                      className="btn btn-primary btn-pill btn-sm"
                      onClick={handleAddToCalendar}
                      style={{ width: "100%" }}
                    >
                      Add to Calendar
                    </button>

                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={handleEditConfirmedDate}
                      style={{ width: "100%", fontSize: "11px", color: "var(--text-secondary)" }}
                      disabled={submitting}
                    >
                      Edit Date Details
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Profile Visibility settings */}
        <div className={s.visibilitySettingsCard}>
          <h2 className={s.sectionTitle}>Profile sharing</h2>
          <p className={s.sectionText}>
            Control what details you want to share with {partnerProfile.firstName} right now.
          </p>
          
          <div className={s.privacyToggleRow} onClick={handleShareName}>
            <div className={s.privacyInfo}>
              <span className={s.privacyLabel}>Share my Name</span>
              <span className={s.privacySub}>Reveal your first name in the chat header.</span>
            </div>
            <div className={`${s.switchTrack} ${userSharesName ? s.switchOn : ""}`}>
              <div className={s.switchThumb} />
            </div>
          </div>

          <div className={s.privacyToggleRow} onClick={handleSharePhoto}>
            <div className={s.privacyInfo}>
              <span className={s.privacyLabel}>Share my Photo</span>
              <span className={s.privacySub}>Allow them to view your profile photo right now.</span>
            </div>
            <div className={`${s.switchTrack} ${userSharesPhoto ? s.switchOn : ""}`}>
              <div className={s.switchThumb} />
            </div>
          </div>
        </div>

        {/* Report & Unmatch Section */}
        <div style={{ marginTop: "1.5rem", padding: "0 1rem" }}>
          <button
            type="button"
            className="btn btn-ghost"
            style={{ width: "100%", color: "#ef4444", borderColor: "rgba(239,68,68,0.2)", padding: "0.8rem", fontSize: "0.95rem" }}
            onClick={() => {
              setReportReason(null);
              setReportComments("");
              setReportSuccess(false);
              setShowReportModal(true);
            }}
          >
            🚨 Report & Unmatch
          </button>
        </div>
      </>
    );
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    window.location.href = "/auth";
  };

  const handleClosePushPrompt = () => {
    setShowPushPrompt(false);
  };

  const handleEnablePush = async () => {
    if (pushStatus === "subscribing") return;
    setPushStatus("subscribing");

    // Safari Fix: Request permission synchronously before any dynamic imports
    if (typeof window !== "undefined" && "Notification" in window) {
      if (Notification.permission === "default") {
        try {
          const perm = await Notification.requestPermission();
          if (perm !== "granted") {
            setPushStatus("error");
            if (perm === "denied") setChatNotificationState("denied");
            return;
          }
        } catch (e) {
          console.error("Failed to request permission:", e);
          setPushStatus("error");
          return;
        }
      } else if (Notification.permission === "denied") {
        setChatNotificationState("denied");
        setPushStatus("error");
        return;
      }
    }

    const previousState = chatNotificationState;
    // Optimistic UI update
    setChatNotificationState("granted");
    localStorage.setItem("blindside_push_muted", "false");

    try {
      const { subscribeToPushNotifications } = await import("@/lib/push");
      const success = await subscribeToPushNotifications();
      if (success) {
        setPushStatus("success");
        setTimeout(() => setShowPushPrompt(false), 2000);
      } else {
        setPushStatus("error");
        setChatNotificationState(previousState);
        if (previousState === "muted") localStorage.setItem("blindside_push_muted", "true");
      }
    } catch (err) {
      console.error(err);
      setPushStatus("error");
      setChatNotificationState(previousState);
      if (previousState === "muted") localStorage.setItem("blindside_push_muted", "true");
    }
  };

  const handleToggleChatBell = async () => {
    if (pushStatus === "subscribing") return;
    
    if (chatNotificationState === "denied") {
      setShowGuidelineModal(true);
    } else if (chatNotificationState === "granted") {
      setPushStatus("subscribing");
      setChatNotificationState("muted");
      localStorage.setItem("blindside_push_muted", "true");
      try {
        const registration = await navigator.serviceWorker.getRegistration();
        if (registration) {
          const subscription = await registration.pushManager.getSubscription();
          if (subscription) await subscription.unsubscribe();
        }
      } catch (e) {
        console.error("Error unsubscribing:", e);
      } finally {
        setPushStatus("idle");
      }
    } else if (chatNotificationState === "muted" || chatNotificationState === "default") {
      // Check if user is on iOS Safari and not in standalone mode (PWA)
      const isIos = /ipad|iphone|ipod/.test(navigator.userAgent.toLowerCase());
      const isInStandaloneMode = ('standalone' in window.navigator) && !!(window.navigator as any).standalone;
      
      if (isIos && !isInStandaloneMode) {
        setShowIosInstallModal(true);
      } else {
        handleEnablePush();
      }
    }
  };
  const handleInstallClick = async () => {
    if (isIosDevice) {
      setShowIosInstallModal(true);
    } else if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setShowInstallBanner(false);
      }
      setDeferredPrompt(null);
    } else {
      // Fallback for Android without beforeinstallprompt
      alert("To install, tap the browser menu (⋮) and select 'Install app' or 'Add to Home Screen'.");
    }
  };

  const dismissInstallBanner = () => {
    const today = new Date().toISOString().split('T')[0];
    localStorage.setItem("blindside_install_dismissed", today);
    setShowInstallBanner(false);
  };

  if (loading) {
    return <SplashLoader />;
  }

  return (
    <div className={`${s.dashboardLayout} ${dashboardState === 3 ? s.dashboardLayoutMatched : ""}`}>
      {/* Global PWA Install Banner */}
      {showInstallBanner && (
        <div style={{
          position: "sticky",
          top: 0,
          left: 0,
          right: 0,
          backgroundColor: "var(--accent-primary)",
          color: "white",
          padding: "12px 16px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          zIndex: 1000,
          boxShadow: "0 4px 12px rgba(232, 58, 114, 0.3)",
          animation: "slideDown 0.5s cubic-bezier(0.16, 1, 0.3, 1)"
        }}>
          <style>{`
            @keyframes slideDown {
              from { transform: translateY(-100%); }
              to { transform: translateY(0); }
            }
          `}</style>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", flex: 1 }}>
            <div style={{ width: 36, height: 36, backgroundColor: "white", color: "var(--accent-primary)", borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <EyeLogo width={20} height={20} animated={true} />
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontWeight: 700, fontSize: "0.95rem", lineHeight: 1.2 }}>Get the BlindSide App</span>
              <span style={{ fontSize: "0.75rem", opacity: 0.9 }}>For instant match alerts</span>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <button 
              onClick={handleInstallClick}
              style={{ backgroundColor: "white", color: "var(--accent-primary)", border: "none", padding: "6px 14px", borderRadius: 20, fontWeight: 700, fontSize: "0.85rem", cursor: "pointer" }}
            >
              Install
            </button>
            <button 
              onClick={dismissInstallBanner}
              style={{ background: "transparent", border: "none", color: "white", padding: "4px", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", opacity: 0.8 }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
            </button>
          </div>
        </div>
      )}

      {/* Wallet Top-up Modal */}
      {showTopupModal && (
        <div className={s.topupModalOverlay} onClick={() => !isToppingUp && setShowTopupModal(false)}>
          <div className={s.topupModalContent} onClick={e => e.stopPropagation()}>
            <h2 className={s.topupTitle}>Add Money to Wallet</h2>
            <p className={s.topupDesc}>Top up your wallet to easily pay for match requests.</p>
            
            {topupError && <p className={s.reportWarningText} style={{ marginBottom: '1rem' }}>{topupError}</p>}
            
            <div className={s.amountInputWrapper}>
              <span className={s.currencySymbol}>₹</span>
              <input 
                type="number" 
                className={s.amountInput}
                value={topupAmount}
                onChange={e => setTopupAmount(e.target.value)}
                placeholder="Enter amount"
                min="10"
                max="5000"
                disabled={isToppingUp}
              />
            </div>
            
            <div className={s.quickAmounts}>
              {[100, 250, 500].map(amt => (
                <button 
                  key={amt}
                  className={s.quickBtn}
                  onClick={() => setTopupAmount(amt.toString())}
                  disabled={isToppingUp}
                >
                  ₹{amt}
                </button>
              ))}
            </div>
            
            <div className={s.topupActions}>
              <button 
                className="btn btn-ghost" 
                style={{ flex: 1, padding: "0.5rem" }}
                onClick={() => setShowTopupModal(false)}
                disabled={isToppingUp}
              >
                Cancel
              </button>
              <button 
                className="btn btn-primary btn-pill" 
                style={{ flex: 1, padding: "0.5rem" }}
                onClick={handleWalletTopup}
                disabled={isToppingUp || !topupAmount}
              >
                {isToppingUp ? "Processing..." : "Proceed to Pay"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <header className={`${s.dashboardHeader} ${dashboardState === 3 ? s.dashboardHeaderMatched : ""}`}>
        <div className={s.headerLeft}>
          <span className={s.brand}>BlindSide</span>
        </div>
        <div className={s.headerRight}>
          {dashboardState === 0 && (
            <div style={{ position: "relative" }}>
              <div 
                id="wallet-trigger-btn"
                className={s.walletCard} 
                onClick={() => setShowTransactions(!showTransactions)}
                style={{ cursor: "pointer" }}
              >
                <span className={s.walletLabel}>Balance</span>
                <span className={s.walletVal}>₹{walletBalance}</span>
              </div>

              {showTransactions && (
                <div ref={transactionCardRef} className={s.transactionDropdown}>
                  <div className={s.txHeader}>
                    <span className={s.txHeaderTitle}>Wallet Balance</span>
                    <span className={s.txHeaderBalance}>₹{walletBalance}</span>
                  </div>
                  <div style={{ padding: '0 1rem 1rem' }}>
                    <button 
                      className="btn btn-primary btn-pill" 
                      style={{ width: "100%", padding: "0.5rem" }}
                      onClick={() => {
                        setShowTopupModal(true);
                        setShowTransactions(false);
                      }}
                    >
                      + Add Money
                    </button>
                  </div>
                  <div className={s.txList}>
                    {transactions.length === 0 ? (
                      <div className={s.txEmpty}>No transactions yet</div>
                    ) : (
                      transactions.map((tx) => {
                        const dateStr = new Date(tx.created_at).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric"
                        });
                        const isCredit = tx.direction === "credit";
                        
                        let displayDesc = tx.description || "Transaction";
                        if (tx.category === "wallet_topup") displayDesc = "Wallet Top-up";
                        else if (tx.category === "match_payment") displayDesc = "Match Search Payment";
                        else if (tx.category === "promo_credit") displayDesc = "Promo Credit";
                        
                        return (
                          <div key={tx.id} className={s.txItem}>
                            <div className={s.txItemLeft}>
                              <span className={s.txItemDesc}>{displayDesc}</span>
                              <span className={s.txItemDate}>{dateStr}</span>
                            </div>
                            <div className={s.txItemRight} style={{ color: isCredit ? "#10b981" : "#ef4444" }}>
                              {isCredit ? "+" : "-"}₹{tx.amount}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
          {dashboardState === 3 ? (
            <div 
              onClick={() => setDashboardState(0)}
              style={{ cursor: "pointer", display: "flex", alignItems: "center" }}
              title="My Profile"
            >
              <div className={s.profilePhotoContainer} style={{ width: "36px", height: "36px", border: "2px solid var(--border)", margin: 0 }}>
                {myPhotoSignedUrl ? (
                  <img src={myPhotoSignedUrl} alt="My Profile" className={s.profilePhotoImg} />
                ) : (
                  <div className={s.profilePhotoPlaceholder} style={{ fontSize: "16px" }}>👤</div>
                )}
              </div>
            </div>
          ) : (
            <button type="button" className={s.signOutBtn} onClick={handleSignOut}>
              Sign Out
            </button>
          )}
        </div>
      </header>

      <main className={`${s.mainContainer} ${dashboardState === 3 ? s.mainContainerMatched : ""}`}>
        {/* ==================================================
            STATE 0: MASTER PROFILE DASHBOARD (PROFILE HOMEPAGE)
            ================================================== */}
        {(dashboardState === 0 || (dashboardState === 3 && partnerProfile)) && (
          <div className={`${s.masterGrid} ${dashboardState === 3 ? s.masterGridMatched : ""}`}>
            
            {dashboardState === 3 && (
              <>
                <svg style={{ position: "absolute", width: 0, height: 0 }} width="0" height="0">
                  <defs>
                    <linearGradient id="compatGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#e83a72" />
                      <stop offset="100%" stopColor="#7c5ce8" />
                    </linearGradient>
                  </defs>
                </svg>

                {showMobileInfoDrawer && (
                  <div 
                    className={s.mobileInfoDrawerOverlay}
                    onClick={(e) => {
                      if (e.target === e.currentTarget) setShowMobileInfoDrawer(false);
                    }}
                  >
                    <div 
                      ref={sheetRef}
                      className={s.mobileInfoDrawerContent}
                      onTouchStart={handleSheetTouchStart}
                      onTouchMove={handleSheetTouchMove}
                      onTouchEnd={handleSheetTouchEnd}
                      style={{
                        transform: "translateY(var(--sheet-translate, 22vh))",
                        paddingTop: sheetState === "expanded" ? "max(1.25rem, env(safe-area-inset-top, 1.25rem))" : "0px"
                      }}
                    >
                      <div className={s.dragHandleWrapper}>
                        <div className={s.dragHandleBar} />
                      </div>
                      <div className={s.mobileInfoDrawerHeader}>
                        <h3>Details & Planning</h3>
                        <button type="button" className={s.closeDrawerBtn} onClick={() => setShowMobileInfoDrawer(false)}>×</button>
                      </div>
                      <div className={s.mobileInfoDrawerBody} onScroll={handleBodyScroll}>
                        {renderLeftColumnContent()}
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}

            {/* Left Column: Profile Card (state 0) or Planning/Sharing (state 3) */}
            {dashboardState === 3 ? (
              <div key="left-col-planning" ref={leftColRef} className={`${s.leftColumn} ${s.desktopOnly}`}>
                {renderLeftColumnContent()}
              </div>
            ) : (
              <div key="profile-card" className={s.profileMasterCard}>
                {/* Mobile Dynamic Action Button */}
                <div className={s.mobileOnly} style={{ width: "100%", marginBottom: "1rem" }}>
                  {!isUniversityVerified && (matchStatus === "none" || matchStatus === "unpaid") ? (
                    <button
                      className="btn btn-primary btn-pill btn-glow"
                      style={{
                        width: "100%",
                        background:
                          latestIdVerification?.status === "pending"
                            ? "rgba(240, 160, 48, 0.14)"
                            : "var(--accent-gradient)",
                        border:
                          latestIdVerification?.status === "pending"
                            ? "1px solid var(--warning)"
                            : "none",
                        color:
                          latestIdVerification?.status === "pending"
                            ? "var(--warning)"
                            : "#ffffff",
                      }}
                      onClick={() => {
                        setIdVerifError("");
                        setIdVerifModalMode(
                          latestIdVerification?.status === "pending" ? "status" : "upload"
                        );
                        setShowIdVerifModal(true);
                      }}
                    >
                      {latestIdVerification?.status === "pending"
                        ? "⏳ Verification Pending — View Status"
                        : "🪪 Verify Campus ID to Unlock Matching"}
                    </button>
                  ) : (
                    <>
                      {matchStatus === "none" && (
                        <button 
                          className="btn btn-primary btn-pill btn-glow" 
                          style={{ width: "100%" }}
                          onClick={() => { setDashboardState(1); setPrefSlide(1); }}
                        >
                          ⚡ Find a Match
                        </button>
                      )}
                      {matchStatus === "unpaid" && (
                        <button 
                          className="btn btn-primary btn-pill btn-glow" 
                          style={{ width: "100%" }}
                          onClick={() => { setDashboardState(1); setPrefSlide(8); }}
                        >
                          🔑 Activate Match Search
                        </button>
                      )}
                    </>
                  )}
                  {matchStatus === "searching" && (
                    <button 
                      className="btn btn-primary btn-pill btn-glow" 
                      style={{ width: "100%", background: "var(--bg-surface-hover)", border: "1px solid var(--border)", color: "var(--text-primary)" }}
                      onClick={() => setDashboardState(2)}
                    >
                      🔍 Searching: {countdownText}
                    </button>
                  )}
                  {matchStatus === "unmatched" && (
                    <button 
                      className="btn btn-primary btn-pill btn-glow" 
                      style={{ width: "100%", background: "rgba(239, 68, 68, 0.1)", border: "1px solid var(--error)", color: "var(--error)" }}
                      onClick={async () => {
                        if (requestId) {
                          await supabase.from("match_requests").update({ status: "expired" }).eq("id", requestId);
                        }
                        setDashboardState(0);
                        window.location.reload();
                      }}
                    >
                      🚨 Unmatched - Start Again
                    </button>
                  )}
                  {matchStatus === "matched" && (
                    <button 
                      className="btn btn-primary btn-pill btn-glow" 
                      style={{ width: "100%" }}
                      onClick={() => setDashboardState(3)}
                    >
                      💬 Enter Chat
                    </button>
                  )}
                  {matchStatus === "feedback" && (
                    <button 
                      className="btn btn-primary btn-pill btn-glow" 
                      style={{ width: "100%" }}
                      onClick={() => setDashboardState(4)}
                    >
                      📝 Share Feedback
                    </button>
                  )}
                </div>

                <div className={s.profilePhotoWrapper}>
                  <div className={s.profilePhotoContainer}>
                    {myPhotoSignedUrl ? (
                      <img src={myPhotoSignedUrl} alt="Avatar" className={s.profilePhotoImg} />
                    ) : (
                      <div className={s.profilePhotoPlaceholder}>👤</div>
                    )}
                  </div>
                  <h2 className={s.profileNameTitle}>
                    {myFirstName} {myLastName}
                  </h2>
                  <div className={s.profileUniText}>
                    {universityName}
                  </div>
                  {!isUniversityVerified && (
                    <button
                      type="button"
                      className={`${s.verifStatusChip} ${
                        latestIdVerification?.status === "pending"
                          ? s.verifStatusChipPending
                          : s.verifStatusChipAlert
                      }`}
                      onClick={() => {
                        setIdVerifError("");
                        setIdVerifModalMode(
                          latestIdVerification?.status === "pending" ? "status" : "upload"
                        );
                        setShowIdVerifModal(true);
                      }}
                    >
                      {latestIdVerification?.status === "pending"
                        ? "⏳ ID Verification Pending"
                        : latestIdVerification?.status === "revoked"
                        ? "⚠️ Verification Revoked — Re-verify"
                        : "⚠️ Campus Not Verified"}
                    </button>
                  )}
                </div>

                {/* Bio Details */}
                <div className={s.infoGrid}>
                  <div className={s.infoCol}>
                    <span className={s.infoLabel}>Gender</span>
                    <span className={s.infoVal}>
                      {myGender === "male" ? "Male" : myGender === "female" ? "Female" : "Everyone"}
                    </span>
                  </div>
                  <div className={s.infoCol}>
                    <span className={s.infoLabel}>Age</span>
                    <span className={s.infoVal}>
                      {myDob ? new Date().getFullYear() - new Date(myDob).getFullYear() : "—"}
                    </span>
                  </div>
                  <div className={s.infoCol}>
                    <span className={s.infoLabel}>Height</span>
                    <span className={s.infoVal}>
                      {myHeightCm ? `${cmToFtIn(myHeightCm).ft}′${cmToFtIn(myHeightCm).inches}″` : "—"}
                    </span>
                  </div>
                </div>

                {/* Hobbies */}
                <div className={s.editFieldGroup}>
                  <span className={s.infoLabel} style={{ textAlign: "center", marginBottom: "4px" }}>My Hobbies</span>
                  <div className={s.hobbiesPillContainer}>
                    {myHobbies.map((hob) => {
                      const hObj = HOBBIES_LIST.find((x) => x.name === hob);
                      return (
                        <div key={hob} className={s.hobbyPill}>
                          <span>{hObj?.emoji || "✨"}</span>
                          <span>{hob}</span>
                        </div>
                      );
                    })}
                    {myHobbies.length === 0 && (
                      <span style={{ fontSize: "11px", color: "var(--text-muted)", fontStyle: "italic" }}>No hobbies selected</span>
                    )}
                  </div>
                </div>

                {/* Lifestyle Summary */}
                <div className={s.editFieldGroup}>
                  <span className={s.infoLabel} style={{ textAlign: "center", marginBottom: "4px" }}>Lifestyle Traits</span>
                  <div className={s.lifestyleGrid}>
                    <div className={s.lifestyleItemCard}>
                      <span className={s.lifestyleItemLabel}>Dietary</span>
                      <span className={s.lifestyleItemVal}>
                        {myDietary === "veg" ? "Veg 🥦" : myDietary === "nonveg" ? "Non-Veg 🍗" : myDietary === "vegan" ? "Vegan 🌱" : myDietary === "eggitarian" ? "Eggitarian 🥚" : "No Preference"}
                      </span>
                    </div>
                    <div className={s.lifestyleItemCard}>
                      <span className={s.lifestyleItemLabel}>Drinking</span>
                      <span className={s.lifestyleItemVal}>
                        {myDrinking === "sober" ? "Sober 🚫" : myDrinking === "occasionally" ? "Occasionally 🍻" : myDrinking === "socially" ? "Socially 🍻" : myDrinking === "regularly" ? "Regularly 🥃" : "No Preference"}
                      </span>
                    </div>
                    <div className={s.lifestyleItemCard}>
                      <span className={s.lifestyleItemLabel}>Smoking</span>
                      <span className={s.lifestyleItemVal}>
                        {mySmoking === "non_smoker" ? "Non-Smoker 🚭" : mySmoking === "occasionally" ? "Occasionally 🚬" : mySmoking === "socially" ? "Socially 🚬" : mySmoking === "regularly" ? "Regularly 💨" : "No Preference"}
                      </span>
                    </div>
                    <div className={s.lifestyleItemCard}>
                      <span className={s.lifestyleItemLabel}>Activity</span>
                      <span className={s.lifestyleItemVal}>
                        {myFitness === "not_active" ? "Not Active 🛋️" : myFitness === "occasionally" ? "Occasionally 🏃" : myFitness === "active" ? "Active 🏃‍♂️" : myFitness === "gym_rat" ? "Gym Freak 🏋️‍♂️" : "No Preference"}
                      </span>
                    </div>
                  </div>
                </div>

                <button className={s.editProfileBtn} onClick={handleStartEditing}>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: "2px" }}>
                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                    <path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4z" />
                  </svg>
                  Edit Profile
                </button>
              </div>
            )}

            {/* Right Column: Morphing match portal card / chat window card */}
            <div className={`${s.rightColumnCard} ${dashboardState === 3 ? s.chatModeActive : s.portalModeActive} ${dashboardState !== 3 ? s.desktopOnly : ""}`}>
              {dashboardState === 3 ? (
                /* Chat window content */
                <div className={s.chatWindowInner}>
                  <div className={s.chatHeader}>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", minWidth: 0 }}>
                      <button 
                        type="button"
                        className={s.chatBackBtn}
                        onClick={() => setDashboardState(0)}
                        aria-label="Back to dashboard"
                      >
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <line x1="19" y1="12" x2="5" y2="12" />
                          <polyline points="12 19 5 12 12 5" />
                        </svg>
                      </button>

                      <div className={s.chatHeaderAvatar}>
                        {partnerProfile.photoUrl ? (
                          <img src={partnerProfile.photoUrl} alt="Avatar" className={s.chatHeaderAvatarImg} />
                        ) : (
                          <span className={s.chatHeaderAvatarPlaceholder}>👤</span>
                        )}
                      </div>

                      <span className={s.chatHeaderName}>
                        {partnerSharesName && partnerProfile?.rawFirstName
                          ? partnerProfile.rawFirstName
                          : "Your Blind Date"}
                      </span>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                      <button
                        type="button"
                        className={s.chatInfoBtn}
                        onClick={handleToggleChatBell}
                        aria-label="Notification Settings"
                        style={{ color: chatNotificationState === "denied" ? "red" : "currentColor" }}
                      >
                        {chatNotificationState === "granted" ? (
                          <BellIcon size={20} />
                        ) : (
                          <BellOffIcon size={20} />
                        )}
                      </button>

                      <span className={s.chatHeaderTimer}>
                        ⏱️ {chatCountdownText}
                      </span>

                      <button 
                        type="button" 
                        className={`${s.chatInfoBtn} ${s.mobileOnly}`} 
                        onClick={() => { setSheetState("collapsed"); setShowMobileInfoDrawer(true); }}
                        aria-label="View match info"
                        style={{ display: "flex" }}
                      >
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ display: "block", transform: "translateY(1px)" }}>
                          <circle cx="12" cy="12" r="10" />
                          <line x1="12" y1="16" x2="12" y2="12" />
                          <line x1="12" y1="8" x2="12.01" y2="8" />
                        </svg>
                      </button>
                    </div>
                  </div>
                  
                  <div className={s.messagesArea} ref={messagesAreaRef}>
                    {chatMessages.length === 0 ? (
                      <div className={s.chatEmpty}>
                        💬 Start the conversation! No names, no pictures. Just dialogue.
                      </div>
                    ) : (
                      chatMessages.map((m) => {
                        const mine = m.sender_id === userId;
                        const system = m.sender_id === null;
                        if (system) {
                          return (
                            <div key={m.id} className={s.systemMsg}>
                              {m.content}
                            </div>
                          );
                        }
                        return (
                          <div key={m.id} className={`${s.messageBubble} ${mine ? s.myMsg : s.theirMsg}`}>
                            <div className={s.msgText}>{m.content}</div>
                            <div className={s.msgTime}>
                              {new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  <form onSubmit={handleSendMessage} className={s.chatInputRow}>
                    <input
                      type="text"
                      placeholder="Type a blind message..."
                      className={s.input}
                      value={newMessageText}
                      onChange={(e) => setNewMessageText(e.target.value)}
                      enterKeyHint="send"
                      autoComplete="off"
                      autoCorrect="off"
                      autoCapitalize="none"
                      spellCheck={false}
                    />
                    <button type="submit" className={s.sendBtn} disabled={!newMessageText.trim()}>
                      <SendIcon />
                    </button>
                  </form>
                </div>
              ) : (
                /* Normal Match Search Portal cards content */
                <>
                  {matchStatus === "searching" && <div className={`${s.portalGlowBg} ${s.portalSearchingGlow}`} />}
                  {matchStatus === "unmatched" && <div className={`${s.portalGlowBg} ${s.portalSearchingGlow}`} style={{ background: "radial-gradient(circle at center, hsla(0, 72%, 55%, 0.15) 0%, transparent 70%)" }} />}
                  {matchStatus === "matched" && <div className={`${s.portalGlowBg} ${s.portalMatchedGlow}`} />}
                  {matchStatus !== "searching" && matchStatus !== "matched" && matchStatus !== "unmatched" && <div className={s.portalGlowBg} />}

                  {!isUniversityVerified && (matchStatus === "none" || matchStatus === "unpaid") ? (
                    <>
                      <div
                        className={s.portalRadarCenter}
                        style={{
                          background:
                            latestIdVerification?.status === "pending"
                              ? "rgba(240, 160, 48, 0.14)"
                              : "rgba(232, 58, 114, 0.12)",
                          color:
                            latestIdVerification?.status === "pending"
                              ? "var(--warning)"
                              : "var(--accent-primary)",
                          width: "64px",
                          height: "64px",
                        }}
                      >
                        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                          <rect x="2" y="5" width="20" height="14" rx="2.5" />
                          <circle cx="8" cy="11.5" r="2" />
                          <line x1="13.5" y1="9.5" x2="19" y2="9.5" />
                          <line x1="13.5" y1="13.5" x2="17.5" y2="13.5" />
                        </svg>
                      </div>

                      {latestIdVerification?.status === "pending" ? (
                        <>
                          <h1 className={s.portalTitle}>Verification Under Review</h1>
                          <p className={s.portalDesc}>
                            Your <strong>{universityName}</strong> student ID card was submitted on{" "}
                            {new Date(latestIdVerification.created_at).toLocaleDateString()}. Matching unlocks automatically once our team verifies your ID.
                          </p>
                          <div className={s.verifActionRow}>
                            <button
                              type="button"
                              className="btn btn-secondary btn-pill"
                              onClick={() => {
                                setIdVerifError("");
                                setIdVerifModalMode("status");
                                setShowIdVerifModal(true);
                              }}
                            >
                              View Request Status
                            </button>
                            <button
                              type="button"
                              className="btn btn-primary btn-pill"
                              onClick={() => {
                                setIdVerifError("");
                                setIdVerifModalMode("upload");
                                setShowIdVerifModal(true);
                              }}
                            >
                              Submit New Request
                            </button>
                          </div>
                        </>
                      ) : (
                        <>
                          <h1 className={s.portalTitle}>
                            {latestIdVerification?.status === "revoked"
                              ? "Campus Verification Revoked"
                              : latestIdVerification?.status === "rejected"
                              ? "ID Card Needs Re-upload"
                              : "Campus Verification Required"}
                          </h1>
                          <p className={s.portalDesc}>
                            {latestIdVerification?.status === "revoked"
                              ? `Your ${universityName} verification was reverted by an administrator. Submit a fresh photo of your valid student ID to resume matching.`
                              : latestIdVerification?.status === "rejected"
                              ? `We couldn't verify your previous ${universityName} ID submission. Please upload a clearer photo to unlock matching.`
                              : `Verify your ${universityName} student ID card to unlock blind date matching across campuses.`}
                          </p>
                          {latestIdVerification?.admin_notes && (
                            <div className={s.verifAdminNote}>
                              <strong>Reviewer note:</strong> {latestIdVerification.admin_notes}
                            </div>
                          )}
                          <div className={s.verifActionRow}>
                            <button
                              type="button"
                              className="btn btn-primary btn-pill btn-glow"
                              onClick={() => {
                                setIdVerifError("");
                                setIdVerifModalMode("upload");
                                setShowIdVerifModal(true);
                              }}
                            >
                              🪪 Submit Verification Request
                            </button>
                            {latestIdVerification && (
                              <button
                                type="button"
                                className="btn btn-ghost btn-pill"
                                onClick={() => {
                                  setIdVerifError("");
                                  setIdVerifModalMode("status");
                                  setShowIdVerifModal(true);
                                }}
                              >
                                View Last Status
                              </button>
                            )}
                          </div>
                        </>
                      )}
                    </>
                  ) : (
                    <>
                      {matchStatus === "none" && (
                        <>
                          <div className={s.portalRadarCenter} style={{ background: "rgba(232, 58, 114, 0.1)", color: "var(--accent-primary)", width: "64px", height: "64px" }}>
                            <HeartIcon />
                          </div>
                          <h1 className={s.portalTitle}>BlindSide Match Center</h1>
                          <p className={s.portalDesc}>
                            Match anonymously with verified university students. Choose your own campus, nearby campuses, or open to all universities.
                          </p>
                          <button
                            className="btn btn-primary btn-pill btn-glow"
                            onClick={() => {
                              setDashboardState(1);
                              setPrefSlide(1);
                            }}
                          >
                            ⚡ Find a Match
                          </button>
                        </>
                      )}

                      {matchStatus === "unpaid" && (
                        <>
                          <div className={s.portalRadarCenter} style={{ background: "rgba(232, 58, 114, 0.1)", color: "var(--accent-primary)", width: "64px", height: "64px" }}>
                            <HeartIcon />
                          </div>
                          <h1 className={s.portalTitle}>Draft Search Ready</h1>
                          <p className={s.portalDesc}>
                            You have saved filters ready to go. Activate your search to begin looking for mutual matches.
                          </p>
                          <button
                            className="btn btn-primary btn-pill btn-glow"
                            onClick={() => {
                              setDashboardState(1);
                              setPrefSlide(8);
                            }}
                          >
                            🔑 Activate Match Search
                          </button>
                        </>
                      )}
                    </>
                  )}

                  {matchStatus === "unmatched" && (
                    <>
                      <div className={s.portalPulsingRadar} style={{ borderColor: "var(--error)" }}>
                        <div className={s.portalRadarCenter} style={{ background: "rgba(239, 68, 68, 0.2)", color: "var(--error)" }}>
                          <span style={{ fontSize: "2rem" }}>💔</span>
                        </div>
                      </div>
                      <h1 className={s.portalTitle} style={{ color: "var(--error)" }}>You have been unmatched</h1>
                      <p className={s.portalDesc} style={{ marginBottom: "1.5rem" }}>
                        Your recent match has unmatched with you. To protect privacy, all details and chat history have been removed.
                      </p>
                      <button
                        className="btn btn-primary btn-glow"
                        onClick={async () => {
                          if (requestId) {
                            await supabase.from("match_requests").update({ status: "expired" }).eq("id", requestId);
                          }
                          setDashboardState(0);
                          window.location.reload();
                        }}
                      >
                        Find a New Match
                      </button>
                    </>
                  )}

                  {matchStatus === "searching" && (
                    <>
                      <div className={s.portalPulsingRadar}>
                        <div className={s.portalRadarWave} />
                        <div className={`${s.portalRadarWave} ${s.portalRadarWave2}`} />
                        <div className={s.portalRadarCenter}>
                          <HeartIcon />
                        </div>
                      </div>
                      <h1 className={s.portalTitle}>
                        {activeRequest?.scope === "all"
                          ? "All-Campus Search Active"
                          : activeRequest?.scope === "nearby" || activeRequest?.scope === "city"
                          ? "Nearby Campus Search Active"
                          : "Campus Search Active"}
                      </h1>
                      <p className={s.portalDesc} style={{ marginBottom: "0.25rem" }}>
                        {activeRequest?.scope === "all"
                          ? "Scanning all verified universities for compatible orbits..."
                          : activeRequest?.scope === "nearby" || activeRequest?.scope === "city"
                          ? `Scanning ${universityName} & nearby universities for compatible orbits...`
                          : `Scanning ${universityName} pool for compatible orbits...`}
                      </p>
                      <div className={s.portalTimerText}>
                        {countdownText}
                      </div>
                      <div style={{ display: "flex", gap: "0.75rem", marginTop: "0.5rem" }}>

                        <button
                          className="btn btn-danger btn-sm"
                          onClick={handleResetMatch}
                          disabled={submitting}
                        >
                          Cancel Search
                        </button>
                      </div>
                    </>
                  )}

                  {matchStatus === "matched" && (
                    <>
                      <div className={s.portalRadarCenter} style={{ background: "rgba(142, 68, 173, 0.1)", color: "#9b59b6", width: "64px", height: "64px", boxShadow: "0 0 20px rgba(155, 89, 182, 0.3)" }}>
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                        </svg>
                      </div>
                      <h1 className={s.portalTitle}>Campus Match Found!</h1>
                      <p className={s.portalDesc}>
                        You have successfully locked orbits with another student. Introduce yourself in the secure chatroom.
                      </p>
                      {partnerProfile && (
                        <div className={s.partnerMatchCard}>
                          <div className={s.partnerAvatarFrame}>
                            {partnerProfile.photoUrl ? (
                              <img src={partnerProfile.photoUrl} alt="Partner" />
                            ) : (
                              <span className={s.partnerAvatarSilhouette}>👤</span>
                            )}
                          </div>
                          <div className={s.partnerSummary}>
                            <span className={s.partnerNameText}>
                              {partnerProfile.firstName}, {partnerProfile.age}
                            </span>
                            <span className={s.partnerUniText}>
                              🎓 {partnerProfile.university}
                            </span>
                          </div>
                        </div>
                      )}
                      <button
                        className="btn btn-primary btn-pill btn-glow"
                        style={{ background: "var(--accent-gradient)", border: "none" }}
                        onClick={() => {
                          setDashboardState(3);
                        }}
                      >
                        💬 Enter Chat & Planner
                      </button>
                    </>
                  )}

                  {matchStatus === "feedback" && (
                    <>
                      <div className={s.portalRadarCenter} style={{ background: "rgba(241, 196, 15, 0.1)", color: "#f1c40f", width: "64px", height: "64px" }}>
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                          <polyline points="14 2 14 8 20 8" />
                          <line x1="16" y1="13" x2="8" y2="13" />
                          <line x1="16" y1="17" x2="8" y2="17" />
                          <polyline points="10 9 9 9 8 9" />
                        </svg>
                      </div>
                      <h1 className={s.portalTitle}>Date Feedback Required</h1>
                      <p className={s.portalDesc}>
                        Your match countdown timer has ended. Please rate your blind date experience to unlock future campus searches!
                      </p>
                      <button
                        className="btn btn-primary btn-pill"
                        onClick={() => {
                          setDashboardState(4);
                        }}
                      >
                        📝 Share Feedback
                      </button>
                    </>
                  )}
                </>
              )}
            </div>

          </div>
        )}

        {/* ==================================================
            STATE 1: PREFERENCES SLIDES
            ================================================== */}
        {dashboardState === 1 && (
          <div className={s.stateCard}>
            {actionError && <div className={s.errorAlert}>{actionError}</div>}

            {/* progress dots */}
            <div className={s.dotRow}>
              {[1, 2, 3, 4, 5, 6, 7, 8].map((i, idx) => (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                  <div className={`${s.dot} ${i === prefSlide ? s.dotActive : i < prefSlide ? s.dotComplete : ""}`}/>
                  {idx < 7 && (
                    <div className={`${s.dotConnector} ${i < prefSlide ? s.dotConnectorDone : ""}`}/>
                  )}
                </div>
              ))}
            </div>

            {/* slide wrapper */}
            <div className={s.slideWrapper}>
              {showMorph && (
                <div className={s.morphOverlay}>
                  <div className={morphDir === "v2h" ? s.morphBarVtoH : s.morphBarHtoV}/>
                </div>
              )}

              {!showMorph && (
                <div
                  key={prefSlide}
                  className={`${s.slidePanel} ${slideDir === "forward" ? s.slideRight : s.slideLeft}`}
                >
                  {prefSlide === 1 && (
                    <div className={s.slideContent}>
                      <h1 className={s.title}>Who are you looking for?</h1>
                      <p className={s.subtitle}>Preferences help scope your daily campus match selection pool.</p>

                      <div className={s.genderPrefGrid}>
                        {([
                          { key: "male", label: "Men", Svg: MaleSVG },
                          { key: "female", label: "Women", Svg: FemaleSVG },
                          { key: "everyone", label: "Both", Svg: EveryoneSVG }
                        ] as const).map((g) => {
                          const active = prefGender === g.key;
                          const accentFill = active ? "url(#accentGrad)" : "var(--text-muted)";
                          return (
                            <button
                              key={g.key}
                              className={`${s.genderPrefBtn} ${active ? s.genderPrefBtnActive : ""}`}
                              onClick={() => setPrefGender(g.key as any)}
                              type="button"
                            >
                              <svg width="0" height="0" style={{ position: "absolute" }}>
                                <defs>
                                  <linearGradient id="accentGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                                    <stop offset="0%" stopColor="hsl(340,82%,55%)" />
                                    <stop offset="100%" stopColor="hsl(255,65%,60%)" />
                                  </linearGradient>
                                </defs>
                              </svg>
                              <g.Svg fill={accentFill} />
                              <span className={s.genderPrefName}>{g.label}</span>
                            </button>
                          );
                        })}
                      </div>

                      <div className={s.slideFooter}>
                        <button type="button" className="btn btn-ghost" onClick={() => setDashboardState(0)}>
                          ← Dashboard
                        </button>
                        <button className="btn btn-secondary btn-pill" onClick={() => changePrefSlide(2)}>
                          Next →
                        </button>
                      </div>
                    </div>
                  )}

                  {prefSlide === 2 && (
                    <div className={s.slideContent}>
                      <h1 className={s.title}>Preferred Age Range</h1>
                      <p className={s.subtitle}>Drag the sliders to select the age boundary limit for your matches.</p>

                      <div className={s.rulerBadge} style={{ margin: "1rem 0" }}>
                        <span className={s.badgeValue}>{Math.round(prefAgeMin)} - {Math.round(prefAgeMax)}</span>
                        <span className={s.badgeDivider}/>
                        <span className={s.badgeAlt}>years old</span>
                      </div>

                      <div
                        className={s.ageSliderWrapper}
                        ref={ageRef}
                        onMouseDown={handleAgeStartDrag}
                        onTouchStart={handleAgeStartDrag}
                      >
                        {/* Age Scale Labels (sitting at the top of the line) */}
                        <div className={s.ageScaleLabels}>
                          {Array.from({ length: 13 }, (_, i) => {
                            const age = 18 + i;
                            const pct = (i / 12) * 100;

                            const distMin = Math.abs(age - Math.round(prefAgeMin));
                            const distMax = Math.abs(age - Math.round(prefAgeMax));
                            const minDist = Math.min(distMin, distMax);

                            let scaleClass = "";
                            if (minDist === 0) scaleClass = s.dockScale0;
                            else if (minDist === 1) scaleClass = s.dockScale1;
                            else if (minDist === 2) scaleClass = s.dockScale2;

                            return (
                              <span
                                key={age}
                                className={`${s.ageScaleNum} ${scaleClass}`}
                                style={{ left: `${pct}%` }}
                              >
                                {age}
                              </span>
                            );
                          })}
                        </div>

                        <div className={s.ageSliderTrack}>
                          <div
                            className={s.ageSliderFill}
                            style={{
                              left: `${((prefAgeMin - 18) / 12) * 100}%`,
                              width: `${((prefAgeMax - prefAgeMin) / 12) * 100}%`
                            }}
                          />
                        </div>


                        <div
                          className={`${s.ageSliderThumb} ${dragAgeActive === "min" ? s.thumbLocked : ""}`}
                          style={{ left: `${((prefAgeMin - 18) / 12) * 100}%` }}
                        />
                        <div
                          className={`${s.ageSliderThumb} ${dragAgeActive === "max" ? s.thumbLocked : ""}`}
                          style={{ left: `${((prefAgeMax - 18) / 12) * 100}%` }}
                        />
                      </div>

                      <div className={s.slideFooter}>
                        <button className="btn btn-ghost" onClick={() => changePrefSlide(1)}>
                          ← Back
                        </button>
                        <button className="btn btn-secondary btn-pill" onClick={() => changePrefSlide(3)}>
                          Next →
                        </button>
                      </div>
                    </div>
                  )}

                  {prefSlide === 3 && (
                    <div className={s.slideContent}>
                      <h1 className={s.title}>Preferred Height</h1>

                      <div className={s.rulerBadge} style={{ margin: "0.5rem 0" }}>
                        <span className={s.badgeValue}>
                          {cmToFtIn(prefHeightMinCm).ft}′{cmToFtIn(prefHeightMinCm).inches}″ - {cmToFtIn(prefHeightMaxCm).ft}′{cmToFtIn(prefHeightMaxCm).inches}″
                        </span>
                        <span className={s.badgeDivider}/>
                        <span className={s.badgeAlt}>
                          {prefHeightMinCm} - {prefHeightMaxCm} cm
                        </span>
                      </div>

                      <div
                        className={`${s.heightRuler} ${dragHeightActive ? s.rulerLocked : ""}`}
                        ref={heightRef}
                        onMouseDown={handleHeightStartDrag}
                        onTouchStart={handleHeightStartDrag}
                        style={{ height: "260px" }}
                      >
                        <div className={`${s.heightLabelsCol} ${s.right}`}>
                          {[
                            { cm: 122, label: "4′0″" },
                            { cm: 137, label: "4′6″" },
                            { cm: 152, label: "5′0″" },
                            { cm: 167, label: "5′6″" },
                            { cm: 183, label: "6′0″" },
                            { cm: 198, label: "6′6″" },
                            { cm: 213, label: "7′0″" },
                          ].map(m => {
                            const isActiveCm = m.cm === prefHeightMinCm || m.cm === prefHeightMaxCm;
                            return (
                              <span
                                key={m.cm}
                                className={`${s.rulerMarkLabel} ${isActiveCm ? s.rulerMarkActive : ""}`}
                              >
                                {m.label}
                              </span>
                            );
                          }).reverse()}
                        </div>

                        <div className={s.heightTrackArea}>
                          <div className={s.heightTrack}>
                            <div
                              className={s.heightFill}
                              style={{
                                bottom: `${((prefHeightMinCm - MIN_CM) / (MAX_CM - MIN_CM)) * 100}%`,
                                height: `${((prefHeightMaxCm - prefHeightMinCm) / (MAX_CM - MIN_CM)) * 100}%`
                              }}
                            />
                          </div>
                          <div className={s.heightTicks}>
                            {Array.from({ length: MAX_CM - MIN_CM + 1 }, (_, i) => {
                              const cm = MIN_CM + i;
                              const pct = ((cm - MIN_CM) / (MAX_CM - MIN_CM)) * 100;
                              const isActiveCm = cm === prefHeightMinCm || cm === prefHeightMaxCm;
                              const isMajor = cm % 10 === 0;
                              const isMedium = cm % 5 === 0 && !isMajor;
                              const isMinor = !isMajor && !isMedium;
                              const sizeClass = isMajor ? s.major : isMedium ? s.medium : s.minor;
                              return (
                                <div key={cm} style={{ position: "absolute", bottom: `${pct}%`, left: 0, right: 0 }}>
                                  <div className={`${s.heightTick} ${s.left} ${sizeClass} ${isActiveCm ? s.active : ""}`}/>
                                  <div className={`${s.heightTick} ${s.right} ${sizeClass} ${isActiveCm ? s.active : ""}`}/>
                                </div>
                              );
                            })}
                          </div>
                          <div
                            className={`${s.heightThumb} ${dragHeightActive === "min" ? s.thumbLocked : ""}`}
                            style={{ bottom: `${((prefHeightMinCm - MIN_CM) / (MAX_CM - MIN_CM)) * 100}%` }}
                          />
                          <div
                            className={`${s.heightThumb} ${dragHeightActive === "max" ? s.thumbLocked : ""}`}
                            style={{ bottom: `${((prefHeightMaxCm - MIN_CM) / (MAX_CM - MIN_CM)) * 100}%` }}
                          />
                        </div>

                        <div className={`${s.heightLabelsCol} ${s.left}`}>
                          {[
                            { cm: 122, label: "122" },
                            { cm: 137, label: "137" },
                            { cm: 152, label: "152" },
                            { cm: 167, label: "167" },
                            { cm: 183, label: "183" },
                            { cm: 198, label: "198" },
                            { cm: 213, label: "213" },
                          ].map(m => {
                            const isActiveCm = m.cm === prefHeightMinCm || m.cm === prefHeightMaxCm;
                            return (
                              <span
                                key={m.cm}
                                className={`${s.rulerMarkLabel} ${isActiveCm ? s.rulerMarkActive : ""}`}
                              >
                                {m.cm}
                              </span>
                            );
                          }).reverse()}
                        </div>
                      </div>

                      <div className={s.slideFooter}>
                        <button className="btn btn-ghost" onClick={() => changePrefSlide(2)}>
                          ← Back
                        </button>
                        <button className="btn btn-secondary btn-pill" onClick={() => changePrefSlide(4)}>
                          Next →
                        </button>
                      </div>
                    </div>
                  )}

                  {prefSlide === 4 && (
                    <div className={s.slideContent}>
                      <h1 className={s.title}>Dietary Preference</h1>
                      <p className={s.subtitle}>Filter matches by their eating habits.</p>

                      <div className={s.prefCardGrid}>
                        {[
                          { key: "veg", label: "Vegetarian", desc: "Eats plant-based and dairy", Svg: VegSVG },
                          { key: "nonveg", label: "Non-Vegetarian", desc: "Eats meat, fish, poultry", Svg: NonVegSVG },
                          { key: "vegan", label: "Vegan", desc: "No animal products", Svg: VeganSVG },
                          { key: "no_preference", label: "No Preference", desc: "Open to matching anyone", Svg: DietNoPrefSVG }
                        ].map((d) => {
                          const active = prefDietary === d.key;
                          const iconColor = active ? "var(--accent-primary)" : "var(--text-muted)";
                          return (
                            <button
                              key={d.key}
                              type="button"
                              className={`${s.prefCard} ${active ? s.prefCardActive : ""}`}
                              onClick={() => {
                                setPrefDietary(d.key);
                                setTimeout(() => changePrefSlide(5), 300);
                              }}
                            >
                              <d.Svg fill={iconColor} />
                              <div className={s.prefCardText}>
                                <span className={s.prefCardTitle}>{d.label}</span>
                                <span className={s.prefCardDesc}>{d.desc}</span>
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      <div className={s.slideFooter}>
                        <button className="btn btn-ghost" onClick={() => changePrefSlide(3)}>
                          ← Back
                        </button>
                        <button className="btn btn-secondary btn-pill" onClick={() => changePrefSlide(5)}>
                          Next →
                        </button>
                      </div>
                    </div>
                  )}

                  {prefSlide === 5 && (
                    <div className={s.slideContent}>
                      <h1 className={s.title}>Drinking Preference</h1>
                      <p className={s.subtitle}>Choose whether you prefer matches who drink.</p>

                      <div className={s.prefCardGrid}>
                        {[
                          { key: "yes", label: "Drinks Regularly", desc: "Enjoys regular drinking", Svg: DrinkingSVG },
                          { key: "socially", label: "Drinks Socially", desc: "Drinks only on social occasions", Svg: DrinkSociallySVG },
                          { key: "no", label: "Sober / Teetotaler", desc: "Does not drink alcohol", Svg: SoberSVG },
                          { key: "no_preference", label: "No Preference", desc: "Open to matching anyone", Svg: DrinkNoPrefSVG }
                        ].map((d) => {
                          const active = prefDrinking === d.key;
                          const iconColor = active ? "var(--accent-primary)" : "var(--text-muted)";
                          return (
                            <button
                              key={d.key}
                              type="button"
                              className={`${s.prefCard} ${active ? s.prefCardActive : ""}`}
                              onClick={() => {
                                setPrefDrinking(d.key);
                                setTimeout(() => changePrefSlide(6), 300);
                              }}
                            >
                              <d.Svg fill={iconColor} />
                              <div className={s.prefCardText}>
                                <span className={s.prefCardTitle}>{d.label}</span>
                                <span className={s.prefCardDesc}>{d.desc}</span>
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      <div className={s.slideFooter}>
                        <button className="btn btn-ghost" onClick={() => changePrefSlide(4)}>
                          ← Back
                        </button>
                        <button className="btn btn-secondary btn-pill" onClick={() => changePrefSlide(6)}>
                          Next →
                        </button>
                      </div>
                    </div>
                  )}

                  {prefSlide === 6 && (
                    <div className={s.slideContent}>
                      <h1 className={s.title}>Smoking Preference</h1>
                      <p className={s.subtitle}>Filter matches by their smoking habits.</p>

                      <div className={s.prefCardGrid}>
                        {[
                          { key: "regular", label: "Regular Smoker", desc: "Smokes regularly", Svg: SmokeRegularlySVG },
                          { key: "casual", label: "Casual Smoker", desc: "Smokes casually or socially", Svg: SmokeOccasionallySVG },
                          { key: "no", label: "Non-Smoker", desc: "Does not smoke", Svg: NonSmokingSVG },
                          { key: "no_preference", label: "No Preference", desc: "Open to matching anyone", Svg: SmokeNoPrefSVG }
                        ].map((d) => {
                          const active = prefSmoking === d.key;
                          const iconColor = active ? "var(--accent-primary)" : "var(--text-muted)";
                          return (
                            <button
                              key={d.key}
                              type="button"
                              className={`${s.prefCard} ${active ? s.prefCardActive : ""}`}
                              onClick={() => {
                                setPrefSmoking(d.key);
                                setTimeout(() => changePrefSlide(7), 280);
                              }}
                            >
                              <d.Svg fill={iconColor} />
                              <div className={s.prefCardText}>
                                <span className={s.prefCardTitle}>{d.label}</span>
                                <span className={s.prefCardDesc}>{d.desc}</span>
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      <div className={s.slideFooter}>
                        <button className="btn btn-ghost" onClick={() => changePrefSlide(5)}>
                          ← Back
                        </button>
                        <button className="btn btn-secondary btn-pill" onClick={() => changePrefSlide(7)}>
                          Next →
                        </button>
                      </div>
                    </div>
                  )}

                  {prefSlide === 7 && (
                    <div className={s.slideContent}>
                      <h1 className={s.title}>Match Pool Scope</h1>
                      <p className={s.subtitle}>Choose whether to stay within your campus or open up to nearby or all universities.</p>

                      <div className={s.scopeCardStack}>
                        {([
                          {
                            key: "university",
                            label: "My University Only",
                            desc: `Only match with verified students inside ${universityName || "your campus"}`,
                            Svg: ScopeMyUniSVG,
                          },
                          {
                            key: "nearby",
                            label: "Nearby Universities",
                            desc: `Match within ${universityName || "your campus"} & verified campuses in your city or within 30 km`,
                            Svg: ScopeNearbyUniSVG,
                          },
                          {
                            key: "all",
                            label: "All Universities",
                            desc: "Open to verified students across every university on BlindSide",
                            Svg: ScopeAllUniSVG,
                          },
                        ] as const).map((opt) => {
                          const active = prefScope === opt.key;
                          const iconColor = active ? "var(--accent-primary)" : "var(--text-muted)";
                          return (
                            <button
                              key={opt.key}
                              type="button"
                              className={`${s.prefCard} ${active ? s.prefCardActive : ""}`}
                              onClick={() => setPrefScope(opt.key)}
                            >
                              <opt.Svg fill={iconColor} />
                              <div className={s.prefCardText}>
                                <span className={s.prefCardTitle}>{opt.label}</span>
                                <span className={s.prefCardDesc} style={{ fontSize: "0.75rem" }}>{opt.desc}</span>
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      <div className={s.slideFooter}>
                        <button className="btn btn-ghost" onClick={() => changePrefSlide(6)}>
                          ← Back
                        </button>
                        <button className="btn btn-primary btn-pill" onClick={handleSavePreferences} disabled={submitting}>
                          {submitting ? "Saving..." : "Save →"}
                        </button>
                      </div>
                    </div>
                  )}

                  {prefSlide === 8 && (
                    <div className={s.slideContent}>
                      <h1 className={s.title}>
                        {prefScope === "all"
                          ? "Activate All-Campus Search"
                          : prefScope === "nearby"
                          ? "Activate Nearby Search"
                          : "Activate Campus Search"}
                      </h1>
                      <p className={s.subtitle}>
                        {prefScope === "all"
                          ? "Start searching across all verified universities. If no match is found within 7 days, credits return to your wallet."
                          : prefScope === "nearby"
                          ? "Start searching your campus & nearby universities. If no match is found within 7 days, credits return to your wallet."
                          : "Start searching within your university. If no match is found within 7 days, credits return to your wallet."}
                      </p>

                      <div className={s.checkoutCard}>
                        <div className={s.checkoutTitle}>
                          {prefScope === "all"
                            ? "All Universities Match Search"
                            : prefScope === "nearby"
                            ? "Nearby Universities Match Search"
                            : "My University Match Search"}
                        </div>
                        <div className={s.checkoutPrice}>₹{isFirstMatch ? "49.00" : "69.00"}</div>
                        <div className={s.checkoutText}>
                          {prefScope === "all" ? (
                            <>• Open to verified students across <strong>all universities</strong><br /></>
                          ) : prefScope === "nearby" ? (
                            <>• Matches students at <strong>{universityName}</strong> &amp; nearby campuses<br /></>
                          ) : (
                            <>• Only matches students inside <strong>{universityName}</strong><br /></>
                          )}
                          • Bidirectional compatibility &amp; scope check<br />
                          • 7-day refund guarantee to wallet
                        </div>
                      </div>

                      {walletBalance >= (isFirstMatch ? 49 : 69) ? (
                        <button
                          type="button"
                          className="btn btn-primary btn-pill"
                          style={{ width: "100%", marginTop: "1.5rem" }}
                          onClick={handlePay}
                          disabled={submitting}
                        >
                          {submitting ? "Processing..." : `Pay ₹${isFirstMatch ? 49 : 69} from Wallet (Bal: ₹${walletBalance}) ✓`}
                        </button>
                      ) : (
                        <div>
                          <button
                            type="button"
                            className="btn btn-primary btn-pill"
                            style={{ width: "100%", marginTop: "1.5rem" }}
                            onClick={handleRazorpayPay}
                            disabled={submitting}
                          >
                            {submitting ? "Processing..." : `Pay ₹${isFirstMatch ? 49 : 69} via UPI / Card ✓`}
                          </button>
                          <div style={{ textAlign: "center", marginTop: "0.5rem", fontSize: "0.85rem", color: "var(--text-secondary)" }}>
                            Wallet Balance: ₹{walletBalance} (Insufficient)
                          </div>
                        </div>
                      )}

                      <div className={s.slideFooter} style={{ marginTop: "1rem" }}>
                        <button className="btn btn-ghost" onClick={() => changePrefSlide(7)}>
                          ← Edit Filters
                        </button>
                        <button className="btn btn-ghost" onClick={() => setDashboardState(0)}>
                          Dashboard
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================================================
            STATE 2: SEARCHING (ACTIVE POOL)
            ================================================== */}
        {dashboardState === 2 && (
          <div className={s.searchingCard}>
            <div className={s.radarAnimation}>
              <div className={s.radarWave1}></div>
              <div className={s.radarWave2}></div>
              <div className={s.radarWave3}></div>
              <div className={s.radarCenter}>
                <HeartIcon />
              </div>
            </div>

            <h1 className={s.searchingTitle}>
              {activeRequest?.scope === "all"
                ? "Searching all universities..."
                : activeRequest?.scope === "nearby" || activeRequest?.scope === "city"
                ? "Searching nearby campuses..."
                : "Searching your campus..."}
            </h1>
            <p className={s.searchingText}>
              We are actively matching you based on compatibility vectors. Check back shortly.
            </p>

            <div className={s.timerBox}>
              <div className={s.timerLabel}>Time remaining in search queue</div>
              <div className={s.timerVal}>{countdownText}</div>
            </div>

            {chatNotificationState !== "granted" && (
              <div style={{ marginTop: "1.5rem", display: "flex", justifyContent: "center" }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ padding: "0.5rem 1rem", fontSize: "0.9rem", display: "flex", alignItems: "center", gap: "0.5rem" }}
                  onClick={handleToggleChatBell}
                >
                  <BellIcon size={16} />
                  Enable Notifications
                </button>
              </div>
            )}

            <div style={{ display: "flex", gap: "1rem", marginTop: "2rem", justifyContent: "center" }}>
              <button
                className={`btn btn-ghost ${s.mobileOnly}`}
                onClick={() => setDashboardState(0)}
                disabled={submitting}
              >
                ← Dashboard
              </button>
              <button
                className="btn btn-danger btn-pill"
                onClick={handleResetMatch}
                disabled={submitting}
              >
                Cancel Search
              </button>
            </div>
          </div>
        )}



        {/* ==================================================
            STATE 4: POST-DATE FEEDBACK
            ================================================== */}
        {dashboardState === 4 && (
          <div className={s.feedbackCard}>
            <h1 className={s.title}>Rate your Date</h1>
            <p className={s.subtitle}>Your feedback is private. It helps improve our matching vectors.</p>

            {actionError && <div className={s.errorAlert}>{actionError}</div>}

            <div className={s.formGroup}>
              <label className={s.label}>Did you attend the date?</label>
              <div className={s.segmentContainer}>
                <button
                  type="button"
                  className={`${s.segmentBtn} ${feedbackAttended ? s.segmentActive : ""}`}
                  onClick={() => setFeedbackAttended(true)}
                >
                  Yes, we met
                </button>
                <button
                  type="button"
                  className={`${s.segmentBtn} ${!feedbackAttended ? s.segmentActive : ""}`}
                  onClick={() => setFeedbackAttended(false)}
                >
                  No-show / cancelled
                </button>
              </div>
            </div>

            {feedbackAttended && (
              <>
                <div className={s.formGroup}>
                  <label className={s.label}>Vibe rating: {feedbackVibeRating} / 5</label>
                  <div className={s.starsRow}>
                    {[1, 2, 3, 4, 5].map((val) => (
                      <button
                        key={val}
                        type="button"
                        className={s.starBtn}
                        onClick={() => setFeedbackVibeRating(val)}
                      >
                        <StarIcon filled={val <= feedbackVibeRating} />
                      </button>
                    ))}
                  </div>
                </div>

                <div className={s.formGroup}>
                  <label className={s.label}>Conversation rating: {feedbackConversationRating} / 5</label>
                  <div className={s.starsRow}>
                    {[1, 2, 3, 4, 5].map((val) => (
                      <button
                        key={val}
                        type="button"
                        className={s.starBtn}
                        onClick={() => setFeedbackConversationRating(val)}
                      >
                        <StarIcon filled={val <= feedbackConversationRating} />
                      </button>
                    ))}
                  </div>
                </div>

                <div className={s.formGroup}>
                  <label className={s.label}>Would you meet them again?</label>
                  <div className={s.segmentContainer}>
                    {[
                      { key: "yes", val: "Yes" },
                      { key: "maybe", val: "Maybe" },
                      { key: "no", val: "No" }
                    ].map((w) => (
                      <button
                        key={w.key}
                        type="button"
                        className={`${s.segmentBtn} ${feedbackWouldMeet === w.key ? s.segmentActive : ""}`}
                        onClick={() => setFeedbackWouldMeet(w.key as any)}
                      >
                        {w.val}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            <div className={s.formGroup}>
              <label className={s.label}>Comments (Optional)</label>
              <textarea
                className={s.input}
                style={{ minHeight: "80px", resize: "vertical" }}
                placeholder="Share any thoughts..."
                value={feedbackComments}
                onChange={(e) => setFeedbackComments(e.target.value)}
              />
            </div>

            <div style={{ display: "flex", gap: "0.75rem", marginTop: "1.5rem" }}>
              <button
                type="button"
                className="btn btn-ghost"
                style={{ flex: 1 }}
                onClick={() => setDashboardState(0)}
                disabled={submitting}
              >
                ← Back
              </button>
              <button
                type="button"
                className="btn btn-primary btn-pill"
                style={{ flex: 2 }}
                onClick={handleSubmitFeedback}
                disabled={submitting}
              >
                {submitting ? "Saving Review..." : "Submit Review ✓"}
              </button>
            </div>
          </div>
        )}
      </main>

      {/* ==================================================
          REPORT & UNMATCH MODAL
          ================================================== */}
      {showReportModal && (
        <div className={s.editOverlayModal} style={{ zIndex: 9999 }}>
          <div className={s.editModalContent} style={{ maxWidth: "480px", alignSelf: "center", justifySelf: "center", margin: "auto", padding: "1.75rem" }}>
            
            {reportSuccess ? (
              <div style={{ textAlign: "center", padding: "2rem 1rem" }}>
                <div style={{ fontSize: "3rem", marginBottom: "1rem" }}>✅</div>
                <h2 className={s.modalTitle} style={{ marginBottom: "1rem", color: "var(--success)" }}>
                  {reportReason === "vibe_not_matched" ? "Unmatched Successfully" : "Report Submitted"}
                </h2>
                <p className={s.modalSubtitle} style={{ marginBottom: "2rem", lineHeight: 1.6 }}>
                  {reportReason === "vibe_not_matched"
                    ? "You have been unmatched and your match search has been released. You won't be matched with this person again."
                    : "We aim to create a safe platform for everyone. Thanks for helping out! You have been unmatched."}
                </p>
                <button
                  type="button"
                  className="btn btn-primary btn-pill"
                  style={{ width: "100%" }}
                  onClick={() => {
                    setShowReportModal(false);
                    setDashboardState(0);
                    // Force reload to cleanly reset state if preferred, but resetting state here should work.
                    window.location.reload(); 
                  }}
                >
                  Find a New Match
                </button>
              </div>
            ) : (
              <>
                <h2 className={s.modalTitle} style={{ marginBottom: "0.5rem" }}>
                  {reportReason === "vibe_not_matched" ? "Unmatch" : "Report & Unmatch"}
                </h2>
                <p className={s.modalSubtitle} style={{ marginBottom: "1.25rem" }}>
                  Please select a reason to end this match.
                </p>

                <div style={{ marginBottom: "1rem" }}>
                  {[
                    { id: "vibe_not_matched", label: "Vibe not matched" },
                    { id: "harassment", label: "Harassment or bullying" },
                    { id: "inappropriate_messages", label: "Inappropriate messages" },
                    { id: "fake_profile", label: "Fake profile / Catfishing" },
                    { id: "no_show", label: "No show on confirmed date" },
                  ].map((reason) => {
                    const isSelected = reportReason === reason.id;
                    const isVibe = reason.id === "vibe_not_matched";
                    return (
                      <button
                        key={reason.id}
                        type="button"
                        className={`${s.reportReasonBtn} ${isSelected ? (isVibe ? s.selectedVibe : s.selected) : ""}`}
                        onClick={() => setReportReason(reason.id)}
                      >
                        <span>{reason.label}</span>
                        {isSelected && <span>✓</span>}
                      </button>
                    );
                  })}
                </div>

                {/* Additional Comments (Optional) */}
                <div style={{ marginBottom: "1.25rem" }}>
                  <label className={s.reportCommentsLabel}>
                    Additional Comments (Optional)
                  </label>
                  <textarea
                    className={s.reportTextarea}
                    placeholder={
                      reportReason === "vibe_not_matched"
                        ? "Share any feedback about why the vibe didn't match (optional)..."
                        : "Provide any additional details or context for moderators (optional)..."
                    }
                    value={reportComments}
                    onChange={(e) => setReportComments(e.target.value)}
                    rows={3}
                    maxLength={500}
                  />
                  <div style={{ display: "flex", justifyContent: "flex-end", fontSize: "0.72rem", color: "var(--text-muted)", marginTop: "0.25rem" }}>
                    {reportComments.length}/500
                  </div>
                </div>

                {reportReason && (
                  reportReason === "vibe_not_matched" ? (
                    <div className={s.reportVibeNoticeBox}>
                      <p className={s.reportVibeNoticeText}>
                        💡 <strong>Unmatch Notice:</strong> You will be unmatched immediately. Neither of you will see each other in match searches again.
                      </p>
                    </div>
                  ) : (
                    <div className={s.reportWarningBox}>
                      <p className={s.reportWarningText}>
                        ⚠️ <strong>Warning:</strong> You will be unmatched immediately. Our moderation team will review this report for safety violations.
                      </p>
                    </div>
                  )
                )}

                <div style={{ display: "flex", gap: "0.75rem", marginTop: "1rem" }}>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    style={{ flex: 1 }}
                    onClick={() => {
                      setShowReportModal(false);
                      setReportReason(null);
                      setReportComments("");
                    }}
                    disabled={reportSubmitting}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{
                      flex: 1,
                      backgroundColor: reportReason === "vibe_not_matched" ? "var(--accent-primary, #e83a72)" : "#ef4444",
                      borderColor: reportReason === "vibe_not_matched" ? "var(--accent-primary, #e83a72)" : "#ef4444"
                    }}
                    onClick={handleReportSubmit}
                    disabled={!reportReason || reportSubmitting}
                  >
                    {reportSubmitting 
                      ? "Submitting..." 
                      : (reportReason === "vibe_not_matched" ? "Unmatch" : "Report & Unmatch")}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ==================================================
          EDIT PROFILE MODAL OVERLAY (STATE 0 VIEW ONLY)
          ================================================== */}
      {isEditingProfile && (
        <div className={s.editOverlayModal}>
          <svg width="0" height="0" style={{ position: "absolute", visibility: "hidden" }}>
            <defs>
              <linearGradient id="accentGrad" x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="hsl(340,82%,55%)" />
                <stop offset="100%" stopColor="hsl(255,65%,60%)" />
              </linearGradient>
              <linearGradient id="accentGradGender" x1="0" y1="0" x2="80" y2="120" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="hsl(340,82%,55%)" />
                <stop offset="100%" stopColor="hsl(255,65%,60%)" />
              </linearGradient>
            </defs>
          </svg>
          <div className={s.editModalContent}>
            <div className={s.modalHeader}>
              <h2 className={s.modalTitle}>
                {editModalSection === "overview" && "Edit Profile Details"}
                {editModalSection === "identity" && "Edit Identity & Photo"}
                {editModalSection === "stats" && "Edit Physical Stats"}
                {editModalSection === "lifestyle" && "Edit Lifestyle Traits"}
                {editModalSection === "hobbies" && "Edit Hobbies"}
              </h2>
              {editModalSection !== "overview" ? (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setEditModalSection("overview")}
                  style={{ fontSize: "11px", fontWeight: "750" }}
                >
                  ← Overview
                </button>
              ) : (
                <button className={s.closeModalBtn} onClick={() => setIsEditingProfile(false)}>×</button>
              )}
            </div>

            {actionError && <div className={s.errorAlert}>{actionError}</div>}

            {/* Scrollable Modal Content */}
            <div className={s.editModalBody}>
              
              {/* ==================== OVERVIEW STATE ==================== */}
              {editModalSection === "overview" && (
                <div className={s.modalTransitionWrapper}>
                  <p className={s.subHint}>Click on any of the cards below to modify your profile settings.</p>
                  
                  <div className={s.infographicGrid}>
                    
                    {/* Identity Tile */}
                    <div className={s.infoTile} onClick={() => setEditModalSection("identity")}>
                      <div className={s.infoTileHeader}>
                        <span className={s.infoTileTitle}>Identity & Photo</span>
                        <span className={s.infoTileEditIcon}>Edit</span>
                      </div>
                      <div className={s.infoTileContent} style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: "1rem" }}>
                        <div className={s.profilePhotoContainer} style={{ width: "50px", height: "50px", margin: 0, flexShrink: 0 }}>
                          {editCroppedPreviewUrl ? (
                            <img src={editCroppedPreviewUrl} alt="Avatar Preview" className={s.profilePhotoImg} />
                          ) : myPhotoSignedUrl ? (
                            <img src={myPhotoSignedUrl} alt="Avatar" className={s.profilePhotoImg} />
                          ) : (
                            <div className={s.profilePhotoPlaceholder} style={{ fontSize: "20px" }}>👤</div>
                          )}
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 800, fontSize: "13px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                            {editFirstName} {editLastName || ""}
                          </div>
                          <div style={{ fontSize: "10px", color: "var(--text-muted)", marginTop: "2px" }}>
                            🎂 {editDob ? `${new Date().getFullYear() - new Date(editDob).getFullYear()} yrs` : "No Birthday"} • {editGender === "male" ? "Male" : editGender === "female" ? "Female" : "Non-binary"}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Stats Tile */}
                    <div className={s.infoTile} onClick={() => setEditModalSection("stats")}>
                      <div className={s.infoTileHeader}>
                        <span className={s.infoTileTitle}>Physical Stats</span>
                        <span className={s.infoTileEditIcon}>Edit</span>
                      </div>
                      <div className={s.infoTileContent}>
                        <div style={{ fontSize: "11px", display: "flex", justifyContent: "space-between" }}>
                          <span style={{ color: "var(--text-muted)" }}>Height</span>
                          <span style={{ fontWeight: 700 }}>{cmToFtIn(editHeightCm).ft}′{cmToFtIn(editHeightCm).inches}″ ({editHeightCm} cm)</span>
                        </div>
                        <div style={{ fontSize: "11px", display: "flex", justifyContent: "space-between" }}>
                          <span style={{ color: "var(--text-muted)" }}>Weight</span>
                          <span style={{ fontWeight: 700 }}>{editWeightKg} kg</span>
                        </div>
                      </div>
                    </div>

                    {/* Lifestyle Tile */}
                    <div className={s.infoTile} onClick={() => setEditModalSection("lifestyle")}>
                      <div className={s.infoTileHeader}>
                        <span className={s.infoTileTitle}>Lifestyle Traits</span>
                        <span className={s.infoTileEditIcon}>Edit</span>
                      </div>
                      <div className={s.infoTileContent} style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.4rem" }}>
                        <div style={{ fontSize: "10px", background: "var(--bg-surface)", padding: "3px 6px", borderRadius: "6px", border: "1px solid var(--border)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textAlign: "center" }}>
                          {editDietary === "veg" ? "Vegetarian" : editDietary === "nonveg" ? "Non-Vegetarian" : editDietary === "vegan" ? "Vegan" : editDietary === "eggitarian" ? "Eggetarian" : "Dietary Option"}
                        </div>
                        <div style={{ fontSize: "10px", background: "var(--bg-surface)", padding: "3px 6px", borderRadius: "6px", border: "1px solid var(--border)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textAlign: "center" }}>
                          {editDrinking === "sober" ? "Sober" : editDrinking === "occasionally" ? "Occasionally" : editDrinking === "socially" ? "Socially" : editDrinking === "regularly" ? "Regularly" : "Drinking"}
                        </div>
                        <div style={{ fontSize: "10px", background: "var(--bg-surface)", padding: "3px 6px", borderRadius: "6px", border: "1px solid var(--border)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textAlign: "center" }}>
                          {editSmoking === "non_smoker" ? "Non-Smoker" : editSmoking === "occasionally" ? "Occasionally" : editSmoking === "socially" ? "Socially" : editSmoking === "regularly" ? "Regularly" : "Smoking"}
                        </div>
                        <div style={{ fontSize: "10px", background: "var(--bg-surface)", padding: "3px 6px", borderRadius: "6px", border: "1px solid var(--border)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textAlign: "center" }}>
                          {editFitness === "not_active" ? "Not Active" : editFitness === "occasionally" ? "Occasionally" : editFitness === "active" ? "Active" : editFitness === "gym_rat" ? "Gym Freak" : "Fitness"}
                        </div>
                      </div>
                    </div>

                    {/* Hobbies Tile */}
                    <div className={s.infoTile} onClick={() => setEditModalSection("hobbies")}>
                      <div className={s.infoTileHeader}>
                        <span className={s.infoTileTitle}>Hobbies & vibe</span>
                        <span className={s.infoTileEditIcon}>Edit</span>
                      </div>
                      <div className={s.infoTileContent} style={{ display: "flex", flexWrap: "wrap", gap: "0.25rem" }}>
                        {editHobbies.map((hob) => {
                          const hObj = HOBBIES_LIST.find((x) => x.name === hob);
                          return (
                            <span key={hob} style={{ fontSize: "9px", background: "var(--bg-surface)", padding: "2px 5px", borderRadius: "4px", border: "1px solid var(--border)", display: "inline-flex", alignItems: "center", gap: "2px" }}>
                              {hObj?.emoji || "✨"} {hob}
                            </span>
                          );
                        })}
                        {editHobbies.length === 0 && (
                          <span style={{ fontSize: "10px", color: "var(--text-muted)", fontStyle: "italic" }}>No hobbies</span>
                        )}
                      </div>
                    </div>

                  </div>

                  {/* Master Modal Save Actions */}
                  <div className={s.modalActions} style={{ marginTop: "2rem" }}>
                    <button 
                      type="button"
                      className="btn btn-ghost" 
                      onClick={() => setIsEditingProfile(false)}
                      disabled={submitting}
                    >
                      Cancel
                    </button>
                    <button 
                      type="button"
                      className="btn btn-primary btn-pill" 
                      onClick={handleSaveProfileChanges}
                      disabled={submitting || editPhotoLoading}
                    >
                      {submitting ? "Saving..." : "Save Changes"}
                    </button>
                  </div>

                  {/* Danger Zone: Account Deletion */}
                  <div style={{ marginTop: "2.5rem", paddingTop: "1.25rem", borderTop: "1px solid var(--border)", textAlign: "center" }}>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ color: "var(--error)", fontSize: "11px", opacity: 0.8 }}
                      onClick={handleDeleteAccount}
                      disabled={submitting}
                    >
                      🗑️ Delete Account & Wipe Personal Data
                    </button>
                  </div>
                </div>
              )}

              {/* ==================== IDENTITY STATE ==================== */}
              {editModalSection === "identity" && (
                <div className={s.modalTransitionWrapper} style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
                  <h2 className={s.subTitle}>What should we call you?</h2>
                  <p className={s.subHint}>Enter your basic identity details.</p>

                  <div className={s.inlineFormGrid}>
                    <div className={s.editFieldGroup}>
                      <label className={s.editFieldLabel}>First Name</label>
                      <input
                        type="text"
                        className={s.editInputText}
                        value={editFirstName}
                        onChange={(e) => setEditFirstName(e.target.value)}
                        required
                      />
                    </div>
                    <div className={s.editFieldGroup}>
                      <label className={s.editFieldLabel}>Last Name (Optional)</label>
                      <input
                        type="text"
                        className={s.editInputText}
                        value={editLastName}
                        onChange={(e) => setEditLastName(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className={s.editFieldGroup}>
                    <label className={s.editFieldLabel}>Birthday</label>
                    <input
                      type="date"
                      className={s.editInputText}
                      value={editDob}
                      onChange={(e) => setEditDob(e.target.value)}
                    />
                  </div>

                  {/* Gender SVG Selection Grid */}
                  <div className={s.editFieldGroup} style={{ marginTop: "0.5rem" }}>
                    <label className={s.editFieldLabel}>How do you identify?</label>
                    <div className={s.genderGrid}>
                      {[
                        { key: "male", label: "Male", Svg: MaleSVG },
                        { key: "female", label: "Female", Svg: FemaleSVG },
                        { key: "nonbinary", label: "Non-binary", Svg: NonBinarySVG },
                      ].map((g) => {
                        const active = editGender === g.key;
                        const fill = active ? "url(#accentGradGender)" : "var(--text-muted)";
                        return (
                          <button
                            key={g.key}
                            type="button"
                            className={`${s.genderCardBtn} ${active ? s.genderCardActive : ""}`}
                            onClick={() => setEditGender(g.key)}
                          >
                            <g.Svg fill={fill} />
                            <span>{g.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Avatar Upload & Pan/Zoom */}
                  <div className={s.editFieldGroup} style={{ marginTop: "0.5rem" }}>
                    <label className={s.editFieldLabel}>Profile Image</label>
                    <input 
                      type="file" 
                      accept="image/*" 
                      onChange={handleEditPhotoChange} 
                      style={{ fontSize: "12px" }}
                    />
                    
                    {editPhotoDataUrl && (
                      <div style={{ marginTop: "0.75rem", display: "flex", flexDirection: "column", alignItems: "center" }}>
                        <div 
                          ref={editContainerRef}
                          className={s.cropWrapper}
                          onMouseDown={handleEditMouseDown}
                          onMouseMove={handleEditMouseMove}
                          onMouseUp={handleEditMouseUp}
                          onMouseLeave={handleEditMouseUp}
                          onTouchStart={handleEditTouchStart}
                          onTouchMove={handleEditTouchMove}
                          onTouchEnd={handleEditMouseUp}
                        >
                          <img
                            ref={editImgRef}
                            src={editPhotoDataUrl}
                            className={s.cropImage}
                            alt="Crop source"
                            style={{
                              transform: `translate(${editOffset.x}px, ${editOffset.y}px) scale(${editScale})`,
                              transformOrigin: "0 0",
                              width: "100%",
                              height: "auto",
                              userSelect: "none",
                              pointerEvents: "none",
                            }}
                            onLoad={(e) => {
                              const img = e.currentTarget;
                              const w = img.naturalWidth;
                              const h = img.naturalHeight;
                              const sh = 280 * (h / w);
                              setEditOffset({
                                x: 0,
                                y: h > w ? (280 - sh) / 2 : 0
                              });
                            }}
                          />
                          {/* Thirds Guidelines */}
                          <div className={s.guideLineH1} />
                          <div className={s.guideLineH2} />
                          <div className={s.guideLineV1} />
                          <div className={s.guideLineV2} />
                          {/* Circular Cutout Mask */}
                          <div className={s.circleCutout} />
                        </div>

                        <div className={s.zoomSliderContainer} style={{ width: "100%", maxWidth: "280px" }}>
                          <svg className={s.zoomIcon} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="11" cy="11" r="8" />
                            <line x1="21" y1="21" x2="16.65" y2="16.65" />
                            <line x1="8" y1="11" x2="14" y2="11" />
                          </svg>
                          <input
                            type="range"
                            min="1"
                            max="3"
                            step="0.05"
                            value={editScale}
                            onChange={(e) => {
                              const nextScale = parseFloat(e.target.value);
                              setEditScale(nextScale);
                              setEditOffset(clampEditOffset(editOffset.x, editOffset.y, nextScale));
                            }}
                            className={s.zoomSlider}
                          />
                          <svg className={s.zoomIcon} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="11" cy="11" r="8" />
                            <line x1="21" y1="21" x2="16.65" y2="16.65" />
                            <line x1="11" y1="8" x2="11" y2="14" />
                            <line x1="8" y1="11" x2="14" y2="11" />
                          </svg>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className={s.modalActions} style={{ marginTop: "1rem" }}>
                    <button 
                      type="button"
                      className="btn btn-primary btn-pill" 
                      style={{ width: "100%" }}
                      onClick={handleApplyIdentityPhoto}
                    >
                      Apply & Back
                    </button>
                  </div>
                </div>
              )}

              {/* ==================== STATS STATE ==================== */}
              {editModalSection === "stats" && (
                <div className={s.modalTransitionWrapper} style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
                  <div>
                    <h2 className={s.subTitle}>How tall are you?</h2>
                    <div className={s.statsBadge}>
                      {cmToFtIn(editHeightCm).ft}′{cmToFtIn(editHeightCm).inches}″ ({editHeightCm} cm)
                    </div>
                    <input
                      type="range"
                      min="120"
                      max="220"
                      step="1"
                      value={editHeightCm}
                      onChange={(e) => setEditHeightCm(parseInt(e.target.value))}
                      className={s.rangeSlider}
                    />
                  </div>

                  <div>
                    <h2 className={s.subTitle}>What is your weight?</h2>
                    <div className={s.statsBadge}>{editWeightKg} kg</div>
                    <input
                      type="range"
                      min="40"
                      max="150"
                      step="1"
                      value={editWeightKg}
                      onChange={(e) => setEditWeightKg(parseInt(e.target.value))}
                      className={s.rangeSlider}
                    />
                  </div>

                  <div className={s.modalActions} style={{ marginTop: "1rem" }}>
                    <button 
                      type="button"
                      className="btn btn-primary btn-pill" 
                      style={{ width: "100%" }}
                      onClick={() => setEditModalSection("overview")}
                    >
                      Apply & Back
                    </button>
                  </div>
                </div>
              )}

              {/* ==================== LIFESTYLE STATE ==================== */}
              {editModalSection === "lifestyle" && (
                <div className={s.modalTransitionWrapper} style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
                  
                  {/* Dietary Preference Grid */}
                  <div className={s.editFieldGroup}>
                    <label className={s.editFieldLabel}>Dietary Preferences</label>
                    <div className={s.capsuleGrid}>
                      {[
                        { key: "veg", label: "Vegetarian", Svg: VegSVG },
                        { key: "nonveg", label: "Non-Vegetarian", Svg: NonVegSVG },
                        { key: "vegan", label: "Vegan", Svg: VeganSVG },
                        { key: "eggitarian", label: "Eggetarian", Svg: EggetarianSVG },
                      ].map((d) => {
                        const active = editDietary === d.key;
                        const fill = active ? "url(#accentGrad)" : "currentColor";
                        return (
                          <button
                            key={d.key}
                            type="button"
                            className={`${s.capsuleBtn} ${active ? s.capsuleBtnActive : ""}`}
                            onClick={() => setEditDietary(d.key)}
                          >
                            <d.Svg fill={fill} />
                            <span>{d.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Drinking Habits Grid */}
                  <div className={s.editFieldGroup}>
                    <label className={s.editFieldLabel}>Drinking Habits</label>
                    <div className={s.capsuleGrid}>
                      {[
                        { key: "sober", label: "Sober", Svg: SoberSVG },
                        { key: "occasionally", label: "Occasionally", Svg: DrinkOccasionallySVG },
                        { key: "socially", label: "Socially", Svg: DrinkSociallySVG },
                        { key: "regularly", label: "Regularly", Svg: DrinkRegularlySVG },
                      ].map((dr) => {
                        const active = editDrinking === dr.key;
                        const fill = active ? "url(#accentGrad)" : "currentColor";
                        return (
                          <button
                            key={dr.key}
                            type="button"
                            className={`${s.capsuleBtn} ${active ? s.capsuleBtnActive : ""}`}
                            onClick={() => setEditDrinking(dr.key)}
                          >
                            <dr.Svg fill={fill} />
                            <span>{dr.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Smoking Habits Grid */}
                  <div className={s.editFieldGroup}>
                    <label className={s.editFieldLabel}>Smoking Habits</label>
                    <div className={s.capsuleGrid}>
                      {[
                        { key: "non_smoker", label: "Non-Smoker", Svg: NonSmokingSVG },
                        { key: "occasionally", label: "Occasionally", Svg: SmokeOccasionallySVG },
                        { key: "socially", label: "Socially", Svg: SmokeSociallySVG },
                        { key: "regularly", label: "Regularly", Svg: SmokeRegularlySVG },
                      ].map((sm) => {
                        const active = editSmoking === sm.key;
                        const fill = active ? "url(#accentGrad)" : "currentColor";
                        return (
                          <button
                            key={sm.key}
                            type="button"
                            className={`${s.capsuleBtn} ${active ? s.capsuleBtnActive : ""}`}
                            onClick={() => setEditSmoking(sm.key)}
                          >
                            <sm.Svg fill={fill} />
                            <span>{sm.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Fitness Habits Grid */}
                  <div className={s.editFieldGroup}>
                    <label className={s.editFieldLabel}>Fitness Activity</label>
                    <div className={s.capsuleGrid}>
                      {[
                        { key: "not_active", label: "Not Active", Svg: FitnessRelaxedSVG },
                        { key: "occasionally", label: "Occasionally", Svg: FitnessCasualSVG },
                        { key: "active", label: "Active", Svg: FitnessActiveSVG },
                        { key: "gym_rat", label: "Gym Freak", Svg: FitnessGymRatSVG },
                      ].map((fit) => {
                        const active = editFitness === fit.key;
                        const fill = active ? "url(#accentGrad)" : "currentColor";
                        return (
                          <button
                            key={fit.key}
                            type="button"
                            className={`${s.capsuleBtn} ${active ? s.capsuleBtnActive : ""}`}
                            onClick={() => setEditFitness(fit.key)}
                          >
                            <fit.Svg fill={fill} />
                            <span>{fit.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className={s.modalActions} style={{ marginTop: "1rem" }}>
                    <button 
                      type="button"
                      className="btn btn-primary btn-pill" 
                      style={{ width: "100%" }}
                      onClick={() => setEditModalSection("overview")}
                    >
                      Apply & Back
                    </button>
                  </div>
                </div>
              )}

              {/* ==================== HOBBIES STATE ==================== */}
              {editModalSection === "hobbies" && (
                <div className={s.modalTransitionWrapper} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                  <h2 className={s.subTitle}>Choose your vibe</h2>
                  <p className={s.subHint}>Pick exactly 3 hobbies that represent you best.</p>

                  <div className={s.hobbiesEditGrid}>
                    {HOBBIES_LIST.map((hob) => {
                      const active = editHobbies.includes(hob.name);
                      const isMax = editHobbies.length >= 3 && !active;
                      return (
                        <button
                          key={hob.name}
                          type="button"
                          className={`${s.hobbyEditBtn} ${active ? s.hobbyEditBtnActive : ""} ${isMax ? s.hobbyEditDisabled : ""}`}
                          onClick={() => handleToggleEditHobby(hob.name)}
                          disabled={isMax}
                        >
                          <span>{hob.emoji}</span>
                          <span>{hob.name}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className={s.modalActions} style={{ marginTop: "1.5rem" }}>
                    <button 
                      type="button"
                      className="btn btn-primary btn-pill" 
                      style={{ width: "100%" }}
                      onClick={() => setEditModalSection("overview")}
                      disabled={editHobbies.length !== 3}
                    >
                      Apply & Back ({editHobbies.length}/3)
                    </button>
                  </div>
                </div>
              )}

            </div>
          </div>
        </div>
      )}

      {showGuidelineModal && <PushGuidelinesModal onClose={() => setShowGuidelineModal(false)} />}

      {showIdVerifModal && (
        <div
          className={s.editOverlayModal}
          style={{ zIndex: 9999 }}
          onClick={() => setShowIdVerifModal(false)}
        >
          <div
            className={s.editModalContent}
            style={{ maxWidth: "500px", alignSelf: "center", justifySelf: "center", margin: "auto", maxHeight: "90vh", overflowY: "auto" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem" }}>
              <h2 className={s.modalTitle} style={{ margin: 0 }}>
                {idVerifModalMode === "status" ? "ID Verification Status" : "Verify Campus ID Card"}
              </h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setShowIdVerifModal(false)}
              >
                ✕
              </button>
            </div>

            {idVerifModalMode === "status" && latestIdVerification ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                <div className={s.verifModalStatusRow}>
                  <span style={{ fontWeight: 700, color: "var(--text-primary)" }}>{universityName}</span>
                  <span
                    className={`${s.verifStatusBadge} ${
                      latestIdVerification.status === "pending"
                        ? s.verifBadgePending
                        : latestIdVerification.status === "approved" || latestIdVerification.status === "auto_verified"
                        ? s.verifBadgeApproved
                        : s.verifBadgeRejected
                    }`}
                  >
                    {latestIdVerification.status === "pending"
                      ? "Pending Review"
                      : latestIdVerification.status === "revoked"
                      ? "Revoked"
                      : latestIdVerification.status === "rejected"
                      ? "Rejected"
                      : "Verified"}
                  </span>
                </div>

                {latestIdVerification.signed_image_url && (
                  <img
                    src={latestIdVerification.signed_image_url}
                    alt="Submitted Student ID"
                    className={s.verifModalPreviewImg}
                  />
                )}

                <div className={s.verifDetailsGrid}>
                  <div>
                    <span className={s.verifDetailLabel}>Submitted</span>
                    <span className={s.verifDetailVal}>
                      {new Date(latestIdVerification.created_at).toLocaleString()}
                    </span>
                  </div>
                  <div>
                    <span className={s.verifDetailLabel}>Roll / Barcode #</span>
                    <span className={s.verifDetailVal}>
                      {latestIdVerification.barcode_roll_number || "Not decoded"}
                    </span>
                  </div>
                  <div>
                    <span className={s.verifDetailLabel}>Detected Name</span>
                    <span className={s.verifDetailVal}>
                      {latestIdVerification.extracted_name || "Pending review"}
                    </span>
                  </div>
                  <div>
                    <span className={s.verifDetailLabel}>Valid Upto</span>
                    <span className={s.verifDetailVal}>
                      {latestIdVerification.extracted_valid_upto || "Pending review"}
                    </span>
                  </div>
                </div>

                {latestIdVerification.admin_notes && (
                  <div className={s.verifAdminNote}>
                    <strong>Reviewer note:</strong> {latestIdVerification.admin_notes}
                  </div>
                )}

                <div style={{ display: "flex", gap: "0.75rem", marginTop: "0.5rem" }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-pill"
                    style={{ flex: 1 }}
                    onClick={() => setShowIdVerifModal(false)}
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-pill"
                    style={{ flex: 1 }}
                    onClick={() => {
                      setIdVerifError("");
                      setIdVerifModalMode("upload");
                    }}
                  >
                    Submit New ID Card
                  </button>
                </div>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
                <p className={s.modalSubtitle} style={{ margin: 0 }}>
                  Upload a clear photo of your valid <strong>{universityName}</strong> student ID card. If OCR &amp; barcode checks pass, you&apos;ll be verified instantly — otherwise our team will review it shortly.
                </p>

                {idVerifError && (
                  <div className={s.errorAlert} style={{ marginBottom: 0 }}>
                    {idVerifError}
                  </div>
                )}

                {userId && myUniversity ? (
                  <IdCardUploader
                    userId={userId}
                    university={myUniversity}
                    profileFirstName={myFirstName}
                    profileLastName={myLastName}
                    onSubmitted={handleDashboardIdCardSubmitted}
                    onError={setIdVerifError}
                  />
                ) : (
                  <div style={{ color: "var(--text-secondary)", fontSize: "var(--text-sm)" }}>
                    University details unavailable. Please refresh the page.
                  </div>
                )}

                {latestIdVerification && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setIdVerifModalMode("status")}
                  >
                    ← Back to Current Request Status
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
      
      {showPushPrompt && (
        <div className={s.editOverlayModal} style={{ zIndex: 9999 }}>
          <div className={s.editModalContent} style={{ maxWidth: "400px", alignSelf: "center", justifySelf: "center", margin: "auto", textAlign: "center" }}>
            <div style={{ background: "rgba(232, 58, 114, 0.1)", color: "var(--accent-primary)", width: "64px", height: "64px", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 1.5rem" }}>
              <SearchIcon size={32} />
            </div>
            <h2 className={s.modalTitle}>Stay in the Loop</h2>
            <p className={s.modalSubtitle}>Want to know immediately when we find a match? Enable notifications to get an instant alert!</p>
            {pushStatus === "error" && <div style={{ color: "red", fontSize: "0.9rem", marginBottom: "1rem" }}>Oops! Notification access failed.</div>}
            {pushStatus === "success" && <div style={{ color: "var(--accent-primary)", fontSize: "0.9rem", marginBottom: "1rem" }}>Perfect! We will notify you! 💖</div>}
            <div style={{ display: "flex", gap: "1rem", marginTop: "1rem" }}>
              <button type="button" className="btn btn-ghost" style={{ flex: 1 }} onClick={handleClosePushPrompt} disabled={pushStatus === "subscribing" || pushStatus === "success"}>Not Now</button>
              <button type="button" className="btn btn-primary btn-pill" style={{ flex: 1 }} onClick={handleEnablePush} disabled={pushStatus === "subscribing" || pushStatus === "success"}>{pushStatus === "subscribing" ? "Enabling..." : pushStatus === "success" ? "Enabled ✓" : "Enable"}</button>
            </div>
          </div>
        </div>
      )}

      {showIosInstallModal && (
        <div className={s.editOverlayModal} style={{ zIndex: 9999 }} onClick={() => setShowIosInstallModal(false)}>
          <div className={s.editModalContent} style={{ maxWidth: "400px", alignSelf: "flex-end", justifySelf: "center", margin: "auto auto 2rem auto", textAlign: "center" }} onClick={e => e.stopPropagation()}>
            <h2 className={s.modalTitle} style={{ marginBottom: "1rem" }}>Install App for Notifications</h2>
            <p className={s.modalSubtitle} style={{ marginBottom: "1.5rem", lineHeight: 1.6 }}>
              Apple requires you to add BlindSide to your Home Screen before you can receive match alerts.
            </p>
            
            <div style={{ textAlign: "left", background: "var(--bg-elevated)", padding: "1.5rem", borderRadius: "var(--radius-md)", border: "1px solid var(--border)", marginBottom: "1.5rem" }}>
              <ol style={{ paddingLeft: "1.2rem", margin: 0, display: "flex", flexDirection: "column", gap: "1rem" }}>
                <li>Tap the <strong>Hamburger Menu</strong> <span style={{ display: "inline-block", verticalAlign: "middle", margin: "0 4px" }}><HamburgerIcon size={18} /></span> at the bottom.</li>
                <li>Tap the <strong>Share</strong> button <span style={{ display: "inline-block", verticalAlign: "middle", margin: "0 4px" }}><ShareIcon size={18} /></span></li>
                <li>Scroll down and tap <strong>Add to Home Screen</strong> <span style={{ display: "inline-block", verticalAlign: "middle", fontSize: "1.2rem", margin: "0 4px" }}>⊞</span></li>
                <li>Open BlindSide from your Home Screen!</li>
              </ol>
            </div>

            <button
              type="button"
              className="btn btn-primary btn-pill"
              style={{ width: "100%" }}
              onClick={() => setShowIosInstallModal(false)}
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Missing SVG silhouettes for Edit Profile Modal ────────── */

function NonBinarySVG({ fill }: { fill: string }) {
  return (
    <svg viewBox="0 0 80 120" fill={fill} className={s.genderIcon}>
      <circle cx="40" cy="18" r="13"/>
      <path d="M25 46 Q25 34 33 34 L47 34 Q55 34 55 46 L53 82 Q52 87 47 87 L33 87 Q28 87 27 82 Z"/>
      <rect x="28" y="89" width="10" height="28" rx="5"/>
      <rect x="42" y="89" width="10" height="28" rx="5"/>
      <circle cx="40" cy="56" r="8" fill="none" stroke={fill} strokeWidth="2.5"/>
      <line x1="40" y1="48" x2="40" y2="42" stroke={fill} strokeWidth="2.5"/>
      <line x1="36" y1="62" x2="33" y2="67" stroke={fill} strokeWidth="2.5"/>
      <line x1="44" y1="62" x2="47" y2="67" stroke={fill} strokeWidth="2.5"/>
    </svg>
  );
}

function EggetarianSVG({ fill }: { fill: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke={fill} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3C8.5 3 5.5 8 5.5 13a6.5 6.5 0 0 0 13 0c0-5-3-10-6.5-10z" />
      <circle cx="12" cy="13" r="3" fill={fill} />
    </svg>
  );
}

function DrinkOccasionallySVG({ fill }: { fill: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke={fill} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 4h12v6c0 3.3-2.7 6-6 6s-6-2.7-6-6V4z" />
      <line x1="12" y1="16" x2="12" y2="20" />
      <line x1="9" y1="20" x2="15" y2="20" />
    </svg>
  );
}

function DrinkRegularlySVG({ fill }: { fill: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke={fill} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 8h5v11H6V8z" />
      <path d="M7.5 8V5.5h2V8" />
      <path d="M7 5.5h3v-2H7z" />
      <path d="M7.5 12h2" />
      <path d="M14 9h6v4c0 1.5-1 2.5-2.5 2.5S15 14.5 15 13V9z" />
      <path d="M17.5 15.5v4.5" />
      <path d="M15.5 20h4" />
    </svg>
  );
}

function FitnessRelaxedSVG({ fill }: { fill: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke={fill} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 13V9c0-1.1.9-2 2-2h14a2 2 0 0 1 2 2v4" />
      <path d="M2 13h20v3c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2v-3z" />
      <path d="M6 18v2M18 18v2" />
      <path d="M12 7v6" />
    </svg>
  );
}

function FitnessCasualSVG({ fill }: { fill: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke={fill} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="5.5" cy="15.5" r="3.5" />
      <circle cx="18.5" cy="15.5" r="3.5" />
      <path d="M5.5 15.5l5-6.5H16l2.5 6.5" />
      <path d="M10.5 9L12.5 15.5" />
      <path d="M15 9.5l1.5-2h1.5" />
      <path d="M9.5 9H12" />
    </svg>
  );
}

function FitnessGymRatSVG({ fill }: { fill: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke={fill} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="1" y="9" width="2" height="6" rx="0.5" />
      <rect x="3" y="7" width="2" height="10" rx="1" />
      <rect x="19" y="7" width="2" height="10" rx="1" />
      <rect x="21" y="9" width="2" height="6" rx="0.5" />
      <line x1="5" y1="12" x2="19" y2="12" strokeWidth="3" />
    </svg>
  );
}

function FitnessActiveSVG({ fill }: { fill: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke={fill} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="10" width="3" height="4" rx="1" />
      <rect x="19" y="10" width="3" height="4" rx="1" />
      <line x1="5" y1="12" x2="19" y2="12" strokeWidth="2.5" />
      <line x1="5" y1="8" x2="5" y2="16" />
      <line x1="19" y1="8" x2="19" y2="16" />
    </svg>
  );
}

function SmokeSociallySVG({ fill }: { fill: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke={fill} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 17l6-6 1 1-6 6z" />
      <path d="M3.5 15.5l1 1" />
      <path d="M22 17l-6-6-1 1 6 6z" />
      <path d="M20.5 15.5l-1 1" />
      <path d="M9 9c0-2 .5-2.5 1-4M15 9c0-2-.5-2.5-1-4" />
    </svg>
  );
}
