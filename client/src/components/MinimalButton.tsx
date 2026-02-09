import { ButtonHTMLAttributes, forwardRef } from "react";
import { cn } from "@/lib/utils";

interface MinimalButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "outline" | "ghost";
}

export const MinimalButton = forwardRef<HTMLButtonElement, MinimalButtonProps>(
  ({ className, variant = "primary", ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(
          "px-5 py-2 text-sm font-bold uppercase tracking-wide transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-black/10 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed",
          variant === "primary" && "bg-black text-white hover:bg-black/80",
          variant === "outline" && "border border-black text-black hover:bg-black hover:text-white",
          variant === "ghost" && "text-black hover:bg-black/5",
          className
        )}
        {...props}
      />
    );
  }
);

MinimalButton.displayName = "MinimalButton";
