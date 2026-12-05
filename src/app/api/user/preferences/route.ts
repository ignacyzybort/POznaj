import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { syncReminders } from "@/lib/reminders";
import { District } from "@prisma/client";

const HANDLE_REGEX = /^[a-z0-9_]{2,30}$/;
const BIO_MAX = 500;

export async function PUT(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: {
    district?: unknown;
    handle?: unknown;
    bio?: unknown;
    preferredCategories?: unknown;
    preferredVibes?: unknown;
    reminderMinutes?: unknown;
    emailReminders?: unknown;
    name?: unknown;
    onboardingComplete?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const data: {
    district?: District | null;
    handle?: string;
    bio?: string | null;
    name?: string | null;
    preferredCategories?: string[];
    preferredVibes?: string[];
    reminderMinutes?: number;
    emailReminders?: boolean;
    onboardedAt?: Date;
  } = {};

  if (body.district === null) {
    data.district = null;
  } else if (body.district !== undefined) {
    if (typeof body.district !== "string" || !(body.district in District)) {
      return NextResponse.json({ error: "Invalid district" }, { status: 400 });
    }
    data.district = body.district as District;
  }

  if (body.reminderMinutes !== undefined && body.reminderMinutes !== null) {
    if (
      typeof body.reminderMinutes !== "number" ||
      !Number.isFinite(body.reminderMinutes) ||
      body.reminderMinutes < 5 ||
      body.reminderMinutes > 1440
    ) {
      return NextResponse.json({ error: "reminderMinutes must be 5-1440" }, { status: 400 });
    }
    data.reminderMinutes = Math.round(body.reminderMinutes);
  }

  if (body.onboardingComplete === true) {
    data.onboardedAt = new Date();
  }

  if (body.emailReminders !== undefined && body.emailReminders !== null) {
    if (typeof body.emailReminders !== "boolean") {
      return NextResponse.json({ error: "emailReminders must be boolean" }, { status: 400 });
    }
    data.emailReminders = body.emailReminders;
  }

  if (body.preferredCategories !== undefined && body.preferredCategories !== null) {
    if (!Array.isArray(body.preferredCategories) || !body.preferredCategories.every((c) => typeof c === "string")) {
      return NextResponse.json({ error: "preferredCategories must be a string array" }, { status: 400 });
    }
    data.preferredCategories = body.preferredCategories;
  }

  if (body.preferredVibes !== undefined && body.preferredVibes !== null) {
    if (!Array.isArray(body.preferredVibes) || !body.preferredVibes.every((v) => typeof v === "string")) {
      return NextResponse.json({ error: "preferredVibes must be a string array" }, { status: 400 });
    }
    data.preferredVibes = body.preferredVibes;
  }

  if (body.handle !== undefined && body.handle !== null) {
    if (typeof body.handle !== "string" || !HANDLE_REGEX.test(body.handle)) {
      return NextResponse.json(
        { error: "Handle must be 2-30 chars: a-z, 0-9, underscore" },
        { status: 400 },
      );
    }
    data.handle = body.handle;
  }

  if (body.bio === null) {
    data.bio = null;
  } else if (body.bio !== undefined) {
    if (typeof body.bio !== "string" || body.bio.length > BIO_MAX) {
      return NextResponse.json(
        { error: `Bio must be a string up to ${BIO_MAX} chars` },
        { status: 400 },
      );
    }
    data.bio = body.bio;
  }

  if (body.name === null) {
    data.name = null;
  } else if (body.name !== undefined) {
    if (typeof body.name !== "string" || body.name.length > 80) {
      return NextResponse.json({ error: "Name must be a string up to 80 chars" }, { status: 400 });
    }
    data.name = body.name.trim() || null;
  }

  try {
    const user = await prisma.user.update({
      where: { id: session.user.id },
      data,
    });

    if (data.reminderMinutes !== undefined || data.emailReminders !== undefined) {
      await syncReminders(prisma, session.user.id);
    }

    return NextResponse.json({ user });
  } catch (err: unknown) {
    if (
      typeof err === "object" &&
      err !== null &&
      "code" in err &&
      (err as { code?: string }).code === "P2002"
    ) {
      return NextResponse.json({ error: "Handle already taken" }, { status: 409 });
    }
    throw err;
  }
}

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ user: null });
  }

  // Only the fields the clients actually read. Returning the full Prisma row
  // leaked e-mail, verification state and internal counters to the browser.
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      handle: true,
      bio: true,
      district: true,
      image: true,
      coverImage: true,
      createdAt: true,
      onboardedAt: true,
      reminderMinutes: true,
      emailReminders: true,
      preferredCategories: true,
      preferredVibes: true,
    },
  });

  return NextResponse.json({ user });
}
