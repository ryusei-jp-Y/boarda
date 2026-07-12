import { NextRequest, NextResponse } from "next/server";
import { BOARD_ID } from "@/lib/board/constants";
import { mapBoardRow } from "@/lib/board/format";
import { getBoardPayload } from "@/lib/board/server";
import type { BoardRow, UpdateBoardResponse } from "@/lib/board/types";
import {
  getConfiguredNgWords,
  hasFieldErrors,
  normalizeBoardInput,
  validateBoardInput,
} from "@/lib/board/validation";
import type { AnonymousCookie } from "@/lib/anonymous-user/cookies";
import {
  getOrCreateAnonymousId,
  setAnonymousIdCookie,
} from "@/lib/anonymous-user/cookies";
import { hashAnonymousId } from "@/lib/anonymous-user/hash";
import {
  callSupabaseRpc,
  getSupabaseErrorMessage,
  isMissingServerConfig,
} from "@/lib/supabase/server";

function withAnonymousCookie<T extends NextResponse>(
  response: T,
  anonymousCookie: AnonymousCookie,
): T {
  if (anonymousCookie.shouldSetCookie) {
    setAnonymousIdCookie(response, anonymousCookie.id);
  }

  return response;
}

function configurationError(
  anonymousCookie: AnonymousCookie,
): NextResponse<UpdateBoardResponse> {
  const response = NextResponse.json<UpdateBoardResponse>(
    {
      success: false,
      code: "CONFIGURATION_ERROR",
      message:
        "Supabaseの環境変数が不足しています。.env.local を設定してください。",
    },
    {
      status: 500,
    },
  );

  return withAnonymousCookie(response, anonymousCookie);
}

function unknownError(
  anonymousCookie: AnonymousCookie,
): NextResponse<UpdateBoardResponse> {
  return withAnonymousCookie(
    NextResponse.json<UpdateBoardResponse>(
      {
        success: false,
        code: "UNKNOWN_ERROR",
        message: "処理に失敗しました。時間をおいて再度お試しください。",
      },
      {
        status: 500,
      },
    ),
    anonymousCookie,
  );
}

function getEditorKey(anonymousCookie: AnonymousCookie): string {
  return hashAnonymousId(anonymousCookie.id);
}

export async function GET(request: NextRequest) {
  const anonymousCookie = getOrCreateAnonymousId(request);

  try {
    const editorKey = getEditorKey(anonymousCookie);
    const payload = await getBoardPayload(editorKey);

    return withAnonymousCookie(NextResponse.json(payload), anonymousCookie);
  } catch (error) {
    console.error("Failed to load board.", error);
    return isMissingServerConfig(error)
      ? configurationError(anonymousCookie)
      : unknownError(anonymousCookie);
  }
}

export async function POST(request: NextRequest) {
  const anonymousCookie = getOrCreateAnonymousId(request);

  try {
    const editorKey = getEditorKey(anonymousCookie);
    let requestBody: unknown;

    try {
      requestBody = await request.json();
    } catch {
      requestBody = {};
    }

    const input = normalizeBoardInput(requestBody);
    const fieldErrors = validateBoardInput(input, getConfiguredNgWords());

    if (hasFieldErrors(fieldErrors)) {
      return withAnonymousCookie(
        NextResponse.json<UpdateBoardResponse>(
          {
            success: false,
            code: "VALIDATION_ERROR",
            message: "入力内容を確認してください。",
            fieldErrors,
          },
          {
            status: 400,
          },
        ),
        anonymousCookie,
      );
    }

    const data = await callSupabaseRpc<unknown[]>("update_board", {
      p_board_id: BOARD_ID,
      p_message: input.message,
      p_nickname: input.nickname,
      p_editor_key: editorKey,
    });

    const result = Array.isArray(data) ? data[0] : null;

    if (!isUpdateBoardResult(result)) {
      throw new Error("Supabase RPC returned an invalid update_board result.");
    }

    const boardRow: BoardRow = {
      id: result.id,
      message: result.message,
      nickname: result.nickname,
      updated_at: result.updated_at,
      version: result.version,
    };
    const nextEditableAt = result.next_editable_at;

    return withAnonymousCookie(
      NextResponse.json<UpdateBoardResponse>({
        success: true,
        board: mapBoardRow(boardRow),
        nextEditableAt,
      }),
      anonymousCookie,
    );
  } catch (error) {
    console.error("Failed to update board.", error);
    const message = getSupabaseErrorMessage(error);
    const isCooldown = message.includes("EDIT_COOLDOWN_ACTIVE");

    if (isCooldown) {
      return withAnonymousCookie(
        NextResponse.json<UpdateBoardResponse>(
          {
            success: false,
            code: "EDIT_COOLDOWN_ACTIVE",
            message: "まだ編集できません。残り時間を確認してください。",
          },
          {
            status: 429,
          },
        ),
        anonymousCookie,
      );
    }

    return isMissingServerConfig(error)
      ? configurationError(anonymousCookie)
      : unknownError(anonymousCookie);
  }
}

function isUpdateBoardResult(
  value: unknown,
): value is BoardRow & { next_editable_at: string } {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "string" &&
    "message" in value &&
    typeof value.message === "string" &&
    "nickname" in value &&
    (typeof value.nickname === "string" || value.nickname === null) &&
    "updated_at" in value &&
    typeof value.updated_at === "string" &&
    "version" in value &&
    typeof value.version === "number" &&
    "next_editable_at" in value &&
    typeof value.next_editable_at === "string"
  );
}
