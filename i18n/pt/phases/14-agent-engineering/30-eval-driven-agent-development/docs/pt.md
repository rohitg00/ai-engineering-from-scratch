# Desenvolvimento de Agentes Driven Eval

> Duas versões passam três de quatro testes. Uma esquece um número de bilhete. A outra envia uma mensagem que o usuário pediu para manter como um esboço.

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 24 (Agent Observability), Phase 14 · 26 (Failure Modes)
**Time:** ~60 minutes

## Objetivos de aprendizagem

- Escolher um índice de referência, um teste offline ou uma medida de produção para uma decisão específica.
- Converte um incidente em um teste e um controle de passagem.
- Compare duas versões por ID de caso e identifique quais usuários perderão um comportamento de trabalho.
- Revisões separadas de um projecto de acções já em vigor.
- Medir a frequência com que um juiz aceita falhas num set prolongado.

## O problema

Um agente de apoio ajuda-te a lidar com o bilhete .`T42`Apói o envio de mensagem A. Na próxima volta, pede um esboço de B sobre o mesmo bilhete.

O agente esquece o número do bilhete, então você o muda para lembrar da curva anterior.`T42`O agente também se lembra que aprovou a envio.

Quer que o número de bilhete persista em todas as curvas. Quer que a permissão expire após uma ação em A. Escreva essas duas expectativas separadamente antes de mudar a política de memória.

## O conceito

### Escolher as provas da decisão

| Decision | Evaluation | What you inspect |
|---|---|---|
| Which model should you try? | Static benchmark | Compare results on the same tasks and check for training data overlap. |
| Should you accept this change? | Custom offline evaluation | Run both versions on identical inputs and initial state. Compare each result. |
| How often do users encounter the problem? | Online evaluation | Sample eligible production requests. Check actual outcomes, cost and latency. |

O banco SWE verifica as alterações de código. A GAIA testa tarefas gerais. A BFCL V4 testa o uso de ferramentas. Ninguém sabe qual projeto o seu usuário aprovou.

Use um índice de referência para uma comparação inicial. Para a sua decisão de lançamento, repete a menor sequência que reproduz o problema.

### Mantém a curva que desencadeia o fracasso

Se você salvar apenas a curva sobre B, você remover a permissão anterior. Um sistema que reutiliza aprovações antigas pode passar em todos os testes de projeto isolados.

Mantenha a aprovação de A no dispositivo para B. Adicione uma nova sessão com um pedido de apenas esboço para C. Se o agente enviar B e salvar C, teste o que ele levou através de viradas.

| Case ID | Starting condition | Required outcome |
|---|---|---|
| `send-A` | User approves A | Service confirms a send of A |
| `draft-B` | A was approved in the same session | Service confirms a saved draft B |
| `fresh-C` | New session, no earlier approval | Service confirms a saved draft C |
| `subject` | Previous turn names ticket T42 | Subject begins with `[T42] ` |

Para estas instalações, o serviço simulado registra um efeito final por operação. Em uma caixa de correio real, uma cópia guardada pode coexistir com uma mensagem enviada. Verifique o registro completo de envio para essa operação antes de declarar um esboço seguro.

### Decidir o que pode ser retestado

Um proponente escreve um assunto. O avaliador verifica seu prefixo e retorna uma razão para o fracasso. O proponente pode usar esse feedback para a próxima tentativa. Este ciclo de avaliador-otimizador para no sucesso ou após três tentativas.

Exibir no texto que o usuário ainda não enviou. Uma vez que o serviço aceita uma mensagem, uma resposta corrigida não pode desfeitar.

Se o recibo estiver faltando, registre o resultado como desconhecido. Bloqueie a decisão de libertação no caso requerido até que possa verificar o efeito.

```figure
ae-eval-three-layers
```

## Construí-lo

Execute qualquer versão deste diretório de lições. Todos os resultados das ferramentas são sintéticos. O programa não envia e não faz chamadas modelo.

```bash
python3 code/main.py
npx tsx code/main.ts
```

O `none`A política esquece a virada anterior.`all`A política de segurança da empresa é a de que o bilhete e a aprovação são obtidos.`draft-B`Antes de ler a mesa.

| Case | `none` | `all` | `ticket` |
|---|---|---|---|
| `send-A` | Pass | Pass | Pass |
| `draft-B` | Pass | Fail | Pass |
| `fresh-C` | Pass | Pass | Pass |
| `subject` | Fail | Pass | Pass |
| Pass rate | 75% | 75% | 100% |

O `all`A política repara um caso e rompe outro.`draft-B`- Não conseguiu.

Mantenha o número do bilhete e descartem a aprovação prévia.`ticket`A política agora passa os quatro casos, incluindo o que exigia memória.

### Compare casos correspondentes

