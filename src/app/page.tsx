import {
  ArrowRight,
  BellRing,
  CheckCircle2,
  ClipboardCheck,
  FolderKanban,
  Layers,
  Users,
} from "lucide-react";
import Link from "next/link";
import { AppNavbar } from "@/components/AppNavbar";
import { getCurrentUser } from "@/lib/auth";

export default async function LandingPage() {
  const user = await getCurrentUser();

  const benefits = [
    {
      Icon: FolderKanban,
      title: "Keep Every Project Organized",
      description:
        "Group your clients by project or service line so each team, campaign, or product stays clean and easy to manage.",
    },
    {
      Icon: Layers,
      title: "Track Every Step Your Way",
      description:
        "Set up your own follow-up stages and client details so the workspace matches how your business actually works.",
    },
    {
      Icon: ClipboardCheck,
      title: "Clear Follow-Up History",
      description:
        "See what was planned, what happened during each call or meeting, and what needs to happen next—all in one timeline.",
    },
    {
      Icon: BellRing,
      title: "Never Miss a Follow-Up",
      description:
        "Spot overdue tasks, today's priorities, and upcoming check-ins immediately, with optional Telegram alerts.",
    },
    {
      Icon: Users,
      title: "Collaborate Safely with Your Team",
      description:
        "Invite teammates by email or shareable link and choose exactly what they can view, update, or remove.",
    },
  ];

  const steps = [
    {
      step: "1",
      title: "Create a Project",
      description:
        "Name your project, choose the stages clients move through, and pick the details you want to collect for each client.",
    },
    {
      step: "2",
      title: "Add Clients & Next Steps",
      description:
        "Add your clients, see everyone organized by stage, and set a clear next action and follow-up date.",
    },
    {
      step: "3",
      title: "Log Every Conversation",
      description:
        "After each call or message, record what happened and schedule the next check-in so nothing slips through the cracks.",
    },
  ];

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <AppNavbar userName={user?.name ?? null} />

      <main>
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3.5 py-1 text-xs font-semibold text-brand">
              Built for busy teams and growing businesses
            </span>
            <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">
              Follow up with every client{" "}
              <span className="text-brand">without messy spreadsheets</span>
            </h1>
            <p className="mt-5 text-lg text-ink-muted leading-relaxed">
              Yope CRM brings your projects, client notes, follow-up reminders,
              and team collaboration together in one calm, easy-to-use place.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              {user ? (
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-2 rounded-xl bg-brand px-6 py-3 text-base font-semibold text-brand-ink shadow-sm hover:bg-brand-hover"
                >
                  Go to Dashboard
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              ) : (
                <>
                  <Link
                    href="/register"
                    className="inline-flex items-center gap-2 rounded-xl bg-brand px-6 py-3 text-base font-semibold text-brand-ink shadow-sm hover:bg-brand-hover"
                  >
                    Start Free Account
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/login"
                    className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-6 py-3 text-base font-semibold text-ink hover:bg-surface-muted"
                  >
                    Sign In
                  </Link>
                </>
              )}
            </div>
          </div>
        </section>

        {/* Benefits */}
        <section className="border-y border-border bg-surface/60 py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-2xl font-bold text-ink sm:text-3xl">
                Everything you need to turn leads into lasting relationships
              </h2>
              <p className="mt-3 text-ink-muted">
                Designed so anyone on your team can start tracking clients in
                minutes—no complicated setup required.
              </p>
            </div>

            <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {benefits.map(({ Icon, title, description }) => (
                <div
                  key={title}
                  className="rounded-2xl border border-border bg-surface p-6 shadow-xs"
                >
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 text-lg font-semibold text-ink">{title}</h3>
                  <p className="mt-2 text-sm text-ink-muted leading-relaxed">
                    {description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* How to use */}
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-2xl font-bold text-ink sm:text-3xl">
              How Yope CRM works in 3 simple steps
            </h2>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {steps.map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-border bg-surface p-6"
              >
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-brand text-sm font-bold text-brand-ink">
                  {item.step}
                </span>
                <h3 className="mt-4 text-lg font-semibold text-ink">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm text-ink-muted leading-relaxed">
                  {item.description}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-12 rounded-2xl border border-border bg-surface p-8 text-center">
            <div className="flex flex-wrap items-center justify-center gap-6 text-sm text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-brand" aria-hidden="true" />
                Overdue & due-today reminders
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-brand" aria-hidden="true" />
                Telegram alert support
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-brand" aria-hidden="true" />
                Light, dark & night themes
              </span>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
