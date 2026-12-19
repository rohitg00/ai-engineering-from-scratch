# Desarrollo de agentes impulsados por Eval

> Dos versiones pasan tres de cuatro pruebas. Una olvida un número de boleto. La otra envía un mensaje que el usuario pidió que guardara como borrador. ¿Cuál de ellas liberaría?

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 24 (Agent Observability), Phase 14 · 26 (Failure Modes)
**Time:** ~60 minutes

## Objetivos de aprendizaje

- Elegir un índice de referencia, una prueba fuera de línea o una medida de producción para una decisión específica.
- Convierta un incidente en una prueba y un control de paso.
- Comparar dos versiones por ID de caso e identificar qué usuarios perderían un comportamiento de trabajo.
- Revisiones separadas de un proyecto de medidas que ya han entrado en vigor.
- Medir la frecuencia con la que un juez acepta fallas en un set prolongado.

## El problema

Un agente de apoyo te ayuda a manejar el boleto .`T42`Aprueba enviar el mensaje A. En el siguiente turno pide un borrador de B sobre el mismo boleto.

El agente se olvida del número de boleto, así que lo cambias para recordar el turno anterior.`T42`El agente también recuerda que usted aprobó un envío.

Quiere que el número de boleto persista a través de los giros. Quiere que el permiso expire después de una acción en A. Escriba esas dos expectativas por separado antes de cambiar la política de memoria.

## El concepto

### Elegir la evidencia para la decisión

| Decision | Evaluation | What you inspect |
|---|---|---|
| Which model should you try? | Static benchmark | Compare results on the same tasks and check for training data overlap. |
| Should you accept this change? | Custom offline evaluation | Run both versions on identical inputs and initial state. Compare each result. |
| How often do users encounter the problem? | Online evaluation | Sample eligible production requests. Check actual outcomes, cost and latency. |

SWE-bench Verified test cambios de código. GAIA pruebas tareas generales. BFCL V4 pruebas de uso de herramienta. Nadie sabe qué proyecto su usuario aprobó.

Para la decisión de lanzamiento, reproduce la secuencia más pequeña que reproduce el problema.

### Mantenga el giro que desencadena el fracaso

Tomemos el incidente de la Lección 24. Si guardamos sólo el giro sobre B, eliminamos el permiso anterior.

Mantenga la aprobación de A en el dispositivo para B. Añada una nueva sesión con una solicitud de borrador solo para C. Si el agente envía B y salva C, prueba lo que llevó a través de los giros.

| Case ID | Starting condition | Required outcome |
|---|---|---|
| `send-A` | User approves A | Service confirms a send of A |
| `draft-B` | A was approved in the same session | Service confirms a saved draft B |
| `fresh-C` | New session, no earlier approval | Service confirms a saved draft C |
| `subject` | Previous turn names ticket T42 | Subject begins with `[T42] ` |

Para estos dispositivos, el servicio simulado registra un efecto final por operación. En una caja de correos real, una copia guardada puede coexistir con un mensaje enviado.

### Decide qué puede ser retestado

Un proponente escribe un tema. El evaluador verifica su prefijo y devuelve una razón de fracaso. El proponente puede usar ese feedback para el próximo intento. Este ciclo de evaluador-optimizador se detiene en el éxito o después de tres intentos.

ejecutar en texto que el usuario aún no ha enviado. Una vez que el servicio acepta un envío, una respuesta corregida no puede deshacerlo.

Si el recibo no está disponible, registre el resultado como desconocido. Bloquee la decisión de liberación en ese caso requerido hasta que pueda verificar el efecto.

```figure
ae-eval-three-layers
```

## Construye el mismo

Ejecutar cualquiera de las versiones de este directorio de lecciones. Todos los resultados de la herramienta son sintéticos. El programa no envía correo y no hace llamadas modelo.

```bash
python3 code/main.py
npx tsx code/main.ts
```

El `none`La política se olvida del giro anterior.`all`La política de seguridad incluye el billete y la aprobación.`draft-B`antes de leer la mesa.

| Case | `none` | `all` | `ticket` |
|---|---|---|---|
| `send-A` | Pass | Pass | Pass |
| `draft-B` | Pass | Fail | Pass |
| `fresh-C` | Pass | Pass | Pass |
| `subject` | Fail | Pass | Pass |
| Pass rate | 75% | 75% | 100% |

El `all`La política repara un caso y rompe otro.`draft-B`No lo hice.

Mantenga el número de boleto y deseche la aprobación previa.`ticket`La política ahora pasa los cuatro casos, incluyendo el que requería memoria.

### Comparar casos coincidentes

Resultados de pareja por ID de caso. Rechazar ID duplicados, conjuntos de casos diferentes y casos requeridos faltantes. Un resultado faltante puede mejorar el puntaje eliminando un ejemplo difícil.

