# Réouverture et planification et exécution: planification déconnectée

> Votre agent a rapporté une population de 503 millions, la recherche a échoué et l'outil suivant a fait le code d'erreur.

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 01 (Agent Loop)
**Time:** ~60 minutes

## Objectifs d'apprentissage

- Expliquez quand un planificateur séparé réduit le nombre de jetons d'entrée.
- Construisez un plan et exécutez ses étapes dans l'ordre de dépendance.
- Bloquer les calculs qui dépendent d'une recherche ratée et conserver des résultats indépendants.
- Décidez quand une nouvelle observation nécessite un plan différent.
- Expliquer le rôle des plans synthétiques dans la formation des agents web.

## Le problème

Vous avez besoin de la population du métro de la capitale française, arrondie au million le plus proche.

Écrivez la deuxième requête comme `population of #E1`Si la première recherche revient à Paris, l'exécuteur peut remplir la ville sans demander au modèle de planifier à nouveau.

Supposons que la deuxième recherche soit retournée .`error: 503 unavailable`Une fonction qui extrait le premier nombre va faire 503 ronds.`503 million`Le calcul semble avoir été un succès.

L'exécuteur sait exactement quel résultat le calcul a besoin.

## Le concept

### Les trois rôles

Un planificateur ReWOO choisit les outils avant de voir des observations. Il produit un graphique acyclique dirigé (DAG).

| Role | Input | Output |
|------|-------|--------|
| Planner | User question | Plan with references such as `#E1` |
| Workers | Tool arguments with resolved references | Evidence or a failure for each step |
| Solver | Question, plan and worker results | Answer with any missing facts marked unavailable |

L'exécuteur visite chaque étape après ses dépendances. Les étapes indépendantes peuvent être exécutées en parallèle. La démo les exécute en séquence afin que vous puissiez inspecter chaque décision.

### Coût du jeton

Dans une boucle ReAct qui conserve l'historique complet, le modèle lit chaque observation à nouveau à chaque tour ultérieur. Si chaque étape ajoute la même quantité de texte, la quantité totale d'entrée à travers tous les tours augmente quadratiquement.

ReWOO peut utiliser un modèle pour planifier et un autre pour résoudre.

