export type Board = {
  id: string;
  message: string;
  nickname: string | null;
  updatedAt: string;
  version: number;
};

export type EditPermission = {
  canEdit: boolean;
  nextEditableAt: string | null;
  remainingSeconds: number;
};

export type BoardPayload = {
  board: Board | null;
  editPermission: EditPermission;
};

export type UpdateBoardResponse =
  | {
      success: true;
      board: Board;
      nextEditableAt: string;
    }
  | {
      success: false;
      code:
        | "VALIDATION_ERROR"
        | "EDIT_COOLDOWN_ACTIVE"
        | "BOARD_NOT_FOUND"
        | "CONFIGURATION_ERROR"
        | "UNKNOWN_ERROR";
      message: string;
      fieldErrors?: {
        message?: string[];
        nickname?: string[];
      };
      nextEditableAt?: string;
    };

export type BoardRow = {
  id: string;
  message: string;
  nickname: string | null;
  updated_at: string;
  version: number;
};

export type CooldownRow = {
  editor_key: string;
  last_edited_at: string;
};
