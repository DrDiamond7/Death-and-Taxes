import { useState, useRef, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { Menu, X } from "lucide-react";

interface HeaderProps {
  selectedModelId?: number | null;
  selectedModelName?: string | null;
}

export function Header({ selectedModelId, selectedModelName }: HeaderProps) {
  const { user } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    if (menuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [menuOpen]);

  return (
    <div className="absolute top-0 left-0 w-full p-6 md:p-10 flex justify-between items-start z-50 pointer-events-none select-none">
      <Link href="/">
        <h1
          data-testid="link-home-title"
          className="text-3xl md:text-[40pt] font-bold leading-none tracking-tight pointer-events-auto cursor-pointer hover:opacity-70 transition-opacity"
        >
          Death<br />and Taxes
        </h1>
      </Link>

      <div className="pointer-events-auto relative" ref={menuRef}>
        <button
          data-testid="button-menu-toggle"
          onClick={() => setMenuOpen(!menuOpen)}
          className="p-2 transition-opacity hover:opacity-60"
          aria-label="Menu"
        >
          {menuOpen ? (
            <X className="w-6 h-6 text-gray-500" />
          ) : (
            <Menu className="w-6 h-6 text-gray-500" />
          )}
        </button>

        <div
          className={`absolute top-full right-0 mt-2 flex flex-col gap-0 transition-all duration-200 origin-top-right ${
            menuOpen
              ? "opacity-100 scale-100 pointer-events-auto"
              : "opacity-0 scale-95 pointer-events-none"
          }`}
        >
          <div className="bg-white/90 backdrop-blur-sm border border-gray-100 shadow-sm py-2 min-w-[180px]">
            <Link href="/about">
              <button
                data-testid="link-about"
                className="block w-full text-left px-5 py-2.5 text-sm text-gray-500 hover:text-black transition-colors lowercase tracking-wide"
                onClick={() => setMenuOpen(false)}
              >
                about the project
              </button>
            </Link>
            <Link href={selectedModelId ? `/student-work/${selectedModelId}` : "/about"}>
              <button
                data-testid="link-student-work"
                className="block w-full text-left px-5 py-2.5 text-sm text-gray-500 hover:text-black transition-colors lowercase tracking-wide"
                onClick={() => setMenuOpen(false)}
              >
                {selectedModelName ? selectedModelName.toLowerCase() : "student work"}
              </button>
            </Link>
            {user ? (
              <Link href="/admin">
                <button
                  data-testid="link-admin"
                  className="block w-full text-left px-5 py-2.5 text-sm text-gray-500 hover:text-black transition-colors lowercase tracking-wide"
                  onClick={() => setMenuOpen(false)}
                >
                  admin dashboard
                </button>
              </Link>
            ) : (
              <a href="/api/login">
                <button
                  data-testid="link-login"
                  className="block w-full text-left px-5 py-2.5 text-sm text-gray-500 hover:text-black transition-colors lowercase tracking-wide"
                  onClick={() => setMenuOpen(false)}
                >
                  student login
                </button>
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
