import { Switch as SwitchPrimitive } from "@base-ui/react/switch";
import { cn } from "@/client/lib/utils";

function Switch({ className, ...props }: SwitchPrimitive.Root.Props) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "peer relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent shadow-xs outline-none",
        "transition-colors duration-160 ease-[var(--ease-out)]",
        "focus-visible:ring-[3px] focus-visible:ring-ring/40",
        "data-[checked]:bg-primary data-[unchecked]:bg-input",
        "disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className={cn(
          "pointer-events-none block size-4 rounded-full bg-background shadow-sm",
          "transition-transform duration-160 ease-[var(--ease-out)]",
          "data-[checked]:translate-x-4 data-[unchecked]:translate-x-0"
        )}
      />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
