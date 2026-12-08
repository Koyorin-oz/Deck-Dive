import type { Metadata } from "next";
import { RoomClient } from "@/components/game/room-client";

export const metadata: Metadata = { robots: { index: false } };

export default function RoomPage() {
  return <RoomClient />;
}
