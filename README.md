# DireAtento — Seguimiento atento de sus investigaciones

Un lienzo interactivo y visual (**Spatial Semantic Canvas**) maquetado sobre un backend semántico gobernado por ontologías OWL y almacenado en un Triplestore RDF (**Ontotext GraphDB**). Diseñado con la identidad **DireAtento** para acompañar el progreso de tesistas, investigaciones, proyectos y publicaciones de forma estructurada, cercana y atenta.

---

## 🏗️ Arquitectura del Sistema

El sistema cuenta con una arquitectura de 3 capas modulares:

1.  **Frontend Visual (Vite + React + TS)**: Interfaz gráfica libre tipo mindmap/pizarra interactiva. Soporta arrastrar y soltar (drag & drop) nodos, zoom/paneo del lienzo y trazado dinámico de líneas conectoras SVG.
2.  **UI Tagging (Modularidad CSS/JS)**: Cada componente visual posee identificadores unívocos (`#canvasMain`, `#nodeInvestigador`, `#nodeTesista`, `#nodeProyecto`, `#nodePaper`, `#nodeTopicCSO`, `#inspectorSemantico`, `#sidebarSemantic`) para modificaciones directas de maquetación y estilos. En modo desarrollo (`npm run dev`), los IDs de estos componentes se muestran flotantes sobre cada elemento.
3.  **Backend Semántico (Express Proxy + GraphDB)**: Servidor en Node.js que expone un proxy SPARQL transparente. Encarrila de forma automática las consultas (`SELECT`/`ASK`) y las mutaciones (`INSERT`/`DELETE`) hacia Ontotext GraphDB, manteniendo la consistencia e integridad referencial del grafo.

---

## 📂 Estructura del Proyecto

```text
research-follow-up/
├── ontologies/                # Ontologías OWL/TTL del dominio académico y gestión de tareas
│   ├── vivo.owl               # Core de investigadores, tesistas, filiaciones
│   ├── dblp-schema.ttl        # Estructura de publicaciones y venues
│   ├── CSO.3.5.ttl            # Vocabulario de Ciencias de la Computación
│   └── kanban.ttl             # Extensión OWL/TMO para tableros Kanban personales y tareas
├── frontend/                  # Aplicación de cliente (SPA React + Vite)
│   ├── src/
│   │   ├── App.tsx            # Lógica interactiva del canvas y SVG overlays
│   │   ├── index.css          # Estilos premium claros (light theme)
│   │   └── main.tsx           # Punto de entrada de React
│   ├── vite.config.ts         # Configuración del servidor de desarrollo y proxy API
│   └── package.json           # Dependencias de frontend
├── server.js                  # Servidor backend Express (Proxy SPARQL)
├── import_ontologies.py       # Script autónomo en Python para subir ontologías a GraphDB
├── docker/                    # Configuración aislada de Docker para despliegue en producción
│   ├── Dockerfile             # Build multi-etapa (Frontend Vite + Backend Express)
│   ├── docker-compose.yml     # Orquestación de GraphDB + App con persistencia
│   ├── .env.production.example# Plantilla de variables para entorno productivo
│   ├── deploy.sh              # Script de actualización gradual sin caídas
│   └── README.md              # Guía detallada de puesta en producción y rollback
├── package.json               # Dependencias de backend
├── .env.example               # Plantilla de variables de entorno
└── .env.local                 # Configuración de credenciales locales (excluido de Git)
```

---

## 🚀 Requisitos e Instalación

### Prerrequisitos
*   **Node.js**: v18 o superior (se recomienda v26.6.0).
*   **Python**: v3.9 o superior (para el script de carga de ontologías).
*   **GraphDB**: Instancia de Ontotext GraphDB activa localmente (generalmente en `http://localhost:7200`) con un repositorio llamado `researcherDB` (u otro especificado en la configuración).

### Paso 1: Configurar Variables de Entorno
Copia la plantilla `.env.example` y renómbrala a `.env.local` en la raíz del proyecto:
```bash
cp .env.example .env.local
```
Edita `.env.local` con las credenciales y el motor de inferencia de tu GraphDB local:
```env
GRAPHDB_URL=http://localhost:7200
GRAPHDB_REPOSITORY=researcherDB
GRAPHDB_USER=tu_usuario
GRAPHDB_PASSWORD=tu_clave
# Motor de inferencia inicial: 'rdfsplus-optimized' (por defecto) o 'owl-max-optimized' (OWL-DL)
GRAPHDB_RULESET=rdfsplus-optimized
```

