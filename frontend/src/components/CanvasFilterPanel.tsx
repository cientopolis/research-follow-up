import React, { useState } from 'react';
import type {
  NodeTypeFilterGroup,
  PredicateFilterGroup,
} from '../utils/canvasFilters';

interface CanvasFilterPanelProps {
  nodeTypes: NodeTypeFilterGroup[];
  predicates: PredicateFilterGroup[];
  hiddenNodeTypes: string[];
  hiddenPredicates: string[];
  onToggleNodeType: (key: string) => void;
  onTogglePredicate: (uri: string) => void;
  onSetAllNodeTypesVisible: (visible: boolean) => void;
  onSetAllPredicatesVisible: (visible: boolean) => void;
  onResetAll: () => void;
  defaultCollapsed?: boolean;
}

export const CanvasFilterPanel: React.FC<CanvasFilterPanelProps> = ({
  nodeTypes,
  predicates,
  hiddenNodeTypes,
  hiddenPredicates,
  onToggleNodeType,
  onTogglePredicate,
  onSetAllNodeTypesVisible,
  onSetAllPredicatesVisible,
  onResetAll,
  defaultCollapsed = true,
}) => {
  const [isCollapsed, setIsCollapsed] = useState(defaultCollapsed);

  const activeHiddenNodesCount = nodeTypes.filter((nt) =>
    hiddenNodeTypes.includes(nt.key)
  ).length;
  const activeHiddenPredsCount = predicates.filter((p) =>
    hiddenPredicates.includes(p.uri)
  ).length;
  const totalHiddenCount = activeHiddenNodesCount + activeHiddenPredsCount;

  if (isCollapsed) {
    return (
      <div
        id="canvasFilterPanel"
        onMouseDown={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
        style={{
          position: 'absolute',
          top: '12px',
          left: '10px',
          zIndex: 60,
        }}
      >
        <button
          type="button"
          onClick={() => setIsCollapsed(false)}
          title="Abrir filtros visuales del lienzo"
          aria-label="Abrir filtros visuales del lienzo"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '5px',
            padding: '5px 9px',
            borderRadius: '8px',
            border: '1px solid var(--border-color)',
            background: 'var(--bg-surface)',
            color: 'var(--text-main)',
            fontSize: '0.72rem',
            fontWeight: 600,
            cursor: 'pointer',
            boxShadow: '0 2px 8px rgba(0,0,0,0.12)',
          }}
        >
          <span>🎛️</span>
          <span>Filtros</span>
          {totalHiddenCount > 0 && (
            <span
              style={{
                background: 'var(--accent, #c17f59)',
                color: '#fff',
                borderRadius: '999px',
                padding: '0 5px',
                fontSize: '0.65rem',
                fontWeight: 700,
              }}
            >
              {totalHiddenCount}
            </span>
          )}
        </button>
      </div>
    );
  }

  return (
    <aside
      id="canvasFilterPanel"
      aria-label="Filtros visuales del lienzo"
      onMouseDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      style={{
        position: 'absolute',
        top: '12px',
        left: '10px',
        width: '204px',
        maxHeight: 'calc(100% - 24px)',
        display: 'flex',
        flexDirection: 'column',
        background: 'var(--bg-surface)',
        color: 'var(--text-main)',
        border: '1px solid var(--border-color)',
        borderRadius: '10px',
        boxShadow: '0 4px 14px rgba(0, 0, 0, 0.12)',
        zIndex: 60,
        overflow: 'hidden',
        fontSize: '0.73rem',
      }}
    >
      {/* Compact Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '6px 8px',
          borderBottom: '1px solid var(--border-color)',
          background: 'var(--bg-mantle)',
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontWeight: 700 }}>
          <span>🎛️</span>
          <span>Filtros</span>
          {totalHiddenCount > 0 && (
            <span
              title={`${totalHiddenCount} filtro(s) ocultos`}
              style={{
                background: 'var(--accent, #c17f59)',
                color: '#fff',
                borderRadius: '999px',
                padding: '0 5px',
                fontSize: '0.63rem',
                fontWeight: 700,
              }}
            >
              -{totalHiddenCount}
            </span>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          {totalHiddenCount > 0 && (
            <button
              type="button"
              onClick={onResetAll}
              title="Mostrar todas las tarjetas y propiedades"
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--color-investigador, #1e66f5)',
                fontSize: '0.66rem',
                fontWeight: 600,
                cursor: 'pointer',
                padding: '1px 3px',
              }}
            >
              Todo
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsCollapsed(true)}
            title="Minimizar panel de filtros"
            aria-label="Minimizar panel de filtros"
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--text-muted)',
              fontSize: '0.74rem',
              cursor: 'pointer',
              padding: '0 3px',
              lineHeight: 1,
            }}
          >
            ◀
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div
        style={{
          overflowY: 'auto',
          padding: '6px 8px',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
        }}
      >
        {/* Section 1: Card Types */}
        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '4px',
            }}
          >
            <span
              style={{
                fontSize: '0.66rem',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
                color: 'var(--text-muted)',
              }}
            >
              Tarjetas ({nodeTypes.length})
            </span>
            {nodeTypes.length > 0 && (
              <div style={{ display: 'flex', gap: '4px', fontSize: '0.64rem' }}>
                <button
                  type="button"
                  onClick={() => onSetAllNodeTypesVisible(true)}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                    padding: 0,
                  }}
                >
                  Todas
                </button>
                <span style={{ color: 'var(--border-color)' }}>|</span>
                <button
                  type="button"
                  onClick={() => onSetAllNodeTypesVisible(false)}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                    padding: 0,
                  }}
                >
                  Ninguna
                </button>
              </div>
            )}
          </div>

          {nodeTypes.length === 0 ? (
            <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', padding: '2px 0' }}>
              Sin tarjetas en el lienzo
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              {nodeTypes.map((nt) => {
                const isVisible = !hiddenNodeTypes.includes(nt.key);
                return (
                  <label
                    key={nt.key}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '5px',
                      padding: '2px 4px',
                      borderRadius: '5px',
                      cursor: 'pointer',
                      opacity: isVisible ? 1 : 0.5,
                    }}
                  >
                    <span
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '5px',
                        minWidth: 0,
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={isVisible}
                        onChange={() => onToggleNodeType(nt.key)}
                        style={{ margin: 0, cursor: 'pointer' }}
                      />
                      <span style={{ fontSize: '0.72rem' }}>{nt.icon}</span>
                      <span
                        title={nt.label}
                        style={{
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {nt.label}
                      </span>
                    </span>
                    <span
                      style={{
                        fontSize: '0.65rem',
                        color: 'var(--text-muted)',
                        flexShrink: 0,
                      }}
                    >
                      {nt.count}
                    </span>
                  </label>
                );
              })}
            </div>
          )}
        </div>

        {/* Divider */}
        <div style={{ height: '1px', background: 'var(--border-color)' }} />

        {/* Section 2: Property / Relationship Types */}
        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '4px',
            }}
          >
            <span
              style={{
                fontSize: '0.66rem',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
                color: 'var(--text-muted)',
              }}
            >
              Propiedades ({predicates.length})
            </span>
            {predicates.length > 0 && (
              <div style={{ display: 'flex', gap: '4px', fontSize: '0.64rem' }}>
                <button
                  type="button"
                  onClick={() => onSetAllPredicatesVisible(true)}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                    padding: 0,
                  }}
                >
                  Todas
                </button>
                <span style={{ color: 'var(--border-color)' }}>|</span>
                <button
                  type="button"
                  onClick={() => onSetAllPredicatesVisible(false)}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                    padding: 0,
                  }}
                >
                  Ninguna
                </button>
              </div>
            )}
          </div>

          {predicates.length === 0 ? (
            <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', padding: '2px 0' }}>
              Sin propiedades en el lienzo
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              {predicates.map((pred) => {
                const isVisible = !hiddenPredicates.includes(pred.uri);
                return (
                  <label
                    key={pred.uri}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '5px',
                      padding: '2px 4px',
                      borderRadius: '5px',
                      cursor: 'pointer',
                      opacity: isVisible ? 1 : 0.5,
                    }}
                  >
                    <span
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '5px',
                        minWidth: 0,
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={isVisible}
                        onChange={() => onTogglePredicate(pred.uri)}
                        style={{ margin: 0, cursor: 'pointer' }}
                      />
                      <span
                        title={pred.uri}
                        style={{
                          fontFamily: 'monospace',
                          fontSize: '0.69rem',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {pred.label}
                      </span>
                    </span>
                    <span
                      style={{
                        fontSize: '0.65rem',
                        color: 'var(--text-muted)',
                        flexShrink: 0,
                      }}
                    >
                      {pred.count}
                    </span>
                  </label>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
