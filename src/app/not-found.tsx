import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-[#050a14] px-6 text-center text-slate-200">
      <p className="text-xs font-semibold uppercase tracking-[0.3em] text-sky-400">404</p>
      <h1 className="text-2xl font-semibold">This platform isn&apos;t on the network</h1>
      <p className="max-w-md text-sm text-slate-400">
        The page you asked for doesn&apos;t exist. Head back to the simulator to pick a line
        and a station.
      </p>
      <Link
        href="/"
        className="rounded-lg bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
      >
        Back to the simulator
      </Link>
    </main>
  );
}
