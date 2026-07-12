import { Board, BoardRow, EditPermission } from "./types";

export function mapBoardRow(row: BoardRow): Board {
  return {
    id: row.id,
    message: row.message,
    nickname: row.nickname,
    updatedAt: row.updated_at,
    version: row.version,
  };
}

export function createEditPermission(
  lastEditedAt: string | null,
  now = new Date(),
): EditPermission {
  if (!lastEditedAt) {
    return {
      canEdit: true,
      nextEditableAt: null,
      remainingSeconds: 0,
    };
  }

  const nextEditableDate = new Date(
    new Date(lastEditedAt).getTime() + 300 * 1000,
  );
  const remainingSeconds = Math.max(
    0,
    Math.ceil((nextEditableDate.getTime() - now.getTime()) / 1000),
  );

  return {
    canEdit: remainingSeconds === 0,
    nextEditableAt: remainingSeconds === 0 ? null : nextEditableDate.toISOString(),
    remainingSeconds,
  };
}
