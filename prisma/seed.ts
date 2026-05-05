import { PrismaClient } from "@/app/generated/prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  // Hash the password (10 = salt rounds, higher = more secure but slower)
  const hashedPassword = await bcrypt.hash("employee123", 10);

  // Create the admin user (upsert = create if not exists, update if exists)
  const employee = await prisma.user.upsert({
    where: { username: "employee" },
    update: {
      employeeCode: "123",
    },
    create: {
      username: "employee",
      password: hashedPassword,
      name: "NY",
      role: "EMPLOYEE",
      employeeCode: "123",
    },
  });

  console.log("✅ employee user created:", employee.username);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
