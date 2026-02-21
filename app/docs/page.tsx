import Link from "next/link";
import { ArrowRight, BookOpen, Code2, Terminal } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default function DocsPage() {
  return (
    <div className="relative min-h-screen px-4 py-16 sm:px-6">
      <div className="pointer-events-none absolute inset-0 dot-grid-bg opacity-50" />
      <div className="relative mx-auto max-w-3xl">
        <Badge variant="outline" className="mb-4 font-mono border-white/10 text-zinc-400">
          documentation
        </Badge>
        <h1 className="font-mono text-4xl font-bold text-white mb-4">docs</h1>
        <p className="font-mono text-zinc-500 text-sm mb-10">
          archiv is designed for teams who want to stop guessing what their columns mean and start shipping.
        </p>

        <div className="space-y-px rounded-lg border border-white/8 overflow-hidden">
          {[
            { icon: Terminal, title: "Quick Start", desc: "Connect your database and run your first query in under 2 minutes." },
            { icon: Code2, title: "API Reference", desc: "REST and GraphQL endpoints for integrating archiv into your workflow." },
            { icon: BookOpen, title: "Concepts", desc: "Understand how archiv analyses schemas and generates documentation." },
          ].map(({ icon: Icon, title, desc }) => (
            <div key={title} className="flex items-center gap-4 px-5 py-4 bg-white/3 hover:bg-white/5 transition-colors cursor-pointer border-b border-white/8 last:border-0">
              <div className="rounded border border-white/10 bg-white/5 p-2">
                <Icon className="h-4 w-4 text-zinc-400" />
              </div>
              <div className="flex-1">
                <p className="font-mono text-sm font-semibold text-white">{title}</p>
                <p className="font-mono text-xs text-zinc-500">{desc}</p>
              </div>
              <ArrowRight className="h-4 w-4 text-zinc-600" />
            </div>
          ))}
        </div>

        <div className="mt-8 text-center">
          <Button asChild className="font-mono bg-white text-black hover:bg-zinc-200">
            <Link href="/dashboard">Try the Live Agent <ArrowRight className="ml-2 h-4 w-4" /></Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
