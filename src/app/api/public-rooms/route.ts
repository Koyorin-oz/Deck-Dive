import { connection } from "next/server";
import { handle, ok } from "@/lib/server/http";
import { listPublicRooms } from "@/lib/server/store";

export async function GET() {
  return handle(async () => {
    // The list changes by the second: never serve one from the build.
    await connection();
    return ok({ rooms: await listPublicRooms() });
  });
}
