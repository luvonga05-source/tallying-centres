import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";

export async function createAuditLog(params: {
  action: string;
  entityType: string;
  entityId: string;
  agentId?: string;
  adminId?: string;
  changes?: Record<string, unknown>;
  request?: NextRequest;
}) {
  const ip = params.request
    ? params.request.headers.get("x-forwarded-for") ??
      params.request.headers.get("x-real-ip") ??
      "unknown"
    : undefined;

  await prisma.auditLog.create({
    data: {
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      agentId: params.agentId,
      adminId: params.adminId,
      changes: (params.changes ?? {}) as object,
      ipAddress: ip,
    },
  });
}

export function getClientIp(req: NextRequest): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0].trim() ??
    req.headers.get("x-real-ip") ??
    "unknown"
  );
}
