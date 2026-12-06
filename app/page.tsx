import Link from "next/link";
import { redirect } from "next/navigation";
import Header from "@/components/Header";
import { currentUser } from "@/lib/session";

const STEPS = [
  ["Share one link", "Pick a date range and invite your group. Nobody needs an account to reply."],
  ["Collect availability", "Guests mark when they're free or maybe. Add quick polls for food or activities."],
  ["Lock it in", "Ketchup ranks the times that work for the most people. Confirm one and everyone can RSVP."],
];

export default async function Landing() {
  if (await currentUser()) redirect("/home");
  return (
    <>
      <Header />
      <div className="hero-wrap">
        <main className="container page" style={{ paddingBottom: 0 }}>
          <section className="hero" style={{ paddingTop: 40, paddingBottom: 24 }}>
            <div className="stack" style={{ gap: 20 }}>
              <h1>Plan the hangout, not the group chat.</h1>
              <p className="lede">
                Share one link, collect everyone&apos;s availability and preferences, and lock in a time that works for the most people.
              </p>
              <div className="cluster" style={{ gap: 12 }}>
                <Link href="/login?mode=signup" className="btn btn-primary btn-lg">Get started</Link>
                <Link href="/login" className="btn btn-lg">Log in</Link>
              </div>
            </div>
            {/* A static taste of the ranked-times view. */}
            <div className="card preview stack" aria-hidden="true">
              <div className="between">
                <h3>Best times</h3>
                <span className="badge badge-dot badge-maybe">5 responded</span>
              </div>
              <div className="inset option option-top">
                <div className="stack-sm" style={{ gap: 2 }}>
                  <span className="eyebrow accent">Top pick</span>
                  <div className="option-when"><strong>Friday</strong><span>7:00 – 9:00 PM</span></div>
                </div>
                <div className="bar"><span className="b-free" style={{ flexGrow: 5 }} /></div>
                <p className="small"><b className="free">5 free</b> · Everyone can make it</p>
              </div>
              <div className="inset option">
                <div className="option-when"><strong>Saturday</strong><span>6:00 – 8:00 PM</span></div>
                <div className="bar">
                  <span className="b-free" style={{ flexGrow: 3 }} /><span className="b-maybe" style={{ flexGrow: 1 }} /><span className="b-busy" style={{ flexGrow: 1 }} />
                </div>
                <p className="small"><b className="free">3 free</b> · <b className="maybe">1 maybe</b> · 1 busy</p>
              </div>
            </div>
          </section>
        </main>
      </div>
      <main className="container page" style={{ paddingTop: 24 }}>
        <ol className="steps">
          {STEPS.map(([title, body]) => (
            <li key={title} className="card stack-sm">
              <h3>{title}</h3>
              <p className="muted small">{body}</p>
            </li>
          ))}
        </ol>
      </main>
    </>
  );
}
