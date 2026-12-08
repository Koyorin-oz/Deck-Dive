"use client"

import { Toggle as TogglePrimitive } from "@base-ui/react/toggle"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const toggleVariants = cva(
  "group/toggle px-corners inline-flex cursor-pointer items-center justify-center gap-1 bg-abyss/70 font-display tracking-wide whitespace-nowrap text-drift shadow-[inset_0_0_0_2px_var(--color-line)] transition-[background-color,color,box-shadow] duration-100 outline-none hover:text-foam focus-visible:shadow-[inset_0_0_0_3px_var(--color-foam)] disabled:pointer-events-none disabled:opacity-50 aria-pressed:bg-lumen aria-pressed:text-abyss aria-pressed:shadow-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "",
        outline: "",
      },
      size: {
        default: "h-11 min-w-14 px-4 text-xl",
        sm: "h-9 min-w-10 px-3 text-lg",
        lg: "h-14 min-w-16 px-5 text-2xl",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Toggle({
  className,
  variant = "default",
  size = "default",
  ...props
}: TogglePrimitive.Props & VariantProps<typeof toggleVariants>) {
  return (
    <TogglePrimitive
      data-slot="toggle"
      className={cn(toggleVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Toggle, toggleVariants }
