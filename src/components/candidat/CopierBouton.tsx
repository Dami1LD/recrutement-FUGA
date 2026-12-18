"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

export function CopierBouton({ texte }: { texte: string }) {
  const [copie, setCopie] = useState(false);
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={async () => {
        await navigator.clipboard.writeText(texte);
        setCopie(true);
        setTimeout(() => setCopie(false), 2000);
      }}
    >
      {copie ? "Copié ✓" : "Copier"}
    </Button>
  );
}
