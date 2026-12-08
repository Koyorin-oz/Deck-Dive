import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"
import { cn } from "cn"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        "px-corners h-11 w-full min-w-0 bg-abyss/80 px-3.5 font-display text-2xl tracking-wide text-foam shadow-[inset_0_0_0_2px_var(--color-line)] transition-shadow outline-none placeholder:text-drift/55 focus-visible:shadow-[inset_0_0_0_2px_var(--color-lumen)] disabled:pointer-events-none disabled:opacity-50 aria-invalid:shadow-[inset_0_0_0_2px_var(--color-coral)]",
        className
      )}
      {...props}
    />
  )
}

export { Input }
