import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import * as React from "react"
import { Spinner } from "@/components/ui/spinner"
import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium transition-all duration-150 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 [&_svg]:shrink-0 outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive cursor-pointer",
  {
    variants: {
      variant: {
        default:
          "bg-brand-burgundy text-white shadow-xs hover:bg-[#63122B] active:scale-[0.99] focus-visible:ring-brand-burgundy/40",
        destructive:
          "bg-destructive text-white shadow-xs hover:bg-destructive/90 focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40 active:scale-[0.99]",
        outline:
          "border border-border bg-card text-foreground shadow-2xs hover:border-[#C8A96B]/50 hover:bg-brand-ivory-deep/60 dark:hover:bg-accent active:scale-[0.99]",
        secondary:
          "bg-brand-navy text-white shadow-xs hover:bg-[#16273D] dark:bg-secondary dark:border dark:border-border/80 dark:text-foreground dark:hover:bg-secondary/80 active:scale-[0.99]",
        ghost: "text-foreground hover:bg-brand-ivory-deep dark:hover:bg-accent hover:text-foreground",
        link: "text-brand-burgundy underline-offset-4 hover:underline dark:text-brand-gold-text",
        gold: "bg-[#C8A96B] text-[#0F1C2E] shadow-xs hover:bg-[#B89858] font-medium active:scale-[0.99]",
      },
      size: {
        default: "h-10 rounded-xl px-4 py-2 has-[>svg]:px-3",
        sm: "h-9 rounded-lg px-3 has-[>svg]:px-2.5 text-xs",
        lg: "h-11 rounded-xl px-5 has-[>svg]:px-4 text-sm font-medium",
        pill: "h-10 rounded-full px-5 has-[>svg]:px-4 text-sm font-medium",
        icon: "size-9 rounded-xl",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

interface ButtonProps
  extends React.ComponentProps<"button">,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
  loading?: boolean
  loadingText?: React.ReactNode
}

function Button({
  className,
  variant,
  size,
  asChild = false,
  loading = false,
  loadingText,
  disabled,
  children,
  ...props
}: ButtonProps) {
  // If asChild is true, Slot expects a single child element, so we pass through without wrapping
  if (asChild) {
    return (
      <Slot
        data-slot="button"
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      >
        {children}
      </Slot>
    )
  }

  return (
    <button
      data-slot="button"
      disabled={disabled || loading}
      aria-busy={loading ? "true" : undefined}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    >
      {loading ? (
        <>
          <Spinner className="size-4 shrink-0" />
          <span>{loadingText ?? children}</span>
        </>
      ) : (
        children
      )}
    </button>
  )
}

export { Button, buttonVariants }
