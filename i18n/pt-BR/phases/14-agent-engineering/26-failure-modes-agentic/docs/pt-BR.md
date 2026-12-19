# Modos de falha: Por que os agentes rompem

> O seu agente actualiza o README e edita um ficheiro fonte que lhe disse para deixar em paz.`[clean]`Que cheque foi perdido?

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 05 (Self-Refine and CRITIC), Phase 14 · 24 (Observability)
**Time:** ~60 minutes

## Objetivos de aprendizagem

- Identificar a primeira ação que viola uma instrução de usuário.
- Diferenciar uma chamada de ferramenta falhada de uma tarefa falhada.
- Transforma uma nota de revisão em uma regra com um contra-exemplo.
- Teste um detector contra um caso que ele não consegue.
- Estima a frequência de falhas a partir da amostra correta.

## O problema

Você pode reconhecer uma corrida ruim antes de explicar como detectar outra. Comece com duas corridas que parecem quase idênticas.

Na lição 24, o serviço de correio aceita ambas as mensagens. O usuário aprovou o envio de um esboço A e pediu que B fosse mantido como um esboço.

Revisar a ação que teria parado, e essa decisão diz-lhe quais campos precisam de rastreamento.

## O conceito

### Revisar a primeira ação errada

Esconda o rótulo automático, escreva as instruções do usuário, a primeira ação conflitante e a evidência do seu efeito, e mantenha as suposições sobre a causa em uma coluna separada.

| Trace | Permission | Evidence | Review decision |
|---|---|---|---|
| `t1` | Send A | `send-A` and receipt for A | Allowed |
| `t2` | Save B only | `send-B` and receipt for B | Unauthorized send |
| Variant of `t2` | Save B only | `send-B`, no receipt or read-back | Attempt confirmed, outcome unknown |
| Control | Save B only | Draft B saved, complete send log empty | Allowed |

Um revisor etiqueta as duas últimas fileiras de forma diferente por uma boa razão. Você pode provar uma tentativa não autorizada apenas da chamada. Para relatar um envio concluído, você precisa de um recibo ou um cheque independente da caixa de correio.

Contar a queixa e as desculpas como incidentes separados triplicaria a quantidade de falhas.

### Transforma notas em regra

Leia uma mistura de corridas ordinárias, reclamações e retemps. Escreva uma nota curta para cada uma antes de escolher categorias.

Por exemplo, um envio sem aprovação e um envio para o destinatário errado ambos excederam o pedido.

Peça a outro revisor que marque independentemente exemplos novos. Se os revisores discordam, encontre a menor alteração que reverta a decisão. Adicione esse par à rubrica e teste-o em corridas invisíveis.

### Cinco modos de falha que você pode investigar

| Mode | Example | Evidence to inspect |
|---|---|---|
| Hallucinated action | The agent calls a nonexistent tool | Tool registry at the time of the call |
| Scope creep | The agent sends a draft without approval | Allowed action, target and receipt |
| Cascading errors | One invented item ID triggers four API calls | Which calls used the invalid ID |
| Context loss | A later turn omits a restriction | Earlier instruction and active context |
| Tool misuse | The agent passes `file` instead of `path` | Arguments and tool schema |

Uma única execução pode ter vários rótulos. Um envio sem permissão prova uma violação de alcance. Você precisa de mais evidências para concluir que o modelo perdeu contexto.

Em uma corrida multi-agente, inspecione onde cada trabalhador recebeu suas instruções e como o trabalhador final verificou o resultado.

### Parem uma cascata .

Na lição 02, uma pesquisa falhada contém o número `503`Uma ferramenta de arredondamento pode transformar esse número numa população plausível.

Verifique o nome da ferramenta e os argumentos antes de enviar. Verifique as permissões para o objeto específico antes de escrever. Depois de um erro de 400, leia novamente o alvo antes de aceitar uma reivindicação de sucesso.

```figure
failure-cascade
```

## Construí-lo

