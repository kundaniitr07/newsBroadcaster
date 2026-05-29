import type { UserRole } from "../repo/users-repo";

export function canCreateArticle(role: UserRole): boolean {
  return role === "admin" || role === "editor" || role === "author";
}

export function canEditArticle(opts: {
  role: UserRole;
  isOwner: boolean;
  status: string;
}): boolean {
  if (opts.role === "admin" || opts.role === "editor") return true;
  if (opts.role === "author") {
    return opts.isOwner && (opts.status === "draft" || opts.status === "pending_review");
  }
  return false;
}

export function canPublish(role: UserRole): boolean {
  return role === "admin" || role === "editor";
}

export function canReview(role: UserRole): boolean {
  return role === "admin" || role === "editor" || role === "reviewer";
}

export function canSubmitForReview(opts: {
  role: UserRole;
  isOwner: boolean;
}): boolean {
  if (opts.role === "admin" || opts.role === "editor") return true;
  return opts.role === "author" && opts.isOwner;
}
