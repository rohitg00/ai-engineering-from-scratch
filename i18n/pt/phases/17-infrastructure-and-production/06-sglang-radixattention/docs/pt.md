# Prefixo-Cache Servindo  RadixAttenção e KV Reutilização

> Trate o cache KV como um recurso reutilizável de primeira classe armazenado em uma árvore de radix e muda a programação com ele: em vez de FCFS (primeiro-chegado, primeiro servido), a política padrão do vLLM, um cronista consciente do cache priorizou solicitações com prefixos compartilhados mais longos  efetivamente uma profundidade-primeira travessia de radix para que os ramos quentes permaneçam residentes no HBM. SGLang é o motor que construiu servindo em torno desta ideia, embora sua política padrão de entrega é `fcfs`e necessidades de agendamento de pré-prefixos mais longos `--schedule-policy lpm`O documento relata até 6,4 vezes maior rendimento do que os sistemas de linha de base de 2023 em suas tarefas de referência, com taxas de hits de cache de 50% a 99%.

**Type:** Learn
**Languages:** Python, TypeScript (stdlib, toy radix-tree cache + cache-aware scheduler)
**Prerequisites:** Phase 17 · 04 (Serving Engine Internals), Phase 14 (Agentic RAG)
**Time:** ~75 minutes

## Objetivos de aprendizagem

- Diagrama RadixAttenção: como os prefixos são armazenados em uma árvore radix e como os blocos KV são compartilhados entre sequências enraizadas no mesmo ramo.
- Explique a programação consciente do cache e por que o FCFS é errado para o tráfego pesado de prefixos.
- Calcule a aceleração esperada para uma carga de trabalho dada a taxa de acidente do prefixo-cache e a distribuição de comprimento imediata.
- Nomear a disciplina de ordenação rápida que faz o número 6.4x real versus um lado positivo perdido.

## O problema

Um motor de serviço sem cache de prefixos trata o prompt de cada solicitação como opaco. Mesmo quando 5.000 solicitações RAG todas começam com o mesmo sistema de 2.000 tokens, mais o mesmo preâmbulo de recuperação, preenche o preâmbulo de 2.000 tokens 5.000 vezes. A GPU faz o mesmo trabalho repetidamente. Esse foi o estado do serviço de código aberto quando o SGLang foi publicado em 2023. O vLLM tem Caching Automático de Prefixos desde v0.4.0 (março de 2024), e o vLLM atual o ativa por padrão para modelos que o suportam.

A observação: as instruções em cargas de trabalho agencias e RAG compartilham quase sempre prefixos longos. Pronto de sistema, esquemas de ferramentas, exemplos de poucas fotos, cabeçalhos de recuperação, histórico de conversação  todas repetem-se em todas as solicitações. Se você armazenou o cache KV para esse prefixo uma vez e o reutilizou, você não o preencheria novamente.

A RadixAttention faz exatamente isso. Os tokens são indexados em uma árvore radix; cada nó possui blocos KV para a sequência de token em seu caminho da raiz. Uma nova solicitação percorre a árvore: qualquer nó cujo token corresponde reutiliza os blocos KV desse nó. O custo de preenchimento torna-se proporcional ao sufixo "novo", não o prompt completo.

O desafio é agendar. Se duas solicitações compartilham um prefixo de 2.000 tokens e um terceiro compartilha apenas 200 tokens do mesmo prefixo, você quer servir as duas solicitações compartilhadas longamente juntas para que o prefixo longo permaneça no HBM. FCFS faz o oposto  ele serve quem chegou primeiro, potencialmente despejando o ramo quente antes que o próximo pedido de prefixo longo atinja.

## O conceito

### A árvore de radix como índice de KV

Uma árvore de radix (trie compacto) armazena sequências de tokens. Cada nó possui um intervalo de tokens e os blocos KV calculados para esse intervalo.

