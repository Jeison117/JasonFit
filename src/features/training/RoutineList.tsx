import { useState } from 'react';
import { Clock, Dumbbell, ExternalLink, Pencil, Play, Plus, Trash2 } from 'lucide-react';
import { Button, EmptyState } from '../../components/ui';
import { getSafeHttpUrl } from '../../lib/url';
import type { Routine } from '../../types/database';

export interface RoutineListProps {
  routines: Routine[];
  onCreate: () => void;
  onEdit: (routine: Routine) => void;
  onDelete: (id: string) => Promise<void>;
  onLogRoutine: (routine: Routine) => void;
  onStartGuided: (routine: Routine) => void;
}

export function RoutineList({
  routines,
  onCreate,
  onEdit,
  onDelete,
  onLogRoutine,
  onStartGuided,
}: RoutineListProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await onDelete(id);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  if (routines.length === 0) {
    return (
      <EmptyState
        icon={<Dumbbell className="w-6 h-6" strokeWidth={1.75} />}
        title="Sin rutinas todavía"
        description="Crea tu primera rutina con sus ejercicios, series y tiempos de descanso."
        action={
          <Button
            variant="accent"
            size="md"
            leftIcon={<Plus className="w-4 h-4" strokeWidth={1.75} />}
            onClick={onCreate}
          >
            Nueva rutina
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm text-stone font-mono tabular-nums">
          {routines.length} {routines.length === 1 ? 'rutina' : 'rutinas'}
        </p>
        <Button
          variant="primary"
          size="sm"
          leftIcon={<Plus className="w-4 h-4" strokeWidth={1.75} />}
          onClick={onCreate}
        >
          Nueva rutina
        </Button>
      </div>

      <div className="rounded-card bg-surface border border-hairline divide-y divide-hairline overflow-hidden">
        {routines.map((routine) => {
          const isConfirming = confirmDeleteId === routine.id;
          const safeVideoUrl = getSafeHttpUrl(routine.video_url);
          const exerciseCount = routine.exercises.length;
          const totalSets = routine.exercises.reduce(
            (sum, ex) => sum + Math.max(1, ex.sets || 1),
            0
          );
          const previewText =
            exerciseCount > 0
              ? routine.exercises
                  .slice(0, 3)
                  .map((ex, idx) => `${idx + 1}. ${ex.name}`)
                  .join(' · ') +
                (exerciseCount > 3 ? ` · +${exerciseCount - 3} más` : '')
              : '';
          return (
            <div key={routine.id} className="p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h3 className="text-base font-semibold text-ink truncate">
                    {routine.name}
                  </h3>

                  <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-stone">
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                      <Clock className="w-3.5 h-3.5" strokeWidth={1.75} />
                      {routine.estimated_minutes} min
                    </span>
                    {exerciseCount > 0 && (
                      <span className="font-mono tabular-nums text-xs text-stone">
                        {exerciseCount}{' '}
                        {exerciseCount === 1 ? 'ejercicio' : 'ejercicios'} ·{' '}
                        {totalSets} {totalSets === 1 ? 'serie' : 'series'}
                      </span>
                    )}
                    {safeVideoUrl && (
                      <a
                        href={safeVideoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-terracotta hover:underline font-medium"
                      >
                        <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} />
                        Ver en YouTube
                      </a>
                    )}
                  </div>

                  {previewText && (
                    <p className="mt-1.5 text-xs text-stone/90 truncate">
                      {previewText}
                    </p>
                  )}
                </div>
              </div>

              {isConfirming ? (
                <div className="flex items-center justify-end gap-2 pt-1">
                  <span className="text-xs text-stone mr-auto">¿Eliminar rutina?</span>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setConfirmDeleteId(null)}
                    disabled={deletingId === routine.id}
                  >
                    Cancelar
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    loading={deletingId === routine.id}
                    onClick={() => handleDelete(routine.id)}
                  >
                    Eliminar
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-2 pt-1">
                  {exerciseCount > 0 ? (
                    <>
                      <Button
                        variant="accent"
                        size="sm"
                        leftIcon={<Play className="w-3.5 h-3.5" strokeWidth={1.75} />}
                        onClick={() => onStartGuided(routine)}
                      >
                        Iniciar
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => onLogRoutine(routine)}
                      >
                        Registrar
                      </Button>
                    </>
                  ) : (
                    <Button
                      variant="secondary"
                      size="sm"
                      leftIcon={<Play className="w-3.5 h-3.5" strokeWidth={1.75} />}
                      onClick={() => onLogRoutine(routine)}
                    >
                      Registrar
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    leftIcon={<Pencil className="w-3.5 h-3.5" strokeWidth={1.75} />}
                    onClick={() => onEdit(routine)}
                  >
                    Editar
                  </Button>
                  <button
                    type="button"
                    aria-label={`Eliminar ${routine.name}`}
                    onClick={() => setConfirmDeleteId(routine.id)}
                    className="ml-auto min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl text-stone hover:text-danger hover:bg-subtle transition-colors"
                  >
                    <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
