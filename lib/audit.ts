import prisma from "./prisma";

export async function audit(action: string, userId: number | null, tableName?: string | null, rowId?: number | null, detail?: unknown) {
  await prisma.audit.create({
    data: {
      action, userId, tableName: tableName ?? null, rowId: rowId ?? null,
      detail: detail === undefined ? null : typeof detail === "string" ? detail : JSON.stringify(detail),
    },
  });
}
