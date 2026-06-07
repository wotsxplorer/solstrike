"use client";

import { useEffect, useRef, useState } from "react";

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  return (
    <nav
      className={`fixed top-0 left-0 right-0 h-16 z-[70] flex items-center justify-between px-8 transition-all duration-300 ${
        scrolled
          ? "bg-[rgba(8,8,7,0.85)] backdrop-blur-[12px] border-b border-[rgba(236,0,0,0.3)]"
          : "bg-transparent border-b border-transparent"
      }`}
    >
      {/* Logo */}
      <a href="http://localhost:51778/index.html">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.svg" alt="Sol Striker" className="h-8 w-auto" />
      </a>

      {/* Nav links */}
      <div className="flex items-center gap-8">
        <a
          href="http://localhost:51778/index.html"
          className="text-[14px] font-medium uppercase tracking-[0.08em] text-text-primary hover:text-accent transition-colors font-barlow"
        >
          Home
        </a>
        <a
          href="http://localhost:51778/dashboard.html"
          className="text-[14px] font-medium uppercase tracking-[0.08em] text-text-primary hover:text-accent transition-colors font-barlow"
        >
          Dashboard
        </a>

        {/* Strikerverse dropdown */}
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setDropdownOpen((o) => !o)}
            className={`flex items-center gap-1 text-[14px] font-medium uppercase tracking-[0.08em] transition-colors bg-transparent border-none p-0 cursor-pointer font-barlow ${
              dropdownOpen ? "text-accent" : "text-text-primary hover:text-accent"
            }`}
          >
            Strikerverse
            <span
              className="text-[9px] transition-transform duration-200 inline-block"
              style={{ transform: dropdownOpen ? "rotate(180deg)" : "rotate(0deg)" }}
            >
              ▼
            </span>
          </button>

          {dropdownOpen && (
            <div className="absolute top-[calc(100%+8px)] right-0 min-w-[200px] bg-[#111110] border border-[rgba(255,255,255,0.1)] rounded-lg py-2 z-[100]">
              {[
                { label: "Experiments", href: "#" },
                { label: "Shop", href: "#" },
                { label: "Marketplace", href: "http://localhost:51778/marketplace.html" },
                { label: "2026 FIFA World Cup", href: "#", active: true },
                { label: "Games", href: "http://localhost:51778/games.html" },
                { label: "Raffles", href: "http://localhost:51778/raffles.html" },
                { label: "Stickers", href: "#" },
                { label: "Education", href: "#" },
                { label: "Brand Kit", href: "http://localhost:51778/brandkit.html" },
                { label: "Accelerator", href: "http://localhost:51778/accelerator.html" },
              ].map(({ label, href, active }) => (
                <a
                  key={label}
                  href={href}
                  className={`block px-5 py-2.5 text-[12px] font-semibold uppercase tracking-[0.12em] transition-colors hover:text-white hover:bg-[rgba(255,255,255,0.06)] font-barlow ${
                    active ? "text-accent" : "text-[rgba(240,240,235,0.75)]"
                  }`}
                >
                  {label}
                </a>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Connect */}
      <button className="text-[14px] font-medium uppercase tracking-[0.08em] text-text-primary border border-[rgba(255,255,255,0.25)] bg-[rgba(255,255,255,0.07)] px-[18px] py-2 rounded hover:bg-[rgba(255,255,255,0.12)] hover:border-[rgba(255,255,255,0.4)] transition-all font-barlow">
        Connect
      </button>
    </nav>
  );
}