```
root
 |- "You are a helpful assistant..."  (2,000 tokens, 124 KV blocks)
      |- "Context: <doc A>..."        (500 tokens, 31 blocks)
           |- "Question: Alice..."    (80 tokens, 5 blocks)
           |- "Question: Bob..."      (95 tokens, 6 blocks)
      |- "Context: <doc B>..."        (520 tokens, 33 blocks)
```

Um novo pedido vem com o sistema prompt + "Contexto: <doc A>" + "Question: Carol". O cronista executa: prefixo do sistema coincide (124 blocos reutilizados), doc-A branca coincide (31 blocos reutilizados), então atribui blocos novos apenas para "Question: Carol" (4 blocos). Prefill custo: 4 blocos de novos tokens. Sem a árvore: 160 blocos. ~40x economia em prefill.

### Programação de cache

Reutilização com a base de árvore Radix não tem sentido se o cache se desfechar.

1. **Depth-first dispatch**Quando escolher a próxima solicitação da fila, prefira solicitações enraizadas no mesmo ramo que o conjunto de execução atual. Isso mantém o ramo quente fixado.
2. **LRU at branch level, not block level**. Eliminar ramos inteiros (a partir das folhas mais curtas utilizadas) em vez de blocos individuais, para que a forma do cache coincida com a forma do radix.

Um pedido de compartilhamento de 2.000 tokens fica atrás de um pedido de compartilhamento de 50, e depois a filial de 2.000 tokens é despejada para admitir a de 50.

### Números de referência que você deve memorizar

Todos, exceto os últimos, vêm do documento SGLang (arXiv:2312.07104), que mediu em relação aos sistemas de referência de 2023.

- Até 6,4 vezes maior capacidade de transmissão em todas as tarefas do papel: controle de agente, raciocínio lógico, referências de poucas fotografias, decodificação JSON, canalizações RAG e bate-papo multi-turn.
- Taxa de hits de cache nesses indicadores de referência: 50% a 99%.
- Um mês servindo Chatbot Arena: 52,4% taxa de hits para LLaVA-NeXT-34B e 74,1% para Vicuna-33B, que cortaram a latência de primeiro token da Vicuna-33B em 1,7 vezes em média.
- Em relação ao vLLM atual não há uma figura de fonte primária para memorizar. Ambos os motores cachem prefixos agora, então medir com seu próprio tráfego.
- Mais de 400.000 GPUs executam SGLang, de acordo com sua documentação (leia dezembro de 2026).

### O pedido te apanhou.

Um ganho desse tamanho depende de uma ordem consistente de templates de pedido.`[system, tools, context, history, question]`em alguns pedidos e `[system, context, tools, history, question]`O que parece um prefixo compartilhado para um ser humano são duas sequências distintas para a árvore radíx.

Lever do engenheiro: seu modelo de pedido é uma chave de cache. Fique a ordem. Coloque tudo imutável (sistema, ferramentas, esquemas) em primeiro lugar. Coloque o contexto de recuperação em segundo lugar. Coloque a pergunta do usuário em último lugar. Não deixe conteúdo dinâmico no prefixo.

A ablação do artigo mostra por que isso importa: uma taxa de hits de cache mais elevada leva a um tamanho de lote maior, maior rendimento e menor latência (Fig. 8).

Um estudo de caso relatado: ProjectDiscovery escreveu que o movimento de conteúdo dinâmico do prefixo cacheável levou sua implantação de 7% para uma taxa de acessos de caché de 74% em uma única mudança.

### Onde a RadixAttention ganha e perde

Ganhos:
- RAG (seme preâmbulo de recuperação, pergunta variada).
- Agentes (mesmo esquema de ferramentas, consulta variada).
- Chat com o sistema de alargamento.
- Cargas de trabalho de voz/visão com preámbulos repetidos.

Perdas (sem prefixo compartilhado para reutilização):
- Geração de um só momento com instruções únicas (completo de código, chat aberto sem instrução do sistema).
- Instruções dinâmicas onde cada solicitação interliga conteúdo único no prefixo.

### Por que é um problema de cronograma, não apenas um problema de núcleo

