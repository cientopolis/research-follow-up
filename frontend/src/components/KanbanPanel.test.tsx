import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { KanbanPanel } from './KanbanPanel';
import { RESOURCE_NS } from '../utils/kanban';

describe('KanbanPanel Component', () => {
  const sampleCanvasNodes = [
    {
      uri: `${RESOURCE_NS}project_alpha`,
      label: 'Proyecto Alpha',
      type: 'http://vivoweb.org/ontology/core#Project',
    },
    {
      uri: `${RESOURCE_NS}student_ana`,
      label: 'Ana García',
      type: 'http://vivoweb.org/ontology/core#GraduateStudent',
    },
    {
      uri: `${RESOURCE_NS}topic_sw`,
      label: 'Semantic Web',
      type: 'http://cso.kmi.open.ac.uk/schema/cso#Topic',
    },
  ];

  let fetchWithAuthMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchWithAuthMock = vi.fn().mockImplementation(async (_url: string, options?: RequestInit) => {
      const body = JSON.parse(String(options?.body || '{}'));
      const q: string = body.query || '';

      if (q.includes('SELECT DISTINCT ?col')) {
        return {
          ok: true,
          json: async () => ({
            results: {
              bindings: [
                {
                  col: { value: `${RESOURCE_NS}col_todo` },
                  label: { value: 'Por hacer' },
                  colIndex: { value: '0' },
                  colColor: { value: '#64748b' },
                },
                {
                  col: { value: `${RESOURCE_NS}col_doing` },
                  label: { value: 'En progreso' },
                  colIndex: { value: '1' },
                  colColor: { value: '#3b82f6' },
                },
              ],
            },
          }),
        };
      }

      if (q.includes('SELECT DISTINCT ?task')) {
        return {
          ok: true,
          json: async () => ({
            results: {
              bindings: [
                {
                  task: { value: `${RESOURCE_NS}task_existing` },
                  title: { value: 'Revisar estado del arte' },
                  description: { value: 'Comparar ontologías TMO y VIVO' },
                  col: { value: `${RESOURCE_NS}col_todo` },
                  cardOrder: { value: '0' },
                  priority: { value: 'high' },
                  status: { value: 'pending' },
                  involvedNode: { value: `${RESOURCE_NS}project_alpha` },
                },
              ],
            },
          }),
        };
      }

      return {
        ok: true,
        json: async () => ({ success: true }),
      };
    });
  });

  it('renders personal columns, existing cards with linked canvas nodes, and moves a card between columns', async () => {
    render(
      <KanbanPanel
        userUid="user-1"
        fetchWithAuth={fetchWithAuthMock}
        canvasNodes={sampleCanvasNodes}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Por hacer')).toBeInTheDocument();
      expect(screen.getByText('En progreso')).toBeInTheDocument();
      expect(screen.getByText('Revisar estado del arte')).toBeInTheDocument();
    });

    // Linked node chip is displayed on the card
    expect(screen.getAllByText('Proyecto Alpha').length).toBeGreaterThan(0);

    // Move card from "Por hacer" to "En progreso"
    const moveRightBtn = screen.getByTitle('Mover a En progreso');
    fireEvent.click(moveRightBtn);

    await waitFor(() => {
      const updateCalls = fetchWithAuthMock.mock.calls.filter(([, opts]) =>
        String(opts?.body || '').includes(`kanban:inColumn <${RESOURCE_NS}col_doing>`)
      );
      expect(updateCalls.length).toBe(1);
    });
  });

  it('allows creating a custom column and a new card linked to multiple canvas nodes', async () => {
    render(
      <KanbanPanel
        userUid="user-1"
        fetchWithAuth={fetchWithAuthMock}
        canvasNodes={sampleCanvasNodes}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Por hacer')).toBeInTheDocument();
    });

    // Create a custom column
    fireEvent.click(screen.getByText('+ Nueva Columna'));
    const colInput = screen.getByPlaceholderText(/En revisión de director/i);
    fireEvent.change(colInput, { target: { value: 'Bloqueado' } });
    fireEvent.click(screen.getByText('Crear Columna'));

    await waitFor(() => {
      expect(screen.getByText('Bloqueado')).toBeInTheDocument();
    });

    // Create a new card associated with a Person and a Topic
    fireEvent.click(screen.getByText('+ Nueva Tarjeta'));
    const titleInput = screen.getByPlaceholderText(/Revisar capítulo 3/i);
    fireEvent.change(titleInput, { target: { value: 'Coordinar experimentos con Ana' } });

    fireEvent.click(screen.getByText('Ana García'));
    fireEvent.click(screen.getByText('Semantic Web'));
    fireEvent.click(screen.getByText('Crear Tarjeta'));

    await waitFor(() => {
      expect(screen.getByText('Coordinar experimentos con Ana')).toBeInTheDocument();
    });

    const insertCall = fetchWithAuthMock.mock.calls.find(([, opts]) =>
      String(opts?.body || '').includes('Coordinar experimentos con Ana')
    );
    expect(insertCall).toBeDefined();
    const sentQuery = JSON.parse(String(insertCall![1].body)).query;
    expect(sentQuery).toContain('kanban#involvesPerson');
    expect(sentQuery).toContain('kanban#aboutTopic');
  });
});