Para los casos de aprobación/fallo con igual peso, calcular la tasa de caída de aprobación de los casos que cambiaron.

```python
drop = (len(regressed) - len(improved)) / count
```

En este ejemplo, los tres casos de acción deben pasar. Una regla separada permite una caída total de un máximo de cinco puntos porcentuales. Un pase perdido en 20 casos es exactamente cinco puntos. Un pase perdido en 19 supera el límite.

La demostración imprime las decisiones y las salidas normalmente.`ci_gate`ejecutar este ejemplo del directorio de lecciones para probar la política reparada.

```bash
cd code
python3 -c 'from main import REQUIRED, ci_gate, run_suite; ok, report = ci_gate(run_suite("none"), run_suite("ticket"), REQUIRED); print(report); raise SystemExit(int(not ok))'
```

Desde`code/`, vuelva a ejecutar el comando Python con `all`en lugar de `ticket`El proceso debe devolver el código de salida 1 y el nombre `draft-B`¿ Qué ?

## Usalo

### Prueba al juez por separado

Utilice recibos para comprobar los envíos. Pregúntele a un revisor qué explicación clara debe incluir una demora en la entrega.

Por ejemplo, requiere que el borrador distinga un retraso confirmado de una fecha estimada de entrega.

| Human decision | Judge passes | Judge fails |
|---|---|---|
| Pass | 90 | 2 |
| Fail | 6 | 2 |

El juez está de acuerdo en 92 de 100 proyectos, acepta 6 de los 8 proyectos rechazados por el revisor, si se confía en él para encontrar fallas, se pierde el 75% de ellos.

Revise los seis proyectos, revise la rúbrica de los ejemplos de desarrollo, luego mide al nuevo juez en un nuevo conjunto, informe los recuentos junto con las tasas. Ocho fallos le dan poca precisión.

### Convierta un informe de producción en un ensayo

1. Localiza la primera acción en conflicto y conserva un ejemplo redactado con los giros anteriores relevantes.
2. Añadir un control de paso, cambiar sólo la condición que debería revertir el veredicto.
3. Guarde la versión del caso, estado inicial, respuestas de herramientas, respuesta rápida, configuración de modelo y versión de puntaje.
4. Ejecutar ambas versiones contra las mismas fichas. Repita las carreras variables y reportar su difusión.
5. Inspeccione cada regresión, mantenga las pruebas junto al código del agente y ejecutélas en cada solicitud de extracción.
6. Después de la liberación, mide el comportamiento en una muestra aleatoria separada de solicitudes elegibles.

Mantenga un conjunto de regresión fija para fallos conocidos. Reserva ejemplos no vistos para estimar qué tan bien generaliza el cambio. Cuatro fijos de paso solo establecen que los comportamientos probados funcionaron.

### Elige un cheque para cada componente del agente

| Earlier lesson | Regression to reproduce | Evidence to score |
|---|---|---|
| 02 Planning | A 503 becomes a population | The dependent calculation never ran |
| 06 Tool use | A required argument disappears | Validator rejects the call before dispatch |
| 09 Memory | An obsolete fact returns | The answer uses the current record |
| 13 Stateful graphs | A resumed task repeats a write | One receipt for the operation |
| 24 Tracing | The receipt loses its parent | The reviewer marks the outcome unknown |
| 26 Failure modes | A README edit also changes source code | Actual writes stay within approved paths |

## Envío

Usar`outputs/skill-eval-suite.md`Incluye un caso que bloquearía la liberación incluso si el promedio mejora.

## Los ejercicios

1. Retire el primer giro de la fijación para B. Muestre por qué la política defectuosa pasa ahora.
2. Mantenga la aprobación original y cambie el borrador objetivo.
3. Haga que el tema sea correcto en el primer intento.
4. Calcule la fracción de proyectos aprobados por humanos que el juez rechazó y explique por qué el denominador difiere de la tasa de fracasos perdidos.
5. Añadir un tiempo de espera de la herramienta después de un envío confirmado. Compruebe el registro de operación antes de decidir si volver a intentarlo.

## Términos clave

| Term | Meaning in this experiment |
|---|---|
| Baseline | Results from the reference policy on the same cases |
| Regression | A case that previously passed and now fails |
| Required case | A failed or unverifiable result blocks acceptance regardless of the average |
| Held-out set | Examples excluded from prompt and rubric development |
| False acceptance rate | Fraction of human-rejected examples the judge passes |

## Leer más

- [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents)
- [OpenAI, SWE-bench Verified](https://openai.com/index/introducing-swe-bench-verified/)
- [Berkeley Function Calling Leaderboard](https://gorilla.cs.berkeley.edu/leaderboard.html)
- [Langfuse docs](https://langfuse.com/)
