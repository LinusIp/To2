"use client";
// "/" — v5 Welcome (docs/design/buddy-v5/Buddy-01-Welcome.html, CSS in ./welcome-v5.css). A teal splash shows while the
// learner loads (at least SPLASH_MS, so it never blinks): a returning learner goes straight to /home, a new visitor gets
// Welcome — the teal stage with the subject islands and Blokbek, the headline, and the ONE black swipe bar "Boshlash"
// (drag the knob or tap it → /onboarding). The splash and the stage paint html/body + the status bar teal (no flash).
// ?splash=hold keeps the splash (screenshots).
// First launch only: the owner's 10 s opening video (public/v5/intro, 9 Dec) plays while the learner loads, then the app
// moves on (skip any time). Later opens, reduced motion and automated browsers get the quick splash; ?intro=1 forces it.
// «Menda hisob bor» sits quietly next to the privacy link, only while accounts are on (Google on the web, or email once it
// is back: src/lib/client/auth.ts accountsOn); new learners still start as guests. Google-only (email off): it starts the
// Google sign-in straight away (known account → /home; a new one → the tutor step). With email: → /kirish.
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { accountsOn, emailOn, startGoogle } from "@/lib/client/auth";
import { toast } from "@/components/ui/Toast";
import { ax } from "@/i18n/uz-auth";
import { applyGround } from "@/lib/client/ground";
import { useMe } from "@/lib/client/me";
import { brand } from "@/config/brand";
import { wx } from "@/i18n/uz-v5-welcome";
import { Icon5 } from "@/components/ui/icons5";
import { Main } from "@/components/ui/Landmark";
import { v5Stand } from "@/components/v5-tutor/art";
import "./welcome-v5.css";

const SPLASH_MS = 900;
const INTRO_SEEN = "buddy.intro.v1"; // localStorage: the opening video was shown once
const INTRO_START_MS = 3000; // the video must start within this, or the app moves on without it (slow network)
const INTRO_MAX_MS = 12000; // hard ceiling for the whole opening

function wantsIntro(q: URLSearchParams): boolean {
  if (q.get("intro") === "1") return true;
  if (q.get("intro") === "0" || navigator.webdriver) return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  try {
    return !localStorage.getItem(INTRO_SEEN);
  } catch {
    return false;
  }
}
const ISL = "/v5/islands"; // the owner's clay subject islands (9 Dec), replacing the mockup's voxel islands

export default function Start() {
  const router = useRouter();
  const load = useMe((s) => s.load);
  const [phase, setPhase] = useState<"splash" | "intro" | "welcome">("splash");
  const [login, setLogin] = useState<LoginKind>(null);
  const introDone = useRef<() => void>(() => {});

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const hold = q.get("splash") === "hold";
    const intro = !hold && wantsIntro(q);
    applyGround("teal");
    let alive = true;
    // the opening video (first launch): the app waits for its end, a skip, or the time limits
    const introEnd = intro
      ? new Promise<void>((done) => {
          introDone.current = done;
          setTimeout(done, INTRO_MAX_MS);
        }).then(() => {
          try {
            localStorage.setItem(INTRO_SEEN, "1");
          } catch {}
        })
      : null;
    if (intro) setPhase("intro");
    const min = introEnd ?? new Promise((r) => setTimeout(r, SPLASH_MS));
    // the account config is read during the splash, so «Menda hisob bor» doesn't pop in after Welcome shows
    void Promise.all([load(), min, accountsOn(), emailOn()]).then(([u, , on, mail]) => {
      if (!alive || hold) return;
      if (u) router.replace("/home");
      else {
        setLogin(!on ? null : mail ? "email" : "google");
        setPhase("welcome");
      }
    });
    return () => {
      alive = false;
      applyGround("white");
    };
  }, [load, router]);

  if (phase === "intro") return <Intro onDone={() => introDone.current()} />;
  if (phase === "splash") return <Splash />;
  return <Welcome login={login} />;
}

/** how «Menda hisob bor» signs in: straight to Google, the /kirish page (email), or not offered */
type LoginKind = "google" | "email" | null;

export function Splash() {
  return (
    <Main className="w5-splash" data-testid="splash" aria-busy="true">
      <img src={v5Stand("blokbek")} alt="" height={572} />
      {/* the screen's one h1 (Splash replaces Welcome, never shows with it). The owner wants the logo white on teal: a
          logotype is exempt from WCAG 1.4.3, so CSS draws it from data-wm (as the Welcome wordmark) and the name is
          read from the hidden text */}
      <h1 translate="no" data-wm={brand.name.toLowerCase()}>
        <span className="sr-only">{brand.name.toLowerCase()}</span>
      </h1>
      <p>{wx.splash.tagline}</p>
      <div className="w5-load" role="progressbar" aria-label={wx.splash.loading}>
        <span />
      </div>
    </Main>
  );
}

