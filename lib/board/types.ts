export type PaperColor = "white" | "gray";
export type PaperSize = "small" | "medium" | "large";
export type ReportReason = "abusive" | "personal_information" | "spam" | "other";

export type Post = {
  id: string;
  sequence: number;
  message: string;
  nickname: string;
  color: PaperColor;
  size: PaperSize;
  x: number;
  y: number;
  createdAt: string;
  isOwn: boolean;
};

export type PostingPermission = {
  canPost: boolean;
  nextPostAt: string | null;
  blockedUntil: string | null;
  remainingSeconds: number;
};

export type BoardPayload = {
  board: {
    width: number;
    height: number;
    maxPosts: number;
  };
  posts: Post[];
  postingPermission: PostingPermission;
  serverTime: string;
};

export type CreatePostResponse =
  | {
      success: true;
      post: Post;
      nextPostAt: string;
      serverTime: string;
    }
  | ApiErrorResponse;

export type ReportPostResponse =
  | { success: true; alreadyReported: boolean }
  | ApiErrorResponse;

export type AdminDeletePostResponse =
  | { success: true; postId: string }
  | ApiErrorResponse;

export type ApiErrorResponse = {
  success: false;
  code:
    | "VALIDATION_ERROR"
    | "EDIT_COOLDOWN_ACTIVE"
    | "POSTING_BLOCKED"
    | "ADMIN_UNAUTHORIZED"
    | "SELF_REPORT_NOT_ALLOWED"
    | "POST_NOT_FOUND"
    | "CONFIGURATION_ERROR"
    | "STORAGE_UNAVAILABLE"
    | "UNKNOWN_ERROR";
  message: string;
  fieldErrors?: {
    message?: string[];
    nickname?: string[];
    color?: string[];
    size?: string[];
    position?: string[];
    reason?: string[];
  };
  nextPostAt?: string;
  blockedUntil?: string;
  serverTime?: string;
};

export type PostRow = {
  id: string;
  sequence: number;
  message: string;
  nickname: string;
  color: PaperColor;
  size: PaperSize;
  x: number;
  y: number;
  editor_key: string;
  created_at: string;
};

export type CooldownRow = {
  editor_key: string;
  last_edited_at: string;
};

export type PostingBlockRow = {
  editor_key: string;
  blocked_until: string;
};
