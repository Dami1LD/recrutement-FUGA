import { setRole } from "@/app/candidats/actions";
import { ROLES, type Role } from "@/domain/types/role";
import { ROLE_LABEL } from "./labels";

/** Sélecteur de rôle sans JavaScript : un formulaire, un bouton par rôle. */
export function RoleSwitcher({ role }: { role: Role }) {
  return (
    <form action={setRole} className="flex rounded-lg bg-muted p-0.5" aria-label="Rôle">
      {ROLES.map((r) => (
        <button
          key={r}
          name="role"
          value={r}
          aria-pressed={r === role}
          className={`min-h-9 rounded-md px-3 text-sm font-medium ${
            r === role ? "bg-background shadow-sm" : "text-muted-foreground"
          }`}
        >
          {ROLE_LABEL[r]}
        </button>
      ))}
    </form>
  );
}
