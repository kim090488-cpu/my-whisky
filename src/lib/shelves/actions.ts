"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { ShelfTheme } from "@/types/database";
import { SHELF_THEME_LIST } from "./theme";

function parseTheme(raw: FormDataEntryValue | null): ShelfTheme {
  const t = String(raw ?? "wood");
  return (SHELF_THEME_LIST as string[]).includes(t) ? (t as ShelfTheme) : "wood";
}

export async function createShelf(fd: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const name = String(fd.get("name") ?? "").trim().slice(0, 40);
  if (name.length === 0) return;
  const theme = parseTheme(fd.get("theme"));
  const isPublic = fd.get("is_public") !== null;

  const { data, error } = await supabase
    .from("collection_shelves")
    .insert({ user_id: user.id, name, theme, is_public: isPublic })
    .select("id")
    .single();
  if (error || !data) return;

  revalidatePath("/me/collection/shelf");
  redirect(`/me/collection/shelf/${data.id}`);
}

export async function updateShelf(fd: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const id = String(fd.get("id") ?? "");
  const name = String(fd.get("name") ?? "").trim().slice(0, 40);
  const theme = parseTheme(fd.get("theme"));
  const isPublic = fd.get("is_public") !== null;
  if (!id || name.length === 0) return;

  await supabase
    .from("collection_shelves")
    .update({ name, theme, is_public: isPublic })
    .eq("id", id)
    .eq("user_id", user.id);

  revalidatePath("/me/collection/shelf");
  revalidatePath(`/me/collection/shelf/${id}`);
}

export async function toggleShelfPublic(fd: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const id = String(fd.get("id") ?? "");
  const nextPublic = fd.get("next") === "public";
  if (!id) return;

  await supabase
    .from("collection_shelves")
    .update({ is_public: nextPublic })
    .eq("id", id)
    .eq("user_id", user.id);

  revalidatePath("/me/collection/shelf");
  revalidatePath(`/me/collection/shelf/${id}`);
  revalidatePath("/community/shelves");
}

export async function deleteShelf(fd: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const id = String(fd.get("id") ?? "");
  if (!id) return;

  // 선반 안의 아이템들은 shelf_id가 null로 돌아감 (on delete set null) → "기본 선반"으로
  await supabase
    .from("collection_shelves")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  revalidatePath("/me/collection/shelf");
  redirect("/me/collection/shelf");
}
