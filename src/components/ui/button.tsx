import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const buttonVariants = cva(
  "group/button px-corners inline-flex shrink-0 cursor-pointer items-center justify-center font-display tracking-[0.08em] whitespace-nowrap uppercase transition-[background-color,color,box-shadow,transform,filter] duration-100 outline-none select-none focus-visible:shadow-[inset_0_0_0_3px_var(--color-foam)] active:translate-y-px disabled:pointer-events-none disabled:opacity-45 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-[inset_0_-4px_0_rgb(0_0_0/0.22)] hover:brightness-110",
        outline:
          "bg-deep/70 text-foam shadow-[inset_0_0_0_2px_var(--color-line)] hover:text-lumen hover:shadow-[inset_0_0_0_2px_var(--color-lumen)]",
        secondary:
          "bg-shallow text-foam shadow-[inset_0_-4px_0_rgb(0_0_0/0.25)] hover:bg-line",
        ghost: "text-drift hover:bg-shallow hover:text-foam",
        gold: "bg-gold text-abyss shadow-[inset_0_-4px_0_rgb(0_0_0/0.22)] hover:brightness-110",
        destructive:
          "bg-coral/15 text-coral shadow-[inset_0_0_0_2px_var(--color-coral)] hover:bg-coral/25",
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
