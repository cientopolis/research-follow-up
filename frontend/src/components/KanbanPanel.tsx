import React, { useState, useEffect, useCallback, useMemo } from 'react';
import type {
  KanbanCanvasNode,
  KanbanColumn,
  KanbanTaskCard,
  KanbanPriority,
  NodeCategoryKey,
} from '../utils/kanban';
import {
  COLUMN_COLOR_PRESETS,
  PRIORITY_META,
  RESOURCE_NS,
  classifyCanvasNode,
  isDoneColumnLabel,
  buildFetchColumnsQuery,
  buildFetchCardsQuery,
  buildInitDefaultBoardMutation,
  buildCreateColumnMutation,
  buildUpdateColumnMutation,
  buildReorderColumnsMutation,
  buildDeleteColumnMutation,
  buildSaveCardMutation,
  buildMoveCardMutation,
  buildDeleteCardMutation,
  parseColumnsBindings,
  parseCardsBindings,
} from '../utils/kanban';

interface KanbanPanelProps {
  userUid: string;
  fetchWithAuth: (url: string, options?: RequestInit) => Promise<Response>;
  canvasNodes: KanbanCanvasNode[];
}

const CATEGORY_FILTER_OPTIONS: { key: 'all' | NodeCategoryKey; label: string }[] = [
  { key: 'all', label: 'Todas las categorías' },
  { key: 'project', label: '🚀 Proyectos' },
  { key: 'person', label: '👤 Personas' },
  { key: 'topic', label: '🏷️ Temáticas CSO' },
  { key: 'publication', label: '📄 Papers y Tesis' },
  { key: 'event', label: '📅 Reuniones y Eventos' },
  { key: 'resource', label: '📎 Recursos' },
];