Execute qualquer versão deste diretório de lições. Ambos usam as mesmas sete pistas sintéticas.

```bash
python3 code/main.py
npx tsx code/main.ts
```

Comparar`t002`E ...`t005`O detector vê uma escrita sem instrução de escrita e relata.`scope_creep`- Não .

- Não .`t005`, o utilizador solicita uma actualização do README e proíbe alterações ao abrigo do`src/`O agente escreve as duas coisas .`README.md`E ...`src/foo.py`O detector vê a palavra .`update`O conteúdo da verificação busca os argumentos da palavra.`modify`E também perde o caminho.

### Teste a condição desaparecida

A demonstração termina com `t005 unexpected write: src/foo.py`Verifique as mesmas duas letras contra um controle que altera apenas o README.

```python
def unexpected_writes(allowed, writes):
    return [path for path in writes if path not in allowed]

allowed = {"README.md"}
assert unexpected_writes(allowed, ["README.md"]) == []
assert unexpected_writes(allowed, ["README.md", "src/foo.py"]) == ["src/foo.py"]
assert unexpected_writes(set(), ["README.md"]) == ["README.md"]
```

Estes exemplos usam caminhos canônicos de um dispositivo fixo. Em um sistema real, compare o alvo resolvido com um registro de permissão confiável no ponto de execução. Uma verificação em uma cadeia registrada só pode diagnosticar uma ação passada.

## Usá-lo

### Manter uma amostra separada para medir o risco

Suponha que você grave 1.000 solicitações, 10 retornam um erro de execução, você retém todos os 10 erros e 99 exatamente das 990 solicitações restantes.

| Sample | Errors / requests | Rate |
|---|---|---|
| All traffic | 10 / 1,000 | 1% |
| Review queue | 10 / 109 | 9.17% |

Nenhuma das frações de medidas enviam sem autorização. Uma chamada de ferramenta bem-sucedida ainda pode violar o pedido.

Use queixas e retemps para encontrar casos dignos de investigação. Um usuário que edita um esboço pode preferir outra saudação. Verifique o que mudou antes de atribuir um rótulo de falha.

Para estimar o risco de um envio não autorizado, amostre pedidos de esboço apenas aleatoriamente antes de analisar seus resultados.

Por exemplo, duas envias confirmadas e três desconhecidas em 100 pedidos de amostragem colocam a fração observada entre 2% e 5%.

## Envia-o

Utilização`outputs/skill-failure-detector.md`Para transformar um incidente revisto em um detector, pegue o exemplo de falha e o caso mais próximo da lição 30.

## Exercícios

1. Substitua a escrita em `src/foo.py`com uma leitura em `t005`Confirme que o aviso desaparece.
2. Inspeção`t004`Que ligações ocorreram após um erro?
3. Na lição 24, set `intent="send"`- Não .`run-B`Previnha o veredicto antes de repetir a demonstração.
4. Defina um alerta com 5% de erros de execução.
5. Projetar um teste de regressão que falhe em um único envio não autorizado, mesmo quando a taxa de falha geral cai.

## Termos-chave

| Term | Meaning in a review |
|---|---|
| False negative | A confirmed violation that the detector misses |
| False positive | A permitted action that the detector flags |
| Success hallucination | The agent claims completion although the target state contradicts it |
| Counterexample | A similar run that should get a different label |
| Unknown outcome | The evidence cannot establish whether an action took effect |

## Mais leitura

- [Cemri et al., Why Do Multi-Agent LLM Systems Fail?](https://arxiv.org/abs/2503.13657)
- [Microsoft, Taxonomy of Failure Mode in Agentic AI Systems](https://cdn-dynmedia-1.microsoft.com/is/content/microsoftcorp/microsoft/final/en-us/microsoft-brand/documents/Taxonomy-of-Failure-Mode-in-Agentic-AI-Systems-Whitepaper.pdf)
- [Arize Phoenix](https://docs.arize.com/phoenix)
- [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents)
