import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium transition-colors focus:outline-none focus:ring-1 focus:ring-[#00F5FC]",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary text-primary-foreground font-medium",
        secondary: "border-[#262B31] bg-[#1B1F24] text-[#F2F3F4]",
        destructive: "border-[#E5484D]/30 bg-[#E5484D]/10 text-[#E5484D]",
        outline: "border-[#262B31] text-[#F2F3F4]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
