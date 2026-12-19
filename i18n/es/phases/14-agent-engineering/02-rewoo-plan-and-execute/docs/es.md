# ReWOO y Planificación y ejecución: Planificación desacoplada

> Su agente informa de una población de 503 millones de personas, la búsqueda falló y la siguiente herramienta redondeó el código de error.

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 01 (Agent Loop)
**Time:** ~60 minutes

## Objetivos de aprendizaje

- Explica cuándo un planificador separado reduce el número de tokens de entrada.
- Construye un plan y ejecute sus pasos en orden de dependencia.
- Bloquear los cálculos que dependen de una búsqueda fallida y mantener resultados independientes.
- Decida cuándo una nueva observación requiere un plan diferente.
- Explicar el papel de los planes sintéticos en la formación de agentes web.

## El problema

Necesitas la población del metro de la capital de Francia, redondeada al millón más cercano. Puedes especificar el cálculo antes de saber el nombre de la ciudad.

Escriba la segunda consulta como `population of #E1`Si la primera búsqueda regresa a París, el ejecutor puede llenar la ciudad sin pedirle al modelo que planee de nuevo.

Ahora supongamos que la segunda búsqueda regrese .`error: 503 unavailable`Una función que extrae el primer número será redondeada 503.`503 million`, el cálculo parece un éxito.

El ejecutor sabe exactamente qué resultado necesita el cálculo.

## El concepto

### Los tres papeles

Un planificador ReWOO elige las herramientas antes de ver cualquier observación. Produce un gráfico acíclico dirigido (DAG).

| Role | Input | Output |
|------|-------|--------|
| Planner | User question | Plan with references such as `#E1` |
| Workers | Tool arguments with resolved references | Evidence or a failure for each step |
| Solver | Question, plan and worker results | Answer with any missing facts marked unavailable |

El ejecutor visita cada paso después de sus dependencias. Los pasos independientes pueden ejecutarse en paralelo. La demostración los ejecuta secuencialmente para que pueda inspeccionar cada decisión.

### Costo de los tokens

En un bucle ReAct que mantiene la historia completa, el modelo lee cada observación de nuevo en cada turno posterior. Si cada paso agrega la misma cantidad de texto, la entrada total en todos los giros crece cuadráticamente.

ReWOO puede utilizar una llamada modelo para planificar y otra para resolver.

