"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Database, FileText, MessageSquare, Network, Shield, Zap } from "lucide-react";

// ── Typing demo ───────────────────────────────────────────
const QUERIES = [
  "What does the revenue metric include?",
  "Who owns the orders schema?",
  "Show tables related to billing",
  "Which columns store PII data?",
  "Explain the churn rate formula",
  "Why is customer LTV calculated differently?",
];

function TypingInput() {
  const [qi, setQi] = useState(0);
  const [text, setText] = useState("");
  const [erasing, setErasing] = useState(false);

  useEffect(() => {
    const target = QUERIES[qi];
    let t: ReturnType<typeof setTimeout>;
    if (!erasing) {
      if (text.length < target.length) {
        t = setTimeout(() => setText(target.slice(0, text.length + 1)), 40);
      } else {
        t = setTimeout(() => setErasing(true), 2000);
      }
    } else {
      if (text.length > 0) {
        t = setTimeout(() => setText(text.slice(0, -1)), 16);
      } else {
        setErasing(false);
        setQi((i) => (i + 1) % QUERIES.length);
      }
    }
    return () => clearTimeout(t);
  }, [text, erasing, qi]);

  return (
    <div className="relative w-full" style={{ maxWidth: 560 }}>
      <div
        className="w-full flex items-center gap-3 px-4 py-3 bg-[#111] border border-[#1e1e1e] rounded-[6px] focus-within:border-[#333] transition-colors"
        style={{ fontFamily: "'JetBrains Mono', monospace" }}
      >
        <span style={{ color: "#6366f1", fontSize: 13 }}>&gt;_</span>
        <span style={{ flex: 1, fontSize: 13, color: "#ededed", minHeight: "1em" }}>
          {text}
          <span className="cursor-blink" style={{ color: "#6366f1", marginLeft: 1 }}>|</span>
        </span>
        <Link href="/dashboard">
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: 24,
              height: 24,
              borderRadius: 4,
              border: "1px solid #1e1e1e",
              color: "#737373",
              cursor: "pointer",
            }}
            className="hover:border-[#333] hover:text-white transition-colors"
          >
            <ArrowRight size={12} />
          </span>
        </Link>
      </div>
    </div>
  );
}

// ── Feature rows ──────────────────────────────────────────
const features = [
  {
    icon: Database,
    title: "Business Semantic Layer",
    description: "Connect any database and immediately surface business entities with plain-English definitions, owners, and lineage. No raw schemas by default.",
  },
  {
    icon: MessageSquare,
    title: "Natural Language Queries",
    description: 'Ask anything about your data. "What does usr_act_flg mean?" Get instant answers grounded in your actual schema.',
  },
  {
    icon: Network,
    title: "Data Lineage",
    description: "Visualise end-to-end column lineage from ingestion to BI dashboards. Understand impact before you change anything.",
  },
  {
    icon: Shield,
    title: "Data Governance",
    description: "Tag columns with sensitivity levels, track ownership, and enforce documentation standards across every connected database.",
  },
  {
    icon: Zap,
    title: "Real-time Health Scores",
    description: "Continuous monitoring of null rates, broken relationships, stale tables, and schema drift.",
  },
  {
    icon: FileText,
    title: "AI Documentation",
    description: "Generate rich, context-aware documentation for every field, inferred from naming patterns, data samples, and relationships.",
  },
];

