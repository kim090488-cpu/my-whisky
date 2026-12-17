import { createNavigation } from "next-intl/navigation";
import { routing } from "./routing";

// locale-aware wrappers — 서버/클라이언트 양쪽에서 쓰려면 이 파일을 통해 import
export const { Link, redirect, usePathname, useRouter, getPathname } =
  createNavigation(routing);
