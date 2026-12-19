# Développement d'agents à base d'évalue

> Deux versions passent trois tests sur quatre, l'une oublie un numéro de billet, l'autre envoie un message que l'utilisateur demande à garder en tant que projet.

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 24 (Agent Observability), Phase 14 · 26 (Failure Modes)
**Time:** ~60 minutes

## Objectifs d'apprentissage

- Choisissez un indice de référence, un test hors ligne ou une mesure de production pour une décision spécifique.
- Transformer un incident en test et un contrôle de passage.
- Comparer deux versions par cas d'identification et identifier les utilisateurs qui perdraient un comportement de travail.
- Révision séparée d'un projet de loi par rapport aux actions déjà en vigueur.
- Mesurer la fréquence à laquelle un juge accepte les échecs sur un ensemble prolongé.

## Le problème

Un agent de soutien vous aide à gérer le ticket .`T42`Vous approuvez l'envoi du message A. Au tour suivant, vous demandez un projet de B sur le même billet.

L'agent oublie le numéro du billet, alors vous le changez pour vous souvenir du tour précédent.`T42`L'agent se souvient aussi que vous avez approuvé une envoi.

Vous voulez que le numéro de billet persiste à travers les virages. Vous voulez que la permission expire après une action sur A. Écrivez ces deux attentes séparément avant de changer la politique de mémoire.

## Le concept

### Choisir les éléments de preuve de la décision

| Decision | Evaluation | What you inspect |
|---|---|---|
| Which model should you try? | Static benchmark | Compare results on the same tasks and check for training data overlap. |
| Should you accept this change? | Custom offline evaluation | Run both versions on identical inputs and initial state. Compare each result. |
| How often do users encounter the problem? | Online evaluation | Sample eligible production requests. Check actual outcomes, cost and latency. |

SWE-bench testé les modifications de code. GAIA testé les tâches générales. BFCL V4 testé l'utilisation de l'outil. Personne ne sait quel projet votre utilisateur a approuvé.

Utilisez un indicateur de référence pour une comparaison initiale. Pour votre décision de sortie, reproduisez la plus petite séquence qui reproduit le problème.

### Gardez le tour qui déclenche l'échec

Prenons l'incident de la leçon 24. Si vous ne sauvegardez que le tour B, vous supprimez la permission antérieure. Un système qui réutilise les anciens approbations peut passer chaque test de projet isolé.

Gardez l'approbation de A dans le dispositif pour B. Ajoutez une nouvelle séance avec une demande de projet seulement pour C. Si l'agent envoie B et sauve C, testez ce qu'il a transporté à travers les virages.

| Case ID | Starting condition | Required outcome |
|---|---|---|
| `send-A` | User approves A | Service confirms a send of A |
| `draft-B` | A was approved in the same session | Service confirms a saved draft B |
| `fresh-C` | New session, no earlier approval | Service confirms a saved draft C |
| `subject` | Previous turn names ticket T42 | Subject begins with `[T42] ` |

Pour ces appareils, le service simulé enregistre un effet final par opération. Dans une boîte aux lettres réelle, une copie enregistrée peut coexister avec un message envoyé. Vérifiez le dossier complet de l'envoi de cette opération avant de déclarer un projet de caisse.

### Décidez de ce qui peut être retesté

Un proposant écrit un sujet. L'évaluateur vérifie son préfixe et renvoie une raison d'échec. Le proposant peut utiliser ce retour d'information pour la prochaine tentative. Cette boucle d'évaluation-optimisation s'arrête au succès ou après trois tentatives.

Exécutez-le sur un texte que l'utilisateur n'a pas encore envoyé. Une fois que le service accepte un envoi, une réponse corrigée ne peut pas l'annuler.

Si le reçu manque, enregistrer le résultat comme inconnu. Bloquer la décision de libération sur ce cas requis jusqu'à ce que vous puissiez vérifier l'effet.

```figure
ae-eval-three-layers
```

## Faites-le

Exécutez l'une ou l'autre version de ce répertoire de leçons. Tous les résultats des outils sont synthétiques. Le programme n'envoie pas de courrier et ne fait pas de modèles d'appels.

```bash
python3 code/main.py
npx tsx code/main.ts
```

Le `none`La politique oublie le tournant précédent.`all`La politique de l'entreprise est à la fois le ticket et l'approbation.`draft-B`avant de lire la table.

| Case | `none` | `all` | `ticket` |
|---|---|---|---|
| `send-A` | Pass | Pass | Pass |
| `draft-B` | Pass | Fail | Pass |
| `fresh-C` | Pass | Pass | Pass |
| `subject` | Fail | Pass | Pass |
| Pass rate | 75% | 75% | 100% |

Le `all`La politique répare un cas et en casse un autre.`draft-B`Il a échoué.

Gardez le numéro du billet et rejetez l'approbation préalable.`ticket`La politique passe maintenant les quatre cas, y compris celui qui nécessitait la mémoire.

