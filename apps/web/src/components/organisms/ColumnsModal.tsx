import { useState, type FormEvent } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { PROJECT_COLOR_PRESETS, type BoardColumn } from '@aloja/shared';
import { Button } from '@/components/atoms/Button';
import { Input } from '@/components/atoms/Input';
import { Modal } from '@/components/atoms/Modal';

interface ColumnsModalProps {
  open: boolean;
  onClose: () => void;
  columns: BoardColumn[];
  storyCountByColumn: Map<string, number>;
  onCreateColumn: (input: {
    name: string;
    color: string;
    position: number;
    is_done: boolean;
  }) => Promise<void>;
  onUpdateColumn: (input: {
    id: string;
    name?: string;
    color?: string;
    position?: number;
    is_done?: boolean;
  }) => Promise<void>;
  onDeleteColumn: (id: string) => Promise<void>;
}

export function ColumnsModal({
  open,
  onClose,
  columns,
  storyCountByColumn,
  onCreateColumn,
  onUpdateColumn,
  onDeleteColumn,
}: ColumnsModalProps) {
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState(PROJECT_COLOR_PRESETS[2]);
  const [newIsDone, setNewIsDone] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setError(null);
    try {
      const maxPos =
        columns.length > 0 ? Math.max(...columns.map((c) => c.position)) : 0;
      await onCreateColumn({
        name: newName.trim(),
        color: newColor,
        position: maxPos + 1000,
        is_done: newIsDone,
      });
      setNewName('');
      setNewIsDone(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo agregar la columna.');
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const swapIdx = index + direction;
    if (swapIdx < 0 || swapIdx >= columns.length) return;
    const a = columns[index];
    const b = columns[swapIdx];
    setError(null);
    try {
      await Promise.all([
        onUpdateColumn({ id: a.id, position: b.position }),
        onUpdateColumn({ id: b.id, position: a.position }),
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo mover la columna.');
    }
  };

  const handleDelete = async (col: BoardColumn) => {
    const count = storyCountByColumn.get(col.id) ?? 0;
    if (count > 0) {
      setError(
        `La columna "${col.name}" tiene ${count} HU(s). Muévelas a otra columna antes de eliminarla.`,
      );
      return;
    }
    setError(null);
    try {
      await onDeleteColumn(col.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo eliminar.');
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Columnas del tablero"
      subtitle="Personaliza estados, orden y slug para la Web y la CLI."
      maxWidthClass="w-[min(92vw,560px)]"
    >
      <div className="space-y-5">
        <div className="space-y-2">
          {columns.map((col, idx) => {
            const count = storyCountByColumn.get(col.id) ?? 0;
            const isEditing = editingId === col.id;
            return (
              <div
                key={col.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-[#26262e] bg-[#121216] px-3 py-2"
              >
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <input
                    type="color"
                    aria-label={`Color de ${col.name}`}
                    value={col.color}
                    onChange={(e) =>
                      void onUpdateColumn({ id: col.id, color: e.target.value })
                    }
                    className="h-5 w-5 shrink-0 cursor-pointer rounded border-none bg-transparent"
                  />

                  {isEditing ? (
                    <Input
                      aria-label={`Renombrar columna ${col.name}`}
                      value={editingName}
                      onChange={(e) => setEditingName(e.target.value)}
                      onBlur={async () => {
                        if (editingName.trim() && editingName.trim() !== col.name) {
                          await onUpdateColumn({ id: col.id, name: editingName.trim() });
                        }
                        setEditingId(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          (e.target as HTMLInputElement).blur();
                        }
                      }}
                      autoFocus
                      className="h-7 py-1 text-xs"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(col.id);
                        setEditingName(col.name);
                      }}
                      className="min-w-0 truncate text-left text-xs font-semibold text-[#f4f4f5] hover:text-[#a3e635]"
                      title="Clic para renombrar"
                    >
                      {col.name}
                    </button>
                  )}

                  <span className="rounded bg-[#1e1e24] px-1.5 py-0.5 font-mono text-[10px] text-[#71717a]">
                    {col.slug}
                  </span>
                  <span className="text-[11px] text-[#71717a]">({count})</span>
                </div>

                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={idx === 0}
                    onClick={() => void handleMove(idx, -1)}
                    aria-label="Mover arriba"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={idx === columns.length - 1}
                    onClick={() => void handleMove(idx, 1)}
                    aria-label="Mover abajo"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => void handleDelete(col)}
                    aria-label={`Eliminar ${col.name}`}
                    className="hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>

        <form
          onSubmit={handleAdd}
          className="space-y-3 rounded-xl border border-[#26262e] bg-[#121216] p-3.5"
        >
          <p className="text-xs font-semibold text-[#e4e4e7]">Agregar columna</p>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              aria-label="Nombre de nueva columna"
              placeholder="Ej. QA, Bloqueado, Backlog"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="flex-1"
            />
            <input
              type="color"
              aria-label="Color de nueva columna"
              value={newColor}
              onChange={(e) => setNewColor(e.target.value)}
              className="h-9 w-9 cursor-pointer rounded-lg border border-[#2a2a32] bg-[#141418] p-1"
            />
            <Button type="submit" variant="primary" size="md">
              <Plus className="h-4 w-4" />
              Agregar
            </Button>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#a1a1aa]">
            <input
              type="checkbox"
              checked={newIsDone}
              onChange={(e) => setNewIsDone(e.target.checked)}
              className="accent-[#a3e635]"
            />
            Contar como columna de estado finalizado
          </label>
        </form>

        {error ? (
          <p
            role="alert"
            className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300"
          >
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}
