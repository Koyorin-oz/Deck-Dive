import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 cursor-pointer items-center justify-center font-display tracking-[0.14em] whitespace-nowrap uppercase transition-[background-color,color,box-shadow,border-color,transform,filter] duration-150 outline-none select-none active:translate-y-[2px] disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        // A dark plate in a cyan ring: the way into something.
        default:
          "bg-shallow text-foam shadow-[0_0_0_2px_var(--color-abyss),0_0_0_4px_var(--color-lumen),0_4px_0_4px_#123048,0_0_18px_rgb(77_227_255/0.25)] hover:shadow-[0_0_0_2px_var(--color-abyss),0_0_0_4px_var(--color-coral),0_4px_0_4px_#4a1830,0_0_18px_rgb(255_93_143/0.3)] focus-visible:shadow-[0_0_0_2px_var(--color-abyss),0_0_0_4px_var(--color-coral),0_4px_0_4px_#4a1830,0_0_18px_rgb(255_93_143/0.3)]",
        outline:
          "border border-line bg-[rgb(11_21_38/0.85)] text-drift hover:border-lumen hover:text-foam focus-visible:border-lumen focus-visible:text-foam",
        secondary:
          "border border-line bg-shallow text-foam hover:border-lumen focus-visible:border-lumen",
        ghost: "text-drift hover:bg-shallow hover:text-foam focus-visible:text-foam",
        // Solid pink: the thing you press to send.
        gold: "bg-coral text-abyss shadow-[0_0_0_2px_var(--color-abyss),0_3px_0_2px_#7d1d3c,0_0_16px_rgb(255_93_143/0.45)] hover:brightness-110 focus-visible:brightness-110",
        destructive:
          "border border-coral bg-coral/15 text-coral hover:bg-coral/25 focus-visible:bg-coral/25",
        link: "text-lumen underline-offset-4 hover:underline",
      },
      size: {
        default: "h-11 gap-2 px-5 text-xl",
        sm: "h-9 gap-1.5 px-3 text-lg",
        lg: "h-14 gap-2.5 px-7 text-2xl",
        icon: "size-11 text-xl",
        "icon-sm": "size-9 text-lg",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
