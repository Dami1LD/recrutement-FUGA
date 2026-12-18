import { z } from "zod";
import { texte } from "./candidat";

export const refusSchema = z.object({ motif: texte(500) });
