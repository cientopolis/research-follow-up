import { iri, lit, num } from './sparql';

export const KANBAN_NS = 'http://cientopolis.org/rfu/kanban#';
export const TMO_NS = 'http://www.semanticdesktop.org/ontologies/2008/05/20/tmo#';
export const RFU_NS = 'http://cientopolis.org/rfu/';
export const RESOURCE_NS = 'http://cientopolis.lifia.info.unlp.edu.ar/rfu/resource/';

export type KanbanPriority = 'low' | 'medium' | 'high' | 'urgent';

export type NodeCategoryKey =
  | 'project'
  | 'person'
  | 'topic'
  | 'publication'
  | 'event'
  | 'resource';

export interface KanbanCanvasNode {
  uri: string;
  label: string;
  type: string;
}

export interface NodeCategoryMeta {
  key: NodeCategoryKey;
  categoryLabel: string;
  shortLabel: string;
  icon: string;
  color: string;
  bg: string;
  predicateUri: string;
  predicateCompact: string;
  predicateLabel: string;
}

export interface KanbanColumn {
  uri: string;
  label: string;
  index: number;
  color: string;
  wipLimit?: number;
}

export interface KanbanTaskCard {
  uri: string;
  title: string;
  description: string;
  columnUri: string;
  order: number;
  priority: KanbanPriority;
  dueDate?: string;
  status: 'pending' | 'completed';
  involvedNodes: string[];
}

export const COLUMN_COLOR_PRESETS = [
  '#64748b', // Slate
  '#3b82f6', // Blue
  '#8b5cf6', // Violet
  '#f59e0b', // Amber
  '#10b981', // Emerald
  '#ec4899', // Pink
  '#ef4444', // Red
  '#06b6d4', // Cyan
];

export const PRIORITY_META: Record<
  KanbanPriority,
  { label: string; color: string; bg: string }
> = {
  low: { label: 'Baja', color: '#475569', bg: 'rgba(100, 116, 139, 0.14)' },
  medium: { label: 'Media', color: '#2563eb', bg: 'rgba(59, 130, 246, 0.14)' },
  high: { label: 'Alta', color: '#d97706', bg: 'rgba(245, 158, 11, 0.16)' },
  urgent: { label: 'Urgente', color: '#dc2626', bg: 'rgba(239, 68, 68, 0.16)' },
};

export const ALL_SEMANTIC_LINK_PREDICATES = [
  `${RFU_NS}involvesNode`,
  `${KANBAN_NS}forProject`,
  `${KANBAN_NS}involvesPerson`,
  `${KANBAN_NS}aboutTopic`,
  `${KANBAN_NS}relatesToPublication`,
  `${KANBAN_NS}relatesToEvent`,
  `${KANBAN_NS}relatesToResource`,
];

export const CANVAS_EXCLUDED_KANBAN_TYPES = [
  `${KANBAN_NS}Board`,
  `${KANBAN_NS}Column`,
  `${KANBAN_NS}Card`,
  `${TMO_NS}Task`,
  `${TMO_NS}TaskState`,
];

/**
 * Returns true if a resource URI or RDF type belongs to the Kanban/TMO domain
 * and should stay in GraphDB without cluttering the visual research canvas.
 */
export function isKanbanInternalResource(uri: string, typeUri?: string): boolean {
  if (typeUri) {
    if (
      typeUri.startsWith(KANBAN_NS) ||
      typeUri === `${TMO_NS}Task` ||
      typeUri === `${TMO_NS}TaskState`
    ) {
      return true;
    }
  }
  return (
    uri.includes('/kanban_board_') ||
    uri.includes('/kanban_col_')
  );
}

/**
 * Classifies any DireAtento canvas node URI/type into a semantic Kanban category
 * and determines the exact OWL subproperty of rfu:involvesNode to assert in GraphDB.
 */