// ── Page ─────────────────────────────────────────────────
export default function HomePage() {
  return (
    <div style={{ background: "#0a0a0a", minHeight: "100vh" }}>
      <div className="dot-grid-bg" style={{ position: "fixed", inset: 0, pointerEvents: "none", opacity: 0.5 }} />

      {/* ── Hero ── */}
      <section
        style={{
          maxWidth: 680,
          margin: "0 auto",
          padding: "120px 24px 80px",
          textAlign: "center",
          position: "relative",
        }}
      >
        {/* Heading */}
        <h1
          className="fade-up fade-up-1"
          style={{
            fontSize: "clamp(36px, 6vw, 56px)",
            fontWeight: 700,
            letterSpacing: "-0.03em",
            lineHeight: 1.1,
            color: "#ededed",
            margin: "0 0 16px",
          }}
        >
          Your AI-powered<br />Business Semantic Layer
        </h1>

        {/* Subheading */}
        <p
          className="fade-up fade-up-2"
          style={{
            fontSize: 15,
            color: "#737373",
            margin: "0 auto 40px",
            maxWidth: 480,
            lineHeight: 1.6,
          }}
        >
          Not a schema explorer — a business intelligence control room where your data speaks the language your team actually uses.
        </p>

        {/* Typing demo */}
        <div className="fade-up fade-up-3" style={{ display: "flex", justifyContent: "center", marginBottom: 12 }}>
          <TypingInput />
        </div>

        {/* Hint */}
        <p className="fade-up fade-up-3" style={{ fontSize: 12, color: "#555", marginBottom: 40 }}>
          Connect a database to get started
        </p>

        {/* Single CTA */}
        <div className="fade-up fade-up-4">
          <Link
            href="/dashboard"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: "8px 18px",
              background: "#ededed",
              color: "#0a0a0a",
              borderRadius: 6,
              fontSize: 13,
              fontWeight: 600,
              letterSpacing: "-0.01em",
              textDecoration: "none",
              transition: "background 0.15s",
            }}
            className="hover:bg-white"
          >
            Connect a Database
            <ArrowRight size={14} />
          </Link>
        </div>
      </section>

      {/* ── Features ── */}
      <section style={{ maxWidth: 680, margin: "0 auto", padding: "0 24px 120px" }}>
        <div
          style={{
            borderTop: "1px solid #1e1e1e",
            paddingTop: 64,
            marginBottom: 48,
            textAlign: "center",
          }}
        >
          <p style={{ fontSize: 11, color: "#555", textTransform: "uppercase", letterSpacing: "0.08em", fontFamily: "'JetBrains Mono', monospace", marginBottom: 12 }}>
            Capabilities
          </p>
          <h2 style={{ fontSize: 22, fontWeight: 600, color: "#ededed", letterSpacing: "-0.02em", margin: 0 }}>
            Everything your data needs
          </h2>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1, border: "1px solid #1e1e1e", borderRadius: 6, overflow: "hidden" }}>
          {features.map((f, i) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                style={{
                  padding: "24px",
                  background: "#111",
                  borderRight: i % 2 === 0 ? "1px solid #1e1e1e" : undefined,
                  borderBottom: i < 4 ? "1px solid #1e1e1e" : undefined,
                }}
              >
                <Icon size={16} style={{ color: "#6366f1", marginBottom: 12 }} />
                <p style={{ fontSize: 13, fontWeight: 600, color: "#ededed", marginBottom: 6 }}>{f.title}</p>
                <p style={{ fontSize: 12, color: "#737373", lineHeight: 1.6, margin: 0 }}>{f.description}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* ── Stats ── */}
      <section
        style={{
          borderTop: "1px solid #1e1e1e",
          maxWidth: 680,
          margin: "0 auto",
          padding: "40px 24px",
          display: "grid",
          gridTemplateColumns: "repeat(4, 1fr)",
          gap: 24,
          textAlign: "center",
        }}
      >
        {[
          { v: "∞", l: "databases" },
          { v: "<2s", l: "parse time" },
          { v: "GPT-4o", l: "powered by" },
          { v: "MIT", l: "license" },
        ].map((s) => (
          <div key={s.l}>
            <p style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 20, fontWeight: 600, color: "#ededed", marginBottom: 4 }}>{s.v}</p>
            <p style={{ fontSize: 11, color: "#555" }}>{s.l}</p>
          </div>
        ))}
      </section>

      {/* ── Footer ── */}
      <footer
        style={{
          borderTop: "1px solid #1e1e1e",
          padding: "20px 24px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          maxWidth: 680,
          margin: "0 auto",
        }}
      >
        <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, color: "#555" }}>
          &gt;_ insight
        </span>
        <div style={{ display: "flex", gap: 20 }}>
          {[{ l: "Dashboard", h: "/dashboard" }, { l: "Home", h: "/" }].map((n) => (
            <Link key={n.h} href={n.h} style={{ fontSize: 12, color: "#555", textDecoration: "none" }} className="hover:text-[#ededed] transition-colors">
              {n.l}
            </Link>
          ))}
        </div>
      </footer>
    </div>
  );
}
