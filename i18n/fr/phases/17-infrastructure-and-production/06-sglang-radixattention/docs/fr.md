# Préfixe-cache de service  RadixAttention et réutilisation KV

> Traitez le cache KV comme une ressource réutilisable de première classe stockée dans un arbre radix et modifiez le calendrier avec lui: au lieu de FCFS (first come, first served), la politique par défaut de vLLM, un planificateur conscient du cache priorise les demandes avec des préfixes partagés plus longs  efficacement un traversage de radix de profondeur pour que les branches chaudes restent résidentes dans HBM. SGLang est le moteur qui a construit en fonction de cette idée. Son article rapporte jusqu'à 6,4 fois plus de débit que les systèmes de référence 2023 sur ses tâches de référence, avec des taux de cache de 50% à 99%. La documentation de SGLang dit qu'il fonctionne sur plus de 400 000 GPU. Le problème est que le gain s'évapore lorsque l'ordre de préfixe est incohérent.

**Type:** Learn
**Languages:** Python, TypeScript (stdlib, toy radix-tree cache + cache-aware scheduler)
**Prerequisites:** Phase 17 · 04 (Serving Engine Internals), Phase 14 (Agentic RAG)
**Time:** ~75 minutes

## Objectifs d'apprentissage

- Diagramme RadixAttention: comment les préfixes sont stockés dans un arbre radix et comment les blocs KV sont partagés entre des séquences enracinées dans la même branche.
- Expliquez pourquoi le système de planification de cache est mal utilisé pour le trafic de préfixes.
- Calculer l'accélération attendue pour une charge de travail en fonction du taux de pré-cache et de la distribution de longueur rapide.
- Nommez la discipline de commande rapide qui rend le nombre 6.4x réel par rapport à un avantage perdu.

## Le problème

Un moteur de service sans préfixe cache traite chaque demande de prompt comme opaque. Même lorsque 5000 requêtes RAG commencent toutes avec le même prompt système de 2 000 jetons plus le même préambule de récupération, il remplit ce préfixe de 2 000 jetons 5 000 fois. Le GPU fait le même travail encore et encore. C'était l'état du service open source lorsque SGLang a été publié en 2023. vLLM a eu le caching automatique préfixe depuis v0.4.0 (mars 2024), et vLLM actuel le met en marche par défaut pour les modèles qui le supportent.

L'observation: les commandes dans les charges de travail agentique et RAG partagent presque toujours de longs préfixes. Les commandes système, les schémas d'outils, quelques exemples de prises de vue, les en-têtes de récupération, l'historique de conversation  toutes se répètent à travers les demandes. Si vous avez stocké le cache KV pour ce préfixe une fois et l'avez réutilisé, vous ne le remplissez pas à nouveau.

RadixAttention fait exactement cela. Les jetons sont indexés dans un arbre radix; chaque nœud possède des blocs KV pour la séquence de jetons sur son chemin de la racine. Une nouvelle demande passe à travers l'arbre: tout nœud dont le jeton correspond réutilise les blocs KV de ce nœud. Le coût de remplissage devient proportionnel au suffixe "nouveau", pas le prompt complet.

Le défi est de planifier. Si deux demandes partagent un préfixe de 2000 jetons et qu'un troisième partage seulement 200 jetons du même préfixe, vous voulez servir les deux demandes partagées ensemble afin que le long préfixe reste dans HBM. FCFS fait l'inverse  il sert celui qui est arrivé le premier, éventuellement évacuant la branche chaude avant que la prochaine demande de long préfixe ne frappe.

## Le concept

### L'arbre radix en tant qu'indice de KV

Un arbre radix (compact trie) stocke des séquences de jetons. Chaque nœud possède une plage de jetons et les blocs KV calculés pour cette plage.

```
root
 |- "You are a helpful assistant..."  (2,000 tokens, 124 KV blocks)
      |- "Context: <doc A>..."        (500 tokens, 31 blocks)
           |- "Question: Alice..."    (80 tokens, 5 blocks)
           |- "Question: Bob..."      (95 tokens, 6 blocks)
      |- "Context: <doc B>..."        (520 tokens, 33 blocks)
```

