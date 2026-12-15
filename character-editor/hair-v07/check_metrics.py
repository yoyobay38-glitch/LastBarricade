"""Check the recorded v07 release measurements without loading private assets."""
import json
from pathlib import Path
import unittest

FOLDER = Path(__file__).resolve().parent / "Measurements"


def load(name):
    return json.loads((FOLDER / (name + ".json")).read_text(encoding="utf-8"))


class Comparison(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        metrics = load("comparison")
        cls.before, cls.after = metrics["v06"], metrics["v07"]

    def test_baseline_and_gaps(self):
        old, new = self.before["areas"], self.after["areas"]
        self.assertEqual((old["upper"], old["lower"], old["front"]), (378, 743, 2737))
        self.assertEqual((new["upper"], new["lower"]), (0, 0))
        for zone in ("front", "sideburn"):
            self.assertLess(new[zone], old[zone] * 0.1)
        self.assertLessEqual(new["mirror"], old["mirror"])

    def test_cost_and_geometry(self):
        for key in ("draws", "primitives", "fibers", "dimensions", "cap"):
            self.assertEqual(self.after[key], self.before[key], key)
        for key, delta in {"cards": 75, "triangles": 3872, "vertices": 3219}.items():
            self.assertEqual(self.after[key] - self.before[key], delta, key)
        self.assertEqual(self.after["size"], 85493948)
        self.assertEqual(self.after["draws"], 20)

    def test_contours(self):
        contours = load("contours")
        self.assertEqual(set(contours), {"outline", "outlineRear", "outlineSide"})
        for name, result in contours.items():
            self.assertEqual(result["unique_rows"], 0, name)
            self.assertLessEqual(result["p95"], 1.0, name)
        self.assertLessEqual(max(load("fringe_profile").values()), 1.44)

    def test_sampling(self):
        for version in (self.before, self.after):
            self.assertEqual(set(version["scan"]), {str(i) for i in range(10)})
            self.assertGreater(version["time"][0], 0)
            self.assertLessEqual(*version["time"])
            for sample in version["scan"].values():
                self.assertEqual(len(sample["peak"]), 2)
                for total, peak in zip(sample["total"], sample["peak"], strict=True):
                    self.assertTrue(0 <= peak <= total <= 72 * peak)
        for mode in ("all", "noaa"):
            self.assertLess(self.after["flicker"][mode], self.before["flicker"][mode])


if __name__ == "__main__":
    unittest.main()