[Table 2 of the ReWOO paper](https://arxiv.org/pdf/2305.18323#page=7)informa los siguientes resultados en HotpotQA.

| Method | Average tokens | Accuracy |
|--------|---------------:|---------:|
| ReAct | 9,795.1 | 40.8% |
| ReWOO | 1,986.2 | 42.4% |

ReWOO utilizó aproximadamente una quinta parte de los tokens en este experimento. La precisión aumentó en 1,6 puntos porcentuales. Divide esa ganancia por el 40,8% original para obtener la mejora relativa de aproximadamente 3,9%.

### Un paso fallido y un paso bloqueado necesitan soluciones diferentes

Si la búsqueda de población falla, investigue el servicio de búsqueda. Si la redondeación nunca se ejecutó porque no había entrada, volver a intentar la función de redondeo no puede ayudar.

Almacenar cada resultado en `results`. Copia sólo los valores de éxito en `evidence`Un paso sólo puede ejecutarse cuando cada referencia que utiliza aparece en ese mapa.

Si un informe necesita tanto la población redondeada como una segunda ciudad, encontrar la segunda ciudad por sí sola no puede completar el informe.

### Destilación de planificadores

El planificador ve la pregunta antes de que se ejecuten las herramientas. Por lo tanto, puede entrenar un modelo más pequeño en la pregunta y planificar pares de un modelo más grande.

### Planificación y ejecución

Un plan fijo funciona cuando un nuevo resultado cambia sólo un argumento. Un replanificador puede cambiar los pasos mismos cuando un resultado cambia la tarea.

Supongamos que necesitas la población dentro de los límites de la ciudad y la búsqueda devuelve una estimación del área metropolitana. La llamada tuvo éxito y las unidades coinciden. Todavía necesitas una fuente diferente antes de redondear.

### Plan y Acto

Plan-and-Act capacita a un planificador para tareas más largas como la navegación web. Generará planes a partir de secuencias de acción de ejemplo.

### ¿Cuándo elegir cuál

| Pattern | When |
|---------|------|
| ReAct | You need each observation to choose the next action |
| ReWOO | You know the dependencies before the first tool call |
| Plan-and-Execute | Some results require a change to the remaining steps |
| Plan-and-Act | You can train on long web or mobile action sequences |
| Tree of Thoughts | You can compare several candidate paths before choosing one (Lesson 04) |

Para una sola búsqueda y un resumen, llame directamente a la herramienta.

```figure
rewoo-plan
```

## Construye el mismo

Ejecutar cualquiera de las implementaciones desde el directorio de lecciones.

```bash
python3 code/main.py
npx tsx code/main.ts
```

La primera prueba utiliza una población de metro simulada de `11.2 million`. E1 encuentra París, E2 busca su población y E3 redondea el resultado a `11 million`La demostración compara el número de caracteres para dos estrategias de ejecución.

La segunda carrera introduce un error de búsqueda y añade una búsqueda independiente de la capital de Alemania.

```text
FAILED LOOKUP
  E1 -> Paris
  E2 -> error: 503 unavailable
  E3 -> blocked: E2
  E4 -> Berlin
```

El solver informa de París y marca la población no disponible.

La demo se reserva el prefijo`error:`En las herramientas propias, devuelva un campo de estado separado para que el texto ordinario no pueda cambiar el estado de ejecución.

La función de redondeo también verifica las unidades.`HTTP 503`E2 ahora devuelve una cadena que el registro acepta E3 corre y rechaza la entrada malformada

### Verifique las llamadas

Haga las pruebas para su implementación.

```bash
python3 -m unittest discover -s code/tests -v
npx tsx --test code/tests/evidence.test.ts
```

Los dos casos de fallo producen la misma respuesta final. Las pruebas comprueban que E3 recibió cero llamadas en el primer caso y una en el segundo.

## Usalo

Mantenga la identificación y revisión de cada entrada utilizada en un cálculo. Si una fuente corrige E2, marque E3 y cualquier resultado derivado de E3 como obsoleto. Mantenga E1 y E4 si sus propias entradas siguen siendo válidas.

Si un paso posterior ya intentó enviar por correo electrónico el informe, compruebe primero el registro de entrega.

## Envío

Usar`outputs/skill-rewoo-planner.md`Para convertir una solicitud y un catálogo de herramientas en un plan validado, comprobar qué pasos aún pueden ejecutarse si una búsqueda falla.

## Los ejercicios

1. Añadir E5 para combinar los resultados de E3 y E4. Verificar que un E2 fallido bloquea E3 y E5 mientras E4 sigue funcionando.
2. Comience con un plan exitoso en cuatro pasos.`11.2 million metro`¿ Qué ?`11.8 million metro`. Recomputar E3 y verificar que ninguna de las búsquedas de capital vuelve a correr.
3. Requerir una población de la ciudad en lugar de una estimación del metro. Decidir qué debe cambiar el replanificador cuando la fuente devuelve el área geográfica equivocada.
4. Realice búsquedas independientes en paralelo. Compara el tiempo transcurrido y el número de llamadas con la versión secuencial.
5. Comparar los planes de un modelo más pequeño y un profesor más grande.

## Términos clave

| Term | Meaning |
|------|---------|
| ReWOO | Reasoning Without Observation. The planner specifies calls before workers collect results. |
| Plan-and-Execute | An executor runs planned steps and can request a revised plan. |
| Plan-and-Act | A planner trained on synthetic plans guides the actions of an executor. |
| Evidence reference | A placeholder such as `#E1` for the successful result of a named step. |
| Planner distillation | Training a smaller planner on plans produced by a larger model. |
| Blocked step | A step the executor skips because a required input is unavailable. |

## Leer más

- [Xu et al., ReWOO: Decoupling Reasoning from Observations (arXiv:2305.18323)](https://arxiv.org/abs/2305.18323)
- [Erdogan et al., Plan-and-Act (arXiv:2503.09572)](https://arxiv.org/abs/2503.09572)
- [LangGraph Plan-and-Execute tutorial](https://docs.langchain.com/oss/python/langgraph/overview)
- [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents)