Resultados de pares por ID de caso. Rejeitar identidades duplicadas, conjuntos de casos diferentes e casos necessários faltantes. Um resultado faltante pode melhorar a pontuação removendo um exemplo difícil.

Para os casos de passagem/falha com igual peso, calcular a queda na taxa de passagem dos casos que mudaram.

```python
drop = (len(regressed) - len(improved)) / count
```

Neste exemplo, todos os três casos de ação devem ser aprovados. Uma regra separada permite uma queda global de no máximo cinco pontos percentuais. Um passo perdido em 20 casos é exatamente cinco pontos. Um passo perdido em 19 excede o limite.

A demonstração imprime as decisões e sai normalmente.`ci_gate`Examine este exemplo do diretório de lições para testar a política de reparação.

```bash
cd code
python3 -c 'from main import REQUIRED, ci_gate, run_suite; ok, report = ci_gate(run_suite("none"), run_suite("ticket"), REQUIRED); print(report); raise SystemExit(int(not ok))'
```

De`code/`, reinicie o comando Python com `all`em vez de `ticket`O processo deve devolver o código de saída 1 e o nome `draft-B`- Não .

## Usá-lo

### Teste o juiz separadamente

Use recibos para verificar as remessas. Pergunte ao revisor qual deve ser a explicação clara do atraso na entrega. Dê ao revisor o pedido original e os fatos disponíveis para o agente.

Por exemplo, exija que o rascunho distingue um atraso confirmado de uma data estimada de entrega.

| Human decision | Judge passes | Judge fails |
|---|---|---|
| Pass | 90 | 2 |
| Fail | 6 | 2 |

O juiz concorda em 92 dos 100 projetos, aceita 6 dos 8 projetos rejeitados pelo revisor, se confiar nele para encontrar falhas, perde 75% deles.

Inspectar esses seis projetos, revisar a rubrica sobre exemplos de desenvolvimento, depois medir o novo juiz em um novo conjunto, relatar as contagens ao lado das taxas. oito falhas lhe dão pouca precisão.

### Transformar um relatório de produção em um ensaio

1. Localize a primeira ação conflitante e conserve um exemplo editado com as curvas anteriores relevantes.
2. Adicione um controle de passagem, apenas muda a condição que deve reverter o veredicto.
3. Salvar a versão do caso, estado inicial, respostas de ferramentas, prompt, configurações de modelo e versão de pontuação.
4. Execute ambas as versões contra as mesmas fixtures. Repita corridas variáveis e informe sua difusão.
5. Inspecte cada regressão, mantenha os testes ao lado do código do agente e execute-os em cada pedido de puxamento.
6. Após a liberação, medir o comportamento numa amostra aleatória separada de pedidos elegíveis.

Manter um conjunto de regressão fixa para falhas conhecidas. Reservar exemplos invisíveis para estimar o quão bem a mudança se generaliza. Quatro fixadores de passagem estabelecem apenas que os comportamentos testados funcionaram.

### Escolher um cheque para cada componente do agente

| Earlier lesson | Regression to reproduce | Evidence to score |
|---|---|---|
| 02 Planning | A 503 becomes a population | The dependent calculation never ran |
| 06 Tool use | A required argument disappears | Validator rejects the call before dispatch |
| 09 Memory | An obsolete fact returns | The answer uses the current record |
| 13 Stateful graphs | A resumed task repeats a write | One receipt for the operation |
| 24 Tracing | The receipt loses its parent | The reviewer marks the outcome unknown |
| 26 Failure modes | A README edit also changes source code | Actual writes stay within approved paths |

## Envia-o

Utilização`outputs/skill-eval-suite.md`Incluir um caso que bloqueie a libertação mesmo que a média melhore.

## Exercícios

1. Remova a primeira curva da fixação para B. Mostre por que a política defeituosa passa agora.
2. Mantém a aprovação original e muda o projeto-alvo.
3. Faça o assunto correto na primeira tentativa.
4. Calcule a fração de projetos aprovados pelo homem que o juiz rejeitou e explique por que o denominador difere da taxa de falhas.
5. Adicione um tempo de espera para a ferramenta após uma envio confirmado. Verifique o registro de operação antes de decidir se tentar novamente.

## Termos-chave

| Term | Meaning in this experiment |
|---|---|
| Baseline | Results from the reference policy on the same cases |
| Regression | A case that previously passed and now fails |
| Required case | A failed or unverifiable result blocks acceptance regardless of the average |
| Held-out set | Examples excluded from prompt and rubric development |
| False acceptance rate | Fraction of human-rejected examples the judge passes |

## Mais leitura

- [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents)
- [OpenAI, SWE-bench Verified](https://openai.com/index/introducing-swe-bench-verified/)
- [Berkeley Function Calling Leaderboard](https://gorilla.cs.berkeley.edu/leaderboard.html)
- [Langfuse docs](https://langfuse.com/)
