import "server-only";
import bcrypt from "bcryptjs";
import { readJson, writeJson } from "./file-store";

export type UserRole = "admin" | "editor" | "author" | "reviewer";

export interface User {
  id: string;
  username: string;
  passwordHash: string;
  name: string;
  role: UserRole;
  createdAt: string;
}

const FILE = "users.json";

async function defaultUsers(): Promise<User[]> {
  const now = new Date().toISOString();
  const mk = async (
    id: string,
    username: string,
    name: string,
    role: UserRole,
    password: string
  ): Promise<User> => ({
    id,
    username,
    name,
    role,
    passwordHash: await bcrypt.hash(password, 10),
    createdAt: now,
  });
  return Promise.all([
    mk("u-admin", "admin", "Admin", "admin", "admin123"),
    mk("u-editor", "editor", "Editor", "editor", "editor123"),
    mk("u-author", "author", "Author", "author", "author123"),
    mk("u-reviewer", "reviewer", "Reviewer", "reviewer", "reviewer123"),
  ]);
}

async function ensureSeeded(): Promise<User[]> {
  const existing = await readJson<User[] | null>(FILE, null);
  if (existing && existing.length > 0) return existing;
  const seeded = await defaultUsers();
  await writeJson(FILE, seeded);
  return seeded;
}

export async function listUsers(): Promise<User[]> {
  return ensureSeeded();
}

export async function findByUsername(username: string): Promise<User | null> {
  const users = await ensureSeeded();
  return users.find((u) => u.username === username) ?? null;
}

export async function findById(id: string): Promise<User | null> {
  const users = await ensureSeeded();
  return users.find((u) => u.id === id) ?? null;
}

export async function verifyPassword(
  user: User,
  password: string
): Promise<boolean> {
  return bcrypt.compare(password, user.passwordHash);
}
