"use client"

import { Toggle as TogglePrimitive } from "@base-ui/react/toggle"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const toggleVariants = cva(
  "group/toggle inline-flex cursor-pointer items-center justify-center gap-1 border border-line bg-[rgb(11_21_38/0.85)] font-display tracking-[0.1em] whitespace-nowrap text-drift transition-[background-color,color,border-color,box-shadow] duration-150 outline-none hover:border-lumen hover:text-foam focus-visible:border-lumen focus-visible:text-foam disabled:pointer-events-none disabled:opacity-50 aria-pressed:border-lumen aria-pressed:bg-lumen/12 aria-pressed:text-lumen aria-pressed:shadow-[0_0_12px_rgb(77_227_255/0.3)] [&_svg]:pointer-events-none [&_svg]:shrink-0",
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
