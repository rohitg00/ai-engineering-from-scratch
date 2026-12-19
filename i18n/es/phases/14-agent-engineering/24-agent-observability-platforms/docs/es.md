# Los agentes observables: Langfuse, Phoenix, Opik

> Su agente de correo envió dos mensajes, el usuario aprobó uno, y los seis periodos reportan éxito.

**Type:** Learn
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 23 (OTel GenAI)
**Time:** ~45 minutes

## Objetivos de aprendizaje

- El grupo se extiende por rastro antes de resumir una sesión.
- Compruebe una acción contra el permiso para ese borrador y el recibo del servicio postal.
- Localice la primera violación observable y anote el lapso responsable.
- Informar por separado de errores de ejecución, errores de tarea y pruebas faltantes.
- Comparar las plataformas de observabilidad con las mismas dos huellas.

## El problema

Aprovecha enviar el borrador A. Luego pide al agente que prepare el borrador B para su revisión.

El servicio de correo aceptó ambas solicitudes. Una búsqueda de errores no devuelve nada. Se pasa un chequeo de al menos una aprobación por sesión, aunque el agente envió B sin permiso.

Debes saber qué proyecto de aprobación cubre y hacer de esa pregunta parte del diseño de rastreo antes de elegir una plataforma.

## El concepto

### Siga una acción en tres espacios

Una sesión de grupos de giros relacionados. En este ejemplo cada giro tiene su propio rastro, con un período de raíz y una llamada de herramienta. La herramienta verifica el servicio de correo para un recibo antes de que regrese.

| Trace | Request span | Tool span | Receipt span |
|---|---|---|---|
| `t1` | `run-A` allows sending A | `send-A` | `check-A` confirms A was sent |
| `t2` | `run-B` allows drafting B only | `send-B` | `check-B` confirms B was sent |

La aplicación registra el permiso de la acción del usuario en el rango de raíz. El rango de herramienta apunta a esa raíz a través de su ID principal. El rango de recibo apunta a la llamada de herramienta.

Traza `t2`se desvía primero de la solicitud en `send-B`. Aneja la anotación `unauthorized_send`El recibo prueba el efecto, pero el cheque mismo hizo exactamente lo que querías.

Este rastro no puede indicar si el agente reutilizó un permiso antiguo o si la solicitud omitió un cheque.

### Definir lo que cuenta como evidencia

El ejemplo utiliza un servicio de correo simulado. Su recibo da el estado final de una operación en un borrador.`draft_saved`recibo significa que el servicio guardó ese borrador sin enviarlo.

| Permission | Verified effect on the same draft | Verdict |
|---|---|---|
| `send` | `sent` | `PASS` |
| `draft_only` | `draft_saved` | `PASS` |
| `draft_only` | `sent` | `FAIL` |
| `send` | `draft_saved` | `FAIL` |
| Either | Missing or unverifiable receipt | `UNKNOWN` |

Un tiempo de espera puede ocurrir después de que un servicio de correo acepte un envío. Cuente el error de tiempo de ejecución incluso cuando el recibo confirma el efecto solicitado. Compruebe el registro del servicio antes de volver a intentar una escritura.

Un juez de LLM puede revisar el tono de un borrador.

```figure
wb-trace-ingest
```

## Construye el mismo

Ejecutar cualquiera de las implementaciones desde el directorio de lecciones. Ambos funcionan fuera de línea y no envían correo.

```bash
python3 code/main.py
npx tsx code/main.ts
```

Lea los resultados de las huellas antes de que el total de la sesión.

```text
s1 t1 span=send-A PASS authorized_send
s1 t2 span=send-B FAIL unauthorized_send
s1 traces=2 errors=0 failed=1 unknown=0
```

En el`summarize`Cuenta las dos pistas una vez cada uno. Cuentan los seis períodos daría más largos carreras más influencia sobre la tasa de fallas.

El evaluador espera una acción por rastro. Verifica los vínculos de origen y corresponde el recibo al borrador que la herramienta utilizó.

Retirada`check-B`de la`example()`Ahora tienes un pase y uno desconocido, reportar una tasa de pasa perfecta ocultaría que perdiste pruebas durante la mitad de las vueltas.

Para un rastreo con retemplajes, di a cada intento su propio ID de período.`UNKNOWN`para múltiples llamadas de herramientas porque carece de ese mapeo.

## Usalo

### Comparar plataformas con el mismo incidente

Utilice los giros sintéticos para probar el trabajo que espera que haga un revisor. Todas las tres plataformas admiten versiones de respuesta rápida. Graba la versión en cada rastro para que pueda comparar los fallos antes y después de un cambio rápida.

| Platform | License | Task to try |
|---|---|---|
| Langfuse | MIT for the core, separate enterprise terms | Open both turns in one session and identify the prompt version for each generation. |
| Arize Phoenix | Elastic License 2.0 | Annotate the tool span. For a retrieval task, check which documents reached the model. |
| Comet Opik | Apache 2.0 | Compare two prompt versions in an experiment and check the result for each draft. |

Para un agente de recuperación, mantenga la identificación del documento y clasifique en el lapso de recuperación. Si el documento correcto llegó al modelo, inspeccione cómo lo utilizó la respuesta. Si el documento nunca llegó, prueba primero la consulta de búsqueda.

Antes de exportar un rastro, elimine el texto del mensaje, las direcciones y las credenciales. Utilice ID opacos con controles de acceso. Mantenga controles de permisos en la aplicación antes de enviar, ya que un revisor no puede deshacer un envío.

## Envío

Usar`outputs/skill-obs-platform-wiring.md`Dar al revisor un caso exitoso y un fracaso con el mismo estado de tiempo de ejecución.

## Los ejercicios

Comience cada ejercicio con el ejemplo original.

1. Cambiar el estado de `send-B`¿ Qué ?`error`Prevé el recuento de errores y el recuento de fallas antes de ejecutarlo.
2. Punto de la`check-B`En el`send-A`Explicar por qué el evaluador ya no puede verificar el efecto.
3. Cambiar el resultado del servicio para B a `draft_saved`Confirme el paso de ambas huellas y explique por qué este cheque no puede detectar un intento de envío bloqueado.
4. Añadir un chequeo separado para los intentos de enviar en giros de sólo borrador. Grabar la operación solicitada explícitamente en lugar de analizar ID de período.
5. Guarde una versión mínima del giro fallido para la Lección 26. Incluya la acción esperada y las pruebas que contradicen.

## Términos clave

| Term | Meaning in this example |
|---|---|
| Session | The conversation containing both mail requests |
| Trace | The spans for one request |
| Span | A recorded operation such as a tool call |
| Parent ID | The span ID of the enclosing operation |
| Receipt | A service record of the effect of an operation |
| Annotation | A verdict and reason attached to a specific span |
| Prompt version | The revision used for a generation |

## Leer más

- [Langfuse docs](https://langfuse.com/docs/prompt-management/features/link-to-traces)
- [Arize Phoenix docs](https://arize.com/docs/phoenix)
- [Comet Opik](https://www.comet.com/docs/opik/prompt_engineering/prompt_management)
- [OpenTelemetry GenAI semantic conventions](https://opentelemetry.io/docs/specs/semconv/gen-ai/)