### Paso 2: Instalar Dependencias
Instala los paquetes en el backend y el frontend:
```bash
# Instalar en backend (raíz del proyecto)
npm install

# Instalar en frontend
cd frontend
npm install
cd ..
```

### Paso 3: Cargar Ontologías en GraphDB
Ejecuta el script de carga en Python para subir los esquemas `VIVO`, `DBLP`, `CSO` y `KANBAN` directamente a tu base de datos:
```bash
python3 import_ontologies.py
```
*Si ya tenés un entorno funcionando y solo querés cargar la ontología del Kanban sin re-subir el resto ni tocar tus datos:*
```bash
python3 import_ontologies.py --only=kanban
```
*Si las credenciales y el servidor están corriendo, verás el mensaje de conexión exitosa e importación correcta (HTTP 204).*
> 💡 **Blanqueo / Reset y elección del motor de inferencia desde línea de comandos**:
> * Para limpiar completamente el repositorio en GraphDB y volver a importar las ontologías desde cero:
>   ```bash
>   python3 import_ontologies.py --reset
>   ```
> * Para indicar o cambiar el motor de inferencia a **OWL-DL** (`owl-max-optimized`) o **RDFS-Plus** (`rdfsplus-optimized`) durante la carga:
>   ```bash
>   python3 import_ontologies.py --owl-dl
>   # o bien:
>   python3 import_ontologies.py --ruleset=rdfsplus-optimized
>   ```

---

## 💻 Ejecución en Modo Desarrollo

Levanta ambos servidores para disfrutar del Hot Module Replacement (HMR) y desarrollo ágil:

1.  **Iniciar Servidor Backend (API)**:
    En la raíz del proyecto, ejecuta:
    ```bash
    npm run dev
    ```
    El servidor Express arrancará en `http://localhost:3000` redirigiendo peticiones SPARQL a GraphDB.

2.  **Iniciar Servidor Frontend (Vite)**:
    En otra terminal, ve a la carpeta `frontend/` y ejecuta:
    ```bash
    cd frontend
    npm run dev
    ```
    La aplicación web se abrirá automáticamente en:
    ```text
    http://localhost:5173
    ```

---

## 🎨 Funcionalidades Destacadas del Canvas

*   **Panel Lateral Compacto de Filtros Visuales (`#canvasFilterPanel`)**:
    *   Ubicado de forma discreta y plegable en el costado izquierdo del lienzo (`~204px` expandido o botón mínimo al colapsar).
    *   Permite a cada usuario marcar o desmarcar en tiempo real qué **tipos de tarjetas** (Investigadores, Tesistas, Proyectos, Papers, Tesis, Tópicos CSO, Reuniones, etc.) y qué **tipos de propiedades/relaciones** (`vivo:advisor`, `dct:subject`, `dblp:authoredBy`, etc.) desea visualizar u ocultar en el lienzo sin alterar la base de conocimiento en GraphDB.
    *   Las preferencias de visibilidad se guardan por usuario en `localStorage` (`direatento_canvas_filters_<uid>`).
*   **Tablero Kanban Personal Semántico (`#kanbanPanel`)**:
    *   Accesible desde la pestaña **📋 Kanban** en la barra superior, aislado en el espacio personal de cada usuario (`rfu:createdBy`).
    *   **Modelado Ontológico (`TMO` + `ontologies/kanban.ttl`)**: Reutiliza `tmo:Task` (compatible con el temporizador Pomodoro) y lo extiende con `kanban:Board`, `kanban:Column` (`rdfs:subClassOf tmo:TaskState`), `kanban:Card`, `kanban:inColumn`, `kanban:columnIndex`, `kanban:columnColor`, `kanban:wipLimit`, `tmo:priority` y `tmo:dueDate`.
    *   **Columnas 100% Personalizables**: Inicializa automáticamente 4 columnas (*Por hacer*, *En progreso*, *En revisión*, *Hecho*) que cada usuario puede crear, renombrar, cambiar de color, reordenar (`◀` / `▶`), configurar con límite WIP o eliminar (migrando sus tarjetas de forma segura).
    *   **Tarjetas Vinculables a Cualquier Nodo del Lienzo**: Cada tarjeta admite múltiples nodos de cualquier categoría del lienzo (Proyectos, Investigadores, Tesistas, Temáticas CSO, Papers, Borradores, Tesis, Reuniones, Datasets, etc.), asignando automáticamente la subpropiedad semántica correspondiente de `rfu:involvesNode` (`kanban:forProject`, `kanban:involvesPerson`, `kanban:aboutTopic`, `kanban:relatesToPublication`, `kanban:relatesToEvent`, `kanban:relatesToResource`).
    *   **Interacción Fluida y Filtros**: Movimiento entre columnas mediante **Drag & Drop** o botones rápidos `◀` / `▶`, además de filtros en tiempo real por texto, categoría de nodo, nodo específico del lienzo y prioridad.