export function classifyCanvasNode(typeUri: string): NodeCategoryMeta {
  const t = typeUri || '';

  if (t.includes('Project')) {
    return {
      key: 'project',
      categoryLabel: 'Proyectos',
      shortLabel: 'Proyecto',
      icon: '🚀',
      color: '#c17f59',
      bg: 'rgba(193, 127, 89, 0.14)',
      predicateUri: `${KANBAN_NS}forProject`,
      predicateCompact: 'kanban:forProject',
      predicateLabel: 'Para proyecto',
    };
  }

  if (
    t.includes('FacultyMember') ||
    t.includes('GraduateStudent') ||
    t.includes('UndergraduateStudent') ||
    t.includes('Student') ||
    t.includes('Person')
  ) {
    const shortLabel = t.includes('FacultyMember')
      ? 'Investigador'
      : t.includes('GraduateStudent')
        ? 'Tesista Posgrado'
        : t.includes('UndergraduateStudent')
          ? 'Tesista Grado'
          : 'Persona';
    return {
      key: 'person',
      categoryLabel: 'Personas',
      shortLabel,
      icon: '👤',
      color: '#1e66f5',
      bg: 'rgba(30, 102, 245, 0.13)',
      predicateUri: `${KANBAN_NS}involvesPerson`,
      predicateCompact: 'kanban:involvesPerson',
      predicateLabel: 'Involucra persona',
    };
  }

  if (t.includes('Topic')) {
    return {
      key: 'topic',
      categoryLabel: 'Temáticas CSO',
      shortLabel: 'Temática',
      icon: '🏷️',
      color: '#0d9488',
      bg: 'rgba(13, 148, 136, 0.13)',
      predicateUri: `${KANBAN_NS}aboutTopic`,
      predicateCompact: 'kanban:aboutTopic',
      predicateLabel: 'Sobre temática',
    };
  }

  if (
    t.includes('Article') ||
    t.includes('DocumentDraft') ||
    t.includes('Thesis') ||
    t.includes('Publication')
  ) {
    const shortLabel = t.includes('Thesis')
      ? 'Tesis'
      : t.includes('DocumentDraft')
        ? 'Paper a escribir'
        : 'Paper';
    return {
      key: 'publication',
      categoryLabel: 'Papers y Tesis',
      shortLabel,
      icon: '📄',
      color: '#8839ef',
      bg: 'rgba(136, 57, 239, 0.13)',
      predicateUri: `${KANBAN_NS}relatesToPublication`,
      predicateCompact: 'kanban:relatesToPublication',
      predicateLabel: 'Sobre publicación/tesis',
    };
  }

  if (t.includes('Meeting') || t.includes('Conference') || t.includes('Journal')) {
    const shortLabel = t.includes('Meeting')
      ? 'Reunión'
      : t.includes('Conference')
        ? 'Conferencia'
        : 'Revista';
    return {
      key: 'event',
      categoryLabel: 'Eventos y Reuniones',
      shortLabel,
      icon: '📅',
      color: '#ea580c',
      bg: 'rgba(234, 88, 12, 0.13)',
      predicateUri: `${KANBAN_NS}relatesToEvent`,
      predicateCompact: 'kanban:relatesToEvent',
      predicateLabel: 'Relacionada a evento',
    };
  }

  const shortLabel = t.includes('Dataset')
    ? 'Dataset'
    : t.includes('Folder')
      ? 'Carpeta'
      : t.includes('Mindmap')
        ? 'Mapa Mental'
        : t.includes('Diagram')
          ? 'Diagrama'
          : 'Recurso';

  return {
    key: 'resource',
    categoryLabel: 'Otros Recursos',
    shortLabel,
    icon: '📎',
    color: '#475569',
    bg: 'rgba(71, 85, 105, 0.13)',
    predicateUri: `${KANBAN_NS}relatesToResource`,
    predicateCompact: 'kanban:relatesToResource',
    predicateLabel: 'Relacionada a recurso',
  };
}

