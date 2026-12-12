import { PrismaClient } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { sendWeekendDigests } from "../src/lib/digest";

const adapter = new PrismaNeon({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

const dryRun = process.argv.includes("--dry-run");
const force = process.argv.includes("--force");

sendWeekendDigests(prisma, { dryRun, force })
  .then((result) => {
    console.log(
      `[digest] checked ${result.checked}, sent ${result.sent}, skipped ${result.skipped}, failed ${result.failed}` +
      (result.dryRun ? " (dry run)" : "")
    );
    for (const preview of result.previews) {
      console.log(`\n--- ${preview.email} | ${preview.subject}`);
      console.log(`plans: ${preview.plans.join(" · ") || "none"}`);
      console.log(`picks: ${preview.picks.join(" · ") || "none"}`);
    }
  })
  .catch((error) => {
    console.error("[digest] failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
