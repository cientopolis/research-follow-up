import { describe, it, expect } from 'vitest';
import {
  classifyCanvasNode,
  createDefaultColumns,
  buildInitDefaultBoardMutation,
  buildSaveCardMutation,
  buildMoveCardMutation,
  buildDeleteColumnMutation,
  parseColumnsBindings,
  parseCardsBindings,
  isDoneColumnLabel,
  isKanbanInternalResource,
  KANBAN_NS,
  TMO_NS,
  RESOURCE_NS,
} from './kanban';

describe('Kanban semantic ontology & SPARQL utilities', () => {
  it('classifies canvas node types into the right semantic Kanban predicates', () => {
    expect(classifyCanvasNode('http://vivoweb.org/ontology/core#Project').predicateUri).toBe(
      `${KANBAN_NS}forProject`
    );
    expect(classifyCanvasNode('http://vivoweb.org/ontology/core#FacultyMember').predicateUri).toBe(
      `${KANBAN_NS}involvesPerson`
    );
    expect(classifyCanvasNode('http://vivoweb.org/ontology/core#GraduateStudent').predicateUri).toBe(
      `${KANBAN_NS}involvesPerson`
    );
    expect(classifyCanvasNode('http://cso.kmi.open.ac.uk/schema/cso#Topic').predicateUri).toBe(
      `${KANBAN_NS}aboutTopic`
    );
    expect(classifyCanvasNode('http://purl.org/ontology/bibo/Thesis').predicateUri).toBe(
      `${KANBAN_NS}relatesToPublication`
    );
    expect(classifyCanvasNode('http://vivoweb.org/ontology/core#Meeting').predicateUri).toBe(
      `${KANBAN_NS}relatesToEvent`
    );
    expect(classifyCanvasNode('http://schema.org/Dataset').predicateUri).toBe(
      `${KANBAN_NS}relatesToResource`
    );
  });

  it('creates 4 default customizable columns for a user personal board', () => {
    const cols = createDefaultColumns('uid123');
    expect(cols).toHaveLength(4);
    expect(cols.map((c) => c.label)).toEqual([
      'Por hacer',
      'En progreso',
      'En revisión',
      'Hecho',
    ]);
    expect(cols[0].index).toBe(0);
    expect(cols[3].index).toBe(3);
  });

  it('builds valid INSERT DATA mutation to initialize a personal board', () => {
    const { query, columns } = buildInitDefaultBoardMutation('uid123');
    expect(columns).toHaveLength(4);
    expect(query).toContain('rdf:type kanban:Board');
    expect(query).toContain('rfu:createdBy <http://cientopolis.org/rfu/user/uid123>');
    expect(query).toContain('kanban:hasColumn');
    expect(query).toContain('"Por hacer"');
  });

  it('asserts both rfu:involvesNode and category-specific semantic predicates when saving a card', () => {
    const canvasNodes = [
      { uri: `${RESOURCE_NS}proj1`, label: 'Proyecto IA', type: 'http://vivoweb.org/ontology/core#Project' },
      { uri: `${RESOURCE_NS}pers1`, label: 'Ana Pérez', type: 'http://vivoweb.org/ontology/core#GraduateStudent' },
      { uri: `${RESOURCE_NS}topic1`, label: 'Semantic Web', type: 'http://cso.kmi.open.ac.uk/schema/cso#Topic' },
    ];
    const query = buildSaveCardMutation(
      {
        uri: `${RESOURCE_NS}task_1`,
        title: 'Escribir sección "Evaluación"',
        description: 'Revisar resultados',
        columnUri: `${RESOURCE_NS}col_1`,
        order: 0,
        priority: 'high',
        dueDate: '2026-12-10',
        status: 'pending',
        involvedNodes: canvasNodes.map((n) => n.uri),
      },
      'uid123',
      canvasNodes,
      false
    );

    expect(query).toContain('rdf:type tmo:Task');
    expect(query).toContain('rdf:type kanban:Card');
    expect(query).toContain('\\"Evaluación\\"');
    expect(query).toContain(`rfu:involvesNode <${RESOURCE_NS}proj1>`);
    expect(query).toContain(`<${KANBAN_NS}forProject> <${RESOURCE_NS}proj1>`);
    expect(query).toContain(`<${KANBAN_NS}involvesPerson> <${RESOURCE_NS}pers1>`);
    expect(query).toContain(`<${KANBAN_NS}aboutTopic> <${RESOURCE_NS}topic1>`);
    expect(query).toContain('"2026-12-10"^^<http://www.w3.org/2001/XMLSchema#date>');
  });

  it('builds move card and delete column mutations cleanly', () => {
    const moveQ = buildMoveCardMutation(
      `${RESOURCE_NS}task_1`,
      `${RESOURCE_NS}col_done`,
      2,
      'completed'
    );
    expect(moveQ).toContain(`kanban:inColumn <${RESOURCE_NS}col_done>`);
    expect(moveQ).toContain('kanban:cardOrder 2');
    expect(moveQ).toContain('rfu:taskStatus "completed"');

    const delColQ = buildDeleteColumnMutation(
      'uid123',
      `${RESOURCE_NS}col_old`,
      `${RESOURCE_NS}col_fallback`
    );
    expect(delColQ).toContain(`<${RESOURCE_NS}col_fallback>`);
    expect(delColQ).toContain(`DELETE WHERE { <${RESOURCE_NS}col_old> ?p ?o . }`);
  });

  it('parses SPARQL column and card bindings without duplicating nodes', () => {
    const cols = parseColumnsBindings([
      {
        col: { value: `${RESOURCE_NS}c2` },
        label: { value: 'En progreso' },
        colIndex: { value: '1' },
        colColor: { value: '#3b82f6' },
        wipLimit: { value: '3' },
      },
      {
        col: { value: `${RESOURCE_NS}c1` },
        label: { value: 'Por hacer' },
        colIndex: { value: '0' },
        colColor: { value: '#64748b' },
      },
    ]);
    expect(cols.map((c) => c.label)).toEqual(['Por hacer', 'En progreso']);
    expect(cols[1].wipLimit).toBe(3);

    const cards = parseCardsBindings([
      {
        task: { value: `${RESOURCE_NS}t1` },
        title: { value: 'Preparar demo' },
        col: { value: `${RESOURCE_NS}c1` },
        cardOrder: { value: '0' },
        priority: { value: 'urgent' },
        involvedNode: { value: `${RESOURCE_NS}p1` },
      },
      {
        task: { value: `${RESOURCE_NS}t1` },
        title: { value: 'Preparar demo' },
        col: { value: `${RESOURCE_NS}c1` },
        cardOrder: { value: '0' },
        priority: { value: 'urgent' },
        involvedNode: { value: `${RESOURCE_NS}p2` },
      },
    ]);
    expect(cards).toHaveLength(1);
    expect(cards[0].priority).toBe('urgent');
    expect(cards[0].involvedNodes).toEqual([`${RESOURCE_NS}p1`, `${RESOURCE_NS}p2`]);
  });

  it('detects done column labels accurately', () => {
    expect(isDoneColumnLabel('Hecho')).toBe(true);
    expect(isDoneColumnLabel('DONE')).toBe(true);
    expect(isDoneColumnLabel('En progreso')).toBe(false);
  });

  it('identifies Kanban and TMO internal resources to keep them hidden from the visual canvas', () => {
    expect(isKanbanInternalResource(`${RESOURCE_NS}kanban_board_u1`, `${KANBAN_NS}Board`)).toBe(true);
    expect(isKanbanInternalResource(`${RESOURCE_NS}kanban_col_u1_todo`, `${KANBAN_NS}Column`)).toBe(true);
    expect(isKanbanInternalResource(`${RESOURCE_NS}task_123`, `${TMO_NS}Task`)).toBe(true);
    expect(isKanbanInternalResource(`${RESOURCE_NS}task_123`, `${KANBAN_NS}Card`)).toBe(true);
    expect(isKanbanInternalResource(`${RESOURCE_NS}kanban_col_u1_todo`, 'http://www.w3.org/2002/07/owl#Thing')).toBe(true);
    expect(isKanbanInternalResource(`${RESOURCE_NS}proj_1`, 'http://vivoweb.org/ontology/core#Project')).toBe(false);
  });
});