export function getUserUri(userUid: string): string {
  return `${RFU_NS}user/${userUid}`;
}

export function getUserBoardUri(userUid: string): string {
  return `${RESOURCE_NS}kanban_board_${userUid}`;
}

export function isDoneColumnLabel(label: string): boolean {
  const norm = label.trim().toLowerCase();
  return (
    norm === 'hecho' ||
    norm === 'done' ||
    norm === 'completado' ||
    norm === 'finalizado' ||
    norm === 'terminado'
  );
}

export function createDefaultColumns(userUid: string): KanbanColumn[] {
  const base = `${RESOURCE_NS}kanban_col_${userUid}`;
  return [
    { uri: `${base}_todo`, label: 'Por hacer', index: 0, color: '#64748b' },
    { uri: `${base}_inprogress`, label: 'En progreso', index: 1, color: '#3b82f6' },
    { uri: `${base}_review`, label: 'En revisión', index: 2, color: '#f59e0b' },
    { uri: `${base}_done`, label: 'Hecho', index: 3, color: '#10b981' },
  ];
}

export function buildFetchColumnsQuery(userUid: string): string {
  const boardIri = iri(getUserBoardUri(userUid));
  const userIri = iri(getUserUri(userUid));
  return `
    PREFIX rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#>
    PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
    PREFIX kanban: <${KANBAN_NS}>
    PREFIX rfu: <${RFU_NS}>

    SELECT DISTINCT ?col ?label ?colIndex ?colColor ?wipLimit WHERE {
      ${boardIri} rdf:type kanban:Board ;
                  rfu:createdBy ${userIri} ;
                  kanban:hasColumn ?col .
      ?col rdf:type kanban:Column ;
           rdfs:label ?label .
      OPTIONAL { ?col kanban:columnIndex ?colIndex }
      OPTIONAL { ?col kanban:columnColor ?colColor }
      OPTIONAL { ?col kanban:wipLimit ?wipLimit }
    }
    ORDER BY ASC(?colIndex)
  `;
}

export function buildFetchCardsQuery(userUid: string): string {
  const boardIri = iri(getUserBoardUri(userUid));
  const userIri = iri(getUserUri(userUid));
  return `
    PREFIX rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#>
    PREFIX dcterms: <http://purl.org/dc/terms/>
    PREFIX tmo: <${TMO_NS}>
    PREFIX kanban: <${KANBAN_NS}>
    PREFIX rfu: <${RFU_NS}>

    SELECT DISTINCT ?task ?title ?description ?col ?cardOrder ?priority ?dueDate ?status ?involvedNode WHERE {
      ${boardIri} kanban:hasColumn ?col .
      ?task rdf:type tmo:Task ;
            rfu:createdBy ${userIri} ;
            kanban:inColumn ?col .
      OPTIONAL { ?task dcterms:title ?title }
      OPTIONAL { ?task dcterms:description ?description }
      OPTIONAL { ?task kanban:cardOrder ?cardOrder }
      OPTIONAL { ?task tmo:priority ?priority }
      OPTIONAL { ?task tmo:dueDate ?dueDate }
      OPTIONAL { ?task rfu:taskStatus ?status }
      OPTIONAL { ?task rfu:involvesNode ?involvedNode }
    }
    ORDER BY ASC(?cardOrder)
  `;
}

