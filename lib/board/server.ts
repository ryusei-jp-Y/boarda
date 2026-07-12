import { BOARD_ID } from "./constants";
import { createEditPermission, mapBoardRow } from "./format";
import type { BoardPayload, BoardRow, CooldownRow } from "./types";
import { requestSupabaseRest } from "@/lib/supabase/server";

export async function getBoardPayload(editorKey: string): Promise<BoardPayload> {
  const boardQuery = new URLSearchParams({
    id: `eq.${BOARD_ID}`,
    select: "id,message,nickname,updated_at,version",
  });
  const cooldownQuery = new URLSearchParams({
    editor_key: `eq.${editorKey}`,
    select: "editor_key,last_edited_at",
  });

  const [boards, cooldowns] = await Promise.all([
    requestSupabaseRest<BoardRow[]>("boards", {
      query: boardQuery.toString(),
    }),
    requestSupabaseRest<CooldownRow[]>("editor_cooldowns", {
      query: cooldownQuery.toString(),
    }),
  ]);

  return {
    board: boards[0] ? mapBoardRow(boards[0]) : null,
    editPermission: createEditPermission(cooldowns[0]?.last_edited_at ?? null),
  };
}