Une nouvelle demande est envoyée avec le système prompt + "Context: <doc A>" + "Question: Carol". Le planificateur marche: système préfixe correspondant (124 blocs réutilisés), doc-A branche correspondant (31 blocs réutilisés), puis alloue de nouveaux blocs uniquement pour "Question: Carol" (4 blocs). Coût de remplissage: 4 blocs de nouveaux jetons. Sans l'arbre: 160 blocs. ~40x d'économies sur le remplissage préalable.

### Calendrier en cache

La réutilisation de Radix est inutile si le cache se détériore.

1. **Depth-first dispatch**Lorsque vous choisissez la prochaine requête de la file d'attente, préférer les requêtes enracinées dans la même branche que le jeu en cours d'exécution. Cela garde la branche chaude coincée.
2. **LRU at branch level, not block level**. Éliminer les branches entières (à partir des feuilles les plus courtes utilisées) plutôt que des blocs individuels, de sorte que la forme du cache correspond à la forme du radix.

La FCFS viole les deux, une demande de partage de 2000 jetons est derrière une demande de partage de 50, puis la branche de 2000 jetons est expulsée pour admettre celle de 50 jetons.

### Numéros de référence que vous devriez mémoriser

Tous les résultats, sauf les derniers, proviennent du document SGLang (arXiv:2312.07104), qui a été mesuré par rapport aux systèmes de référence de 2023.

- Jusqu'à 6,4 fois plus de débit sur les tâches du papier: contrôle d'agent, raisonnement logique, points de référence de quelques coups, décoding JSON, lignes de RAG et chat multi-tours.
- Taux de succès de la mise en cache sur ces indicateurs de référence: 50% à 99%.
- Un mois de service à Chatbot Arena: taux de succès de 52,4% pour LLaVA-NeXT-34B et de 74,1% pour Vicuna-33B, ce qui a réduit la latence du premier jeton de Vicuna-33B de 1,7 fois en moyenne.
- Il n'y a pas de figure de source primaire à mémoriser par rapport au vLLM actuel.
- Plus de 400 000 GPU fonctionnent sur SGLang, selon sa documentation (lire décembre 2026).

### La commande t'a pris .

Un gain de cette taille dépend de la commande cohérente de modèles de prompt. Si votre client construit des commandes comme `[system, tools, context, history, question]`dans certaines demandes et `[system, context, tools, history, question]`Ce qui ressemble à un préfixe commun à un humain sont deux séquences distinctes à l'arbre radix.

Le levier de l'ingénieur: votre modèle de prompt est une clé cache. Fixer l'ordre. Mettre tout ce qui est immuable (système, outils, schémas) en premier. Mettre le contexte de récupération ensuite. Mettre la question utilisateur en dernier. Ne pas interférer le contenu dynamique dans le préfixe.

L'ablation du document montre pourquoi cela importe: un taux de saisie plus élevé conduit à une taille de lot plus grande, à un débit plus élevé et à une latence plus faible (fig. 8).

Une étude de cas rapportée: ProjectDiscovery a écrit que le déplacement de contenu dynamique hors du préfixe cacheable a porté son déploiement d'un taux de succès de cache de 7% à 74% en un seul changement.

### Où RadixAttention gagne et perd

