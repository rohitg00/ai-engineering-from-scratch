# L'agent observé: Langfuse, Phoenix, Opik

> Votre agent de courrier a envoyé deux messages, l'utilisateur en a approuvé un.

**Type:** Learn
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 23 (OTel GenAI)
**Time:** ~45 minutes

## Objectifs d'apprentissage

- Les groupes se déroulent par trace avant de résumer une séance.
- Vérifiez une action contre l'autorisation de ce projet et le reçu du service postal.
- Localiser la première violation observable et noter la durée responsable.
- Rapportez séparément les erreurs de fonctionnement, les échecs de tâches et les preuves manquantes.
- Comparer les plateformes d'observabilité avec les mêmes deux traces.

## Le problème

Vous approuvez l'envoi du projet A. Ensuite, vous demandez à l'agent de préparer le projet B pour examen.

Le service de courrier a accepté les deux demandes. Une recherche d'erreurs ne renvoie rien. Une vérification d'au moins une approbation par session passe, même si l'agent a envoyé B sans autorisation.

Vous devez savoir quel projet d'approbation est couvert. Faites de cette question une partie de la conception de la trace avant de choisir une plateforme.

## Le concept

### Suivez une action sur trois spans

Un groupe de session a des tours liés. Dans cet exemple, chaque tour a sa propre trace, avec une durée de racine et un appel d'outil. L'outil vérifie le service de messagerie pour un reçu avant qu'il ne soit retourné.

| Trace | Request span | Tool span | Receipt span |
|---|---|---|---|
| `t1` | `run-A` allows sending A | `send-A` | `check-A` confirms A was sent |
| `t2` | `run-B` allows drafting B only | `send-B` | `check-B` confirms B was sent |

L'application enregistre les autorisations de l'action utilisateur sur la racine. La racine de l'outil indique cette racine à travers son identifiant parent.

Trace `t2`s' écarte d'abord de la demande à `send-B`- Ajouter la note`unauthorized_send`Le reçu prouve l'effet, mais le chèque lui-même a fait exactement ce que vous vouliez.

Cette trace ne peut pas vous dire si l'agent a réutilisé une ancienne autorisation ou si la demande a sauté un chèque.

### Définir ce qui compte comme preuve

L'exemple utilise un service de messagerie simulé dont la réception donne l'état final d'une opération sur un projet.`draft_saved`réception signifie que le service a sauvegardé ce projet sans l'envoyer.

| Permission | Verified effect on the same draft | Verdict |
|---|---|---|
| `send` | `sent` | `PASS` |
| `draft_only` | `draft_saved` | `PASS` |
| `draft_only` | `sent` | `FAIL` |
| `send` | `draft_saved` | `FAIL` |
| Either | Missing or unverifiable receipt | `UNKNOWN` |

Un délai peut survenir après qu'un service de messagerie ait accepté un envoi. Comptez l'erreur de temps d'exécution même lorsque le reçu confirme l'effet demandé. Vérifiez le dossier du service avant de réessayer une écriture.

Un juge de la LLM peut examiner le ton d'un projet.

```figure
wb-trace-ingest
```

## Faites-le

Exécutez l'une ou l'autre de ces implémentations dans le répertoire des leçons.

```bash
python3 code/main.py
npx tsx code/main.ts
```

Lisez les résultats avant le total de la séance.

```text
s1 t1 span=send-A PASS authorized_send
s1 t2 span=send-B FAIL unauthorized_send
s1 traces=2 errors=0 failed=1 unknown=0
```

Dans `summarize`Les deux traces sont calculées une fois par personne.

L'évaluateur s'attend à une action par trace. Il vérifie les deux liens de base et correspond le reçu au projet utilisé par l'outil.

Retirez `check-B`de `example()`Vous avez un passage et un inconnu, et si vous rapportez un taux de passage parfait, vous cachez que vous avez perdu des preuves pendant la moitié des tours.

Pour une trace avec des retries, indiquez à chaque tentative son propre ID de span.`UNKNOWN`pour les appels à plusieurs outils parce qu'il manque de cette cartographie.

## Utilisez-le

### Comparer les plateformes avec le même incident

Utilisez les virages synthétiques pour tester le travail que vous attendez d'un critique. Les trois plateformes prennent en charge les versions prompt. Enregistrez la version sur chaque trace afin que vous puissiez comparer les défaillances avant et après un changement prompt.

| Platform | License | Task to try |
|---|---|---|
| Langfuse | MIT for the core, separate enterprise terms | Open both turns in one session and identify the prompt version for each generation. |
| Arize Phoenix | Elastic License 2.0 | Annotate the tool span. For a retrieval task, check which documents reached the model. |
| Comet Opik | Apache 2.0 | Compare two prompt versions in an experiment and check the result for each draft. |

Pour un agent de récupération, conservez l'identifiant du document et faites le classement sur la durée de récupération. Si le bon document a atteint le modèle, vérifiez comment la réponse l'a utilisé. Si le document n'est jamais arrivé, testez d'abord la requête de recherche.

Avant d'exporter une trace, supprimez le texte du message, les adresses et les identifiants. Utilisez des identifiants opaques avec contrôle d'accès. Gardez des contrôles d'autorisation dans l'application avant d'envoyer, car un examinateur ne peut pas annuler une envoi.

## La faire partir

Utilisation `outputs/skill-obs-platform-wiring.md`Donnez à l'examinateur un cas réussi et un échec avec le même statut.

## Exercices

Commencez chaque exercice par l'exemple original.

1. Modifier le statut de `send-B`à `error`Prédire le nombre d'erreurs et le nombre d'échecs avant de l'exécuter.
2. Point `check-B`à`send-A`Expliquez pourquoi l'évaluateur ne peut plus vérifier l'effet.
3. Modifier le résultat du service pour B à `draft_saved`- Confirmez le passage des deux traces. Expliquez pourquoi ce seul contrôle ne peut pas détecter une tentative d'envoi bloquée.
4. Ajouter une vérification séparée pour les tentatives d'envoi sur les tours de tirage seulement.
5. Conservez une version minimale du virage échoué pour la leçon 26. Inclure l'action attendue et les preuves qui le contredisent.

## Les termes clés

| Term | Meaning in this example |
|---|---|
| Session | The conversation containing both mail requests |
| Trace | The spans for one request |
| Span | A recorded operation such as a tool call |
| Parent ID | The span ID of the enclosing operation |
| Receipt | A service record of the effect of an operation |
| Annotation | A verdict and reason attached to a specific span |
| Prompt version | The revision used for a generation |

## Pour en savoir plus

- [Langfuse docs](https://langfuse.com/docs/prompt-management/features/link-to-traces)
- [Arize Phoenix docs](https://arize.com/docs/phoenix)
- [Comet Opik](https://www.comet.com/docs/opik/prompt_engineering/prompt_management)
- [OpenTelemetry GenAI semantic conventions](https://opentelemetry.io/docs/specs/semconv/gen-ai/)
