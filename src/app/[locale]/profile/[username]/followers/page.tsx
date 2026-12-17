import { FollowListPage } from "../_follow-list";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

export const dynamic = "force-dynamic";

type Params = Promise<{ username: string; locale: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { username, locale } = await params;
  const t = await getTranslations({ locale, namespace: "profile.followList" });
  return { title: t("metaTitleFollowers", { username }) };
}

export default async function Page({ params }: { params: Params }) {
  const { username } = await params;
  return <FollowListPage username={username} direction="followers" />;
}
