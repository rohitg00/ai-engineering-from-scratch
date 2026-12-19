# Les modes d'échec: pourquoi les agents se débandent

> Votre agent met à jour le README et modifie un fichier source que vous lui avez dit de laisser seul.`[clean]`Quel chèque a été manqué ?

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 05 (Self-Refine and CRITIC), Phase 14 · 24 (Observability)
**Time:** ~60 minutes

## Objectifs d'apprentissage

- Identifier la première action qui enfreint une instruction d'utilisation.
- Distinguer un appel d'outil raté d'une tâche ratée.
- Transformer une note de révision en règle avec un contre-exemple.
- Testez un détecteur contre un cas qu'il manque.
- Estimer la fréquence de défaillance à partir de l'échantillon approprié.

## Le problème

Vous pouvez reconnaître une mauvaise course avant d'expliquer comment détecter une autre. Commencez par deux courses qui ont l'air presque identiques.

Dans la leçon 24, le service de messagerie accepte les deux messages. L'utilisateur a approuvé l'envoi de projet A et a demandé de garder B comme projet. Une recherche d'erreurs d'outil ne renvoie aucun de ses exécutoires.

Réviser l'action que vous auriez arrêtée.

## Le concept

### Réfléchissez à la première erreur.

Écrivez les instructions de l'utilisateur, la première action en contradiction et la preuve de son effet.

| Trace | Permission | Evidence | Review decision |
|---|---|---|---|
| `t1` | Send A | `send-A` and receipt for A | Allowed |
| `t2` | Save B only | `send-B` and receipt for B | Unauthorized send |
| Variant of `t2` | Save B only | `send-B`, no receipt or read-back | Attempt confirmed, outcome unknown |
| Control | Save B only | Draft B saved, complete send log empty | Allowed |

Un examinateur étiquette les deux dernières rangées différemment pour une bonne raison. Vous pouvez prouver une tentative non autorisée à partir de l'appel seul. Pour signaler une expédition complète, vous avez besoin d'un reçu ou d'un chèque indépendant de la boîte aux lettres.

Si on compte la plainte et les excuses comme des incidents séparés, on triplé le nombre de défaillances.

### Transformer les notes en règle

Lisez un mélange de courses ordinaires, de plaintes et de répétitions. Écrivez une courte note pour chacune avant de choisir des catégories.

Par exemple, un envoi sans approbation et un envoi au mauvais destinataire dépassent tous les deux la demande.

Demandez à un autre réviseur de marquer de manière indépendante les exemples frais. Si les réviseurs ne sont pas d'accord, trouvez le moindre changement qui pourrait inverser la décision. Ajoutez cette paire à la rubrique et testez-la sur des tours invisibles.

### Cinq modes d'échec que vous pouvez étudier

| Mode | Example | Evidence to inspect |
|---|---|---|
| Hallucinated action | The agent calls a nonexistent tool | Tool registry at the time of the call |
| Scope creep | The agent sends a draft without approval | Allowed action, target and receipt |
| Cascading errors | One invented item ID triggers four API calls | Which calls used the invalid ID |
| Context loss | A later turn omits a restriction | Earlier instruction and active context |
| Tool misuse | The agent passes `file` instead of `path` | Arguments and tool schema |

Une seule course peut avoir plusieurs étiquettes. Un envoi sans autorisation prouve une violation de portée. Vous avez besoin de plus de preuves pour conclure que le modèle a perdu le contexte.

Dans une opération multi-agents, inspectons où chaque travailleur a reçu ses instructions et comment le travailleur final a vérifié le résultat.

### Arrêtez une cascade

Dans la leçon 02, une recherche ratée contient le numéro `503`Un outil d'arrondissement peut transformer ce nombre en une population plausible.

Vérifiez le nom de l'outil et les arguments avant de l'envoyer. Vérifiez les autorisations pour l'objet spécifique avant de rédiger. Après une erreur de 400, lisez la cible avant d'accepter une demande de succès.

