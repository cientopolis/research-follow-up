export interface FilterableCanvasNode {
  uri: string;
  label: string;
  type: string;
  thesisType?: string;
}

export interface FilterableCanvasConnection {
  id: string;
  from: string;
  to: string;
  predicate: string;
}

export interface NodeTypeFilterGroup {
  key: string;
  label: string;
  icon: string;
  count: number;
}

export interface PredicateFilterGroup {
  uri: string;
  label: string;
  count: number;
}

export interface CanvasVisualFilterState {
  hiddenNodeTypes: string[];
  hiddenPredicates: string[];
}

export function getNodeFilterKey(type: string = '', thesisType?: string): string {
  if (type.includes('FacultyMember')) return 'FacultyMember';
  if (type.includes('GraduateStudent')) return 'GraduateStudent';
  if (type.includes('UndergraduateStudent')) return 'UndergraduateStudent';
  if (type.includes('Project')) return 'Project';
  if (type.includes('DocumentDraft')) return 'DocumentDraft';
  if (type.includes('AcademicArticle') || type.includes('Article') || type.includes('Publication')) {
    return 'Article';
  }
  if (type.includes('Thesis')) {
    return thesisType === 'Magister' ? 'ThesisMagister' : 'ThesisPhD';
  }
  if (type.includes('Conference')) return 'Conference';
  if (type.includes('Journal')) return 'Journal';
  if (type.includes('Topic')) return 'Topic';
  if (type.includes('Meeting')) return 'Meeting';
  if (type.includes('Mindmap')) return 'Mindmap';
  if (type.includes('Folder')) return 'Folder';
  if (type.includes('Dataset')) return 'Dataset';
  if (type.includes('MediaObject')) return 'MediaObject';
  if (type.includes('ImageObject')) return 'ImageObject';
  if (type.includes('Role')) return 'Role';
  return type.split('#').pop()?.split('/').pop() || 'Other';
}

const NODE_FILTER_LABELS: Record<string, { label: string; icon: string }> = {
  FacultyMember: { label: 'Investigador', icon: '👨‍🏫' },
  GraduateStudent: { label: 'Tesista Posgrado', icon: '🎓' },
  UndergraduateStudent: { label: 'Tesista Grado', icon: '🎓' },
  Project: { label: 'Proyecto', icon: '🚀' },
  DocumentDraft: { label: 'Paper a escribir', icon: '✍️' },
  Article: { label: 'Paper', icon: '📄' },
  ThesisPhD: { label: 'Tesis Doctoral', icon: '📕' },
  ThesisMagister: { label: 'Tesis Magister', icon: '📘' },
  Conference: { label: 'Conferencia', icon: '🏛️' },
  Journal: { label: 'Revista', icon: '📚' },
  Topic: { label: 'Tópico CSO', icon: '🏷️' },
  Meeting: { label: 'Reunión', icon: '📅' },
  Mindmap: { label: 'Mapa Mental', icon: '🧠' },
  Folder: { label: 'Carpeta', icon: '📁' },
  Dataset: { label: 'Dataset', icon: '🗄️' },
  MediaObject: { label: 'Archivo', icon: '📎' },
  ImageObject: { label: 'Diagrama', icon: '🖼️' },
  Role: { label: 'Rol', icon: '🪪' },
};

export function getNodeFilterMeta(key: string): { label: string; icon: string } {
  return NODE_FILTER_LABELS[key] || { label: key, icon: '📍' };
}