Les gagnants:
- RAG (même préambule de récupération, question différente).
- Agents (les mêmes schémas d'outils, les requêtes variées).
- Chattez avec le système de longue durée.
- Charges de travail vocales/visibles avec préambules répétées.

Perte (pas de préfixe partagé pour réutilisation):
- Génération à coup unique avec des instructions uniques (complétation du code, chat ouvert sans réponse du système).
- Des instructions dynamiques où chaque demande interpose un contenu unique dans le préfixe.

### Pourquoi c'est un problème de planificateur, pas seulement un problème de noyau

Vous pouvez implémenter la réutilisation de KV comme un truc du noyau. L'idée de SGLang est que la réutilisation ne paie que si le planificateur garde le branch résident chaud. Une politique naïve de "réutilisation si disponible" va faire tourner le cache sous charge mixte. Le planificateur indexé par radix-arbre est ce qui transforme le truc du noyau en gain de production.

### Interaction avec le VLLM

Les deux systèmes ne sont pas des concurrents stricts, et les deux préfixes de cache. vLLM a ajouté automatique préfixe de cache dans v0.4.0 (mars 2024) derrière `--enable-prefix-caching`; dans le vLLM actuel, il est activé par défaut pour les modèles qui le supportent (vérifié par rapport à v0.34.0, novembre 2026; `--no-enable-prefix-caching`Les conceptions diffèrent. vLLM hashes chaque bloc KV avec tout ce qui est avant lui et réutilise la plus longue série de blocs complets au début d'un prompt; son planificateur par défaut est le premier à venir, le premier à servir. SGLang indique le cache comme un arbre radix.`--schedule-policy`est aussi `fcfs`(vérifié par rapport à la version v0.5.23, novembre 2026); `--schedule-policy lpm`Pour les charges de travail dominées par la réutilisation de préfixes, testez SGLang avec `--schedule-policy lpm`Pour les serveurs à usage général sans préfixes forts, vLLM est la norme par défaut. Mesurez les deux sur votre propre trafic.

```figure
roofline
```

## Utilisez-le

`code/main.py`Il implémentera un cache KV de jouet radix-tree plus un planificateur avec deux politiques: FCFS et cache-conscient. Il exécute la même charge de travail à travers les deux, rapporte le taux de cache préfixe et le delta de débit. Puis il exécute une charge de travail "scrambled ordering" pour montrer l'effondrement du gain.

Le [Inside an LLM Serving GPU](https://aiengineeringfromscratch.com/inside-an-llm-serving-gpu?workload=shared&shared=4096)La machine montre le cache radix sur une vraie L4 run. Quatre groupes ont chacun leur propre prompt système de 4.096 jetons. La première demande d'un groupe calcule son prompt. Alors que ce prompt reste dans le cache, les demandes ultérieures du groupe ne calculent que la question de 128 jetons.

## La faire partir

Cette leçon produit `outputs/skill-radix-scheduler-advisor.md`. Compte tenu de la description de la charge de travail (forme de modèle de demande, modèle de récupération, nombre de locataires concurrents), il produit une ordonnance de demande de demande et une recommandation de mise en œuvre de la SGLang.

## Exercices

1. On court .`code/main.py`. Comparer FCFS et cache-conscient sur la même charge de travail.
2. Modifiez la charge de travail afin que les instructions se déplacent aléatoirement `[system, tools, context]`- Pourquoi le taux de coupe ?
3. Calculer le coût de HBM de maintenir un système de prompt de 2000 jetons résident comme une branche radix sur Llama 3.1 8B. Comparez avec le coût d'un lot de 16 séquences sans réutilisation de préfixes.
4. Lisez le document SGLang RadixAttention. Expliquez en trois phrases pourquoi l'expulsion de l'ULR en forme d'arbre est supérieure à celle de bloc sous une charge lourde de préfixe.
5. Un client rapporte seulement 8% de taux de cache. Nommez trois causes probables et le diagnostic que vous exécuterez pour chacune.

## Les termes clés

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

## Pour en savoir plus

- [SGLang GitHub](https://github.com/sgl-project/sglang) source et documents.
- [SGLang documentation](https://sgl-project.github.io/) RadixAttention et détails de planification.
- [SGLang paper — Efficiently Programming Large Language Models (arXiv:2312.07104)](https://arxiv.org/abs/2312.07104) la référence de conception.
- [LMSYS blog — SGLang with RadixAttention](https://www.lmsys.org/blog/2024-01-17-sglang/) numéros de référence et raison de l'agrément.
- [vLLM — Automatic Prefix Caching](https://docs.vllm.ai/en/latest/features/automatic_prefix_caching/) Implémentation basée sur le hash de vLLM (un hash par bloc KV, enchaîné à son préfixe), pour comparaison.
