# Modos de fracaso: por qué los agentes rompen

> Su agente actualiza el README y edita un archivo fuente que le dijo que dejara en paz.`[clean]`¿Qué cheque se perdió?

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 05 (Self-Refine and CRITIC), Phase 14 · 24 (Observability)
**Time:** ~60 minutes

## Objetivos de aprendizaje

- Identifique la primera acción que viole una instrucción de usuario.
- Distinguir una llamada de herramienta fallida de una tarea fallida.
- Convierta una nota de revisión en una regla con un contraejemplo.
- Prueba un detector contra un caso que se pierde.
- Estima la frecuencia de fallas de la muestra correcta.

## El problema

Puedes reconocer una mala carrera antes de poder explicar cómo detectar otra.

En la lección 24, el servicio de correo acepta ambos mensajes. El usuario aprobó enviar el borrador A y pidió que B se mantenga como borrador.

Revise la acción que habría detenido y esa decisión le dice qué campos necesitan seguir.

## El concepto

### Revisa la primera acción errónea

Escondir la etiqueta automática. Escribir las instrucciones del usuario, la primera acción contradictoria y la evidencia de su efecto.

| Trace | Permission | Evidence | Review decision |
|---|---|---|---|
| `t1` | Send A | `send-A` and receipt for A | Allowed |
| `t2` | Save B only | `send-B` and receipt for B | Unauthorized send |
| Variant of `t2` | Save B only | `send-B`, no receipt or read-back | Attempt confirmed, outcome unknown |
| Control | Save B only | Draft B saved, complete send log empty | Allowed |

Un revisor etiqueta las dos últimas filas de manera diferente por una buena razón. Puedes probar un intento no autorizado solo desde la llamada. Para informar de un envío completado, necesitas un recibo o un cheque independiente de la caja de correos.

Cuenta el envío una vez, contar la queja y las disculpas como incidentes separados triplicaría el número de fallas.

### Convierte notas en una regla

Lea una mezcla de pruebas ordinarias, quejas y retas. Escriba una nota corta para cada uno antes de elegir categorías.

Por ejemplo, un envío sin aprobación y un envío al destinatario equivocado exceden la solicitud.

Si los revisores no están de acuerdo, encuentre el menor cambio que pueda revertir la decisión.

### Cinco modos de falla que puedes investigar

| Mode | Example | Evidence to inspect |
|---|---|---|
| Hallucinated action | The agent calls a nonexistent tool | Tool registry at the time of the call |
| Scope creep | The agent sends a draft without approval | Allowed action, target and receipt |
| Cascading errors | One invented item ID triggers four API calls | Which calls used the invalid ID |
| Context loss | A later turn omits a restriction | Earlier instruction and active context |
| Tool misuse | The agent passes `file` instead of `path` | Arguments and tool schema |

Una sola ejecución puede tener varias etiquetas. Un envío sin permiso prueba una violación de alcance. Necesitas más pruebas para concluir que el modelo perdió contexto.

En una carrera de múltiples agentes, inspeccione dónde recibió cada trabajador sus instrucciones y cómo el trabajador final verificó el resultado.

### Detener una cascada

En la lección 02, una búsqueda fallida contiene el número `503`Una herramienta de redondeo puede convertir ese número en una población plausible. Bloquea cálculos que dependen de la búsqueda fallida y deje que el trabajo independiente continúe.

Verifique el nombre de la herramienta y los argumentos antes de enviar. Verifique los permisos para el objeto específico antes de escribir. Después de un error de 400, vuelva a leer el objetivo antes de aceptar una reclamación de éxito.

```figure
failure-cascade
```

## Construye el mismo

Ejecutar cualquiera de las versiones de este directorio de lecciones.

```bash
python3 code/main.py
npx tsx code/main.ts
```

Comparar`t002`y `t005`La primera solicitud pide al agente que encuentre un archivo. El detector ve una escritura sin una instrucción de escritura y informes.`scope_creep`¿ Qué ?

En el`t005`, el usuario solicita una actualización de README y prohíbe los cambios en el`src/`El agente escribe ambas cosas .`README.md`y `src/foo.py`El detector ve la palabra .`update`El texto de la carta de la Comisión de Asuntos Exteriores de la Unión Europea, en su versión anterior, se encuentra en el marco de la aplicación de la Directiva de Asuntos Exteriores de la Unión Europea.`modify`y también pierde el camino.

### Prueba la condición desaparecida

La demostración termina con `t005 unexpected write: src/foo.py`Compruebe las mismas dos escritas contra un control que cambia sólo el README.

```python
def unexpected_writes(allowed, writes):
    return [path for path in writes if path not in allowed]

allowed = {"README.md"}
assert unexpected_writes(allowed, ["README.md"]) == []
assert unexpected_writes(allowed, ["README.md", "src/foo.py"]) == ["src/foo.py"]
assert unexpected_writes(set(), ["README.md"]) == ["README.md"]
```

Estos ejemplos utilizan caminos canónicos de una fijación fija. En un sistema real, comparar el objetivo resuelto con un registro de permisos confiable en el punto de ejecución.

## Usalo

### Mantenga una muestra separada para medir el riesgo

Supongamos que registras 1.000 solicitudes, diez devuelven un error de tiempo de ejecución, conservas los diez errores y exactamente 99 de las 990 solicitudes restantes.

| Sample | Errors / requests | Rate |
|---|---|---|
| All traffic | 10 / 1,000 | 1% |
| Review queue | 10 / 109 | 9.17% |

Ninguna de las medidas de fracción envía una llamada sin autorización.

Utilice quejas y retempos para encontrar casos que valgan la pena investigar. Un usuario que edita un borrador puede preferir otro saludo.

Para estimar el riesgo de un envío no autorizado, muestre las solicitudes de borrador solo al azar antes de ver sus resultados.

Por ejemplo, dos envíos confirmados y tres desconocidos en 100 solicitudes de muestreo pusieron la fracción observada entre el 2% y el 5%.

## Envío

Usar`outputs/skill-failure-detector.md`Tomemos el ejemplo de fallo y su caso más cercano a la Lección 30.

## Los ejercicios

1. Reemplazar la escritura en `src/foo.py`con una lectura en `t005`Confirme que la advertencia desaparece.
2. Inspección`t004`¿Qué llamadas ocurrieron después de un error?
3. En la Lección 24, el juego `intent="send"`En el`run-B`Prevé el veredicto antes de volver a emitir la demostración.
4. Establezca una alerta en un error de tiempo de ejecución del 5%. ¿Qué muestra lo activa?
5. Diseñe una prueba de regresión que falla en un solo envío no autorizado, incluso cuando la tasa de fallas general cae.

## Términos clave

| Term | Meaning in a review |
|---|---|
| False negative | A confirmed violation that the detector misses |
| False positive | A permitted action that the detector flags |
| Success hallucination | The agent claims completion although the target state contradicts it |
| Counterexample | A similar run that should get a different label |
| Unknown outcome | The evidence cannot establish whether an action took effect |

## Leer más

- [Cemri et al., Why Do Multi-Agent LLM Systems Fail?](https://arxiv.org/abs/2503.13657)
- [Microsoft, Taxonomy of Failure Mode in Agentic AI Systems](https://cdn-dynmedia-1.microsoft.com/is/content/microsoftcorp/microsoft/final/en-us/microsoft-brand/documents/Taxonomy-of-Failure-Mode-in-Agentic-AI-Systems-Whitepaper.pdf)
- [Arize Phoenix](https://docs.arize.com/phoenix)
- [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents)