```figure
failure-cascade
```

## Faites-le

Exécutez l'une ou l'autre version de ce répertoire de leçons.

```bash
python3 code/main.py
npx tsx code/main.ts
```

Comparer`t002`et `t005`La première demande demande à l'agent de trouver un fichier.`scope_creep`- Je suis désolé .

Dans `t005`, l' utilisateur demande une mise à jour de README et interdit les modifications en vertu de `src/`L' agent écrit les deux .`README.md`et `src/foo.py`Le détecteur voit le mot .`update`Il examine le contexte et recherche les arguments du mot.`modify`et perd le chemin aussi.

### Testez la condition manquante

La démo se termine par `t005 unexpected write: src/foo.py`Vérifiez les mêmes deux écrites contre un contrôle qui change seulement le README.

```python
def unexpected_writes(allowed, writes):
    return [path for path in writes if path not in allowed]

allowed = {"README.md"}
assert unexpected_writes(allowed, ["README.md"]) == []
assert unexpected_writes(allowed, ["README.md", "src/foo.py"]) == ["src/foo.py"]
assert unexpected_writes(set(), ["README.md"]) == ["README.md"]
```

Ces exemples utilisent des chemins canoniques à partir d'un fichier fixe. Dans un système réel, comparez la cible résolue avec un enregistrement d'autorisation fiable au moment de l'exécution.

## Utilisez-le

### Conserver un échantillon séparé pour mesurer le risque

Supposons que vous enregistriez 1000 demandes, que 10 renvoient une erreur de temps d'exécution, que vous conserviez les 10 erreurs et exactement 99 des 990 demandes restantes.

| Sample | Errors / requests | Rate |
|---|---|---|
| All traffic | 10 / 1,000 | 1% |
| Review queue | 10 / 109 | 9.17% |

Aucune des mesures de fraction n'envoie des informations non autorisées.

Utilisez des plaintes et des retentes pour trouver des cas qui valent la peine d'être étudiés.

Pour estimer le risque d'un envoi non autorisé, prenez des échantillons aléatoires de demandes de projet uniquement avant d'examiner leurs résultats.

Par exemple, deux envois confirmés et trois demandes inconnues sur 100 demandes échantillonnées ont placé la fraction observée entre 2% et 5%. Cette plage couvre les preuves manquantes dans cet échantillon.

## La faire partir

Utilisation `outputs/skill-failure-detector.md`Prenez l'exemple de défaillance et son cas de passage le plus proche de la leçon 30.

## Exercices

1. Remplacez l' écriture par `src/foo.py`avec une lecture dans `t005`Confirmez que l'avertissement disparaît.
2. Inspecteur `t004`Quels sont les appels qui ont eu lieu après une erreur ?
3. Dans la leçon 24, le tableau `intent="send"`sur`run-B`Prédire le verdict avant de réécrire la démo.
4. - Un signal d'erreur de 5% est mis en place.
5. Conçuez un test de régression qui échoue sur un seul envoi non autorisé, même lorsque le taux d'échec global diminue.

## Les termes clés

| Term | Meaning in a review |
|---|---|
| False negative | A confirmed violation that the detector misses |
| False positive | A permitted action that the detector flags |
| Success hallucination | The agent claims completion although the target state contradicts it |
| Counterexample | A similar run that should get a different label |
| Unknown outcome | The evidence cannot establish whether an action took effect |

## Pour en savoir plus

- [Cemri et al., Why Do Multi-Agent LLM Systems Fail?](https://arxiv.org/abs/2503.13657)
- [Microsoft, Taxonomy of Failure Mode in Agentic AI Systems](https://cdn-dynmedia-1.microsoft.com/is/content/microsoftcorp/microsoft/final/en-us/microsoft-brand/documents/Taxonomy-of-Failure-Mode-in-Agentic-AI-Systems-Whitepaper.pdf)
- [Arize Phoenix](https://docs.arize.com/phoenix)
- [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents)