export function buildInitDefaultBoardMutation(userUid: string): {
  query: string;
  columns: KanbanColumn[];
} {
  const boardIri = iri(getUserBoardUri(userUid));
  const userIri = iri(getUserUri(userUid));
  const columns = createDefaultColumns(userUid);

  const colTriples = columns
    .map(
      (c) => `
      ${boardIri} kanban:hasColumn ${iri(c.uri)} .
      ${iri(c.uri)} rdf:type kanban:Column ;
        rdfs:label ${lit(c.label)} ;
        kanban:belongsToBoard ${boardIri} ;
        kanban:columnIndex ${num(c.index)} ;
        kanban:columnColor ${lit(c.color)} ;
        rfu:createdBy ${userIri} .`
    )
    .join('\n');

  const query = `
    PREFIX rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#>
    PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
    PREFIX kanban: <${KANBAN_NS}>
    PREFIX rfu: <${RFU_NS}>

    INSERT DATA {
      ${boardIri} rdf:type kanban:Board ;
        rdfs:label "Tablero Kanban Personal" ;
        rfu:createdBy ${userIri} .
      ${colTriples}
    }
  `;

  return { query, columns };
}

export function buildCreateColumnMutation(
  userUid: string,
  col: KanbanColumn
): string {
  const boardIri = iri(getUserBoardUri(userUid));
  const userIri = iri(getUserUri(userUid));
  const colIri = iri(col.uri);
  const wipTriple =
    col.wipLimit && col.wipLimit > 0
      ? `${colIri} kanban:wipLimit ${num(col.wipLimit)} .`
      : '';

  return `
    PREFIX rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#>
    PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
    PREFIX kanban: <${KANBAN_NS}>
    PREFIX rfu: <${RFU_NS}>

    INSERT DATA {
      ${boardIri} rdf:type kanban:Board ;
        rfu:createdBy ${userIri} ;
        kanban:hasColumn ${colIri} .
      ${colIri} rdf:type kanban:Column ;
        rdfs:label ${lit(col.label)} ;
        kanban:belongsToBoard ${boardIri} ;
        kanban:columnIndex ${num(col.index)} ;
        kanban:columnColor ${lit(col.color)} ;
        rfu:createdBy ${userIri} .
      ${wipTriple}
    }
  `;
}

export function buildUpdateColumnMutation(col: KanbanColumn): string {
  const colIri = iri(col.uri);
  const wipInsert =
    col.wipLimit && col.wipLimit > 0
      ? `${colIri} kanban:wipLimit ${num(col.wipLimit)} .`
      : '';

  return `
    PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
    PREFIX kanban: <${KANBAN_NS}>

    DELETE {
      ${colIri} rdfs:label ?oldLabel ;
                kanban:columnColor ?oldColor ;
                kanban:columnIndex ?oldIndex ;
                kanban:wipLimit ?oldWip .
    }
    INSERT {
      ${colIri} rdfs:label ${lit(col.label)} ;
                kanban:columnColor ${lit(col.color)} ;
                kanban:columnIndex ${num(col.index)} .
      ${wipInsert}
    }
    WHERE {
      OPTIONAL { ${colIri} rdfs:label ?oldLabel }
      OPTIONAL { ${colIri} kanban:columnColor ?oldColor }
      OPTIONAL { ${colIri} kanban:columnIndex ?oldIndex }
      OPTIONAL { ${colIri} kanban:wipLimit ?oldWip }
    }
  `;
}

export function buildReorderColumnsMutation(columns: KanbanColumn[]): string {
  return columns
    .map(
      (col, idx) => `
      DELETE { ${iri(col.uri)} <${KANBAN_NS}columnIndex> ?oldIdx . }
      INSERT { ${iri(col.uri)} <${KANBAN_NS}columnIndex> ${num(idx)} . }
      WHERE { OPTIONAL { ${iri(col.uri)} <${KANBAN_NS}columnIndex> ?oldIdx } }`
    )
    .join(' ;\n');
}

