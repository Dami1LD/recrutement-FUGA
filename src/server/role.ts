import { cookies } from "next/headers";
import { ROLES, type Role } from "@/domain/types/role";

const COOKIE = "role";

/** Rôle simulé : cookie non sécurisé, assumé (voir SPEC §8). RH par défaut. */
export async function getRole(): Promise<Role> {
  const valeur = (await cookies()).get(COOKIE)?.value;
  return ROLES.find((r) => r === valeur) ?? "RH";
}

export async function ecrireRole(role: Role): Promise<void> {
  (await cookies()).set(COOKIE, role, { path: "/", sameSite: "lax", maxAge: 60 * 60 * 24 * 30 });
}
