import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { HttpError } from "@/lib/permissions";
import type { IUser } from "@/models/User";

export async function requireAuthUser(): Promise<IUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new HttpError(401, "Authentication required");
  }
  return user;
}

export function serializeUser(user: IUser) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    timezone: user.timezone || "UTC",
    telegramConnected: Boolean(user.telegramChatId),
    telegramUsername: user.telegramUsername,
    telegramConnectCode: user.telegramConnectCode,
    telegramConnectCodeExpiresAt: user.telegramConnectCodeExpiresAt,
    telegramConnectedAt: user.telegramConnectedAt,
    status: user.status,
    createdAt: user.createdAt,
  };
}

export function zodErrorResponse(issues: Array<{ path: PropertyKey[]; message: string }>) {
  return NextResponse.json(
    {
      error: issues[0]?.message || "Validation failed",
      issues,
    },
    { status: 400 }
  );
}