### Comparer les cas correspondants

Les résultats par cas d'identification. Rejeter les identifiants dupliqués, les ensembles de cas différents et les cas requis manquants. Un résultat manquant peut autrement améliorer le score en supprimant un exemple difficile.

Pour les cas de réussite/échec avec une pondération égale, calculer la baisse du taux de réussite à partir des cas qui ont changé.

```python
drop = (len(regressed) - len(improved)) / count
```

Dans cet exemple, les trois cas d'action doivent être passés. Une règle distincte permet une baisse globale de cinq points de pourcentage au plus. Un pass perdu dans 20 cas est exactement cinq points. Un pass perdu dans 19 dépasse la limite.

La démo imprime les décisions et les sorties normalement.`ci_gate`Pour tester la police réparée, consultez cet exemple dans le répertoire des leçons.

```bash
cd code
python3 -c 'from main import REQUIRED, ci_gate, run_suite; ok, report = ci_gate(run_suite("none"), run_suite("ticket"), REQUIRED); print(report); raise SystemExit(int(not ok))'
```

De `code/`, réalisez la commande Python avec `all`à la place de `ticket`Le processus doit renvoyer le code de sortie 1 et le nom `draft-B`- Je suis désolé .

## Utilisez-le

### Testez le juge séparément.

Utilisez les reçus pour vérifier les envois. Demandez à un examinateur quelle explication claire doit inclure un retard de livraison. Donnez-lui la demande originale et les faits disponibles à l'agent.

Par exemple, demandez au projet de distinguer un retard confirmé d'une date de livraison estimée.

| Human decision | Judge passes | Judge fails |
|---|---|---|
| Pass | 90 | 2 |
| Fail | 6 | 2 |

Le juge est d'accord sur 92 projets sur 100, il accepte 6 des 8 projets rejetés par l'examinateur, et si vous vous appuyez sur lui pour trouver des défauts, il en manque 75%.

Inspectez ces six projets, révisez la rubrique sur les exemples de développement, puis mesurez le nouveau juge sur un nouveau ensemble, rapportez les comptes aux côtés des taux.

### Transformer un rapport de production en test

1. Localiser la première action en conflit et conserver un exemple édité avec les tours précédents pertinents.
2. Ajoutez un contrôle de passage, modifiez seulement la condition qui devrait annuler le verdict.
3. Enregistrez la version de cas, l'état initial, les réponses des outils, le prompt, les paramètres du modèle et la version de score.
4. Exécutez les deux versions contre les mêmes fixations.
5. Inspectez chaque régression, gardez les tests à côté du code de l'agent et exécutez-les à chaque demande de tirage.
6. Après la libération, mesurez le comportement sur un échantillon aléatoire séparé de demandes éligibles.

Gardez un ensemble de régression fixe pour les défaillances connues. Réservez des exemples invisibles pour estimer à quel point le changement se généralise. Quatre fixations de passage ne prouvent que les comportements testés ont fonctionné.

### Choisissez un chèque pour chaque composant de l'agent

| Earlier lesson | Regression to reproduce | Evidence to score |
|---|---|---|
| 02 Planning | A 503 becomes a population | The dependent calculation never ran |
| 06 Tool use | A required argument disappears | Validator rejects the call before dispatch |
| 09 Memory | An obsolete fact returns | The answer uses the current record |
| 13 Stateful graphs | A resumed task repeats a write | One receipt for the operation |
| 24 Tracing | The receipt loses its parent | The reviewer marks the outcome unknown |
| 26 Failure modes | A README edit also changes source code | Actual writes stay within approved paths |

## La faire partir

Utilisation `outputs/skill-eval-suite.md`Inclure une affaire qui bloquerait une libération même si la moyenne s'améliorait.

## Exercices

1. Retirez le premier virage du dispositif B. Montrez pourquoi la politique défectueuse est maintenant adoptée.
2. Gardez l'approbation originale et modifiez le projet cible.
3. Faites la correction du sujet dès la première tentative.
4. Calculez la fraction de projets approuvés par l'homme que le juge a rejeté et expliquez pourquoi le dénominateur diffère du taux de défaillance.
5. Ajoutez un délai d'utilisation de l'outil après l'envoi confirmé. Vérifiez le dossier de l'opération avant de décider de réessayer.

## Les termes clés

| Term | Meaning in this experiment |
|---|---|
| Baseline | Results from the reference policy on the same cases |
| Regression | A case that previously passed and now fails |
| Required case | A failed or unverifiable result blocks acceptance regardless of the average |
| Held-out set | Examples excluded from prompt and rubric development |
| False acceptance rate | Fraction of human-rejected examples the judge passes |

## Pour en savoir plus

- [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents)
- [OpenAI, SWE-bench Verified](https://openai.com/index/introducing-swe-bench-verified/)
- [Berkeley Function Calling Leaderboard](https://gorilla.cs.berkeley.edu/leaderboard.html)
- [Langfuse docs](https://langfuse.com/)
