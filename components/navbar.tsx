"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Github, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

const NAV = [
  { label: "Home", href: "/" },
  { label: "Dashboard", href: "/dashboard" },
  { label: "Docs", href: "/docs" },
];

export function Navbar() {
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <header
      style={{
        position: "sticky",
        top: 0,
        zIndex: 50,
        width: "100%",
        borderBottom: "1px solid #1e1e1e",
        background: "rgba(10,10,10,0.95)",
        backdropFilter: "blur(8px)",
        height: 56,
        display: "flex",
        alignItems: "center",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "100%",
          padding: "0 24px",
          display: "flex",
          alignItems: "center",
          gap: 32,
        }}
      >
        {/* Wordmark */}
        <Link href="/" style={{
          fontFamily: "'JetBrains Mono', monospace",
          fontSize: 13,
          fontWeight: 600,
          color: "#ededed",
          textDecoration: "none",
          letterSpacing: "-0.01em",
          display: "flex",
          alignItems: "center",
          gap: 4,
          flexShrink: 0,
        }}>
          <span style={{ color: "#6366f1" }}>&gt;_</span>
          insight
        </Link>

        {/* Nav */}
        <nav style={{
          display: "flex",
          alignItems: "center",
          gap: 4,
          flex: 1,
          justifyContent: "center"
        }}>
          {NAV.map((link) => {
            const active =
              pathname === link.href ||
              (link.href !== "/" && pathname?.startsWith(link.href));

            return (
              <Link
                key={link.href}
                href={link.href}
                style={{
                  padding: "4px 10px",
                  fontSize: 13,
                  color: active ? "#ededed" : "#737373",
                  textDecoration: "none",
                  borderRadius: 6,
                  background: active ? "#1a1a1a" : "transparent",
                  transition: "color 0.1s, background 0.1s",
                  fontWeight: active ? 500 : 400,
                }}
                className={!active ? "hover:text-[#c4c4c4] hover:bg-[#111]" : ""}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Right icons */}
        <div style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          flexShrink: 0
        }}>
          <a
            href="https://github.com"
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 30,
              height: 30,
              borderRadius: 6,
              color: "#737373",
              textDecoration: "none",
              transition: "color 0.1s",
            }}
            className="hover:text-[#ededed]"
            aria-label="GitHub"
          >
            <Github size={15} />
          </a>

          <button
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            aria-label="Toggle theme"
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 30,
              height: 30,
              borderRadius: 6,
              background: "none",
              border: "none",
              cursor: "pointer",
              color: "#737373",
              transition: "color 0.1s",
            }}
            className="hover:text-[#ededed]"
          >
            {mounted && (
              theme === "dark"
                ? <Sun size={14} />
                : <Moon size={14} />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}