// Prisma 客户端单例
import { PrismaClient } from "@prisma/client";

// Prisma Postgres 直连在 Serverless 环境应启用内置连接池。
// 只修改 Prisma Postgres URL；其他 PostgreSQL 提供商的连接参数保持原样。
function withServerlessPool(connectionString: string | undefined) {
  if (!connectionString) return connectionString;
  try {
    const url = new URL(connectionString);
    if (url.hostname === "db.prisma.io") {
      url.searchParams.set("pool", "true");
    }
    return url.toString();
  } catch {
    return connectionString;
  }
}

const databaseUrl = withServerlessPool(process.env.DATABASE_URL);

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    ...(databaseUrl ? { datasources: { db: { url: databaseUrl } } } : {}),
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