Você pode implementar a reutilização de KV como um truque do kernel. A visão da SGLang é que a reutilização só paga se o cronógrafo mantém o ramo quente residente. Uma política ingênua de "reutilização se disponível" vai fazer com que o cache seja carregado com carga mista. O cronógrafo indexado por árvore radix é o que transforma o truque do kernel em um ganho de produção.

### Interação com o vLLM

Os dois sistemas não são concorrentes estritos, e ambos prefixos de cache. vLLM adicionou Automatic Prefix Caching em v0.4.0 (março 2024) atrás `--enable-prefix-caching`; no vLLM atual, está ligado por padrão para os modelos que o suportam (controlado contra v0.34.0, novembro 2026; `--no-enable-prefix-caching`O vLLM hashes cada bloco KV junto com tudo o que está antes dele e reutiliza a série mais longa de blocos completos no início de um prompt; seu cronógrafo padrão é primeiro-come, primeiro-servido.`--schedule-policy`É também`fcfs`(controlado em relação à versão 1.0.0, dezembro 2026); `--schedule-policy lpm`Para cargas de trabalho dominadas por reutilização de prefixos, teste SGLang com `--schedule-policy lpm`Primeiro: para a distribuição de finalidade geral sem padrões de prefixos fortes, vLLM é o padrão habitual.

```figure
roofline
```

## Usá-lo

`code/main.py`Implementa um cache KV de brinquedo radix-tree mais um cronógrafo com duas políticas: FCFS e cache-consciente. Executa a mesma carga de trabalho através de ambos, relata taxa de acidente e delta de throughput do prefixo-cache.

O [Inside an LLM Serving GPU](https://aiengineeringfromscratch.com/inside-an-llm-serving-gpu?workload=shared&shared=4096)A máquina mostra o cache de radix em uma execução real L4. quatro grupos cada um têm seu próprio prompt de sistema de tokens 4.096. A primeira solicitação de um grupo calcula seu prompt. Enquanto esse prompt permanece no cache, solicitações posteriores do grupo computam apenas a pergunta de 128 tokens. Desligue o cache de radix para ver a média do primeiro token ir de 479 ms para 14.706 ms.

## Envia-o

Esta lição produz`outputs/skill-radix-scheduler-advisor.md`. Dada uma descrição da carga de trabalho (forma do modelo de solicitação, padrão de recuperação, número de inquilinos simultâneos), produz uma prescrição de solicitação de solicitação e uma indicação de saída para a adopção do SGLang.

## Exercícios

1. Corra .`code/main.py`Comparar FCFS e cache-consciente na mesma carga de trabalho. Onde vem o delta de  pre-fill poupança, decodificação poupança ou atraso na fila?
2. Modificar a carga de trabalho para que as instruções de permuta aleatória `[system, tools, context]`- O que acontece com a taxa de impacto?
3. Calcule o custo do HBM de manter um sistema de 2.000 tokens como um ramo de radix no Llama 3.1 8B. Compare com o custo de um lote de 16 sequências sem reutilização de prefixos.
4. Leia o artigo SGLang RadixAttention. Explique em três frases por que o despejo de LRU em forma de árvore é melhor que o LRU em forma de bloco sob carga pesada de prefixo.
5. Um cliente relata apenas 8% de taxa de cache.

## Termos-chave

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

## Mais leitura

- [SGLang GitHub](https://github.com/sgl-project/sglang) fonte e documentos.
- [SGLang documentation](https://sgl-project.github.io/) RadixAttenção e detalhes de programação.
- [SGLang paper — Efficiently Programming Large Language Models (arXiv:2312.07104)](https://arxiv.org/abs/2312.07104) a referência do projecto.
- [LMSYS blog — SGLang with RadixAttention](https://www.lmsys.org/blog/2024-01-17-sglang/) Números de referência e raciocínio do agendador.
- [vLLM — Automatic Prefix Caching](https://docs.vllm.ai/en/latest/features/automatic_prefix_caching/) Implementação baseada em hash do vLLM (um hash por bloco KV, encadeado ao seu prefixo), para comparação.