export function buildDeleteColumnMutation(
  userUid: string,
  colUri: string,
  fallbackColUri?: string
): string {
  const boardIri = iri(getUserBoardUri(userUid));
  const colIri = iri(colUri);
  const moveCardsStep = fallbackColUri
    ? `
      DELETE { ?task <${KANBAN_NS}inColumn> ${colIri} . }
      INSERT { ?task <${KANBAN_NS}inColumn> ${iri(fallbackColUri)} . }
      WHERE { ?task <${KANBAN_NS}inColumn> ${colIri} . } ;`
    : `
      DELETE WHERE { ?task <${KANBAN_NS}inColumn> ${colIri} . } ;`;

  return `
    ${moveCardsStep}
    DELETE DATA { ${boardIri} <${KANBAN_NS}hasColumn> ${colIri} . } ;
    DELETE WHERE { ${colIri} ?p ?o . }
  `;
}

export function buildSaveCardMutation(
  card: KanbanTaskCard,
  userUid: string,
  canvasNodes: KanbanCanvasNode[],
  isEdit: boolean
): string {
  const taskIri = iri(card.uri);
  const userIri = iri(getUserUri(userUid));
  const colIri = iri(card.columnUri);

  const uniqueNodes = Array.from(new Set(card.involvedNodes));
  const linkTriples = uniqueNodes
    .map((nodeUri) => {
      const matched = canvasNodes.find((n) => n.uri === nodeUri);
      const cat = classifyCanvasNode(matched?.type || '');
      const nodeIri = iri(nodeUri);
      return `${taskIri} rfu:involvesNode ${nodeIri} .\n      ${taskIri} ${iri(cat.predicateUri)} ${nodeIri} .`;
    })
    .join('\n      ');

  const dueTriple = card.dueDate
    ? `${taskIri} tmo:dueDate ${lit(card.dueDate, { datatype: 'http://www.w3.org/2001/XMLSchema#date' })} .`
    : '';

  const insertBody = `
      ${taskIri} rdf:type tmo:Task ;
        rdf:type kanban:Card ;
        dcterms:title ${lit(card.title)} ;
        dcterms:description ${lit(card.description || '')} ;
        kanban:inColumn ${colIri} ;
        kanban:cardOrder ${num(card.order)} ;
        tmo:priority ${lit(card.priority)} ;
        rfu:taskStatus ${lit(card.status)} ;
        rfu:createdBy ${userIri} .
      ${dueTriple}
      ${linkTriples}
  `;

  if (!isEdit) {
    return `
      PREFIX rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#>
      PREFIX dcterms: <http://purl.org/dc/terms/>
      PREFIX tmo: <${TMO_NS}>
      PREFIX kanban: <${KANBAN_NS}>
      PREFIX rfu: <${RFU_NS}>

      INSERT DATA {
        ${insertBody}
      }
    `;
  }

  const deleteLinks = ALL_SEMANTIC_LINK_PREDICATES.map(
    (pred, i) => `OPTIONAL { ${taskIri} ${iri(pred)} ?oldNode${i} }`
  ).join('\n        ');
  const deleteLinkTriples = ALL_SEMANTIC_LINK_PREDICATES.map(
    (pred, i) => `${taskIri} ${iri(pred)} ?oldNode${i} .`
  ).join('\n        ');

  return `
    PREFIX rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#>
    PREFIX dcterms: <http://purl.org/dc/terms/>
    PREFIX tmo: <${TMO_NS}>
    PREFIX kanban: <${KANBAN_NS}>
    PREFIX rfu: <${RFU_NS}>

    DELETE {
      ${taskIri} dcterms:title ?oldTitle ;
                 dcterms:description ?oldDesc ;
                 kanban:inColumn ?oldCol ;
                 kanban:cardOrder ?oldOrder ;
                 tmo:priority ?oldPriority ;
                 tmo:dueDate ?oldDue ;
                 rfu:taskStatus ?oldStatus .
      ${deleteLinkTriples}
    }
    INSERT {
      ${insertBody}
    }
    WHERE {
      OPTIONAL { ${taskIri} dcterms:title ?oldTitle }
      OPTIONAL { ${taskIri} dcterms:description ?oldDesc }
      OPTIONAL { ${taskIri} kanban:inColumn ?oldCol }
      OPTIONAL { ${taskIri} kanban:cardOrder ?oldOrder }
      OPTIONAL { ${taskIri} tmo:priority ?oldPriority }
      OPTIONAL { ${taskIri} tmo:dueDate ?oldDue }
      OPTIONAL { ${taskIri} rfu:taskStatus ?oldStatus }
      ${deleteLinks}
    }
  `;
}

