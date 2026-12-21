"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { transcrireAudio } from "@/app/candidats/[id]/actions";
import { Button } from "@/components/ui/button";
import {
  AUDIO_ALERTE_S,
  AUDIO_BITS_PAR_SECONDE,
  AUDIO_DUREE_MAX_S,
  AUDIO_TAILLE_MAX,
  typeAudio,
} from "@/domain/schemas/audio";
import { ErreurFormulaire } from "./Champ";
import { useSoumission } from "./use-soumission";

const FORMATS = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm"];

const chrono = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const sansAbonnement = () => () => {};
const microDisponible = () => typeof MediaRecorder !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia);

type Props = { candidatId: string; onTranscription: (texte: string) => void };

/**
 * Enregistre l'entretien (15 min max) ou importe un fichier audio, puis le transcrit. L'audio reste en mémoire
 * de la page : jamais stocké, libéré après succès ou nouvel audio. Le collage manuel reste toujours possible.
 */
export function EnregistreurAudio({ candidatId, onTranscription }: Props) {
  const micro = useSyncExternalStore(sansAbonnement, microDisponible, () => false);
  const { enCours, soumettre, echec } = useSoumission();
  const [accord, setAccord] = useState(false);
  const [duree, setDuree] = useState<number | null>(null); // null = pas d'enregistrement en cours
  const [audio, setAudio] = useState<File | null>(null);
  const [erreurAudio, setErreurAudio] = useState<string | null>(null);
  const enregistreur = useRef<MediaRecorder | null>(null);
  const importInput = useRef<HTMLInputElement>(null);
  const minuteur = useRef<ReturnType<typeof setInterval>>(undefined);

  const arreter = () => {
    if (enregistreur.current?.state === "recording") enregistreur.current.stop();
  };
  useEffect(
    () => () => {
      clearInterval(minuteur.current);
      if (enregistreur.current?.state === "recording") enregistreur.current.stop();
      enregistreur.current?.stream.getTracks().forEach((t) => t.stop());
    },
    [],
  );

  const transcrire = (fichier: File) => {
    const donnees = new FormData();
    donnees.set("audio", fichier);
    soumettre(
      () => transcrireAudio(candidatId, donnees),
      ({ texte }) => {
        setAudio(null);
        onTranscription(texte);
      },
    );
  };

  /** Enregistrement ou fichier importé : même chemin, la taille est contrôlée avant l'envoi. */
  const traiter = (fichier: File) => {
    setErreurAudio(null);
    setAudio(fichier);
    if (fichier.size > AUDIO_TAILLE_MAX) {
      setErreurAudio("Audio trop volumineux pour être transcrit : collez la transcription ou importez un fichier plus court.");
    } else {
      transcrire(fichier);
    }
  };

  const demarrer = async () => {
    setErreurAudio(null);
    setAudio(null);
    let flux: MediaStream;
    try {
      flux = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setErreurAudio("Micro inaccessible : autorisez-le dans le navigateur, importez un fichier ou collez la transcription.");
      return;
    }
    const type = FORMATS.find((f) => MediaRecorder.isTypeSupported(f));
    const rec = new MediaRecorder(flux, { audioBitsPerSecond: AUDIO_BITS_PAR_SECONDE, ...(type && { mimeType: type }) });
    const morceaux: Blob[] = [];
    rec.ondataavailable = (e) => morceaux.push(e.data);
    rec.onstop = () => {
      clearInterval(minuteur.current);
      flux.getTracks().forEach((t) => t.stop());
      setDuree(null);
      traiter(new File(morceaux, "entretien", { type: rec.mimeType }));
    };
    const debut = Date.now();
    minuteur.current = setInterval(() => {
      const s = Math.floor((Date.now() - debut) / 1000);
      setDuree(s);
      if (s >= AUDIO_DUREE_MAX_S) arreter();
    }, 250);
    enregistreur.current = rec;
    setDuree(0);
    rec.start();
  };

  const telecharger = (fichier: File) => {
    const lien = document.createElement("a");
    lien.href = URL.createObjectURL(fichier);
    lien.download = fichier.name.includes(".") ? fichier.name : `entretien.${typeAudio(fichier.type)?.split("/")[1] ?? "webm"}`;
    lien.click();
    URL.revokeObjectURL(lien.href);
  };

  const enregistre = duree !== null;
  const inactif = !accord || enCours;
  return (
    <div className="space-y-2 rounded-lg bg-muted/50 p-2">
      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          className="mt-0.5 size-4"
          checked={accord}
          disabled={enregistre || enCours}
          onChange={(e) => setAccord(e.target.checked)}
        />
        Le candidat est informé de l&apos;enregistrement et d&apos;accord
      </label>

      {enregistre ? (
        <div className="space-y-1">
          <Button type="button" variant="destructive" className="h-11 w-full" onClick={arreter}>
            ■ Arrêter · <span role="timer">{chrono(duree)}</span> / {chrono(AUDIO_DUREE_MAX_S)}
          </Button>
          {duree >= AUDIO_ALERTE_S && (
            <p role="alert" className="text-xs text-amber-800">
              L&apos;enregistrement s&apos;arrête dans {chrono(AUDIO_DUREE_MAX_S - duree)}.
            </p>
          )}
        </div>
      ) : (
        <div className="flex gap-2">
          <Button type="button" variant="outline" className="h-11 flex-1" disabled={!micro || inactif} onClick={demarrer}>
            {enCours ? "Transcription…" : "🎤 Enregistrer"}
          </Button>
          <Button type="button" variant="outline" className="h-11 flex-1" disabled={inactif} onClick={() => importInput.current?.click()}>
            📁 Importer un fichier
          </Button>
          <input
            ref={importInput}
            type="file"
            accept="audio/*,.m4a,.mp3,.wav,.webm,.ogg"
            className="hidden"
            onChange={(e) => {
              const fichier = e.target.files?.[0];
              e.target.value = ""; // permet de réimporter le même fichier
              if (fichier) traiter(fichier);
            }}
          />
        </div>
      )}

      {!micro && (
        <p className="text-xs text-muted-foreground">
          Enregistrement indisponible sur ce navigateur : importez un fichier ou collez la transcription.
        </p>
      )}
      {erreurAudio && (
        <p role="alert" className="text-sm text-destructive">
          {erreurAudio}
        </p>
      )}
      <ErreurFormulaire echec={echec} />
      {audio && !enCours && (
        <div className="flex gap-2">
          {audio.size <= AUDIO_TAILLE_MAX && (
            <Button type="button" variant="outline" size="sm" onClick={() => transcrire(audio)}>
              Réessayer
            </Button>
          )}
          <Button type="button" variant="outline" size="sm" onClick={() => telecharger(audio)}>
            Télécharger l&apos;audio
          </Button>
        </div>
      )}
    </div>
  );
}