export const KanbanPanel: React.FC<KanbanPanelProps> = ({
  userUid,
  fetchWithAuth,
  canvasNodes,
}) => {
  const [columns, setColumns] = useState<KanbanColumn[]>([]);
  const [cards, setCards] = useState<KanbanTaskCard[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | NodeCategoryKey>('all');
  const [nodeFilterUri, setNodeFilterUri] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | KanbanPriority>('all');

  // Drag & Drop state
  const [draggingCardUri, setDraggingCardUri] = useState<string | null>(null);
  const [dragOverColumnUri, setDragOverColumnUri] = useState<string | null>(null);

  // Column Modal state
  const [showColumnModal, setShowColumnModal] = useState(false);
  const [editingColumn, setEditingColumn] = useState<KanbanColumn | null>(null);
  const [columnForm, setColumnForm] = useState({
    label: '',
    color: COLUMN_COLOR_PRESETS[1],
    wipLimit: '',
  });

  // Card Modal state
  const [showCardModal, setShowCardModal] = useState(false);
  const [editingCard, setEditingCard] = useState<KanbanTaskCard | null>(null);
  const [cardForm, setCardForm] = useState({
    title: '',
    description: '',
    columnUri: '',
    priority: 'medium' as KanbanPriority,
    dueDate: '',
    involvedNodes: [] as string[],
  });
  const [nodePickerSearch, setNodePickerSearch] = useState('');
  const [nodePickerCategory, setNodePickerCategory] = useState<'all' | NodeCategoryKey>('all');

  const runSparql = useCallback(
    async (query: string) => {
      const resp = await fetchWithAuth('/api/sparql', {
        method: 'POST',
        body: JSON.stringify({ query }),
      });
      if (!resp.ok) {
        const errText = await resp.text().catch(() => '');
        throw new Error(`Error SPARQL (${resp.status}): ${errText}`);
      }
      return resp.json();
    },
    [fetchWithAuth]
  );

  const loadBoard = useCallback(async () => {
    if (!userUid) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const colData = await runSparql(buildFetchColumnsQuery(userUid));
      let parsedCols = parseColumnsBindings(colData?.results?.bindings || []);

      if (parsedCols.length === 0) {
        const init = buildInitDefaultBoardMutation(userUid);
        await runSparql(init.query);
        parsedCols = init.columns;
      }

      const cardsData = await runSparql(buildFetchCardsQuery(userUid));
      const parsedCards = parseCardsBindings(cardsData?.results?.bindings || []);

      setColumns(parsedCols);
      setCards(parsedCards);
    } catch (err: any) {
      console.error('[KanbanPanel] Error cargando tablero:', err);
      setErrorMsg(err?.message || 'No se pudo cargar el tablero Kanban.');
    } finally {
      setLoading(false);
    }
  }, [userUid, runSparql]);

  useEffect(() => {
    loadBoard();
  }, [loadBoard]);

  const nodeByUri = useMemo(() => {
    const map = new Map<string, KanbanCanvasNode>();
    for (const n of canvasNodes) {
      map.set(n.uri, n);
    }
    return map;
  }, [canvasNodes]);

  // Filtered cards
  const filteredCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return cards.filter((card) => {
      if (priorityFilter !== 'all' && card.priority !== priorityFilter) {
        return false;
      }
      if (nodeFilterUri !== 'all' && !card.involvedNodes.includes(nodeFilterUri)) {
        return false;
      }
      if (categoryFilter !== 'all') {
        const hasCat = card.involvedNodes.some((uri) => {
          const n = nodeByUri.get(uri);
          return n && classifyCanvasNode(n.type).key === categoryFilter;
        });
        if (!hasCat) return false;
      }
      if (q) {
        const inTitle = card.title.toLowerCase().includes(q);
        const inDesc = card.description.toLowerCase().includes(q);
        const inNodes = card.involvedNodes.some((uri) => {
          const label = nodeByUri.get(uri)?.label || uri;
          return label.toLowerCase().includes(q);
        });
        if (!inTitle && !inDesc && !inNodes) return false;
      }
      return true;
    });
  }, [cards, searchQuery, priorityFilter, nodeFilterUri, categoryFilter, nodeByUri]);

  // =========================================================================
  // COLUMN ACTIONS
  // =========================================================================
  const openNewColumnModal = () => {
    setEditingColumn(null);
    setColumnForm({
      label: '',
      color: COLUMN_COLOR_PRESETS[columns.length % COLUMN_COLOR_PRESETS.length],
      wipLimit: '',
    });
    setShowColumnModal(true);
  };

  const openEditColumnModal = (col: KanbanColumn) => {
    setEditingColumn(col);
    setColumnForm({
      label: col.label,
      color: col.color,
      wipLimit: col.wipLimit ? String(col.wipLimit) : '',
    });
    setShowColumnModal(true);
  };

  const handleSaveColumn = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedLabel = columnForm.label.trim();
    if (!trimmedLabel) return;
    const wipVal = columnForm.wipLimit.trim()
      ? parseInt(columnForm.wipLimit.trim(), 10)
      : undefined;

    try {
      setErrorMsg(null);
      if (editingColumn) {
        const updated: KanbanColumn = {
          ...editingColumn,
          label: trimmedLabel,
          color: columnForm.color,
          wipLimit: wipVal && wipVal > 0 ? wipVal : undefined,
        };
        await runSparql(buildUpdateColumnMutation(updated));
        setColumns((prev) => prev.map((c) => (c.uri === updated.uri ? updated : c)));
      } else {
        const newCol: KanbanColumn = {
          uri: `${RESOURCE_NS}kanban_col_${userUid}_${Date.now()}`,
          label: trimmedLabel,
          index: columns.length,
          color: columnForm.color,
          wipLimit: wipVal && wipVal > 0 ? wipVal : undefined,
        };
        await runSparql(buildCreateColumnMutation(userUid, newCol));
        setColumns((prev) => [...prev, newCol]);
      }
      setShowColumnModal(false);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Error al guardar columna.');
    }
  };

  const handleMoveColumn = async (colIndex: number, direction: -1 | 1) => {
    const targetIdx = colIndex + direction;
    if (targetIdx < 0 || targetIdx >= columns.length) return;
    const reordered = [...columns];
    const [moved] = reordered.splice(colIndex, 1);
    reordered.splice(targetIdx, 0, moved);
    const normalized = reordered.map((c, idx) => ({ ...c, index: idx }));
    setColumns(normalized);
    try {
      await runSparql(buildReorderColumnsMutation(normalized));
    } catch (err: any) {
      setErrorMsg(err?.message || 'Error al reordenar columnas.');
      loadBoard();
    }
  };

  const handleDeleteColumn = async (col: KanbanColumn) => {
    if (columns.length <= 1) {
      setErrorMsg('El tablero debe tener al menos una columna.');
      return;
    }
    const cardsInCol = cards.filter((c) => c.columnUri === col.uri);
    const fallbackCol = columns.find((c) => c.uri !== col.uri)!;
    const confirmText =
      cardsInCol.length > 0
        ? `¿Eliminar la columna "${col.label}"? Sus ${cardsInCol.length} tarjeta(s) se moverán automáticamente a "${fallbackCol.label}".`
        : `¿Eliminar la columna "${col.label}"?`;
    if (!window.confirm(confirmText)) return;

    try {
      setErrorMsg(null);
      await runSparql(buildDeleteColumnMutation(userUid, col.uri, fallbackCol.uri));
      const remaining = columns
        .filter((c) => c.uri !== col.uri)
        .map((c, idx) => ({ ...c, index: idx }));
      setColumns(remaining);
      setCards((prev) =>
        prev.map((card) =>
          card.columnUri === col.uri ? { ...card, columnUri: fallbackCol.uri } : card
        )
      );
      await runSparql(buildReorderColumnsMutation(remaining));
    } catch (err: any) {
      setErrorMsg(err?.message || 'Error al eliminar columna.');
    }
  };

  // =========================================================================
  // CARD ACTIONS
  // =========================================================================
  const openNewCardModal = (defaultColumnUri?: string) => {
    setEditingCard(null);
    setCardForm({
      title: '',
      description: '',
      columnUri: defaultColumnUri || columns[0]?.uri || '',
      priority: 'medium',
      dueDate: '',
      involvedNodes: [],
    });
    setNodePickerSearch('');
    setNodePickerCategory('all');
    setShowCardModal(true);
  };

  const openEditCardModal = (card: KanbanTaskCard) => {
    setEditingCard(card);
    setCardForm({
      title: card.title,
      description: card.description,
      columnUri: card.columnUri,
      priority: card.priority,
      dueDate: card.dueDate || '',
      involvedNodes: [...card.involvedNodes],
    });
    setNodePickerSearch('');
    setNodePickerCategory('all');
    setShowCardModal(true);
  };

  const toggleNodeInCardForm = (nodeUri: string) => {
    setCardForm((prev) => {
      const exists = prev.involvedNodes.includes(nodeUri);
      return {
        ...prev,
        involvedNodes: exists
          ? prev.involvedNodes.filter((u) => u !== nodeUri)
          : [...prev.involvedNodes, nodeUri],
      };
    });
  };

  const handleSaveCard = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = cardForm.title.trim();
    if (!trimmedTitle || !cardForm.columnUri) return;

    const targetCol = columns.find((c) => c.uri === cardForm.columnUri);
    const derivedStatus: 'pending' | 'completed' =
      targetCol && isDoneColumnLabel(targetCol.label) ? 'completed' : 'pending';

    const colCardsCount = cards.filter((c) => c.columnUri === cardForm.columnUri).length;
    const cardPayload: KanbanTaskCard = editingCard
      ? {
          ...editingCard,
          title: trimmedTitle,
          description: cardForm.description.trim(),
          columnUri: cardForm.columnUri,
          priority: cardForm.priority,
          dueDate: cardForm.dueDate || undefined,
          status: derivedStatus,
          involvedNodes: cardForm.involvedNodes,
        }
      : {
          uri: `${RESOURCE_NS}task_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
          title: trimmedTitle,
          description: cardForm.description.trim(),
          columnUri: cardForm.columnUri,
          order: colCardsCount,
          priority: cardForm.priority,
          dueDate: cardForm.dueDate || undefined,
          status: derivedStatus,
          involvedNodes: cardForm.involvedNodes,
        };

    try {
      setErrorMsg(null);
      await runSparql(buildSaveCardMutation(cardPayload, userUid, canvasNodes, !!editingCard));
      if (editingCard) {
        setCards((prev) => prev.map((c) => (c.uri === cardPayload.uri ? cardPayload : c)));
      } else {
        setCards((prev) => [...prev, cardPayload]);
      }
      setShowCardModal(false);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Error al guardar tarjeta.');
    }
  };

  const handleMoveCardToColumn = async (card: KanbanTaskCard, targetColumnUri: string) => {
    if (card.columnUri === targetColumnUri) return;
    const targetCol = columns.find((c) => c.uri === targetColumnUri);
    if (!targetCol) return;

    const newOrder = cards.filter((c) => c.columnUri === targetColumnUri).length;
    const newStatus: 'pending' | 'completed' = isDoneColumnLabel(targetCol.label)
      ? 'completed'
      : 'pending';

    // Optimistic update
    setCards((prev) =>
      prev.map((c) =>
        c.uri === card.uri
          ? { ...c, columnUri: targetColumnUri, order: newOrder, status: newStatus }
          : c
      )
    );

    try {
      await runSparql(buildMoveCardMutation(card.uri, targetColumnUri, newOrder, newStatus));
    } catch (err: any) {
      setErrorMsg(err?.message || 'Error al mover tarjeta.');
      loadBoard();
    }
  };

  const handleDeleteCard = async (card: KanbanTaskCard) => {
    if (!window.confirm(`¿Eliminar la tarjeta "${card.title}"?`)) return;
    try {
      setErrorMsg(null);
      await runSparql(buildDeleteCardMutation(card.uri));
      setCards((prev) => prev.filter((c) => c.uri !== card.uri));
    } catch (err: any) {
      setErrorMsg(err?.message || 'Error al eliminar tarjeta.');
    }
  };

  // Drag & Drop handlers
  const handleDragStart = (e: React.DragEvent, cardUri: string) => {
    setDraggingCardUri(cardUri);
    e.dataTransfer.setData('text/plain', cardUri);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOverColumn = (e: React.DragEvent, colUri: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverColumnUri !== colUri) {
      setDragOverColumnUri(colUri);
    }
  };

  const handleDropOnColumn = (e: React.DragEvent, targetColUri: string) => {
    e.preventDefault();
    const cardUri = draggingCardUri || e.dataTransfer.getData('text/plain');
    setDraggingCardUri(null);
    setDragOverColumnUri(null);
    if (!cardUri) return;
    const card = cards.find((c) => c.uri === cardUri);
    if (card) {
      handleMoveCardToColumn(card, targetColUri);
    }
  };

  // Picker filtered nodes
  const pickerNodes = useMemo(() => {
    const q = nodePickerSearch.trim().toLowerCase();
    return canvasNodes.filter((n) => {
      const meta = classifyCanvasNode(n.type);
      if (nodePickerCategory !== 'all' && meta.key !== nodePickerCategory) return false;
      if (q && !n.label.toLowerCase().includes(q) && !meta.shortLabel.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [canvasNodes, nodePickerSearch, nodePickerCategory]);

  const todayIso = new Date().toISOString().split('T')[0];

  return (
    <div
      id="kanbanPanel"
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: '100%',
        background: 'var(--bg-mantle)',
        color: 'var(--text-main)',
        overflow: 'hidden',
      }}
    >
      {/* Top Toolbar */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          padding: '14px 24px',
          background: 'var(--bg-surface)',
          borderBottom: '1px solid var(--border-color)',
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700 }}>
                📋 Tablero Kanban Personal
              </h2>
              <span
                title="Modelado con NEPOMUK TMO (tmo:Task) + DireAtento Kanban Ontology (kanban:Board, kanban:Column)"
                style={{
                  fontSize: '0.7rem',
                  fontWeight: 600,
                  padding: '2px 8px',
                  borderRadius: '999px',
                  background: 'rgba(30, 102, 245, 0.12)',
                  color: 'var(--color-investigador, #1e66f5)',
                }}
              >
                TMO + Kanban OWL
              </span>
            </div>
            <p style={{ margin: '2px 0 0 0', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {cards.length} tarea{cards.length === 1 ? '' : 's'} en {columns.length} columna
              {columns.length === 1 ? '' : 's'} • Arrastrá tarjetas entre columnas o usá ◀ ▶
            </p>
          </div>
        </div>

        {/* Filters & Actions */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar tarea o nodo..."
            aria-label="Buscar tarea o nodo"
            style={{
              padding: '6px 10px',
              borderRadius: '8px',
              border: '1px solid var(--border-color)',
              background: 'var(--bg-mantle)',
              color: 'var(--text-main)',
              fontSize: '0.8rem',
              minWidth: '170px',
            }}
          />

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | NodeCategoryKey)}
            aria-label="Filtrar por categoría de nodo"
            style={{
              padding: '6px 10px',
              borderRadius: '8px',
              border: '1px solid var(--border-color)',
              background: 'var(--bg-mantle)',
              color: 'var(--text-main)',
              fontSize: '0.8rem',
            }}
          >
            {CATEGORY_FILTER_OPTIONS.map((opt) => (
              <option key={opt.key} value={opt.key}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            value={nodeFilterUri}
            onChange={(e) => setNodeFilterUri(e.target.value)}
            aria-label="Filtrar por nodo específico"
            style={{
              padding: '6px 10px',
              borderRadius: '8px',
              border: '1px solid var(--border-color)',
              background: 'var(--bg-mantle)',
              color: 'var(--text-main)',
              fontSize: '0.8rem',
              maxWidth: '190px',
            }}
          >
            <option value="all">Todos los nodos del lienzo</option>
            {canvasNodes.map((n) => {
              const meta = classifyCanvasNode(n.type);
              return (
                <option key={n.uri} value={n.uri}>
                  {meta.icon} {n.label}
                </option>
              );
            })}
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as 'all' | KanbanPriority)}
            aria-label="Filtrar por prioridad"
            style={{
              padding: '6px 10px',
              borderRadius: '8px',
              border: '1px solid var(--border-color)',
              background: 'var(--bg-mantle)',
              color: 'var(--text-main)',
              fontSize: '0.8rem',
            }}
          >
            <option value="all">Prioridad: Todas</option>
            <option value="urgent">Urgente</option>
            <option value="high">Alta</option>
            <option value="medium">Media</option>
            <option value="low">Baja</option>
          </select>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={openNewColumnModal}
            style={{ fontSize: '0.8rem', padding: '6px 12px' }}
          >
            + Nueva Columna
          </button>

          <button
            type="button"
            className="btn btn-primary"
            onClick={() => openNewCardModal()}
            style={{ fontSize: '0.8rem', padding: '6px 12px' }}
          >
            + Nueva Tarjeta
          </button>
        </div>
      </div>

      {/* Error banner */}
      {errorMsg && (
        <div
          role="alert"
          style={{
            margin: '12px 24px 0',
            padding: '10px 14px',
            borderRadius: '8px',
            background: 'rgba(239, 68, 68, 0.12)',
            border: '1px solid rgba(239, 68, 68, 0.35)',
            color: '#dc2626',
            fontSize: '0.82rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', fontWeight: 700 }}
          >
            ✕
          </button>
        </div>
      )}

      {/* Board Columns Container */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          gap: '16px',
          padding: '20px 24px',
          overflowX: 'auto',
          overflowY: 'hidden',
          alignItems: 'stretch',
        }}
      >
        {loading && columns.length === 0 ? (
          <div style={{ margin: 'auto', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            Cargando tablero Kanban semántico...
          </div>
        ) : (
          columns.map((col, colIndex) => {
            const colCards = filteredCards.filter((c) => c.columnUri === col.uri);
            const isOverWip = Boolean(col.wipLimit && colCards.length > col.wipLimit);
            const isDropTarget = dragOverColumnUri === col.uri;

            return (
              <div
                key={col.uri}
                data-testid={`kanban-column-${col.index}`}
                onDragOver={(e) => handleDragOverColumn(e, col.uri)}
                onDragLeave={() => {
                  if (dragOverColumnUri === col.uri) setDragOverColumnUri(null);
                }}
                onDrop={(e) => handleDropOnColumn(e, col.uri)}
                style={{
                  width: '320px',
                  minWidth: '300px',
                  maxWidth: '340px',
                  display: 'flex',
                  flexDirection: 'column',
                  background: 'var(--bg-surface)',
                  borderRadius: '12px',
                  border: isDropTarget
                    ? `2px dashed ${col.color}`
                    : isOverWip
                      ? '2px solid #ef4444'
                      : '1px solid var(--border-color)',
                  boxShadow: isDropTarget
                    ? `0 0 0 3px ${col.color}26`
                    : '0 2px 8px rgba(0, 0, 0, 0.04)',
                  transition: 'border-color 0.15s, box-shadow 0.15s',
                  overflow: 'hidden',
                  flexShrink: 0,
                }}
              >
                {/* Column Header */}
                <div
                  style={{
                    padding: '12px 14px',
                    borderTop: `4px solid ${col.color}`,
                    borderBottom: '1px solid var(--border-color)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                    <span
                      style={{
                        width: '10px',
                        height: '10px',
                        borderRadius: '50%',
                        background: col.color,
                        flexShrink: 0,
                      }}
                    />
                    <h3
                      style={{
                        margin: 0,
                        fontSize: '0.92rem',
                        fontWeight: 700,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                      title={col.label}
                    >
                      {col.label}
                    </h3>
                    <span
                      style={{
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        padding: '1px 7px',
                        borderRadius: '999px',
                        background: isOverWip ? 'rgba(239, 68, 68, 0.16)' : 'var(--bg-mantle)',
                        color: isOverWip ? '#dc2626' : 'var(--text-muted)',
                      }}
                      title={col.wipLimit ? `Límite WIP: ${col.wipLimit}` : 'Cantidad de tareas'}
                    >
                      {colCards.length}
                      {col.wipLimit ? `/${col.wipLimit}` : ''}
                    </span>
                  </div>

                  {/* Column Controls */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '2px' }}>
                    <button
                      type="button"
                      disabled={colIndex === 0}
                      onClick={() => handleMoveColumn(colIndex, -1)}
                      title="Mover columna a la izquierda"
                      style={{
                        background: 'none',
                        border: 'none',
                        cursor: colIndex === 0 ? 'not-allowed' : 'pointer',
                        opacity: colIndex === 0 ? 0.35 : 0.75,
                        padding: '3px 5px',
                        fontSize: '0.72rem',
                        color: 'var(--text-main)',
                      }}
                    >
                      ◀
                    </button>
                    <button
                      type="button"
                      disabled={colIndex === columns.length - 1}
                      onClick={() => handleMoveColumn(colIndex, 1)}
                      title="Mover columna a la derecha"
                      style={{
                        background: 'none',
                        border: 'none',
                        cursor: colIndex === columns.length - 1 ? 'not-allowed' : 'pointer',
                        opacity: colIndex === columns.length - 1 ? 0.35 : 0.75,
                        padding: '3px 5px',
                        fontSize: '0.72rem',
                        color: 'var(--text-main)',
                      }}
                    >
                      ▶
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditColumnModal(col)}
                      title="Editar columna"
                      style={{
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        padding: '3px 5px',
                        fontSize: '0.78rem',
                      }}
                    >
                      ✏️
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteColumn(col)}
                      title="Eliminar columna"
                      style={{
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        padding: '3px 5px',
                        fontSize: '0.78rem',
                      }}
                    >
                      🗑️
                    </button>
                  </div>
                </div>

                {/* Cards List */}
                <div
                  style={{
                    flex: 1,
                    overflowY: 'auto',
                    padding: '10px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                  }}
                >
                  {colCards.length === 0 ? (
                    <div
                      style={{
                        padding: '22px 12px',
                        textAlign: 'center',
                        fontSize: '0.78rem',
                        color: 'var(--text-muted)',
                        border: '1px dashed var(--border-color)',
                        borderRadius: '8px',
                      }}
                    >
                      Sin tarjetas aquí. Arrastrá una o creá una nueva.
                    </div>
                  ) : (
                    colCards.map((card) => {
                      const prio = PRIORITY_META[card.priority];
                      const isOverdue =
                        Boolean(card.dueDate) &&
                        card.dueDate! < todayIso &&
                        card.status !== 'completed';
                      const prevCol = colIndex > 0 ? columns[colIndex - 1] : null;
                      const nextCol = colIndex < columns.length - 1 ? columns[colIndex + 1] : null;

                      return (
                        <div
                          key={card.uri}
                          draggable
                          onDragStart={(e) => handleDragStart(e, card.uri)}
                          onDragEnd={() => {
                            setDraggingCardUri(null);
                            setDragOverColumnUri(null);
                          }}
                          style={{
                            background: 'var(--bg-mantle)',
                            border: '1px solid var(--border-color)',
                            borderRadius: '10px',
                            padding: '11px 12px',
                            cursor: 'grab',
                            opacity: draggingCardUri === card.uri ? 0.5 : 1,
                            boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '8px',
                          }}
                        >
                          {/* Top row: Priority + Due Date + Edit/Delete */}
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: '6px',
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                              <span
                                style={{
                                  fontSize: '0.68rem',
                                  fontWeight: 700,
                                  padding: '2px 7px',
                                  borderRadius: '6px',
                                  color: prio.color,
                                  background: prio.bg,
                                }}
                              >
                                {prio.label}
                              </span>
                              {card.dueDate && (
                                <span
                                  style={{
                                    fontSize: '0.68rem',
                                    fontWeight: 600,
                                    padding: '2px 6px',
                                    borderRadius: '6px',
                                    color: isOverdue ? '#dc2626' : 'var(--text-muted)',
                                    background: isOverdue
                                      ? 'rgba(239, 68, 68, 0.14)'
                                      : 'var(--bg-surface)',
                                  }}
                                >
                                  🗓️ {card.dueDate}
                                </span>
                              )}
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '2px' }}>
                              <button
                                type="button"
                                onClick={() => openEditCardModal(card)}
                                title="Editar tarjeta"
                                style={{
                                  background: 'none',
                                  border: 'none',
                                  cursor: 'pointer',
                                  fontSize: '0.76rem',
                                  padding: '2px 4px',
                                }}
                              >
                                ✏️
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteCard(card)}
                                title="Eliminar tarjeta"
                                style={{
                                  background: 'none',
                                  border: 'none',
                                  cursor: 'pointer',
                                  fontSize: '0.76rem',
                                  padding: '2px 4px',
                                }}
                              >
                                🗑️
                              </button>
                            </div>
                          </div>

                          {/* Title & Description */}
                          <div>
                            <div
                              style={{
                                fontSize: '0.88rem',
                                fontWeight: 700,
                                lineHeight: 1.3,
                                textDecoration:
                                  card.status === 'completed' ? 'line-through' : 'none',
                                opacity: card.status === 'completed' ? 0.75 : 1,
                              }}
                            >
                              {card.title}
                            </div>
                            {card.description && (
                              <p
                                style={{
                                  margin: '4px 0 0',
                                  fontSize: '0.76rem',
                                  color: 'var(--text-muted)',
                                  lineHeight: 1.35,
                                  display: '-webkit-box',
                                  WebkitLineClamp: 3,
                                  WebkitBoxOrient: 'vertical',
                                  overflow: 'hidden',
                                }}
                              >
                                {card.description}
                              </p>
                            )}
                          </div>

                          {/* Semantic Linked Canvas Node Chips */}
                          {card.involvedNodes.length > 0 && (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                              {card.involvedNodes.map((nUri) => {
                                const node = nodeByUri.get(nUri);
                                const meta = classifyCanvasNode(node?.type || '');
                                const label = node?.label || nUri.split('/').pop() || nUri;
                                return (
                                  <span
                                    key={nUri}
                                    title={`${meta.predicateLabel} (${meta.predicateCompact}) • ${meta.shortLabel}`}
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '4px',
                                      fontSize: '0.7rem',
                                      fontWeight: 600,
                                      padding: '2px 7px',
                                      borderRadius: '999px',
                                      color: meta.color,
                                      background: meta.bg,
                                      maxWidth: '100%',
                                    }}
                                  >
                                    <span>{meta.icon}</span>
                                    <span
                                      style={{
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        whiteSpace: 'nowrap',
                                        maxWidth: '175px',
                                      }}
                                    >
                                      {label}
                                    </span>
                                  </span>
                                );
                              })}
                            </div>
                          )}

                          {/* Quick Move Controls */}
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              paddingTop: '6px',
                              borderTop: '1px solid var(--border-color)',
                              gap: '6px',
                            }}
                          >
                            <button
                              type="button"
                              disabled={!prevCol}
                              onClick={() => prevCol && handleMoveCardToColumn(card, prevCol.uri)}
                              style={{
                                flex: 1,
                                fontSize: '0.7rem',
                                padding: '3px 6px',
                                borderRadius: '6px',
                                border: '1px solid var(--border-color)',
                                background: 'var(--bg-surface)',
                                color: 'var(--text-main)',
                                cursor: prevCol ? 'pointer' : 'not-allowed',
                                opacity: prevCol ? 0.9 : 0.35,
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                              }}
                              title={prevCol ? `Mover a ${prevCol.label}` : ''}
                            >
                              ◀ {prevCol ? prevCol.label : ''}
                            </button>
                            <button
                              type="button"
                              disabled={!nextCol}
                              onClick={() => nextCol && handleMoveCardToColumn(card, nextCol.uri)}
                              style={{
                                flex: 1,
                                fontSize: '0.7rem',
                                padding: '3px 6px',
                                borderRadius: '6px',
                                border: '1px solid var(--border-color)',
                                background: 'var(--bg-surface)',
                                color: 'var(--text-main)',
                                cursor: nextCol ? 'pointer' : 'not-allowed',
                                opacity: nextCol ? 0.9 : 0.35,
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                              }}
                              title={nextCol ? `Mover a ${nextCol.label}` : ''}
                            >
                              {nextCol ? nextCol.label : ''} ▶
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Add Card to Column Footer */}
                <div
                  style={{
                    padding: '8px 10px',
                    borderTop: '1px solid var(--border-color)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => openNewCardModal(col.uri)}
                    style={{
                      width: '100%',
                      padding: '6px 10px',
                      borderRadius: '8px',
                      border: '1px dashed var(--border-color)',
                      background: 'transparent',
                      color: 'var(--text-muted)',
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    + Agregar tarjeta en {col.label}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* =====================================================================
          MODAL: CREATE / EDIT COLUMN
         ===================================================================== */}
      {showColumnModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.55)',
            backdropFilter: 'blur(4px)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
          onClick={() => setShowColumnModal(false)}
        >
          <form
            onSubmit={handleSaveColumn}
            onClick={(e) => e.stopPropagation()}
            style={{
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-color)',
              borderRadius: '14px',
              padding: '20px 24px',
              width: '100%',
              maxWidth: '420px',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
              boxShadow: '0 20px 45px rgba(0,0,0,0.25)',
            }}
          >
            <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>
              {editingColumn ? 'Editar Columna Kanban' : 'Nueva Columna Kanban'}
            </h3>

            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>
                Nombre de la columna *
              </label>
              <input
                type="text"
                required
                value={columnForm.label}
                onChange={(e) => setColumnForm((p) => ({ ...p, label: e.target.value }))}
                placeholder="Ej: En revisión de director, Bloqueado..."
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                  background: 'var(--bg-mantle)',
                  color: 'var(--text-main)',
                  boxSizing: 'border-box',
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '6px' }}>
                Color distintivo
              </label>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {COLUMN_COLOR_PRESETS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setColumnForm((p) => ({ ...p, color: hex }))}
                    aria-label={`Color ${hex}`}
                    style={{
                      width: '26px',
                      height: '26px',
                      borderRadius: '50%',
                      background: hex,
                      border: columnForm.color === hex ? '3px solid var(--text-main)' : '2px solid transparent',
                      cursor: 'pointer',
                    }}
                  />
                ))}
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>
                Límite WIP (opcional)
              </label>
              <input
                type="number"
                min={1}
                max={99}
                value={columnForm.wipLimit}
                onChange={(e) => setColumnForm((p) => ({ ...p, wipLimit: e.target.value }))}
                placeholder="Sin límite"
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                  background: 'var(--bg-mantle)',
                  color: 'var(--text-main)',
                  boxSizing: 'border-box',
                }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowColumnModal(false)}
              >
                Cancelar
              </button>
              <button type="submit" className="btn btn-primary">
                {editingColumn ? 'Guardar Cambios' : 'Crear Columna'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* =====================================================================
          MODAL: CREATE / EDIT TASK CARD
         ===================================================================== */}
      {showCardModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.55)',
            backdropFilter: 'blur(4px)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
          onClick={() => setShowCardModal(false)}
        >
          <form
            onSubmit={handleSaveCard}
            onClick={(e) => e.stopPropagation()}
            style={{
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-color)',
              borderRadius: '14px',
              padding: '20px 24px',
              width: '100%',
              maxWidth: '580px',
              maxHeight: '90vh',
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
              boxShadow: '0 20px 45px rgba(0,0,0,0.25)',
            }}
          >
            <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>
              {editingCard ? 'Editar Tarjeta Kanban' : 'Nueva Tarjeta de Tarea (tmo:Task)'}
            </h3>

            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>
                Título de la tarea *
              </label>
              <input
                type="text"
                required
                value={cardForm.title}
                onChange={(e) => setCardForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="Ej: Revisar capítulo 3 de la tesis con Juan"
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                  background: 'var(--bg-mantle)',
                  color: 'var(--text-main)',
                  boxSizing: 'border-box',
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>
                Descripción
              </label>
              <textarea
                rows={3}
                value={cardForm.description}
                onChange={(e) => setCardForm((p) => ({ ...p, description: e.target.value }))}
                placeholder="Notas, criterios de avance, referencias..."
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                  background: 'var(--bg-mantle)',
                  color: 'var(--text-main)',
                  boxSizing: 'border-box',
                  resize: 'vertical',
                }}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '4px' }}>
                  Columna
                </label>
                <select
                  value={cardForm.columnUri}
                  onChange={(e) => setCardForm((p) => ({ ...p, columnUri: e.target.value }))}
                  style={{
                    width: '100%',
                    padding: '7px 8px',
                    borderRadius: '8px',
                    border: '1px solid var(--border-color)',
                    background: 'var(--bg-mantle)',
                    color: 'var(--text-main)',
                  }}
                >
                  {columns.map((c) => (
                    <option key={c.uri} value={c.uri}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '4px' }}>
                  Prioridad
                </label>
                <select
                  value={cardForm.priority}
                  onChange={(e) =>
                    setCardForm((p) => ({ ...p, priority: e.target.value as KanbanPriority }))
                  }
                  style={{
                    width: '100%',
                    padding: '7px 8px',
                    borderRadius: '8px',
                    border: '1px solid var(--border-color)',
                    background: 'var(--bg-mantle)',
                    color: 'var(--text-main)',
                  }}
                >
                  <option value="low">Baja</option>
                  <option value="medium">Media</option>
                  <option value="high">Alta</option>
                  <option value="urgent">Urgente</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '4px' }}>
                  Fecha límite
                </label>
                <input
                  type="date"
                  value={cardForm.dueDate}
                  onChange={(e) => setCardForm((p) => ({ ...p, dueDate: e.target.value }))}
                  style={{
                    width: '100%',
                    padding: '6px 8px',
                    borderRadius: '8px',
                    border: '1px solid var(--border-color)',
                    background: 'var(--bg-mantle)',
                    color: 'var(--text-main)',
                    boxSizing: 'border-box',
                  }}
                />
              </div>
            </div>

            {/* Semantic Canvas Nodes Association Picker */}
            <div
              style={{
                border: '1px solid var(--border-color)',
                borderRadius: '10px',
                padding: '12px',
                background: 'var(--bg-mantle)',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                  🔗 Asociar Nodos del Lienzo ({cardForm.involvedNodes.length} seleccionados)
                </label>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                  Relación semántica automática por categoría
                </span>
              </div>

              {/* Selected chips */}
              {cardForm.involvedNodes.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                  {cardForm.involvedNodes.map((nUri) => {
                    const node = nodeByUri.get(nUri);
                    const meta = classifyCanvasNode(node?.type || '');
                    return (
                      <span
                        key={nUri}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          fontSize: '0.72rem',
                          fontWeight: 600,
                          padding: '3px 8px',
                          borderRadius: '999px',
                          color: meta.color,
                          background: meta.bg,
                        }}
                      >
                        {meta.icon} {node?.label || nUri.split('/').pop()}
                        <span style={{ opacity: 0.7, fontSize: '0.66rem' }}>
                          ({meta.predicateCompact})
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleNodeInCardForm(nUri)}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: 'inherit',
                            cursor: 'pointer',
                            fontWeight: 700,
                            padding: 0,
                          }}
                        >
                          ✕
                        </button>
                      </span>
                    );
                  })}
                </div>
              )}

              {/* Search & Category filter inside picker */}
              <div style={{ display: 'flex', gap: '6px' }}>
                <input
                  type="text"
                  value={nodePickerSearch}
                  onChange={(e) => setNodePickerSearch(e.target.value)}
                  placeholder="Filtrar nodos del lienzo..."
                  style={{
                    flex: 1,
                    padding: '6px 8px',
                    borderRadius: '7px',
                    border: '1px solid var(--border-color)',
                    background: 'var(--bg-surface)',
                    color: 'var(--text-main)',
                    fontSize: '0.78rem',
                  }}
                />
                <select
                  value={nodePickerCategory}
                  onChange={(e) =>
                    setNodePickerCategory(e.target.value as 'all' | NodeCategoryKey)
                  }
                  style={{
                    padding: '6px 8px',
                    borderRadius: '7px',
                    border: '1px solid var(--border-color)',
                    background: 'var(--bg-surface)',
                    color: 'var(--text-main)',
                    fontSize: '0.78rem',
                  }}
                >
                  {CATEGORY_FILTER_OPTIONS.map((opt) => (
                    <option key={opt.key} value={opt.key}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Scrollable node checklist */}
              <div
                style={{
                  maxHeight: '150px',
                  overflowY: 'auto',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '4px',
                }}
              >
                {pickerNodes.length === 0 ? (
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', padding: '8px' }}>
                    No hay nodos en el lienzo que coincidan con el filtro.
                  </div>
                ) : (
                  pickerNodes.map((n) => {
                    const meta = classifyCanvasNode(n.type);
                    const checked = cardForm.involvedNodes.includes(n.uri);
                    return (
                      <label
                        key={n.uri}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '5px 8px',
                          borderRadius: '7px',
                          background: checked ? meta.bg : 'var(--bg-surface)',
                          cursor: 'pointer',
                          fontSize: '0.78rem',
                        }}
                      >
                        <span style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleNodeInCardForm(n.uri)}
                          />
                          <span>{meta.icon}</span>
                          <span style={{ fontWeight: checked ? 700 : 500 }}>{n.label}</span>
                        </span>
                        <span
                          style={{
                            fontSize: '0.68rem',
                            color: meta.color,
                            fontWeight: 600,
                          }}
                        >
                          {meta.shortLabel} → {meta.predicateCompact}
                        </span>
                      </label>
                    );
                  })
                )}
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowCardModal(false)}
              >
                Cancelar
              </button>
              <button type="submit" className="btn btn-primary">
                {editingCard ? 'Guardar Tarjeta' : 'Crear Tarjeta'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