/** The owner's opening video (first launch). Landscape art: on a phone it sits in the middle and the bands above and
 *  below take the video's own sky colours (top / bottom edge), so there is no visible frame. Muted + playsInline so
 *  phones autoplay it; if it can't start within INTRO_START_MS (slow network, data saver) the app moves on. */
function Intro({ onDone }: { onDone: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    const v = video.current;
    if (!v) return done.current();
    const t = setTimeout(() => {
      if (v.currentTime === 0) done.current();
    }, INTRO_START_MS);
    void v.play().catch(() => done.current());
    return () => clearTimeout(t);
  }, []);
  return (
    <Main className="w5-intro" data-testid="intro" aria-busy="true" aria-label={wx.intro.label}>
      <video ref={video} src="/v5/intro/buddy-intro.mp4" poster="/v5/intro/buddy-intro-first.webp" muted playsInline autoPlay preload="auto" disablePictureInPicture onEnded={onDone} onError={onDone} aria-hidden />
      <h1 translate="no" data-wm={brand.name.toLowerCase()}>
        <span className="sr-only">{brand.name.toLowerCase()}</span>
      </h1>
      <button type="button" className="w5-intro-skip ui-ring" onClick={onDone}>
        {wx.intro.skip}
      </button>
    </Main>
  );
}

/** the mockup's pixel edge between the teal stage and the sand ground: 32 steps of 13 px, heights 14 / 7.5 / 1 */
const EDGE = [14, 7.5, 7.5, 1, 1, 7.5, 14, 14, 7.5, 1, 1, 1, 7.5, 14, 7.5, 7.5, 1, 7.5, 14, 14, 7.5, 1, 1, 7.5, 14, 7.5, 1, 1, 7.5, 14, 14, 14];

/** a cloud of three white steps (mockup .cloud): w × 0.375w */
function Cloud({ w, x, y, o }: { w: number; x: number; y: number; o: number }) {
  const h = w * 0.375;
  const r = w / 64; // the mockup's 64 px cloud: rows 24 / 48 / 64 wide, 8.4 tall, 8 apart
  return (
    <svg className="w5-cloud" style={{ left: `calc(${x} * var(--u))`, top: `calc(${y} * var(--u))`, width: `calc(${w} * var(--u))` }} viewBox={`0 0 ${w} ${h}`} aria-hidden focusable="false">
      <g fill="#fff" fillOpacity={o}>
        <rect x={16 * r} y={0} width={24 * r} height={8.4 * r} />
        <rect x={8 * r} y={8 * r} width={48 * r} height={8.4 * r} />
        <rect x={0} y={16 * r} width={64 * r} height={8.4 * r} />
      </g>
    </svg>
  );
}

const u = (n: number) => `calc(${n} * var(--u))`;

function Welcome({ login }: { login: LoginKind }) {
  const w = wx.welcome;
  const [busy, setBusy] = useState(false);
  const google = async () => {
    if (busy) return;
    setBusy(true);
    const r = await startGoogle({ intent: "login" });
    if (!r.ok) {
      toast(r.error || ax.errors.googleFailed);
      setBusy(false);
    }
  };
  return (
    <Main className="w5" data-testid="welcome" aria-label={w.label}>
      <div className="w5-stage">
        <div className="w5-art" aria-hidden>
          <Cloud w={64} x={150} y={100} o={0.55} />
          <Cloud w={48} x={30} y={404} o={0.45} />
          <img className="w5-isl w5-fade" src={`${ISL}/ingliz-tili.webp`} width={640} height={638} alt="" style={{ width: u(130), left: u(-10), top: u(150) }} />
          <img className="w5-isl w5-fade" src={`${ISL}/fizika.webp`} width={640} height={580} alt="" style={{ width: u(150), right: u(-12), top: u(118) }} />
          <img className="w5-isl" src={`${ISL}/matematika.webp`} width={591} height={640} alt="" style={{ width: u(330), left: u(30), top: u(230) }} />
          <img className="w5-stand" src={v5Stand("blokbek")} height={572} alt="" fetchPriority="high" />
          <span className="w5-tag" style={{ left: u(20), top: u(300) }}>
            <i style={{ background: "var(--color-cyan)" }} />
            {w.tags.math}
          </span>
          <span className="w5-tag" style={{ right: u(20), top: u(88) }}>
            <i style={{ background: "var(--color-sand)" }} />
            {w.tags.physics}
          </span>
          <span className="w5-tag" style={{ left: u(16), top: u(122) }}>
            <i style={{ background: "var(--color-mint)" }} />
            {w.tags.english}
          </span>
        </div>
        <svg className="w5-edge" viewBox="0 0 390 28" preserveAspectRatio="none" aria-hidden focusable="false">
          <g fill="var(--color-sand-soft)">
            {EDGE.map((h, i) => (
              <rect key={i} x={i * 13} y={0} width={13.5} height={h} />
            ))}
          </g>
        </svg>
        {/* the wordmark is a logotype (WCAG 1.4.3 exempts it): white on teal as in the mockup, drawn from data-wm by CSS
            so the contrast check doesn't treat it as body text; the name is read from the page's h1 / title */}
        <div className="w5-wm" data-wm={brand.name.toLowerCase()} translate="no" aria-hidden />
      </div>
      <div className="w5-side">
        <div className="w5-copy">
          <h1>
            {w.titleA}
            <span className="w5-hl">{w.titleHl}</span>
            {w.titleB}
          </h1>
          <p>{w.text}</p>
        </div>
        <div className="w5-foot">
          <SwipeStart href="/onboarding" label={w.start} />
        </div>
        <div className="w5-legal">
          <div className="w5-legal-row">
            {login && (
              <>
                {login === "google" ? (
                  <button type="button" className="w5-login ui-ring" onClick={() => void google()} disabled={busy} data-testid="splash-login">
                    {w.haveAccount}
                  </button>
                ) : (
                  <Link href="/kirish?next=/home" className="w5-login ui-ring" data-testid="splash-login">
                    {w.haveAccount}
                  </Link>
                )}
                <span className="w5-dot" aria-hidden>
                  ·
                </span>
              </>
            )}
            <Link href="/maxfiylik" className="ui-ring">
              {w.privacy}
            </Link>
          </div>
        </div>
      </div>
    </Main>
  );
}

