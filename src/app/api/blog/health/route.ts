// 临时生产诊断：只返回安全错误类别，不暴露连接串或错误正文。
import { createHash } from "node:crypto";
import { Client } from "pg";
import { NextResponse } from "next/server";
import { listPublishedPosts } from "@/lib/posts";

export const runtime = "nodejs";

const databaseUrlFingerprint = createHash("sha256")
  .update(process.env.DATABASE_URL || "")
  .digest("hex")
  .slice(0, 12);

async function checkRawPostgres() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 10_000,
  });
  try {
    await client.connect();
    await client.query("SELECT 1");
    return { ok: true };
  } catch (error) {
    const e = error as { name?: string; code?: string };
    return { ok: false, name: e.name || "Error", code: e.code || null };
  } finally {
    await client.end().catch(() => undefined);
  }
}

function classifyError(error: unknown) {
  const e = error as { name?: string; code?: string; message?: string };
  const message = e.message || "";
  let reason = "UNKNOWN";

  if (/Environment variable not found: DATABASE_URL/.test(message)) {
    reason = "DATABASE_URL_MISSING";
  } else if (/openssl|libssl/i.test(message)) {
    reason = "OPENSSL";
  } else if (/query engine|\.so\.node|\.dll\.node/i.test(message)) {
    reason = "PRISMA_ENGINE";
  } else if (e.code === "P1000" || /authentication failed/i.test(message)) {
    reason = "DATABASE_AUTH";
  } else if (e.code === "P1001" || /reach database server|ETIMEDOUT|ECONNREFUSED/i.test(message)) {
    reason = "DATABASE_UNREACHABLE";
  } else if (e.code === "P2021" || /relation .* does not exist/i.test(message)) {
    reason = "DATABASE_SCHEMA";
  }

  return { name: e.name || "Error", code: e.code || null, reason };
}

export async function GET() {
  try {
    const result = await listPublishedPosts({ page: 1, pageSize: 1 });
    return NextResponse.json({ ok: true, total: result.total, databaseUrlFingerprint });
  } catch (error) {
    console.error("[blog-health] Database query failed", error);
    const pg = await checkRawPostgres();
    return NextResponse.json(
      { ok: false, ...classifyError(error), databaseUrlFingerprint, pg },
      { status: 500 },
    );
  }
}
