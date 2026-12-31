# Model evaluation, phase 02, lesson 09.
# Lesson: phases/02-ml-fundamentals/09-model-evaluation/docs/en.md
# Exercise the ordinary and stratified K-fold examples with uneven groups.
# Each sample belongs to exactly one validation fold.

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from evaluation import kfold_split, stratified_kfold_split


class FoldTests(unittest.TestCase):
    def test_uneven_sample_count(self):
        folds = kfold_split(14, k=5)
        self.assertEqual([len(val) for _, val in folds], [3, 3, 3, 3, 2])

    def test_small_classes_share_the_folds(self):
        folds = stratified_kfold_split([0, 0, 1, 1, 2, 2], k=3)
        self.assertEqual([len(val) for _, val in folds], [2, 2, 2])

    def test_balance_within_each_class(self):
        labels = [0] * 9 + [1] * 7
        folds = stratified_kfold_split(labels, k=5)
        for label in set(labels):
            counts = [sum(labels[i] == label for i in val) for _, val in folds]
            self.assertLessEqual(max(counts) - min(counts), 1)

    def test_validation_partitions_the_data(self):
        labels = [0] * 7 + [1] * 3 + [2]
        indices = list(range(len(labels)))
        for folds in (kfold_split(len(labels)), stratified_kfold_split(labels)):
            self.assertEqual(sorted(i for _, val in folds for i in val), indices)
            for train, val in folds:
                self.assertEqual(sorted(train + val), indices)

    def test_reproducible_splits(self):
        labels = [0, 1] * 7
        self.assertEqual(stratified_kfold_split(labels), stratified_kfold_split(labels))


if __name__ == "__main__":
    unittest.main()