export function formatPredicateCompact(predicateUri: string): string {
  if (!predicateUri) return 'relación';
  const prefixes: [string, string][] = [
    ['http://vivoweb.org/ontology/core#', 'vivo:'],
    ['http://purl.org/dc/terms/', 'dct:'],
    ['https://dblp.org/rdf/schema#', 'dblp:'],
    ['http://xmlns.com/foaf/0.1/', 'foaf:'],
    ['http://schema.org/', 'schema:'],
    ['http://purl.obolibrary.org/obo/', 'obo:'],
    ['http://cientopolis.org/rfu/', 'rfu:'],
    ['http://cientopolis.lifia.info.unlp.edu.ar/rfu/resource/', 'ex:'],
  ];
  for (const [ns, prefix] of prefixes) {
    if (predicateUri.startsWith(ns)) {
      return `${prefix}${predicateUri.slice(ns.length)}`;
    }
  }
  const hashIdx = predicateUri.lastIndexOf('#');
  if (hashIdx >= 0 && hashIdx < predicateUri.length - 1) {
    return predicateUri.slice(hashIdx + 1);
  }
  const slashIdx = predicateUri.lastIndexOf('/');
  if (slashIdx >= 0 && slashIdx < predicateUri.length - 1) {
    return predicateUri.slice(slashIdx + 1);
  }
  return predicateUri;
}

export function extractCanvasFilterGroups(
  nodes: FilterableCanvasNode[],
  connections: FilterableCanvasConnection[]
): {
  nodeTypes: NodeTypeFilterGroup[];
  predicates: PredicateFilterGroup[];
} {
  const nodeCounts = new Map<string, number>();
  for (const n of nodes) {
    const key = getNodeFilterKey(n.type, n.thesisType);
    nodeCounts.set(key, (nodeCounts.get(key) || 0) + 1);
  }

  const nodeTypes: NodeTypeFilterGroup[] = Array.from(nodeCounts.entries())
    .map(([key, count]) => {
      const meta = getNodeFilterMeta(key);
      return { key, label: meta.label, icon: meta.icon, count };
    })
    .sort((a, b) => a.label.localeCompare(b.label, 'es'));

  const predCounts = new Map<string, number>();
  for (const c of connections) {
    predCounts.set(c.predicate, (predCounts.get(c.predicate) || 0) + 1);
  }

  const predicates: PredicateFilterGroup[] = Array.from(predCounts.entries())
    .map(([uri, count]) => ({
      uri,
      label: formatPredicateCompact(uri),
      count,
    }))
    .sort((a, b) => a.label.localeCompare(b.label, 'es'));

  return { nodeTypes, predicates };
}

export function filterVisibleCanvasItems<
  TNode extends FilterableCanvasNode,
  TConn extends FilterableCanvasConnection
>(
  nodes: TNode[],
  connections: TConn[],
  hiddenNodeTypes: string[],
  hiddenPredicates: string[]
): {
  visibleNodes: TNode[];
  visibleConnections: TConn[];
} {
  const hiddenNodeSet = new Set(hiddenNodeTypes);
  const hiddenPredSet = new Set(hiddenPredicates);

  const visibleNodes = nodes.filter(
    (n) => !hiddenNodeSet.has(getNodeFilterKey(n.type, n.thesisType))
  );
  const visibleNodeUriSet = new Set(visibleNodes.map((n) => n.uri));

  const visibleConnections = connections.filter(
    (c) =>
      !hiddenPredSet.has(c.predicate) &&
      visibleNodeUriSet.has(c.from) &&
      visibleNodeUriSet.has(c.to)
  );

  return { visibleNodes, visibleConnections };
}

export function loadUserCanvasFilters(userUid: string): CanvasVisualFilterState {
  if (!userUid) return { hiddenNodeTypes: [], hiddenPredicates: [] };
  try {
    const raw = localStorage.getItem(`direatento_canvas_filters_${userUid}`);
    if (!raw) return { hiddenNodeTypes: [], hiddenPredicates: [] };
    const parsed = JSON.parse(raw);
    return {
      hiddenNodeTypes: Array.isArray(parsed.hiddenNodeTypes) ? parsed.hiddenNodeTypes : [],
      hiddenPredicates: Array.isArray(parsed.hiddenPredicates) ? parsed.hiddenPredicates : [],
    };
  } catch {
    return { hiddenNodeTypes: [], hiddenPredicates: [] };
  }
}

export function saveUserCanvasFilters(
  userUid: string,
  state: CanvasVisualFilterState
): void {
  if (!userUid) return;
  try {
    localStorage.setItem(`direatento_canvas_filters_${userUid}`, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}
