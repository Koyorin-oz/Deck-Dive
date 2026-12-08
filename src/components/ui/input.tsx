import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"
import { cn } from "cn"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        "h-11 w-full min-w-0 border-2 border-line bg-[#0b1526] px-3.5 font-display text-2xl tracking-wide text-foam caret-coral transition-[border-color] outline-none placeholder:text-drift/55 focus-visible:border-lumen/65 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-coral",
        className
      )}
      {...props}
    />
  )
}

export { Input }
