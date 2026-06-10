import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const [users, reports, items, phases, workStatuses, categories, sampleUser] =
    await Promise.all([
      prisma.user.count(),
      prisma.dailyReport.count(),
      prisma.dailyReportItem.count(),
      prisma.projectPhase.count(),
      prisma.workStatus.count(),
      prisma.projectCategory.count(),
      prisma.user.findFirst({
        select: { name: true, systemRole: true, department: { select: { name: true } } },
      }),
    ]);

  const sampleItem = await prisma.dailyReportItem.findFirst({
    include: { workStatus: { select: { name: true } } },
  });

  console.log({
    users,
    reports,
    items,
    phases,
    workStatuses,
    categories,
    sampleUser,
    sampleWorkStatus: sampleItem?.workStatus.name,
  });
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
