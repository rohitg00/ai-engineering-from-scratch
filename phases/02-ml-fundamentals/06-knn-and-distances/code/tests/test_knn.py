# Phase 02, lesson 06: K-Nearest Neighbors and Distances
# Source: phases/02-ml-fundamentals/06-knn-and-distances/docs/en.md
# Check that held-out data cannot change the scaling of training points.
# Run from the lesson directory: python3 -m unittest discover -s code/tests

from pathlib import Path
from statistics import mean, pstdev
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from knn import standardized_split, train_test_split


class StandardizedSplitTests(unittest.TestCase):
    def setUp(self):
        self.labels = list(range(10))
        self.rows = [[i, i * i, 7] for i in self.labels]
        self.train, self.y_train, self.test, self.y_test = standardized_split(
            self.rows, self.labels
        )

    def test_held_out_outlier_does_not_change_training_points(self):
        self.rows[self.y_test[0]][0] = 1_000_000
        train, _, test, _ = standardized_split(self.rows, self.labels)
        self.assertEqual(train, self.train)
        self.assertNotEqual(test, self.test)

    def test_training_features_are_centered_and_scaled(self):
        for j in (0, 1):
            column = [row[j] for row in self.train]
            self.assertAlmostEqual(mean(column), 0.0)
            self.assertAlmostEqual(pstdev(column), 1.0)

    def test_held_out_points_use_the_training_scale(self):
        for j in (0, 1):
            values = [self.rows[i][j] for i in self.y_train]
            for row, i in zip(self.test, self.y_test):
                expected = (self.rows[i][j] - mean(values)) / pstdev(values)
                self.assertAlmostEqual(row[j], expected)

    def test_constant_feature_stays_zero(self):
        for row in self.train + self.test:
            self.assertEqual(row[2], 0.0)

    def test_same_labels_as_the_unscaled_split(self):
        _, y_train, _, y_test = train_test_split(self.rows, self.labels)
        self.assertEqual(self.y_train, y_train)
        self.assertEqual(self.y_test, y_test)