*   **Selector de Temas Visuales del Lienzo (`#btnSelectorTema`)**:
    *   Permite alternar instantáneamente entre **5 paletas de color curadas** con persistencia automática en `localStorage` (`canvas_theme`):
        1. **☀️ DireAtento Clásico (`classic`)**: Marfil editorial claro con acentos azul noche y cobre cálido.
        2. **🌙 Noche Científica (`dark-slate`)**: Pizarra oscura de baja fatiga visual (`#0B1120`), acento cian brillante (`#38BDF8`) y tarjetas en pizarra profunda (`#1E293B`) con texto claro de alto contraste.
        3. **📜 Manuscrito Sepia (`warm-sepia`)**: Estilo pergamino cálido (`#ECE3CF`), conectores terracota/nogal y tarjetas marfil crema (`#FEFAF0`).
        4. **🌿 Menta Nórdica (`fresh-sage`)**: Verde salvia nórdico relajante (`#E5ECE9`), conectores pino (`#52796F`) y tarjetas suaves (`#F8FCFA`).
        5. **🔳 Monocromo Minimalista (`monochrome`)**: Fondo blanco neutro (`#F3F4F6`), nodos blancos nítidos y alto contraste para foco extremo.
    *   Sincroniza dinámicamente el fondo del lienzo `#canvasMain`, la cuadrícula de puntos, las aristas y flechas SVG (`marker#arrow`), las etiquetas badge flotantes y todas las tarjetas de nodo según su tipo ontológico.
*   **Modo Foco para Flechas y Aristas Semánticas (`#btnModoFoco`)**:
    *   Controla la proliferación visual de aristas en grafos con alta densidad de conexiones.
    *   En **Modo Foco**, las flechas se contraen al nodo origen y se expanden dinámicamente bajo demanda al pasar el cursor (hover), seleccionar el nodo o arista, o fijar un nodo.
*   **Búsqueda y Filtro en Selección de Relaciones Semánticas**:
    *   En el modal "Elegir Relación", incluye campos de búsqueda en tiempo real tanto para filtrar entre la totalidad de nodos destino del grafo como para filtrar entre los predicados y ontologías sugeridas.
*   **Lienzo Infinito y Navegación Espacial**: Diseño optimizado con paneo, zoom y grilla de puntos interactiva adaptada al tema activo.
*   **Deduplicación Semántica**: Si un recurso del Triplestore posee múltiples tipos RDF redundantes, el canvas renderiza una **única tarjeta unificada** priorizando los tipos de la ontología `VIVO`.
*   **Interacción de Conexión Inteligente**: Al hacer clic en "Conectar Nodos", el sistema sugiere los predicados correctos basándose en las clases origen y destino:
    *   `Investigador` $\rightarrow$ `Tesista`: sugiere `vivo:advisor`.
    *   `Tesista` $\rightarrow$ `Proyecto`: sugiere `vivo:contributorTo`.
    *   `Paper` $\rightarrow$ `Tesista`: sugiere `dblp:authoredBy`.
    *   `Paper` $\rightarrow$ `Tópico CSO`: sugiere `dct:subject`.
