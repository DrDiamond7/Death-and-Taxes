import { Link } from "wouter";
import { MinimalButton } from "./MinimalButton";
import { useAuth } from "@/hooks/use-auth";

export function Header() {
  const { user } = useAuth();

  return (
    <div className="absolute top-0 left-0 w-full p-6 md:p-10 flex justify-between items-start z-50 pointer-events-none select-none">
      <Link href="/">
        <h1 className="text-3xl md:text-[40pt] font-bold leading-none tracking-tight pointer-events-auto cursor-pointer hover:opacity-70 transition-opacity">
          Death<br />and Taxes
        </h1>
      </Link>

      <div className="pointer-events-auto">
        {user ? (
          <div className="flex items-center gap-4">
            <Link href="/admin">
              <MinimalButton variant="outline">Admin Dashboard</MinimalButton>
            </Link>
          </div>
        ) : (
          <a href="/api/login">
            <MinimalButton variant="outline">Student Login</MinimalButton>
          </a>
        )}
      </div>
    </div>
  );
}