export function buildMoveCardMutation(
  taskUri: string,
  targetColumnUri: string,
  newOrder: number,
  newStatus: 'pending' | 'completed'
): string {
  const taskIri = iri(taskUri);
  const colIri = iri(targetColumnUri);
  return `
    PREFIX kanban: <${KANBAN_NS}>
    PREFIX rfu: <${RFU_NS}>

    DELETE {
      ${taskIri} kanban:inColumn ?oldCol ;
                 kanban:cardOrder ?oldOrder ;
                 rfu:taskStatus ?oldStatus .
    }
    INSERT {
      ${taskIri} kanban:inColumn ${colIri} ;
                 kanban:cardOrder ${num(newOrder)} ;
                 rfu:taskStatus ${lit(newStatus)} .
    }
    WHERE {
      OPTIONAL { ${taskIri} kanban:inColumn ?oldCol }
      OPTIONAL { ${taskIri} kanban:cardOrder ?oldOrder }
      OPTIONAL { ${taskIri} rfu:taskStatus ?oldStatus }
    }
  `;
}

export function buildDeleteCardMutation(taskUri: string): string {
  const taskIri = iri(taskUri);
  return `
    DELETE WHERE { ${taskIri} ?p ?o . } ;
    DELETE WHERE { ?s ?p ${taskIri} . }
  `;
}

interface SparqlBinding {
  [key: string]: { value: string } | undefined;
}

export function parseColumnsBindings(bindings: SparqlBinding[]): KanbanColumn[] {
  const map = new Map<string, KanbanColumn>();
  for (const b of bindings) {
    const uri = b.col?.value;
    if (!uri) continue;
    if (!map.has(uri)) {
      const wipVal = b.wipLimit?.value ? parseInt(b.wipLimit.value, 10) : undefined;
      map.set(uri, {
        uri,
        label: b.label?.value || 'Columna',
        index: b.colIndex?.value ? parseInt(b.colIndex.value, 10) : map.size,
        color: b.colColor?.value || '#64748b',
        wipLimit: wipVal && wipVal > 0 ? wipVal : undefined,
      });
    }
  }
  return Array.from(map.values()).sort((a, b) => a.index - b.index);
}

export function parseCardsBindings(bindings: SparqlBinding[]): KanbanTaskCard[] {
  const map = new Map<string, KanbanTaskCard>();
  for (const b of bindings) {
    const uri = b.task?.value;
    const colUri = b.col?.value;
    if (!uri || !colUri) continue;

    if (!map.has(uri)) {
      const rawPrio = b.priority?.value;
      const priority: KanbanPriority =
        rawPrio === 'low' ||
        rawPrio === 'medium' ||
        rawPrio === 'high' ||
        rawPrio === 'urgent'
          ? rawPrio
          : 'medium';

      map.set(uri, {
        uri,
        title: b.title?.value || 'Tarea sin título',
        description: b.description?.value || '',
        columnUri: colUri,
        order: b.cardOrder?.value ? parseInt(b.cardOrder.value, 10) : 0,
        priority,
        dueDate: b.dueDate?.value || undefined,
        status: b.status?.value === 'completed' ? 'completed' : 'pending',
        involvedNodes: [],
      });
    }

    const nodeUri = b.involvedNode?.value;
    if (nodeUri) {
      const card = map.get(uri)!;
      if (!card.involvedNodes.includes(nodeUri)) {
        card.involvedNodes.push(nodeUri);
      }
    }
  }
  return Array.from(map.values()).sort((a, b) => a.order - b.order);
}
