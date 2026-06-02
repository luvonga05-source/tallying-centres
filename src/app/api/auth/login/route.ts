import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { signToken, setAuthCookie } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { phone, email, password } = body;

    if ((!phone && !email) || !password) {
      return NextResponse.json(
        { success: false, error: "Credentials required" },
        { status: 400 }
      );
    }

    // Try agent login (phone)
    if (phone) {
      const agent = await prisma.agent.findUnique({ where: { phone } });
      if (!agent || !agent.isActive) {
        return NextResponse.json(
          { success: false, error: "Invalid phone or password" },
          { status: 401 }
        );
      }
      const valid = await bcrypt.compare(password, agent.passwordHash);
      if (!valid) {
        return NextResponse.json(
          { success: false, error: "Invalid phone or password" },
          { status: 401 }
        );
      }
      const token = await signToken({
        id: agent.id,
        name: agent.name,
        role: "AGENT",
        pollingCenterId: agent.pollingCenterId ?? undefined,
      });
      const response = NextResponse.json({
        success: true,
        data: {
          id: agent.id,
          name: agent.name,
          role: "AGENT",
          pollingCenterId: agent.pollingCenterId,
        },
      });
      await setAuthCookie(token);
      return response;
    }

    // Admin login (email)
    const admin = await prisma.admin.findUnique({ where: { email } });
    if (!admin || !admin.isActive) {
      return NextResponse.json(
        { success: false, error: "Invalid email or password" },
        { status: 401 }
      );
    }
    const valid = await bcrypt.compare(password, admin.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { success: false, error: "Invalid email or password" },
        { status: 401 }
      );
    }
    const token = await signToken({
      id: admin.id,
      name: admin.name,
      role: "ADMIN",
    });
    const response = NextResponse.json({
      success: true,
      data: { id: admin.id, name: admin.name, role: "ADMIN" },
    });
    await setAuthCookie(token);
    return response;
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}
