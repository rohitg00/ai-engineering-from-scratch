# ReWOO e Planeamento e Execução: Planeamento Desacoplado

> O seu agente relatou uma população de 503 milhões, a busca falhou e a próxima ferramenta arredondou o código de erro.

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 01 (Agent Loop)
**Time:** ~60 minutes

## Objetivos de aprendizagem

- Explique quando um planejador separado reduz o número de tokens de entrada.
- Construir um plano e executar os seus passos em ordem de dependência.
- Bloquear os cálculos que dependem de uma pesquisa falhada e manter resultados independentes.
- Decida quando uma nova observação requer um plano diferente.
- Explique o papel dos planos sintéticos na formação de agentes da web.

## O problema

Precisamos da população do metro da capital francesa, arredondada para o milhão mais próximo.

Escreva a segunda consulta como `population of #E1`Se a primeira busca voltar para Paris, o executor pode encher a cidade sem pedir ao modelo para planejar novamente.

Agora , suponha que a segunda busca retorne .`error: 503 unavailable`Uma função que extrair o primeiro número será arredondada 503.`503 million`O cálculo parece ser um sucesso.

O executor sabe exatamente qual é o resultado necessário para o cálculo.

## O conceito

### Os três papéis

Um planejador ReWOO escolhe as ferramentas antes de ver quaisquer observações. Ele produz um gráfico acíclico direcionado (DAG).

| Role | Input | Output |
|------|-------|--------|
| Planner | User question | Plan with references such as `#E1` |
| Workers | Tool arguments with resolved references | Evidence or a failure for each step |
| Solver | Question, plan and worker results | Answer with any missing facts marked unavailable |

O executor visita cada passo após as suas dependências. Passo independente pode ser executado em paralelo. A demonstração executa-os sequencialmente para que você possa inspecionar cada decisão.

### Custo do token

Em um loop ReAct que mantém o histórico completo, o modelo lê cada observação novamente em cada turno posterior. Se cada passo adiciona a mesma quantidade de texto, a entrada total em todas as curvas aumenta quadraticamente.

O ReWOO pode usar um modelo para planejar e outro para resolver.

