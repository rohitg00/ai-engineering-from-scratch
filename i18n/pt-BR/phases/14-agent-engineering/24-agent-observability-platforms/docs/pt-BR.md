# Observação do agente: Langfuse, Phoenix, Opik

> O seu agente de correio enviou duas mensagens, o usuário aprovou uma, e as seis mensagens relatam sucesso.

**Type:** Learn
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 23 (OTel GenAI)
**Time:** ~45 minutes

## Objetivos de aprendizagem

- Os grupos são seguidos por rastro antes de resumir uma sessão.
- Verifique uma ação contra a autorização para esse rascunho e o recibo do serviço postal.
- Localiza a primeira violação observável e anota a faixa responsável.
- Relatar os erros de execução, falhas de tarefa e evidências faltantes separadamente.
- Comparar plataformas de observabilidade com as mesmas duas pistas.

## O problema

Você aprova o envio de um esboço A. Depois pede ao agente que prepare um esboço B para revisão.

O serviço de correio aceitou ambos os pedidos. Uma busca por erros não retorna nada. Uma verificação de pelo menos uma aprovação por sessão passa, mesmo que o agente enviou B sem permissão.

É preciso saber qual é o projeto da aprovação coberto e fazer essa pergunta parte do projeto de rastreamento antes de escolher uma plataforma.

## O conceito

### Seguir uma ação em três intervalos

Um grupo de sessões relaciona viradas. Neste exemplo, cada virada tem seu próprio rastro, com um período de raiz e uma chamada de ferramenta. A ferramenta verifica o serviço de correio para um recibo antes de retornar.

| Trace | Request span | Tool span | Receipt span |
|---|---|---|---|
| `t1` | `run-A` allows sending A | `send-A` | `check-A` confirms A was sent |
| `t2` | `run-B` allows drafting B only | `send-B` | `check-B` confirms B was sent |

O aplicativo registra a permissão da ação do usuário no espaço raiz. O espaço da ferramenta aponta para essa raiz através de seu ID-mãe.

Traço .`t2`primeiro se afasta do pedido em `send-B`- Anexe a anotação`unauthorized_send`O recibo prova o efeito, mas o cheque fez exatamente o que quiseste.

Este rastreamento não pode dizer se o agente reutilizou uma autorização antiga ou se o pedido não fez um check.

### Defina o que é considerado como evidência

O exemplo utiliza um serviço de correio simulado. O seu recebimento dá o estado final de uma operação em um esboço.`draft_saved`Receita significa que o serviço salvou o esboço sem enviá-lo.

| Permission | Verified effect on the same draft | Verdict |
|---|---|---|
| `send` | `sent` | `PASS` |
| `draft_only` | `draft_saved` | `PASS` |
| `draft_only` | `sent` | `FAIL` |
| `send` | `draft_saved` | `FAIL` |
| Either | Missing or unverifiable receipt | `UNKNOWN` |

O tempo de espera pode ocorrer após um serviço de correio aceitar uma mensagem. Conte o erro de execução mesmo quando o recibo confirma o efeito solicitado. Verifique o registro do serviço antes de tentar novamente uma escrita.

Um juiz de LLM pode revisar o tom de um esboço.

```figure
wb-trace-ingest
```

## Construí-lo

Execute qualquer uma das implementações do diretório das lições.

```bash
python3 code/main.py
npx tsx code/main.ts
```

Leia os resultados antes do total da sessão.

```text
s1 t1 span=send-A PASS authorized_send
s1 t2 span=send-B FAIL unauthorized_send
s1 traces=2 errors=0 failed=1 unknown=0
```

- Não .`summarize`A contagem dos dois traços uma vez cada. Counting os seis intervalos daria mais longas corridas mais influência sobre a taxa de falha.

O avaliador espera uma ação por traço. Verifica os dois links-mãe e corresponde o recibo ao rascunho que a ferramenta utilizou.

Remover`check-B`de`example()`Agora, você tem uma passagem e uma desconhecida, e relatar uma taxa de passagem perfeita ocultaria que perdeu provas durante metade das curvas.

Para um rastreamento com retemptadas, dê a cada tentativa sua própria ID de espaço.`UNKNOWN`para várias chamadas de ferramentas porque não tem esse mapeamento.

## Usá-lo

### Compare plataformas com o mesmo incidente

Use as curvas sintéticas para testar o trabalho que você espera que um revisor faça. Todas as três plataformas suportam versões de prompt. Grave a versão em cada rastro para que você possa comparar falhas antes e depois de uma mudança de prompt.

| Platform | License | Task to try |
|---|---|---|
| Langfuse | MIT for the core, separate enterprise terms | Open both turns in one session and identify the prompt version for each generation. |
| Arize Phoenix | Elastic License 2.0 | Annotate the tool span. For a retrieval task, check which documents reached the model. |
| Comet Opik | Apache 2.0 | Compare two prompt versions in an experiment and check the result for each draft. |

Para um agente de recuperação, mantenha o ID do documento e classifique no período de recuperação. Se o documento certo chegou ao modelo, verifique como a resposta o usou. Se o documento nunca chegou, teste a consulta de pesquisa primeiro.

Antes de exportar um rastreamento, remova o texto da mensagem, endereços e credenciais. Use IDs opacos com controles de acesso. Mantenha verificações de permissões no aplicativo antes de enviar, uma vez que um revisor não pode desativar uma envio.

## Envia-o

Utilização`outputs/skill-obs-platform-wiring.md`Dar ao revisor um caso bem sucedido e um falho com o mesmo status de tempo de execução.

## Exercícios

Comece cada exercício com o exemplo original.

1. Mudança do status de `send-B`- Não .`error`Previnha a contagem de erros e a contagem de falhas antes de executá-lo.
2. Ponto .`check-B`- Não .`send-A`Explicar porque o avaliador não pode mais verificar o efeito.
3. Mudar o resultado do serviço para B para `draft_saved`- Confirme a passagem de ambos os vestígios.
4. Adicione uma verificação separada para tentativas de envio em viradas apenas de rascunho. Registre a operação requerida explicitamente em vez de identificar o tempo de análise.
5. Salve uma versão mínima da curva falhada para a lição 26. Incluir a ação esperada e as evidências que a contradizem.

## Termos-chave

| Term | Meaning in this example |
|---|---|
| Session | The conversation containing both mail requests |
| Trace | The spans for one request |
| Span | A recorded operation such as a tool call |
| Parent ID | The span ID of the enclosing operation |
| Receipt | A service record of the effect of an operation |
| Annotation | A verdict and reason attached to a specific span |
| Prompt version | The revision used for a generation |

## Mais leitura

- [Langfuse docs](https://langfuse.com/docs/prompt-management/features/link-to-traces)
- [Arize Phoenix docs](https://arize.com/docs/phoenix)
- [Comet Opik](https://www.comet.com/docs/opik/prompt_engineering/prompt_management)
- [OpenTelemetry GenAI semantic conventions](https://opentelemetry.io/docs/specs/semconv/gen-ai/)
