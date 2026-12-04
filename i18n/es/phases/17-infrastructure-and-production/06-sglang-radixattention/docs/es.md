# Prefijo-Cache Servir  RadixAttención y KV Reutilización

> Trata el caché KV como un recurso reutilizable de primera clase almacenado en un árbol de radix, y cambia la programación con él: en lugar de FCFS (primero en llegar, primero en servido), la política predeterminada de vLLM, un cronista consciente de caché prioriza las solicitudes con prefijos compartidos más largos  efectivamente un cruce de radix de primera profundidad para que las ramas calientes permanezcan residentes en HBM. SGLang es el motor que construyó en torno a esta idea. Su documento informa hasta 6,4 veces más alto rendimiento que los sistemas de referencia de 2023 en sus tareas de referencia, con tasas de caché de entre el 50% y el 99%. La documentación de SGLang dice que funciona en más de 400.000 GPU. La cuestión es que la ganancia se evapora cuando el ordenado prefijo es inconsistente.

**Type:** Learn
**Languages:** Python, TypeScript (stdlib, toy radix-tree cache + cache-aware scheduler)
**Prerequisites:** Phase 17 · 04 (Serving Engine Internals), Phase 14 (Agentic RAG)
**Time:** ~75 minutes

## Objetivos de aprendizaje

- Diagrama RadixAttención: cómo se almacenan los prefijos en un árbol radix y cómo los bloques KV se comparten entre secuencias enraizadas en la misma rama.
- Explica la programación consciente de la caché y por qué FCFS es incorrecto para el tráfico pesado de prefijos.
- Calcule la velocidad esperada para una carga de trabajo dada la velocidad de impacto del prefijo-cache y la distribución de longitud rápida.
- Nombre la disciplina de orden de inmediato que hace que el número 6.4x real vs una ventaja perdida.

## El problema

Un motor de servicio sin caché de prefijos trata el prompt de cada solicitud como opaco. Incluso cuando 5,000 solicitudes de RAG comienzan con el mismo mensaje de sistema de 2,000 tokens más el mismo preámbulo de recuperación, preempla ese prefijo de 2,000 tokens 5,000 veces. La GPU hace el mismo trabajo una y otra vez. Ese fue el estado del servicio de código abierto cuando SGLang fue publicado en 2023. vLLM ha tenido Caching automático de prefijos desde v0.4.0 (marzo 2024), y vLLM actual lo activa por defecto para los modelos que lo admiten.

La observación: las instrucciones en las cargas de trabajo de agente y RAG comparten prefijos largos casi siempre. Prometido de sistema, esquemas de herramientas, ejemplos de pocas tomas, encabezados de recuperación, historial de conversaciones  todo se repite a través de las solicitudes. Si guardaste la caché KV para ese prefijo una vez y lo utilizaste de nuevo, no lo volverías a preemplar.

RadixAttention hace exactamente esto. Los tokens se indexan en un árbol radix; cada nodo posee bloques KV para la secuencia de tokens en su camino desde la raíz. Una nueva solicitud camina por el árbol: cualquier nodo cuyo token coincide reutiliza los bloques KV de ese nodo. El costo de preempleo se vuelve proporcional al sufijo "nuevo", no al pedido completo.

El reto es la programación. Si dos solicitudes comparten un prefijo de 2,000 tokens y un tercero comparte solo 200 tokens del mismo prefijo, desea servir las dos solicitudes compartidas por mucho tiempo juntas para que el prefijo largo permanezca en HBM. FCFS hace lo contrario  sirve a quien llegó primero, potencialmente desalojar la rama caliente antes de que la siguiente solicitud de prefijo largo llegue.

## El concepto

### El árbol de radix como índice de KV

Un árbol radix (trie compacto) almacena secuencias de tokens. Cada nodo posee un rango de tokens y los bloques KV calculados para ese rango.

```
root
 |- "You are a helpful assistant..."  (2,000 tokens, 124 KV blocks)
      |- "Context: <doc A>..."        (500 tokens, 31 blocks)
           |- "Question: Alice..."    (80 tokens, 5 blocks)
           |- "Question: Bob..."      (95 tokens, 6 blocks)
      |- "Context: <doc B>..."        (520 tokens, 33 blocks)
```