*   **Persistencia de Coordenadas**: Al arrastrar nodos, sus nuevas posiciones se actualizan en GraphDB usando los predicados auxiliares `ex:posX` y `ex:posY`.
*   **Eliminación Diferenciada de Nodos (Catálogo Compartido vs. Específicos del Lienzo)**:
    *   Si se elimina en el lienzo un **nodo del catálogo compartido** (*Conferencia*, *Revista*, *Tópico CSO*, *Investigador*, *Tesista de Posgrado*, *Tesista de Grado*, *Dataset*, *Archivo* o *Proyecto*), únicamente se desvincula del lienzo actual (`rfu:inCanvasOf`, `rfu:createdBy`, `rfu:associatedResearcher` y sus aristas en ese lienzo), preservándolo en el catálogo general para toda la aplicación (incluso cuando quien elimina en el lienzo tiene rol `SuperAdmin`).
    *   Si se elimina un **nodo específico creado por un usuario** (*Paper a escribir*, *Paper*, *Tesis*, *Mapa Mental*, *Reunión*, *Carpeta*, *Diagrama*, *Rol*), se borra por completo del Triplestore (`DELETE WHERE`) junto con sus conexiones.
*   **Inspector Semántico Modal Avanzado (`#inspectorSemantico`)**:
    *   **Layout Centrado con Backdrop**: Oclusión traslúcida y difuminada (`backdrop-filter`) que aísla visualmente el canvas al abrir las propiedades para concentrarse en la edición.
    *   **Organización Colapsable**: Paneles plegables divididos en *Datos Básicos* (label editable), *Propiedades de la Ontología* (campos específicos y dinámicos) e *Metadatos del Sistema* (URIs y tipo RDF de sólo lectura con opción de copiado al portapapeles).
    *   **Edición Dinámica Híbrida**: Muestra de forma inteligente propiedades sugeridas según la clase (ej. correos para tesistas, DOIs para papers, etc.) y ofrece un selector asíncrono para añadir otras propiedades datatype encontradas en GraphDB o personalizables por URI.
    *   **Validadores y Prevención de Errores**: Filtros RegExp en tiempo real y al guardar para formatos de correo electrónico, números enteros de año, fechas YYYY-MM-DD y DOIs normalizados.
    *   **Persistencia Semántica Limpia**: Operación transaccional `DELETE/INSERT` que actualiza los triples modificados y depura propiedades vacías en el triplestore.
*   **Integración de Tesis Semánticas (PhD Thesis & Magister)**:
    *   **Modelado Semántico**: Ambos tipos de tesis se asocian bajo la clase estándar de VIVO `bibo:Thesis` y se diferencian semánticamente en el triplestore mediante el atributo `<http://cientopolis.lifia.info.unlp.edu.ar/rfu/resource/thesisType>` con valor `"PhD Thesis"` o `"Magister"`.
    *   **Estilos Diferenciados**:
        *   Tesis Doctoral (`#nodeTesisDoctoral`): Tarjeta visual con borde naranja melocotón (`#fe640b`).
        *   Tesis de Maestría (`#nodeTesisMaestria`): Tarjeta visual con borde amarillo ámbar (`#df8e1d`).
    *   **Regla de Conectores**: Al vincular la Tesis con un Alumno en el Canvas, el sistema sugiere y graba automáticamente la relación `dblp:authoredBy` (Tesis $\rightarrow$ `authoredBy` $\rightarrow$ Alumno).
*   **Temporizador Pomodoro Avanzado (`#sidebarPomodoro`)**:
    *   **Interfaz de Alta Fidelidad (UX)**: Panel deslizable en la parte derecha con un arco circular dinámico SVG que se reduce y cambia de color en tiempo real (rojo para Trabajo, verde para Recreo).
    *   **Sonido de Foco (Tic-Tac)**: Sonido opcional y alternado (Tic/Tac en segundos pares/impares) sintetizado nativamente en tres alternativas: *Clásico (Seno)*, *Madera (Woodblock)* y *Moderno (Cepillo)*.
    *   **Alertas y Notificaciones**: Generación de alarmas sonoras e integración de notificaciones nativas de escritorio (Push) del sistema operativo al concluir los ciclos.
    *   **Flujo Inteligente**: Opciones de inicio automático de descansos o trabajo consecutivo y almacenamiento persistente del contexto de audio para prevenir desconexiones y asegurar un funcionamiento continuo de alta fidelidad.
