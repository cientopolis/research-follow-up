import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { CanvasFilterPanel } from './CanvasFilterPanel';
import {
  extractCanvasFilterGroups,
  filterVisibleCanvasItems,
  loadUserCanvasFilters,
  saveUserCanvasFilters,
} from '../utils/canvasFilters';

describe('Canvas visual filter utilities & CanvasFilterPanel', () => {
  const sampleNodes = [
    { uri: 'http://ex/p1', label: 'Proyecto A', type: 'http://vivoweb.org/ontology/core#Project' },
    { uri: 'http://ex/i1', label: 'Dr. García', type: 'http://vivoweb.org/ontology/core#FacultyMember' },
    { uri: 'http://ex/t1', label: 'Ana Tesista', type: 'http://vivoweb.org/ontology/core#GraduateStudent' },
  ];

  const sampleConnections = [
    { id: 'c1', from: 'http://ex/i1', to: 'http://ex/t1', predicate: 'http://vivoweb.org/ontology/core#advisor' },
    { id: 'c2', from: 'http://ex/t1', to: 'http://ex/p1', predicate: 'http://vivoweb.org/ontology/core#contributorTo' },
  ];

  it('extracts card types and predicate groups and filters visible nodes/edges without mutating data', () => {
    const groups = extractCanvasFilterGroups(sampleNodes, sampleConnections);
    expect(groups.nodeTypes.map((g) => g.key)).toContain('Project');
    expect(groups.nodeTypes.map((g) => g.key)).toContain('FacultyMember');
    expect(groups.predicates.map((p) => p.label)).toEqual(['vivo:advisor', 'vivo:contributorTo']);

    // Hide Project cards -> removes Project node and c2 edge touching it
    const res1 = filterVisibleCanvasItems(sampleNodes, sampleConnections, ['Project'], []);
    expect(res1.visibleNodes.map((n) => n.uri)).toEqual(['http://ex/i1', 'http://ex/t1']);
    expect(res1.visibleConnections.map((c) => c.id)).toEqual(['c1']);

    // Hide vivo:advisor predicate -> keeps all nodes, hides only c1 edge
    const res2 = filterVisibleCanvasItems(
      sampleNodes,
      sampleConnections,
      [],
      ['http://vivoweb.org/ontology/core#advisor']
    );
    expect(res2.visibleNodes).toHaveLength(3);
    expect(res2.visibleConnections.map((c) => c.id)).toEqual(['c2']);
  });

  it('persists filter preferences per user in localStorage', () => {
    saveUserCanvasFilters('user-A', {
      hiddenNodeTypes: ['Topic'],
      hiddenPredicates: ['http://purl.org/dc/terms/subject'],
    });
    expect(loadUserCanvasFilters('user-A')).toEqual({
      hiddenNodeTypes: ['Topic'],
      hiddenPredicates: ['http://purl.org/dc/terms/subject'],
    });
    expect(loadUserCanvasFilters('user-B')).toEqual({
      hiddenNodeTypes: [],
      hiddenPredicates: [],
    });
  });

  it('renders checkboxes for card types and predicates, allows toggling and collapsing', () => {
    const groups = extractCanvasFilterGroups(sampleNodes, sampleConnections);
    const onToggleNodeType = vi.fn();
    const onTogglePredicate = vi.fn();

    render(
      <CanvasFilterPanel
        nodeTypes={groups.nodeTypes}
        predicates={groups.predicates}
        hiddenNodeTypes={[]}
        hiddenPredicates={[]}
        onToggleNodeType={onToggleNodeType}
        onTogglePredicate={onTogglePredicate}
        onSetAllNodeTypesVisible={vi.fn()}
        onSetAllPredicatesVisible={vi.fn()}
        onResetAll={vi.fn()}
        defaultCollapsed={false}
      />
    );

    expect(screen.getByText('Proyecto')).toBeInTheDocument();
    expect(screen.getByText('vivo:advisor')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Proyecto'));
    expect(onToggleNodeType).toHaveBeenCalledWith('Project');

    fireEvent.click(screen.getByText('vivo:advisor'));
    expect(onTogglePredicate).toHaveBeenCalledWith('http://vivoweb.org/ontology/core#advisor');

    // Collapse to tiny pill button and expand back
    fireEvent.click(screen.getByLabelText('Minimizar panel de filtros'));
    expect(screen.queryByText('vivo:advisor')).not.toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Abrir filtros visuales del lienzo'));
    expect(screen.getByText('vivo:advisor')).toBeInTheDocument();
  });
});
