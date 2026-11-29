import { useState } from 'react';
import { Clock, Dumbbell, Pencil, Play, Plus, Trash2 } from 'lucide-react';
import { Button, EmptyState } from '../../components/ui';
import type { Routine } from '../../types/database';

export interface RoutineListProps {
  routines: Routine[];
  onCreate: () => void;
  onEdit: (routine: Routine) => void;
  onDelete: (id: string) => Promise<void>;
  onLogRoutine: (routine: Routine) => void;
}

export function RoutineList({
  routines,
  onCreate,
  onEdit,
  onDelete,
  onLogRoutine,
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
        description="Crea tu primera rutina con ejercicios, series, repeticiones y descansos."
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
          return (
            <div key={routine.id} className="p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base font-semibold text-ink truncate">
                      {routine.name}
                    </h3>
                    {routine.category && (
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-subtle text-stone">
                        {routine.category}
                      </span>
                    )}
                  </div>

                  {routine.description && (
                    <p className="mt-1 text-xs text-stone line-clamp-2">
                      {routine.description}
                    </p>
                  )}

                  <div className="mt-1.5 flex items-center gap-3 text-xs text-stone font-mono tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" strokeWidth={1.75} />
                      {routine.estimated_minutes} min
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Dumbbell className="w-3.5 h-3.5" strokeWidth={1.75} />
                      {routine.exercises.length} ej.
                    </span>
                  </div>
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
                  <Button
                    variant="secondary"
                    size="sm"
                    leftIcon={<Play className="w-3.5 h-3.5" strokeWidth={1.75} />}
                    onClick={() => onLogRoutine(routine)}
                  >
                    Registrar
                  </Button>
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