*   **Agenda de Reuniones y Seguimiento de Dirigidos (`📅 Agenda / Reuniones`)**:
    *   **Reuniones Periódicas y Puntuales (`vivo:Meeting`)**: Permite definir tanto encuentros recurrentes (`semanal`, `quincenal`, `mensual` con día de la semana y horario) como reuniones de fecha única.
    *   **Vinculación con Dirigidos (`rfu:hasParticipant`)**: Selección múltiple de tesistas de grado (`vivo:UndergraduateStudent`), tesistas de posgrado (`vivo:GraduateStudent`) e investigadores (`vivo:FacultyMember`) sincronizada directamente con los nodos y relaciones del lienzo.
    *   **Bitácora de Sesiones y Asistencia (`rfu:MeetingSession`)**: Historial por cada encuentro con registro de fecha, notas/minutas de avance y control de asistencia por participante (`rfu:attendedBy`), además de enlaces directos a videollamadas (Meet/Zoom) y documentos compartidos.
*   **Panel de Gestión del Catálogo Compartido (`👑 Gestión del Catálogo - Admin`)**:
    *   Vista administrativa exclusiva para usuarios `SuperAdmin` que agrupa en pestañas las entidades globales del sistema (*Conferencias*, *Revistas*, *Tópicos CSO*, *Investigadores*, *Tesistas de Posgrado*, *Tesistas de Grado*, *Datasets*, *Archivos* y *Proyectos*), permitiendo búsqueda en tiempo real, alta, edición in-situ y eliminación controlada en GraphDB bajo el espacio de nombres institucional `http://cientopolis.lifia.info.unlp.edu.ar/rfu/resource/`.
    *   **Atributos específicos por categoría**: Los campos de **Ranking / Cuartil** (`bibo:rank`) y **Mes de Deadline** (`ex:submissionDeadlineMonth`) se habilitan únicamente para *Conferencias* y *Revistas*, mientras que para *Investigadores* y *Tesistas* se gestionan correo electrónico (`vivo:email`), foto de perfil (`schema:image`), enlace al perfil institucional (`schema:url`) y temáticas (`dcterms:subject`).
    *   **Carga Automática desde Memorias@LIFIA (`🏛️ Carga Automática desde Memorias@LIFIA`)**: Herramienta para SuperAdmin que consulta el directorio oficial `https://memorias.lifia.ar/members` (`GET /api/lifia-members`), detecta automáticamente el rol ontológico (`vivo:FacultyMember`, `vivo:GraduateStudent` o `vivo:UndergraduateStudent`), y sincroniza en lote nombres, cargos, correos, líneas de investigación y enlaces externos a sus fotos de perfil en GraphDB usando URIs `http://cientopolis.lifia.info.unlp.edu.ar/rfu/resource/<NombreApellido>`.
    *   **Blanqueo / Reset de Base de Datos (`🧹 Blanquear Base de Datos`)**: Permite al SuperAdmin vaciar con confirmación de seguridad (`BLANQUEAR`) todos los recursos de aplicación, personas importadas, lienzos de usuarios, reuniones y tareas (`POST /api/admin/reset-db`), conservando intactas las ontologías base (`VIVO`, `DBLP` y `CSO`).
*   **Fotos de Perfil de Personas (`schema:image`)**:
    *   Los nodos de personas (*Investigadores*, *Tesistas de Posgrado* y *Tesistas de Grado*) muestran su foto de perfil circular en las tarjetas del lienzo, en el catálogo y en el inspector semántico.
    *   Soporta tres fuentes de vinculación rápida (almacenando siempre **únicamente la URL externa** en GraphDB bajo el predicado `http://schema.org/image`, sin guardar binarios ni Base64 en la base):
        1. **🌐 URL Web**: Enlace directo a cualquier imagen pública (`https://...`).
        2. **🔵 Cuenta Google**: Vinculación con un clic al avatar de la cuenta Google autenticada en Firebase (`user.photoURL`).
        3. **🏛️ Directorio Memorias@LIFIA**: Buscador integrado conectado a `https://memorias.lifia.ar/members`.
*   **Selector de Motor de Inferencia en GraphDB (`⚙️ Configuración General`)**:
    *   Permite activar/desactivar la inferencia en las consultas del lienzo (`infer=true` / `infer=false`) y **cambiar en caliente el motor de razonamiento (ruleset)** activo del repositorio `researcherDB` en Ontotext GraphDB (`GET/POST /api/graphdb/ruleset`) entre:
        1. **`rdfsplus-optimized` (RDFS-Plus — Motor por defecto)**: Razonador ligero con soporte para jerarquías RDFS, propiedades inversas (`owl:inverseOf`), simétricas y transitivas.
        2. **`owl-max-optimized` (OWL-DL / OWL-Max)**: Razonador expresivo OWL-DL con soporte para equivalencia de clases, restricciones de propiedades y axiomas OWL completos, ejecutando automáticamente `sys:reinfer` al cambiar de motor.