Una nueva solicitud viene con el sistema de respuesta + "Contexto: <doc A>" + "Preguntas: Carol". El programador camina: coincidencias de prefijos del sistema (124 bloques reutilizados), coincidencias de rama doc-A (31 bloques reutilizados), luego asigna bloques nuevos sólo para "Preguntas: Carol" (4 bloques). Costo de preempleo: 4 bloques de tokens nuevos. Sin el árbol: 160 bloques. ~40x ahorro en preempleo.

### Programación de almacenamiento en caché

La reutilización respaldada por Radix Tree no tiene sentido si el caché se descompone.

1. **Depth-first dispatch**Cuando se selecciona la siguiente solicitud de la cola, prefiere las solicitudes enraizadas en la misma rama que el conjunto de ejecución actual. Esto mantiene la rama caliente fijada.
2. **LRU at branch level, not block level**. Eliminar ramas enteras (a partir de las hojas más cortas utilizadas) en lugar de bloques individuales, para que la forma del caché coincida con la forma del radix.

Una solicitud compartiendo 2,000 tokens se sitúa detrás de una solicitud compartiendo 50, luego la rama de 2,000 tokens es desalojada para admitir la de 50 tokens.

### Números de referencia que debe memorizar

Todos menos los últimos provienen del documento SGLang (arXiv:2312.07104), que se midió en relación con los sistemas de referencia de 2023.

- Hasta 6,4 veces mayor rendimiento en las tareas del documento: control de agente, razonamiento lógico, puntos de referencia de pocos disparos, decodificación JSON, tuberías RAG y chat multicurso.
- Taxa de hits de caché en esos indicadores de referencia: 50% a 99%.
- Un mes de servicio en Chatbot Arena: 52.4% de la tasa de éxito para LLaVA-NeXT-34B y 74.1% para Vicuna-33B, que redujo la latencia de la primera ficha de Vicuna-33B en 1,7 veces en promedio.
- En comparación con el vLLM actual no hay una cifra de fuente primaria para memorizar. Ambos motores caché prefijos ahora, así que medir en su propio tráfico.
- Más de 400.000 GPUs ejecutan SGLang, según su documentación (leer diciembre 2026).

### El pedido te ha llegado .

Una ganancia de ese tamaño depende de un pedido de plantilla de instrucciones consistente. Si su cliente construye instrucciones como `[system, tools, context, history, question]`en algunas solicitudes y `[system, context, tools, history, question]`En otros, el árbol no puede encontrar el prefijo compartido. lo que parece un prefijo compartido para un humano son dos secuencias distintas para el árbol radix.

El levier de ingeniero: su plantilla de solicitud es una clave de caché. Fija el orden. Coloque todo lo inmutable (sistema, herramientas, esquemas) primero. Coloque el contexto de recuperación después. Coloque la pregunta del usuario último. No deje contenido dinámico en el prefijo.

La ablación del documento muestra por qué esto importa: una mayor tasa de caché conduce a un tamaño de lote más grande, un mayor rendimiento y una latencia más baja (Fig. 8).

Un estudio de caso informado: ProjectDiscovery escribió que mover contenido dinámico fuera del prefijo cachéable llevó su implementación de un 7% a una tasa de caché de 74% en un solo cambio.

### Donde RadixAttention gana y pierde

Las ganancias:
- RAG (el mismo preámbulo de recuperación, preguntas diferentes).
- Agentes (similes esquemas de herramientas, diferentes consultas).
- Habla con el sistema de alarma.
- Cargas de trabajo de voz/visión con preámbulos repetidos.

Perder (no hay prefijo compartido para reutilizar):
- Generación de una sola toma con instrucciones únicas (completamiento de código, chat abierto sin instrucción del sistema).
- Las instrucciones dinámicas donde cada solicitud intercaja contenido único en el prefijo.

### Por qué este es un problema de cronograma, no sólo un problema del núcleo

Se puede implementar el reutilización de KV como un truco del núcleo. La visión de SGLang es que el reutilización sólo paga si el programador mantiene el residente de la rama caliente. Una política ingenua de "reutilización si está disponible" hará que la caché se cargue bajo carga mixta. El programador indexado por árbol radix es lo que convierte el truco del núcleo en una ganancia de producción.

### Interacción con vLLM

