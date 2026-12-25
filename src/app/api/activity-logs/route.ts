import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const logs = await prisma.activityLog.findMany({
    include: {
      user: { select: { name: true, username: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 250,
  });

  return NextResponse.json({ data: logs });
}
