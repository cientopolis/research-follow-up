# Documentación de Consultas SPARQL

Este documento contiene y describe todas las consultas y mutaciones SPARQL utilizadas en la aplicación **Spatial Semantic Canvas** para interactuar con la base de datos de grafos **Ontotext GraphDB**.

## Índice
- [1. Consultas del Canvas y Nodos](#1-consultas-del-canvas-y-nodos)
  - [1.1 Obtener todos los nodos](#11-obtener-todos-los-nodos)
  - [1.2 Obtener todas las conexiones](#12-obtener-todas-las-conexiones)
  - [1.3 Crear un nuevo nodo](#13-crear-un-nuevo-nodo)
  - [1.4 Actualizar la posición de un nodo](#14-actualizar-la-posición-de-un-nodo)
  - [1.5 Eliminar un nodo](#15-eliminar-un-nodo)
- [2. Consultas del Inspector Semántico](#2-consultas-del-inspector-semántico)
  - [2.1 Obtener detalles de un nodo](#21-obtener-detalles-de-un-nodo)
  - [2.2 Obtener propiedades disponibles](#22-obtener-propiedades-disponibles)
  - [2.3 Actualizar detalles de un nodo](#23-actualizar-detalles-de-un-nodo)
  - [2.4 Crear una conexión entre nodos](#24-crear-una-conexión-entre-nodos)
  - [2.5 Eliminar una conexión (relación) entre nodos](#25-eliminar-una-conexión-relación-entre-nodos)
  - [2.6 Invertir dirección de una relación](#26-invertir-dirección-de-una-relación)
  - [2.7 Eliminar relación bidireccional en ambos sentidos](#27-eliminar-relación-bidireccional-en-ambos-sentidos)
  - [2.8 Vinculación semántica Persona y Proyecto mediante Rol VIVO](#28-vinculación-semántica-persona-y-proyecto-mediante-rol-vivo)
- [3. Consultas de la Funcionalidad Pomodoro](#3-consultas-de-la-funcionalidad-pomodoro)
  - [3.1 Obtener tareas del Pomodoro](#31-obtener-tareas-del-pomodoro)
  - [3.2 Crear una tarea en GraphDB](#32-crear-una-tarea-en-graphdb)
  - [3.3 Finalizar/Completar una tarea](#33-finalizarcompletar-una-tarea)
  - [3.4 Registrar realización de Pomodoro](#34-registrar-realización-de-pomodoro)
- [4. Catálogo Compartido, Sincronización LIFIA y Blanqueo de Base](#4-catálogo-compartido-sincronización-lifia-y-blanqueo-de-base)
  - [4.1 Consultar entidades del catálogo por categoría](#41-consultar-entidades-del-catálogo-por-categoría)
  - [4.2 Importación / Sincronización masiva de personas desde Memorias@LIFIA](#42-importación--sincronización-masiva-de-personas-desde-memoriaslifia)
  - [4.3 Blanqueo / Reset de la Base de Datos (conservando ontologías)](#43-blanqueo--reset-de-la-base-de-datos-conservando-ontologías)
- [5. Agenda de Reuniones y Bitácora de Encuentros (`MeetingsPanel.tsx`)](#5-agenda-de-reuniones-y-bitácora-de-encuentros-meetingspaneltsx)
- [6. Gestión del Motor de Inferencia en GraphDB (`server.js` / `App.tsx`)](#6-gestión-del-motor-de-inferencia-en-graphdb-serverjs--apptsx)
- [7. Consola SPARQL Libre y Formatos de Salida](#7-consola-sparql-libre-y-formatos-de-salida)
- [8. Tablero Kanban Personal Semántico (`KanbanPanel.tsx` / `ontologies/kanban.ttl`)](#8-tablero-kanban-personal-semántico-kanbanpaneltsx--ontologieskanbanttl)

---

## 1. Consultas del Canvas y Nodos

### 1.1 Obtener todos los nodos
Obtiene todos los recursos del grafo que se originan bajo `http://cientopolis.lifia.info.unlp.edu.ar/rfu/resource/` (con soporte retrocompatible para `http://example.org/`) junto con su tipo, etiqueta (nombre), coordenadas cartesianas (posición en el canvas), estado y tipo de tesis si aplica.
*   **Archivo origen**: [App.tsx](file:///Users/dtorres/development/research-follow-up/frontend/src/App.tsx#L461)
*   **Query**:
    ```sparql
    PREFIX rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#>
    PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
    PREFIX ex: <http://cientopolis.lifia.info.unlp.edu.ar/rfu/resource/>

    SELECT DISTINCT ?node ?label ?type ?x ?y ?status ?thesisType ?mindmapContent ?externalUrl ?photoUrl WHERE {
      ?node rdf:type ?type .
      { ?node rfu:createdBy <${userUri}> } UNION { ?node rfu:inCanvasOf <${userUri}> }
      ?node rdfs:label ?label .
      OPTIONAL { ?node ex:posX ?x }
      OPTIONAL { ?node ex:posY ?y }
      OPTIONAL { ?node ex:status ?status }
      OPTIONAL { ?node ex:thesisType ?thesisType }
      OPTIONAL { ?node rfu:hasMindmap ?mindmapContent }
      OPTIONAL { ?node schema:url ?url1 }
      OPTIONAL { ?node foaf:page ?url2 }
      OPTIONAL { ?node schema:image ?img1 }
      OPTIONAL { ?node foaf:depiction ?img2 }
      BIND(COALESCE(?url1, ?url2) AS ?externalUrl)
      BIND(COALESCE(?img1, ?img2) AS ?photoUrl)
      FILTER(STRSTARTS(STR(?node), "http://cientopolis.lifia.info.unlp.edu.ar/rfu/resource/") || STRSTARTS(STR(?node), "http://example.org/"))
    }
    ```

### 1.2 Obtener todas las conexiones
Extrae las aristas semánticas dirigidas entre nodos del canvas (creados por el usuario o incorporados desde el catálogo compartido con `rfu:inCanvasOf`), omitiendo relaciones de metadatos del canvas (como coordenadas, etiquetas o tipos RDF).
*   **Archivo origen**: [App.tsx](file:///Users/dtorres/development/research-follow-up/frontend/src/App.tsx#L746)
*   **Query**:
    ```sparql
    PREFIX rfu: <http://cientopolis.org/rfu/>
    SELECT DISTINCT ?from ?predicate ?to WHERE {
      ?from ?predicate ?to .
      { ?from rfu:createdBy <${userUri}> } UNION { ?from rfu:inCanvasOf <${userUri}> }
      { ?to rfu:createdBy <${userUri}> } UNION { ?to rfu:inCanvasOf <${userUri}> }
      FILTER(isURI(?to) && (STRSTARTS(STR(?from), "http://cientopolis.lifia.info.unlp.edu.ar/rfu/resource/") || STRSTARTS(STR(?from), "http://example.org/")) && (STRSTARTS(STR(?to), "http://cientopolis.lifia.info.unlp.edu.ar/rfu/resource/") || STRSTARTS(STR(?to), "http://example.org/")))
      FILTER(?predicate != <http://cientopolis.lifia.info.unlp.edu.ar/rfu/resource/posX> && 
             ?predicate != <http://cientopolis.lifia.info.unlp.edu.ar/rfu/resource/posY> && 
             ?predicate != <http://www.w3.org/1999/02/22-rdf-syntax-ns#type> && 
             ?predicate != <http://www.w3.org/2000/01/rdf-schema#label> && 
             ?predicate != <http://cientopolis.lifia.info.unlp.edu.ar/rfu/resource/status>)
    }
    ```

### 1.3 Crear un nuevo nodo
Inserta en el triplestore los metadatos y coordenadas de un nuevo nodo bajo `http://cientopolis.lifia.info.unlp.edu.ar/rfu/resource/`.
*   **Archivo origen**: [App.tsx](file:///Users/dtorres/development/research-follow-up/frontend/src/App.tsx#L1310)
*   **Query**:
    ```sparql
    PREFIX rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#>
    PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
    PREFIX ex: <http://cientopolis.lifia.info.unlp.edu.ar/rfu/resource/>

    INSERT DATA {
      <${uri}> rdf:type <${type}> ;
               rdfs:label "${label}" ;
               ex:posX ${x} ;
               ex:posY ${y} .
      # Opcional (si posee estatus o tipo de tesis):
      # <${uri}> ex:status "${status}" .
      # <${uri}> ex:thesisType "${thesisType}" .
    }
    ```

### 1.4 Actualizar la posición de un nodo
Actualiza las coordenadas de un nodo en el canvas tras una acción de arrastrar y soltar (Drag & Drop).
*   **Archivo origen**: [App.tsx](file:///Users/dtorres/development/research-follow-up/frontend/src/App.tsx#L1155)
*   **Query**:
    ```sparql
    PREFIX ex: <http://cientopolis.lifia.info.unlp.edu.ar/rfu/resource/>

    DELETE {
      <${draggingNodeId}> ex:posX ?oldX ;
                          ex:posY ?oldY .
    } INSERT {
      <${draggingNodeId}> ex:posX ${newX} ;
                          ex:posY ${newY} .
    } WHERE {
      OPTIONAL { <${draggingNodeId}> ex:posX ?oldX }
      OPTIONAL { <${draggingNodeId}> ex:posY ?oldY }
    }
    ```

### 1.5 Eliminar un nodo
Diferencia automáticamente entre nodos pertenecientes al **catálogo compartido** (`isSharedCatalogNode`) y nodos **específicos creados por el usuario en su lienzo**:
*   **Archivo origen**: [App.tsx](file:///Users/dtorres/development/research-follow-up/frontend/src/App.tsx#L2262)
*   **Caso A — Nodo del catálogo compartido (solo se desvincula del lienzo actual, preservando el recurso en el catálogo general)**:
    ```sparql
    PREFIX rfu: <http://cientopolis.org/rfu/>
    PREFIX ex: <http://cientopolis.lifia.info.unlp.edu.ar/rfu/resource/>

    DELETE DATA {
      <${nodeUri}> rfu:inCanvasOf <${userUri}> .
      <${nodeUri}> rfu:createdBy <${userUri}> .
      <${userUri}> rfu:associatedResearcher <${nodeUri}> .
    };
    DELETE {
      <${nodeUri}> ?p ?other .
    }
    WHERE {
      <${nodeUri}> ?p ?other .
      { ?other rfu:createdBy <${userUri}> } UNION { ?other rfu:inCanvasOf <${userUri}> }
    };
    DELETE {
      ?other ?p <${nodeUri}> .
    }
    WHERE {
      ?other ?p <${nodeUri}> .
      { ?other rfu:createdBy <${userUri}> } UNION { ?other rfu:inCanvasOf <${userUri}> }
    }
    ```
*   **Caso B — Nodo específico del lienzo creado por el usuario (eliminación permanente del recurso y sus aristas)**:
    ```sparql
    DELETE WHERE { <${nodeUri}> ?p ?o . };
    DELETE WHERE { ?s ?p <${nodeUri}> . }
    ```

---

## 2. Consultas del Inspector Semántico

### 2.1 Obtener detalles de un nodo
Obtiene todos los predicados y sus valores para una URI seleccionada.
*   **Archivo origen**: [App.tsx](file:///Users/dtorres/development/research-follow-up/frontend/src/App.tsx#L266)
*   **Query**:
    ```sparql
    SELECT ?predicate ?value WHERE {
      <${selectedNode.uri}> ?predicate ?value .
    }
    ```

### 2.2 Obtener propiedades disponibles
Lista todos los predicados (propiedades de objeto o datos) que están definidos en las ontologías cargadas o aserciones actuales del grafo, excluyendo los del sistema RDF/RDFS básico y de posicionamiento.
*   **Archivo origen**: [App.tsx](file:///Users/dtorres/development/research-follow-up/frontend/src/App.tsx#L297)
*   **Query**:
    ```sparql
    SELECT DISTINCT ?prop WHERE {
      ?s ?prop ?o .
      FILTER(?prop != <http://www.w3.org/1999/02/22-rdf-syntax-ns#type> && 
             ?prop != <http://www.w3.org/2000/01/rdf-schema#label> && 
             ?prop != <http://example.org/resource/posX> && 
             ?prop != <http://example.org/resource/posY>)
    } LIMIT 100
    ```

### 2.3 Actualizar detalles de un nodo
Elimina los triples antiguos e inserta los nuevos valores ingresados en el formulario de inspección semántica del nodo.
*   **Archivo origen**: [App.tsx](file:///Users/dtorres/development/research-follow-up/frontend/src/App.tsx#L392)
*   **Query**:
    ```sparql
    # Elimina los triples viejos de los predicados editados
    DELETE {
      <${nodeUri}> ?p ?o .
    }
    # Inserta los nuevos triples detallados
    INSERT {
      <${nodeUri}> ?p ?newValue .
    }
    WHERE {
      # Mapea dinámicamente cada relación modificada
    }
    ```

### 2.4 Crear una conexión entre nodos
Crea un enlace semántico directo (arista) entre dos recursos existentes usando una propiedad seleccionada (e.g., `vivo:relates` o `vivo:advisor`).
*   **Archivo origen**: [App.tsx](file:///Users/dtorres/development/research-follow-up/frontend/src/App.tsx#L1403)
*   **Query**:
    ```sparql
    INSERT DATA {
      <${sourceURI}> <${predicate}> <${targetURI}> .
    }
    ```

### 2.5 Eliminar una conexión (relación) entre nodos
Elimina del Triplestore la tripleta exacta que vincula el nodo origen (`?from`) con el nodo destino (`?to`) mediante el predicado seleccionado desde la pantalla de **Inspector Semántico - Conector**.
*   **Archivo origen**: [App.tsx](file:///Users/dtorres/development/research-follow-up/frontend/src/App.tsx#L1588)
*   **Query**:
    ```sparql
    DELETE DATA {
      <${selectedConnection.from}> <${selectedConnection.predicate}> <${selectedConnection.to}> .
    }
    ```

### 2.6 Invertir dirección de una relación
Invierte atómicamente el sentido de una relación semántica dirigida entre dos nodos ($A \rightarrow B$ a $B \rightarrow A$).
*   **Archivo origen**: [App.tsx](file:///Users/dtorres/development/research-follow-up/frontend/src/App.tsx)
*   **Query**:
    ```sparql
    DELETE DATA {
      <${fromUri}> <${predicate}> <${toUri}> .
    } ;
    INSERT DATA {
      <${toUri}> <${predicate}> <${fromUri}> .
    }
    ```

### 2.7 Eliminar relación bidireccional en ambos sentidos
Cuando se detecta que dos nodos están vinculados simétrica o mutuamente por el mismo predicado en ambos sentidos, elimina ambas tripletas en una única transacción.
*   **Archivo origen**: [App.tsx](file:///Users/dtorres/development/research-follow-up/frontend/src/App.tsx)
*   **Query**:
    ```sparql
    DELETE DATA {
      <${fromUri}> <${predicate}> <${toUri}> .
      <${toUri}> <${predicate}> <${fromUri}> .
    }
    ```

### 2.8 Vinculación semántica Persona y Proyecto mediante Rol VIVO (Role Pattern)
Al conectar una persona (`vivo:FacultyMember`, `vivo:GraduateStudent`, etc.) con un proyecto (`vivo:Project`), se genera un nodo intermedio de rol reificado (`vivo:PrincipalInvestigatorRole` o `vivo:MemberRole`) posicionado espacialmente entre ambos, siguiendo el estándar ontológico de VIVO y OBO:
*   **Archivo origen**: [App.tsx](file:///Users/dtorres/development/research-follow-up/frontend/src/App.tsx)
*   **Query**:
    ```sparql
    PREFIX vivo: <http://vivoweb.org/ontology/core#>
    PREFIX obo: <http://purl.obolibrary.org/obo/>
    PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
    PREFIX ex: <http://cientopolis.lifia.info.unlp.edu.ar/rfu/resource/>
    PREFIX rfu: <http://cientopolis.org/rfu/>

    INSERT DATA {
      <${roleUri}> a ${roleClass} ;
                   rdfs:label "${roleLabel}" ;
                   ex:posX "${midX}" ;
                   ex:posY "${midY}" ;
                   obo:RO_0000052 <${personUri}> ;
                   obo:BFO_0000054 <${projectUri}> ;
                   rfu:createdBy <${userUri}> .

      <${projectUri}> vivo:relates <${personUri}> ;
                      vivo:relates <${roleUri}> .

      <${roleUri}> obo:RO_0000052 <${personUri}> .
      <${roleUri}> obo:BFO_0000054 <${projectUri}> .
    }
    ```

---

## 3. Consultas de la Funcionalidad Pomodoro

### 3.1 Obtener tareas del Pomodoro
Busca todos los recursos que son de clase `tmo:Task` y extrae sus propiedades (título, descripción, estado, nodos del grafo vinculados y las sesiones de pomodoros completadas).
*   **Archivo origen**: [PomodoroTimer.tsx](file:///Users/dtorres/development/research-follow-up/frontend/src/components/PomodoroTimer.tsx#L253)
*   **Query**:
    ```sparql
    PREFIX rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#>
    PREFIX dcterms: <http://purl.org/dc/terms/>
    PREFIX tmo: <http://www.semanticdesktop.org/ontologies/2008/05/20/tmo#>
    PREFIX rfu: <http://cientopolis.org/rfu/>

    SELECT ?task ?title ?description ?status ?involvedNode ?pomodoro ?pStart ?pEnd WHERE {
      ?task rdf:type tmo:Task .
      OPTIONAL { ?task dcterms:title ?title }
      OPTIONAL { ?task dcterms:description ?description }
      OPTIONAL { ?task rfu:taskStatus ?status }
      OPTIONAL { ?task rfu:involvesNode ?involvedNode }
      OPTIONAL { 
        ?task rfu:hasPomodoro ?pomodoro .
        ?pomodoro rfu:startTime ?pStart .
        ?pomodoro rfu:endTime ?pEnd .
      }
    }
    ```

### 3.2 Crear una tarea en GraphDB
Registra una tarea del Pomodoro con su título, descripción, estatus `"pending"` y las conexiones con todos los URIs de nodos del canvas que fueron seleccionados.
*   **Archivo origen**: [PomodoroTimer.tsx](file:///Users/dtorres/development/research-follow-up/frontend/src/components/PomodoroTimer.tsx#L316)
*   **Query**:
    ```sparql
    PREFIX rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#>
    PREFIX dcterms: <http://purl.org/dc/terms/>
    PREFIX tmo: <http://www.semanticdesktop.org/ontologies/2008/05/20/tmo#>
    PREFIX rfu: <http://cientopolis.org/rfu/>

    INSERT DATA {
      <${taskUri}> rdf:type tmo:Task ;
        dcterms:title "${title}" ;
        dcterms:description "${description}" ;
        rfu:taskStatus "pending" ;
        
        # Una o más sentencias por cada nodo involucrado:
        # rfu:involvesNode <${nodeUri}> ;
        
        rdf:type tmo:Task .
    }
    ```

### 3.3 Finalizar/Completar una tarea
Actualiza el estatus de la tarea de `"pending"` a `"completed"` en GraphDB.
*   **Archivo origen**: [PomodoroTimer.tsx](file:///Users/dtorres/development/research-follow-up/frontend/src/components/PomodoroTimer.tsx#L360)
*   **Query**:
    ```sparql
    PREFIX rfu: <http://cientopolis.org/rfu/>

    DELETE {
      <${taskUri}> rfu:taskStatus ?status .
    }
    INSERT {
      <${taskUri}> rfu:taskStatus "completed" .
    }
    WHERE {
      <${taskUri}> rfu:taskStatus ?status .
    }
    ```

### 3.4 Registrar realización de Pomodoro
Registra una sesión de intervalo de tiempo de enfoque (`rfu:PomodoroSession`) con su fecha/hora de inicio y fin en tipo `xsd:dateTime`, y la enlaza a la tarea activa en GraphDB.
*   **Archivo origen**: [PomodoroTimer.tsx](file:///Users/dtorres/development/research-follow-up/frontend/src/components/PomodoroTimer.tsx#L379)
*   **Query**:
    ```sparql
    PREFIX rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#>
    PREFIX xsd: <http://www.w3.org/2001/XMLSchema#>
    PREFIX rfu: <http://cientopolis.org/rfu/>

    INSERT {
      <${pomodoroUri}> rdf:type rfu:PomodoroSession ;
        rfu:startTime "${startIso}"^^xsd:dateTime ;
        rfu:endTime "${endIso}"^^xsd:dateTime .

      <${taskUri}> rfu:hasPomodoro <${pomodoroUri}> .
    }
    WHERE {
      FILTER NOT EXISTS {
        <${taskUri}> rfu:hasPomodoro ?existingPomodoro .
        ?existingPomodoro rfu:startTime "${startIso}"^^xsd:dateTime ;
                          rfu:endTime "${endIso}"^^xsd:dateTime .
      }
    }
    ```

---

## 4. Catálogo Compartido, Sincronización LIFIA y Blanqueo de Base

### 4.1 Consultar entidades del catálogo por categoría
Obtiene todos los recursos globales de una categoría (`vivo:FacultyMember`, `vivo:GraduateStudent`, `vivo:UndergraduateStudent`, `bibo:Conference`, `bibo:Journal`, etc.) incluyendo foto (`schema:image`), correo (`vivo:email`), enlace oficial (`schema:url`) y tópicos (`dcterms:subject`), sin explosión cartesiana de `rdf:type`.
*   **Archivo origen**: [AdminCatalogPanel.tsx](file:///Users/dtorres/development/research-follow-up/frontend/src/components/AdminCatalogPanel.tsx#L250)
*   **Query**:
    ```sparql
    PREFIX rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#>
    PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
    PREFIX bibo: <http://purl.org/ontology/bibo/>
    PREFIX dcterms: <http://purl.org/dc/terms/>
    PREFIX schema: <http://schema.org/>
    PREFIX foaf: <http://xmlns.com/foaf/0.1/>
    PREFIX vivo: <http://vivoweb.org/ontology/core#>

    SELECT DISTINCT ?node ?label ?rank ?deadlineMonth ?subject ?externalUrl ?photoUrl ?email WHERE {
      ?node rdf:type <${typeUri}> .
      ?node rdfs:label ?label .
      OPTIONAL { ?node bibo:rank ?rank }
      OPTIONAL { ?node <http://cientopolis.lifia.info.unlp.edu.ar/rfu/resource/submissionDeadlineMonth> ?deadlineMonth }
      OPTIONAL { ?node dcterms:subject ?subject }
      OPTIONAL { ?node schema:url ?url1 }
      OPTIONAL { ?node foaf:page ?url2 }
      OPTIONAL { ?node schema:image ?img1 }
      OPTIONAL { ?node foaf:depiction ?img2 }
      OPTIONAL { ?node vivo:email ?email }
      BIND(COALESCE(?url1, ?url2) AS ?externalUrl)
      BIND(COALESCE(?img1, ?img2) AS ?photoUrl)
    } LIMIT 1000
    ```

### 4.2 Importación / Sincronización masiva de personas desde Memorias@LIFIA
Actualiza o inserta en lote investigadores y tesistas obtenidos desde `https://memorias.lifia.ar/members` bajo la URI base `http://cientopolis.lifia.info.unlp.edu.ar/rfu/resource/`, almacenando únicamente URLs externas (`schema:image`, `schema:url`).
*   **Archivo origen**: [AdminCatalogPanel.tsx](file:///Users/dtorres/development/research-follow-up/frontend/src/components/AdminCatalogPanel.tsx#L149)
*   **Queries**:
    ```sparql
    PREFIX rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#>
    PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
    PREFIX vivo: <http://vivoweb.org/ontology/core#>
    PREFIX schema: <http://schema.org/>
    PREFIX dcterms: <http://purl.org/dc/terms/>
    PREFIX ex: <http://cientopolis.lifia.info.unlp.edu.ar/rfu/resource/>

    DELETE WHERE { <${targetUri}> rdf:type vivo:FacultyMember . };
    DELETE WHERE { <${targetUri}> rdf:type vivo:GraduateStudent . };
    DELETE WHERE { <${targetUri}> rdf:type vivo:UndergraduateStudent . };
    DELETE WHERE { <${targetUri}> rdfs:label ?l . };
    DELETE WHERE { <${targetUri}> schema:image ?img . };
    DELETE WHERE { <${targetUri}> schema:url ?u . };
    DELETE WHERE { <${targetUri}> vivo:email ?em . };
    DELETE WHERE { <${targetUri}> ex:status ?st . };
    DELETE WHERE { <${targetUri}> dcterms:subject ?sub . };
    ```
    ```sparql
    INSERT DATA {
      <${targetUri}> rdf:type <${targetType}> ;
                     rdfs:label "${name}" ;
                     schema:image "${photoUrl}" ;
                     schema:url <${profileUrl}> ;
                     vivo:email "${email}" ;
                     ex:status "${position}" ;
                     dcterms:subject "${tag}" .
    }
    ```

### 4.3 Blanqueo / Reset de la Base de Datos (conservando ontologías)
Elimina todas las tripletas de recursos, personas, lienzos de usuario, reuniones y tareas (`http://cientopolis.lifia.info.unlp.edu.ar/rfu/`, `http://cientopolis.org/rfu/`, `http://example.org/`) preservando las ontologías base (`VIVO`, `DBLP`, `CSO`).
*   **Archivo origen**: [server.js](file:///Users/dtorres/development/research-follow-up/server.js#L392) (`POST /api/admin/reset-db`)
*   **Query**:
    ```sparql
    DELETE { ?s ?p ?o }
    WHERE {
      ?s ?p ?o .
      FILTER(
        STRSTARTS(STR(?s), "http://cientopolis.lifia.info.unlp.edu.ar/rfu/") ||
        STRSTARTS(STR(?s), "http://cientopolis.org/rfu/") ||
        STRSTARTS(STR(?s), "http://example.org/") ||
        STRSTARTS(STR(?p), "http://cientopolis.lifia.info.unlp.edu.ar/rfu/") ||
        STRSTARTS(STR(?p), "http://cientopolis.org/rfu/") ||
        STRSTARTS(STR(?p), "http://example.org/") ||
        (isURI(?o) && (
          STRSTARTS(STR(?o), "http://cientopolis.lifia.info.unlp.edu.ar/rfu/") ||
          STRSTARTS(STR(?o), "http://cientopolis.org/rfu/") ||
          STRSTARTS(STR(?o), "http://example.org/")
        ))
      )
    }
    ```

---

## 5. Agenda de Reuniones y Bitácora de Encuentros (`MeetingsPanel.tsx`)

### 5.1. Consultar Reuniones Puntuales/Periódicas, Participantes e Historial de Sesiones
Obtiene todas las reuniones (`vivo:Meeting`) del usuario junto con su configuración de recurrencia, dirigidos participantes (`rfu:hasParticipant`) y sesiones registradas (`rfu:hasSession`).

```sparql
PREFIX rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
PREFIX vivo: <http://vivoweb.org/ontology/core#>
PREFIX rfu: <http://cientopolis.org/rfu/>
PREFIX schema: <http://schema.org/>
PREFIX ex: <http://example.org/resource/>

SELECT ?meeting ?label ?recurrenceType ?frequency ?dayOfWeek ?date ?time ?meetingUrl ?minutesUrl ?location ?posX ?posY ?participant ?session ?sDate ?sNotes ?sAttendee WHERE {
  ?meeting rdf:type vivo:Meeting .
  { ?meeting rfu:createdBy <${userUri}> } UNION { ?meeting rfu:inCanvasOf <${userUri}> }
  ?meeting rdfs:label ?label .
  OPTIONAL { ?meeting rfu:recurrenceType ?recurrenceType }
  OPTIONAL { ?meeting rfu:frequency ?frequency }
  OPTIONAL { ?meeting rfu:dayOfWeek ?dayOfWeek }
  OPTIONAL { ?meeting ex:startDate ?date }
  OPTIONAL { ?meeting rfu:meetingTime ?time }
  OPTIONAL { ?meeting schema:url ?meetingUrl }
  OPTIONAL { ?meeting rfu:minutesUrl ?minutesUrl }
  OPTIONAL { ?meeting rfu:location ?location }
  OPTIONAL { ?meeting ex:posX ?posX }
  OPTIONAL { ?meeting ex:posY ?posY }
  OPTIONAL {
    { ?meeting rfu:hasParticipant ?participant }
    UNION
    { ?meeting vivo:hasMember ?participant }
  }
  OPTIONAL {
    ?meeting rfu:hasSession ?session .
    OPTIONAL { ?session rfu:sessionDate ?sDate }
    OPTIONAL { ?session rfu:sessionNotes ?sNotes }
    OPTIONAL { ?session rfu:attendedBy ?sAttendee }
  }
}
```

### 5.2. Registrar Encuentro y Asistencia en la Bitácora (`rfu:MeetingSession`)
Almacena un encuentro realizado para una reunión periódica o puntual, vinculando los asistentes presentes (`rfu:attendedBy`).

```sparql
PREFIX rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#>
PREFIX rfu: <http://cientopolis.org/rfu/>

INSERT DATA {
  <${meetingUri}> rfu:hasSession <${sessionUri}> .
  <${sessionUri}> rdf:type rfu:MeetingSession ;
                  rfu:sessionDate "${date}" ;
                  rfu:sessionNotes "${notes}" ;
                  rfu:attendedBy <${participantUri}> .
}
```

---

## 6. Gestión del Motor de Inferencia en GraphDB (`server.js` / `App.tsx`)

### 6.1 Consultar el motor de inferencia (ruleset) activo (`GET /api/graphdb/ruleset`)
Obtiene el ruleset activo por defecto en el repositorio `researcherDB` mediante el vocabulario de sistema de Ontotext GraphDB (`http://www.ontotext.com/owlim/system#`).
*   **Archivo origen**: [server.js](file:///Users/dtorres/development/research-follow-up/server.js#L451)
*   **Query**:
    ```sparql
    PREFIX sys: <http://www.ontotext.com/owlim/system#>
    SELECT ?ruleset WHERE {
      _:s sys:defaultRuleset ?ruleset
    }
    ```

### 6.2 Cambiar el motor de inferencia entre RDFS-Plus (`rdfsplus-optimized`) y OWL-DL (`owl-max-optimized`) (`POST /api/graphdb/ruleset`)
Registra el ruleset en caso de no estar cargado, cambia el `sys:defaultRuleset` y dispara `sys:reinfer` para re-inferir todas las tripletas del repositorio con el motor seleccionado.
*   **Archivo origen**: [server.js](file:///Users/dtorres/development/research-follow-up/server.js#L485)
*   **Queries SPARQL Update de sistema**:
    ```sparql
    # 1. Registrar ruleset si aún no figura en sys:listRulesets
    PREFIX sys: <http://www.ontotext.com/owlim/system#>
    INSERT DATA { _:b sys:addRuleset "owl-max-optimized" }

    # 2. Establecer ruleset activo ("rdfsplus-optimized" o "owl-max-optimized")
    PREFIX sys: <http://www.ontotext.com/owlim/system#>
    INSERT DATA { _:b sys:defaultRuleset "owl-max-optimized" }

    # 3. Re-ejecutar inferencia sobre todo el grafo
    PREFIX sys: <http://www.ontotext.com/owlim/system#>
    INSERT DATA { _:b sys:reinfer [] }
    ```

---

## 7. Consola SPARQL Libre y Formatos de Salida (`#sidebarSemantic`)

La barra lateral derecha incluye un entorno de ejecución libre SPARQL accesible desde el botón **Consola SPARQL** (`#btnConsolaSparql`), permitiendo a investigadores y desarrolladores ejecutar consultas directas sobre GraphDB con soporte multiformato:

### 7.1 Consulta por Defecto
```sparql
PREFIX rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
PREFIX vivo: <http://vivoweb.org/ontology/core#>
PREFIX dblp: <https://dblp.org/rdf/schema#>

SELECT ?s ?p ?o WHERE {
  ?s ?p ?o .
} LIMIT 10
```

### 7.2 Formatos de Respuesta Soportados
*   **📊 Tabla Interactiva (`table`)**: Renderizado dinámico de encabezados y celdas HTML con truncado inteligente y tipografía de alto contraste (negro sobre fondos claros).
*   **📜 JSON Formateado (`json`)**: Respuesta estándar `application/sparql-results+json` indentada con resaltado.
*   **📄 CSV (`csv`)**: Valores separados por comas con opción rápida de copiado para análisis de datos tabulares.
*   **📑 TSV (`tsv`)**: Valores separados por tabulaciones ideal para pegar directamente en Google Sheets o Excel.

---

## 8. Tablero Kanban Personal Semántico (`KanbanPanel.tsx` / `ontologies/kanban.ttl`)

El tablero Kanban personal reutiliza la clase `tmo:Task` de la **NEPOMUK Task Model Ontology (TMO)** (compatible con el Pomodoro) y la extiende con la ontología OWL/Turtle `ontologies/kanban.ttl` (`PREFIX kanban: <http://cientopolis.org/rfu/kanban#>`):

- **`kanban:Board`**: Tablero personal por usuario (`rfu:createdBy <userUri>`).
- **`kanban:Column`** (`rdfs:subClassOf tmo:TaskState`): Columnas personalizables con `rdfs:label`, `kanban:columnIndex`, `kanban:columnColor` y `kanban:wipLimit` opcional.
- **`kanban:Card`** (`rdfs:subClassOf tmo:Task`): Tarjetas de tarea vinculadas a una columna (`kanban:inColumn`), orden (`kanban:cardOrder`), prioridad (`tmo:priority`), fecha límite (`tmo:dueDate`) y múltiples nodos del lienzo mediante subpropiedades de `rfu:involvesNode`:
  - `kanban:forProject` (Proyectos)
  - `kanban:involvesPerson` (Investigadores y Tesistas)
  - `kanban:aboutTopic` (Temáticas CSO)
  - `kanban:relatesToPublication` (Papers, Borradores y Tesis)
  - `kanban:relatesToEvent` (Reuniones, Conferencias y Revistas)
  - `kanban:relatesToResource` (Datasets, Carpetas, Mapas Mentales y otros recursos)

### 8.1 Consultar columnas y tarjetas del tablero personal
*   **Archivo origen**: [kanban.ts](file:///Users/dtorres/development/research-follow-up/frontend/src/utils/kanban.ts)
    ```sparql
    PREFIX rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#>
    PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
    PREFIX dcterms: <http://purl.org/dc/terms/>
    PREFIX tmo: <http://www.semanticdesktop.org/ontologies/2008/05/20/tmo#>
    PREFIX kanban: <http://cientopolis.org/rfu/kanban#>
    PREFIX rfu: <http://cientopolis.org/rfu/>

    SELECT DISTINCT ?task ?title ?description ?col ?cardOrder ?priority ?dueDate ?status ?involvedNode WHERE {
      <${boardUri}> kanban:hasColumn ?col .
      ?task rdf:type tmo:Task ;
            rfu:createdBy <${userUri}> ;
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
    ```

### 8.2 Inicializar tablero personal y columnas por defecto (`buildInitDefaultBoardMutation`)
Crea automáticamente el `kanban:Board` personal del usuario y las 4 columnas iniciales (*Por hacer*, *En progreso*, *En revisión*, *Hecho*) la primera vez que ingresa a la pestaña Kanban.
    ```sparql
    PREFIX rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#>
    PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
    PREFIX kanban: <http://cientopolis.org/rfu/kanban#>
    PREFIX rfu: <http://cientopolis.org/rfu/>

    INSERT DATA {
      <${boardUri}> rdf:type kanban:Board ;
        rdfs:label "Tablero Kanban Personal" ;
        rfu:createdBy <${userUri}> ;
        kanban:hasColumn <${colUri}> .
      <${colUri}> rdf:type kanban:Column ;
        rdfs:label "${label}" ;
        kanban:belongsToBoard <${boardUri}> ;
        kanban:columnIndex ${index} ;
        kanban:columnColor "${color}" ;
        rfu:createdBy <${userUri}> .
    }
    ```

### 8.3 Crear o editar tarjeta con asociaciones semánticas (`buildSaveCardMutation`)
Inserta (o actualiza transaccionalmente con `DELETE/INSERT`) la tarjeta como `tmo:Task` + `kanban:Card`, registrando tanto `rfu:involvesNode` como la subpropiedad semántica específica según el tipo RDF de cada nodo del lienzo vinculado.
    ```sparql
    PREFIX rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#>
    PREFIX dcterms: <http://purl.org/dc/terms/>
    PREFIX tmo: <http://www.semanticdesktop.org/ontologies/2008/05/20/tmo#>
    PREFIX kanban: <http://cientopolis.org/rfu/kanban#>
    PREFIX rfu: <http://cientopolis.org/rfu/>

    INSERT DATA {
      <${taskUri}> rdf:type tmo:Task ;
        rdf:type kanban:Card ;
        dcterms:title "${title}" ;
        dcterms:description "${description}" ;
        kanban:inColumn <${colUri}> ;
        kanban:cardOrder ${order} ;
        tmo:priority "${priority}" ;
        rfu:taskStatus "${status}" ;
        rfu:createdBy <${userUri}> ;
        rfu:involvesNode <${nodeUri}> ;
        kanban:forProject <${nodeUri}> .
    }
    ```

### 8.4 Mover tarjeta entre columnas (`buildMoveCardMutation`)
Actualiza `kanban:inColumn`, `kanban:cardOrder` y sincroniza `rfu:taskStatus` (`"completed"` cuando se mueve a una columna de cierre como *Hecho*/*Done*, `"pending"` en el resto).
    ```sparql
    PREFIX kanban: <http://cientopolis.org/rfu/kanban#>
    PREFIX rfu: <http://cientopolis.org/rfu/>

    DELETE {
      <${taskUri}> kanban:inColumn ?oldCol ;
                   kanban:cardOrder ?oldOrder ;
                   rfu:taskStatus ?oldStatus .
    }
    INSERT {
      <${taskUri}> kanban:inColumn <${targetColUri}> ;
                   kanban:cardOrder ${newOrder} ;
                   rfu:taskStatus "${newStatus}" .
    }
    WHERE {
      OPTIONAL { <${taskUri}> kanban:inColumn ?oldCol }
      OPTIONAL { <${taskUri}> kanban:cardOrder ?oldOrder }
      OPTIONAL { <${taskUri}> rfu:taskStatus ?oldStatus }
    }
    ```






