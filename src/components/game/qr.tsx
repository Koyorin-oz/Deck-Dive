import qrcode from "qrcode-generator";
import { cn } from "@/lib/utils";

/** A QR code drawn as SVG squares, so it stays sharp when projected. */
export function QrCode({ value, label, className }: { value: string; label: string; className?: string }) {
  const qr = qrcode(0, "M");
  qr.addData(value);
  qr.make();
  const size = qr.getModuleCount();
  const quiet = 2;
  const rects: React.ReactNode[] = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (qr.isDark(y, x)) rects.push(<rect key={`${x}-${y}`} x={x + quiet} y={y + quiet} width={1} height={1} />);
    }
  }
  const full = size + quiet * 2;
  return (
    <svg
      viewBox={`0 0 ${full} ${full}`}
      role="img"
      aria-label={label}
      shapeRendering="crispEdges"
      className={cn("size-36 shrink-0 bg-foam fill-abyss", className)}
    >
      {rects}
    </svg>
  );
}