*   **Modo Foco y Contracción Visual de Flechas (`#btnModoFoco`, `#btnToggleModoFoco`)**:
    *   **Limpieza Visual Inteligente**: En grafos con alta densidad de conexiones, el Modo Foco contrae las flechas que no estén en interacción activa hacia el interior de su nodo de origen, evitando la proliferación excesiva de líneas en el lienzo.
    *   **Insignia de Origen (Hub Badge)**: Cada nodo con relaciones salientes muestra una cápsula compacta en su base (ej. `↗ 3 relaciones` / `↗ 1 relación`).
    *   **Despliegue Bajo Demanda (Hover y Selección)**: Al posar el puntero del mouse sobre un nodo (`hover`) o seleccionarlo con un clic, sus relaciones se despliegan suavemente conectando con sus nodos destino.
    *   **Fijación Permanente con Pin (`📌`)**: Al hacer clic en la insignia del nodo, este queda anclado en estado expandido sin importar qué otra parte del grafo se consulte.
    *   **Persistencia de Estado**: La preferencia (`🎯 Modo Foco: Activo` o `🌐 Flechas: Todas`) se guarda en `localStorage` (`canvas_focus_mode`).
*   **Búsqueda y Filtrado en la ventana "Elegir Relación" (`#modalElegirRelacion`)**:
    *   **Buscador de Nodos Destino**: Menú desplegable interactivo con filtro en tiempo real para encontrar el nodo con el que se desea conectar por nombre, tipo ontológico (Investigador, Tesista, Paper, Conferencia, Proyecto) o URI.
    *   **Buscador de Relaciones Semánticas**: Filtro dedicado para hallar rápidamente predicados por nombre, descripción o categoría (*Publicaciones y Venues*, *VIVO*, *DBLP*, *RFU*).
    *   **Accesibilidad y Fluidez**: Cierre con tecla `Escape`, clic exterior y sincronización nativa de formularios.
*   **Gestión Avanzada de Conectores y Relaciones Bidireccionales**:
    *   **Detección de Bidireccionalidad**: El inspector semántico detecta automáticamente si una relación entre dos nodos está presente en ambos sentidos (ej. `vivo:advisor` cruzado).
    *   **Inversión de Dirección (`🔄 Invertir Dirección`)**: Permite cambiar el sentido de una relación (de $A \rightarrow B$ a $B \rightarrow A$) en una única operación atómica `DELETE/INSERT` en GraphDB sin necesidad de recrear la arista manualmente.
    *   **Eliminación en Ambos Sentidos (`🗑️ Eliminar en ambos sentidos`)**: Depura ambas direcciones de la relación con un solo clic.
*   **Consola SPARQL Redimensionable y Multiformato (`#sidebarSemantic`, `#btnConsolaSparql`)**:
    *   **Panel Lateral Ajustable**: Permite redimensionar el ancho del editor arrastrando el borde izquierdo con el mouse (`resize handle`) para trabajar cómodamente en consultas complejas.
    *   **Tipografía de Alto Contraste**: Texto en color negro definido tanto para el editor SPARQL como para los visores de resultados.
    *   **Formatos de Salida Flexibles**: Selector de visualización entre **Tabla interactiva** (columnas dinámicas), **JSON**, **CSV** y **TSV** para exportar datos hacia hojas de cálculo o scripts.
*   **Pomodoro con Sonidos Mecánicos y Frecuencia Calibrada**:
    *   Nuevos sonidos mecánicos analógicos que emulan fielmente el tic-tac de un reloj de cocina / temporizador mecánico.
    *   Soporte para audio continuo en bucle (`loop`) durante todo el ciclo de concentración con volumen calibrado para asegurar audibilidad óptima sin distorsión.

---

## 🐳 Despliegue en Producción con Docker y Actualización Gradual

Toda la configuración para contenedorizar la aplicación se encuentra aislada en la carpeta [`docker/`](docker/README.md) para mantener limpia la raíz del proyecto.