[Table 2 of the ReWOO paper](https://arxiv.org/pdf/2305.18323#page=7)Relata os seguintes resultados no HotpotQA.

| Method | Average tokens | Accuracy |
|--------|---------------:|---------:|
| ReAct | 9,795.1 | 40.8% |
| ReWOO | 1,986.2 | 42.4% |

ReWOO usou cerca de um quinto dos tokens neste experimento. A precisão aumentou 1,6 pontos percentuais. Divida esse ganho pelo 40,8% original para obter a melhora relativa de cerca de 3,9%.

### Um passo falhado e um passo bloqueado precisam de soluções diferentes

Se a pesquisa de população falhar, investigue o serviço de pesquisa. Se o arredondamento nunca for executado porque sua entrada falhou, tentar novamente a função de arredondamento não pode ajudar.

Armazenar cada resultado em `results`. Copie apenas valores de sucesso em `evidence`Um passo só pode ser executado quando cada referência que ele usa aparece nesse mapa.

Se um relatório necessita tanto da população redondeada quanto de uma segunda cidade, encontrar a segunda cidade sozinha não pode completar o relatório.

### Destilação de planeador

O planejador vê a pergunta antes de qualquer ferramenta ser executada. Você pode, portanto, treinar um modelo menor sobre a questão e planejar pares de um modelo maior.

### Planejamento e execução

Um plano fixo funciona quando um novo resultado muda apenas um argumento. Um replaneador pode alterar os passos em si quando um resultado muda a tarefa.

Suponha que você precisa da população dentro dos limites da cidade e a pesquisa retorna uma estimativa da área metropolitana.

### Plano e acção

Plan-and-Act treina um planejador para tarefas mais longas, como navegação na web. Gerar planos a partir de sequências de ação de exemplo.

### Quando escolher qual

| Pattern | When |
|---------|------|
| ReAct | You need each observation to choose the next action |
| ReWOO | You know the dependencies before the first tool call |
| Plan-and-Execute | Some results require a change to the remaining steps |
| Plan-and-Act | You can train on long web or mobile action sequences |
| Tree of Thoughts | You can compare several candidate paths before choosing one (Lesson 04) |

Para uma única pesquisa e um resumo, ligue-se diretamente à ferramenta.

```figure
rewoo-plan
```

## Construí-lo

Execute qualquer implementação do diretório de lições.

```bash
python3 code/main.py
npx tsx code/main.ts
```

A primeira corrida usa uma população de metro simulada de `11.2 million`E1 encontra Paris, E2 procura a sua população e E3 redonda o resultado para `11 million`A demonstração compara as contagens de caracteres para duas estratégias de execução.

A segunda rodada introduz uma falha de busca e adiciona uma busca independente para a capital da Alemanha.

```text
FAILED LOOKUP
  E1 -> Paris
  E2 -> error: 503 unavailable
  E3 -> blocked: E2
  E4 -> Berlin
```

O solvente informa Paris e marca a população indisponível.

A demo reserva o prefixo .`error:`Para falhas de ferramentas. O registo converte essas mensagens e exceções em falhas estruturadas. Em suas próprias ferramentas, retorne um campo de estado separado para que o texto comum não possa alterar o estado de execução.

A função de arredondamento também verifica as unidades.`HTTP 503`E2 agora retorna uma cadeia que o registo aceita. E3 corre e rejeita a entrada malformada.

### Verificar as chamadas

Faça os testes para a sua implementação.

```bash
python3 -m unittest discover -s code/tests -v
npx tsx --test code/tests/evidence.test.ts
```

Os testes verificam que o E3 recebeu zero chamadas no primeiro caso e uma no segundo. Um teste que lê apenas a resposta final perderia uma chamada desnecessária de ferramenta.

## Usá-lo

Mantenha o ID e a revisão de cada entrada usada por um cálculo. Se uma fonte corrigir E2, marque E3 e qualquer resultado derivado de E3 como obsoleto. Mantenha E1 e E4 se suas próprias entradas permanecerem válidas.

Se uma etapa posterior já tentou enviar o relatório por e-mail, verifique primeiro o registro de entrega. Um prazo deixa a entrega incerta, e repetir a chamada pode enviar uma segunda cópia.

## Envia-o

Utilização`outputs/skill-rewoo-planner.md`Para transformar uma solicitação e um catálogo de ferramentas num plano validado, verifique quais passos ainda podem ser executados se uma pesquisa falhar.

## Exercícios

1. Adicionar E5 para combinar os resultados de E3 e E4. Verifique se um E2 falhado bloqueia E3 e E5 enquanto E4 ainda está em execução.
2. Comece com um plano de quatro passos bem sucedido.`11.2 million metro`- Não .`11.8 million metro`- Recomutem o E3 e verifiquem que nenhuma das pesquisas de capital se refaça.
3. Requer uma população da cidade em vez de uma estimativa do metrô, e decidir o que o replanificador deve mudar quando a fonte devolver a área geográfica errada.
4. Faça pesquisas independentes em paralelo, comparar o tempo passado e as contagens de chamadas com a versão sequencial.
5. Compare os planos de um modelo menor e de um professor maior.

## Termos-chave

| Term | Meaning |
|------|---------|
| ReWOO | Reasoning Without Observation. The planner specifies calls before workers collect results. |
| Plan-and-Execute | An executor runs planned steps and can request a revised plan. |
| Plan-and-Act | A planner trained on synthetic plans guides the actions of an executor. |
| Evidence reference | A placeholder such as `#E1` for the successful result of a named step. |
| Planner distillation | Training a smaller planner on plans produced by a larger model. |
| Blocked step | A step the executor skips because a required input is unavailable. |

## Mais leitura

- [Xu et al., ReWOO: Decoupling Reasoning from Observations (arXiv:2305.18323)](https://arxiv.org/abs/2305.18323)
- [Erdogan et al., Plan-and-Act (arXiv:2503.09572)](https://arxiv.org/abs/2503.09572)
- [LangGraph Plan-and-Execute tutorial](https://docs.langchain.com/oss/python/langgraph/overview)
- [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents)