[Table 2 of the ReWOO paper](https://arxiv.org/pdf/2305.18323#page=7)rapporte les résultats suivants sur HotpotQA.

| Method | Average tokens | Accuracy |
|--------|---------------:|---------:|
| ReAct | 9,795.1 | 40.8% |
| ReWOO | 1,986.2 | 42.4% |

ReWOO a utilisé environ un cinquième des jetons dans cette expérience. La précision a augmenté de 1,6 points de pourcentage. Divisez ce gain par le 40,8% initial pour obtenir l'amélioration relative d'environ 3,9%.

### Une étape ratée et une étape bloquée ont besoin de corrections différentes

Si la recherche de population échoue, enquêtez-vous sur le service de recherche. Si le redondement n'a jamais été effectué parce que son entrée manquait, la réessayer de la fonction de redondition ne peut pas aider.

Conservez chaque résultat dans `results`. Copiez uniquement les valeurs de succès dans `evidence`Une étape ne peut être exécutée que lorsque chaque référence qu'elle utilise apparaît sur cette carte.

Une entrée manquante bloque également les consommateurs indirects.Si un rapport a besoin de la population arrondie et d'une deuxième ville, la recherche de la deuxième ville seule ne peut pas compléter le rapport.

### Destillation par planificateur

Le planificateur voit la question avant que les outils ne s'exécutent. Vous pouvez donc former un modèle plus petit sur la question et planifier des paires à partir d'un modèle plus grand.

### Plan et exécution

Un plan fixe fonctionne lorsqu'un nouveau résultat modifie uniquement un argument. Un réaménagement peut modifier les étapes elles-mêmes lorsqu'un résultat modifie la tâche.

Supposons que vous ayez besoin de la population dans les limites de la ville et que la recherche renvoie une estimation de la zone métropolitaine.

### Plan et action

Plan-and-Act entraîne un planificateur pour des tâches plus longues telles que la navigation Web. Il génère des plans à partir de séquences d'action d'exemple. Un exécuteur utilise ensuite le plan pour choisir des actions individuelles.

### Quand choisir lequel

| Pattern | When |
|---------|------|
| ReAct | You need each observation to choose the next action |
| ReWOO | You know the dependencies before the first tool call |
| Plan-and-Execute | Some results require a change to the remaining steps |
| Plan-and-Act | You can train on long web or mobile action sequences |
| Tree of Thoughts | You can compare several candidate paths before choosing one (Lesson 04) |

Pour une seule recherche et un résumé, appelez directement l'outil.

```figure
rewoo-plan
```

## Faites-le

Exécutez l'une ou l'autre des mises en œuvre dans le répertoire des leçons.

```bash
python3 code/main.py
npx tsx code/main.ts
```

La première utilise une population de métro simulée de `11.2 million`. E1 trouve Paris, E2 recherche sa population, et E3 arrondit le résultat à `11 million`La démo compare le nombre de caractères pour deux stratégies d'exécution.

La deuxième tentative introduit une défaillance de recherche et ajoute une recherche indépendante de la capitale allemande.

```text
FAILED LOOKUP
  E1 -> Paris
  E2 -> error: 503 unavailable
  E3 -> blocked: E2
  E4 -> Berlin
```

Le résolveur rapporte Paris et marque la population non disponible.

La démo se réserve le préfixe `error:`Pour les défaillances d'outils. Le registre convertit ces messages et exceptions en défaillances structurées. Dans vos propres outils, renvoyez un champ d'état séparé afin que le texte ordinaire ne puisse pas changer l'état d'exécution.

La fonction d'arrondissement vérifie également les unités.`HTTP 503`E2 renvoie maintenant une chaîne que le registre accepte. E3 exécute et rejette l'entrée malformée.

### Vérifiez les appels

Faites les tests pour votre mise en œuvre.

```bash
python3 -m unittest discover -s code/tests -v
npx tsx --test code/tests/evidence.test.ts
```

Les deux cas de défaillance produisent la même réponse finale. Les tests vérifient que E3 a reçu zéro appel dans le premier cas et un dans le second. Un test qui ne lit que la réponse finale manquerait un appel inutile à l'outil.

## Utilisez-le

Conservez l'identifiant et la révision de chaque entrée utilisée par un calcul. Si une source corrige E2, marquez E3 et tout résultat dérivé de E3 comme obsolète. Conservez E1 et E4 si leurs propres entrées restent valides.

Si une étape ultérieure a déjà tenté de vous envoyer un e-mail, vérifiez d'abord le dossier de livraison.

## La faire partir

Utilisation `outputs/skill-rewoo-planner.md`pour transformer une demande et un catalogue d'outils en un plan validé. Vérifiez quelles étapes peuvent encore être exécutées si une recherche échoue.

## Exercices

1. Ajoutez E5 pour combiner les résultats de E3 et E4. Vérifiez qu'un E2 raté bloque E3 et E5 pendant que E4 fonctionne encore.
2. Commencez par un plan à quatre étapes réussi.`11.2 million metro`à `11.8 million metro`- Récomputer E3 et vérifier que l'enquête sur les capitaux ne se répète pas.
3. Il faut une population de ville au lieu d'une estimation de métro, et décider de ce que le réaménagement doit changer lorsque la source renvoie la mauvaise zone géographique.
4. Exécutez des recherches indépendantes en parallèle.
5. Comparer les plans d'un modèle plus petit et d'un professeur plus grand.

## Les termes clés

| Term | Meaning |
|------|---------|
| ReWOO | Reasoning Without Observation. The planner specifies calls before workers collect results. |
| Plan-and-Execute | An executor runs planned steps and can request a revised plan. |
| Plan-and-Act | A planner trained on synthetic plans guides the actions of an executor. |
| Evidence reference | A placeholder such as `#E1` for the successful result of a named step. |
| Planner distillation | Training a smaller planner on plans produced by a larger model. |
| Blocked step | A step the executor skips because a required input is unavailable. |

## Pour en savoir plus

- [Xu et al., ReWOO: Decoupling Reasoning from Observations (arXiv:2305.18323)](https://arxiv.org/abs/2305.18323)
- [Erdogan et al., Plan-and-Act (arXiv:2503.09572)](https://arxiv.org/abs/2503.09572)
- [LangGraph Plan-and-Execute tutorial](https://docs.langchain.com/oss/python/langgraph/overview)
- [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents)