Los dos sistemas no son competidores estrictos, y ambos prefijos de caché. vLLM añadió Automatic Prefix Caching en v0.4.0 (marzo 2024) detrás `--enable-prefix-caching`En el actual vLLM está activado por defecto para los modelos que lo admiten (controlado con v0.34.0, noviembre 2026; `--no-enable-prefix-caching`Los diseños difieren. vLLM hashes cada bloque KV junto con todo lo anterior y reutiliza la serie más larga de bloques completos al comienzo de un prompt; su cronómetro predeterminado es primero, primero. SGLang indexa el caché como un árbol radix.`--schedule-policy`es también`fcfs`(controlado con respecto a la versión v0.5.23, noviembre 2026); `--schedule-policy lpm`Para las cargas de trabajo dominadas por el reutilización de prefijos, prueba SGLang con `--schedule-policy lpm`Primero. para la distribución de propósito general sin patrones de prefijos fuertes, vLLM es el estándar.

```figure
roofline
```

## Usalo

`code/main.py`Implementa una caché KV de juguete radix-tree más un cronista con dos políticas: FCFS y caché-consciente. ejecuta la misma carga de trabajo a través de ambos, informa la tasa de impacto de prefijo-cache y el delta de rendimiento. Luego ejecuta una carga de trabajo "ordenando desordenado" para mostrar el colapso de ganancia.

El [Inside an LLM Serving GPU](https://aiengineeringfromscratch.com/inside-an-llm-serving-gpu?workload=shared&shared=4096)La máquina muestra la caché de radix en una ejecución real L4. Cuatro grupos tienen cada uno su propio prompt de sistema de tokens 4.096. La primera solicitud de un grupo calcula su prompt. Mientras que ese prompt se queda en la caché, las solicitudes posteriores del grupo solo computa la pregunta de 128 tokens.

## Envío

Esta lección produce`outputs/skill-radix-scheduler-advisor.md`. Dado una descripción de la carga de trabajo (forma de plantilla de solicitud, patrón de recuperación, número de inquilinos simultáneos), produce una receta de pedido de solicitud y una opción de no-entrada para la adopción de SGLang.

## Los ejercicios

1. - ¿ Qué ?`code/main.py`. Comparar FCFS y cache-consciente en la misma carga de trabajo. ¿De dónde viene el delta  ahorros de preempleo, ahorros de descifrado o retraso en la cola?
2. Modificar la carga de trabajo para que las instrucciones al azar permute `[system, tools, context]`¿Qué pasa con el ritmo de impacto?
3. Calcule el costo de HBM de mantener un sistema de 2,000 tokens de residencia rápida como una rama radix en Llama 3.1 8B. Compara con el costo de un lote de 16 secuencias sin reutilización de prefijos.
4. Lea el artículo de SGLang RadixAttention. Explique en tres frases por qué el desalojo de LRU en forma de árbol supera a LRU en forma de bloque bajo carga pesada de prefijo.
5. Un cliente informa sólo un 8% de tasa de caché. Nombre tres causas probables y el diagnóstico que se ejecutaría para cada uno.

## Términos clave

| Term | What people say | What it actually means |
|------|----------------|------------------------|
| RadixAttention | "the SGLang thing" | KV cache indexed as a radix tree so shared prefixes reuse blocks |
| Radix tree | "compact trie" | Tree where each node owns a token range and its KV blocks |
| Cache-aware scheduler | "hot-branch-first" | Scheduler that prefers requests sharing the resident branch |
| Prefix-cache hit rate | "how much of your prompt was free" | Fraction of prompt tokens served from reused KV blocks |
| FCFS | "first-come first-served" | Default scheduling that breaks prefix locality |
| Branch-level LRU | "evict the leaf" | Eviction policy matched to radix shape |
| Prompt template ordering | "the cache key" | The prompt's component order determines what the tree can share |
| System prompt pinning | "resident prefix" | Keep the immutable system portion pinned to avoid eviction thrash |

## Leer más

- [SGLang GitHub](https://github.com/sgl-project/sglang) fuente y documentos.
- [SGLang documentation](https://sgl-project.github.io/) Radix Atención y detalles de programación.
- [SGLang paper — Efficiently Programming Large Language Models (arXiv:2312.07104)](https://arxiv.org/abs/2312.07104) la referencia del diseño.
- [LMSYS blog — SGLang with RadixAttention](https://www.lmsys.org/blog/2024-01-17-sglang/) Números de referencia y razón del programador.
- [vLLM — Automatic Prefix Caching](https://docs.vllm.ai/en/latest/features/automatic_prefix_caching/) Implementación basada en hash de vLLM (un hash por bloque KV, encadenado a su prefijo), para comparación.