/**
 * The mockup's swipe bar: a black 64 px pill, teal knob with →, "Boshlash", three fading chevrons. Drag the knob past
 * 55 % of the way → go; let go earlier → it slides back. A tap (or Enter) anywhere on it goes too, so it never needs a
 * swipe (keyboard, switch access, screen readers).
 */
function SwipeStart({ href, label }: { href: string; label: string }) {
  const router = useRouter();
  const bar = useRef<HTMLAnchorElement>(null);
  const knob = useRef<HTMLSpanElement>(null);
  const trail = useRef<HTMLSpanElement>(null);
  const drag = useRef<{ x0: number; dx: number; max: number; id: number } | null>(null);
  const swallowClick = useRef(false);

  const place = (dx: number) => {
    if (knob.current) knob.current.style.transform = dx ? `translateX(${dx}px)` : "";
    if (trail.current) trail.current.style.width = `${48 + dx}px`;
  };

  const down = (e: ReactPointerEvent<HTMLSpanElement>) => {
    if (e.button !== 0 || !bar.current) return;
    const max = bar.current.clientWidth - 16 - 48;
    drag.current = { x0: e.clientX, dx: 0, max, id: e.pointerId };
    e.currentTarget.setPointerCapture(e.pointerId);
    delete bar.current.dataset.back;
    bar.current.dataset.drag = "";
  };
  const move = (e: ReactPointerEvent<HTMLSpanElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    d.dx = Math.max(0, Math.min(d.max, e.clientX - d.x0));
    place(d.dx);
  };
  const up = (e: ReactPointerEvent<HTMLSpanElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId || !bar.current) return;
    drag.current = null;
    delete bar.current.dataset.drag;
    if (d.dx < 6) return; // a tap: the link's own click navigates
    // the click that may follow a drag must not navigate (again); if no click comes, forget it right after
    swallowClick.current = true;
    setTimeout(() => (swallowClick.current = false), 0);
    if (d.dx >= d.max * 0.55 && e.type === "pointerup") {
      place(d.max);
      router.push(href);
      return;
    }
    bar.current.dataset.back = "";
    place(0);
  };

  return (
    <Link
      ref={bar}
      href={href}
      className="w5-swipe ui-ring"
      aria-label={label}
      data-testid="splash-cta"
      draggable={false}
      onDragStart={(e) => e.preventDefault()} // a native link drag would cancel the knob's pointer stream
      onClick={(e) => {
        if (swallowClick.current) {
          swallowClick.current = false;
          e.preventDefault();
        }
      }}
    >
      <span ref={trail} className="w5-trail" aria-hidden />
      <span ref={knob} className="w5-knob" aria-hidden onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <Icon5 name="arrowRight" size={22} />
      </span>
      <b>{label}</b>
      <span className="w5-chev" aria-hidden>
        <Icon5 name="caretRight" size={18} />
        <Icon5 name="caretRight" size={18} />
        <Icon5 name="caretRight" size={18} />
      </span>
    </Link>
  );
}