### Arquitectura de Producción (`docker/docker-compose.yml`)
1. **`graphdb` (`ontotext/graphdb:10.7.0`)**: Base de datos RDF con volumen persistente (`direatento_graphdb_data`) para garantizar que tus grafos, reuniones, tesistas y ontologías no se pierdan nunca al actualizar el código.
2. **`app` (`docker/Dockerfile`)**: Imagen **multi-etapa** que compila el frontend de React/Vite (`frontend/dist`) y lo sirve directamente desde el mismo servidor Express (`server.js`), publicado en el puerto externo configurado en `PORT` (por defecto **`8080`**, o `80`), incluyendo monitoreo automático en `/api/health`.

### Pasos Rápidos para Producción (en un servidor Linux limpio)
1. **Instalar Docker, clonar el repositorio y configurar `docker/.env.production`:**
   ```bash
   cp docker/.env.production.example docker/.env.production
   ```
   Completa en `docker/.env.production` el puerto público (`PORT=8080` o `PORT=80`) y los identificadores web de tu proyecto de **Firebase Authentication** (plan gratuito *Firebase Spark*). No es necesario guardar contraseñas en texto plano en este archivo.
2. **Levantar el entorno completo por primera vez:**
   ```bash
   cd docker
   docker compose --env-file .env.production up -d --build
   ```
3. **Crear el repositorio `researcherDB` en GraphDB (`http://<IP>:7200`) y cargar las ontologías:**
   ```bash
   cd ..
   python3 import_ontologies.py
   ```
4. **Ingresar como SuperAdmin:**
   Regístrate o inicia sesión en `http://<IP>:8080` con el correo `admin@cientopolis.org` (o el configurado en `SUPERADMIN_EMAIL`) para habilitar automáticamente el panel de administración.
5. **Actualizar gradualmente sin reiniciar la base de datos:**
   Cada vez que subas mejoras al repositorio Git, ejecuta:
   ```bash
   ./docker/deploy.sh
   ```
   Este script descarga los últimos cambios (`git pull`), recompila la imagen `app` y reemplaza **únicamente** el contenedor web (`--no-deps app`) sin detener ni reiniciar GraphDB.

👉 Consulta la [**Guía Completa Paso a Paso (Linux desde cero, Firebase, Puertos y Rollback) en `docker/README.md`**](docker/README.md).

---

## 🔒 Seguridad y Buenas Prácticas

*   **Control de Acceso Basado en Claims (`checkSuperAdmin`)**: El rol de SuperAdmin se verifica exclusivamente mediante *custom claims* firmados en el token de Firebase (`admin: true` o `superadmin: true`), evitando escaladas de privilegio por coincidencia de correo electrónico. Operaciones sensibles como la administración de usuarios, el blanqueo de base de datos y el cambio del motor de inferencia (`POST /api/graphdb/ruleset`) exigen este rol.
*   **Provisión Segura en Producción**: Si `NODE_ENV=production` y `SUPERADMIN_PASSWORD` está ausente, tiene menos de 12 caracteres o conserva el valor por defecto, el servidor omite la creación automática del usuario SuperAdmin.
*   **CORS Restringido**: Por defecto no se habilitan orígenes cruzados abiertos; si se requiere acceso desde dominios externos, se configuran explícitamente en la variable de entorno `CORS_ORIGINS` (lista separada por comas).
*   **Escapado y Validación SPARQL (`frontend/src/utils/sparql.ts`)**: Toda entrada de usuario que se incorpora en consultas SPARQL utiliza los constructores tipados `lit()`, `iri()`, `httpIri()`, `num()` e `isValidUriSuffix()` conforme a la gramática SPARQL 1.1 (`ECHAR` e `IRIREF`), previniendo inyecciones por comillas, barras invertidas o cierre prematuro de IRIs.
*   **Clasificación Precisa de Consultas (`server/security.js`)**: El proxy `/api/sparql` distingue consultas de lectura (`SELECT`, `ASK`, `CONSTRUCT`, `DESCRIBE`) de operaciones de actualización (`UPDATE`) ignorando comentarios, literales entre comillas e IRIs.

---

## 🔍 Consultas SPARQL
Para conocer en detalle todas las consultas y mutaciones SPARQL que el sistema utiliza para interactuar con GraphDB (nodos, aristas, inspector semántico y tareas del Pomodoro), consulta la [**Documentación de Consultas SPARQL**](SPARQL_QUERIES.md).
