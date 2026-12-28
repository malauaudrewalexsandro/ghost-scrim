import unittest
from unittest import mock

from app import valorant_assets
from app.utility_map import get_utility_map, get_utility_map_filters

FAKE_MAP = {
    "displayName": "Ascent",
    "displayIcon": "https://example.test/ascent.png",
    "xMultiplier": 0.0001,
    "yMultiplier": -0.0001,
    "xScalarToAdd": 0.5,
    "yScalarToAdd": 0.5,
    "callouts": [
        {"superRegionName": zone, "regionName": "Site", "location": {"x": x, "y": y}}
        for zone, x, y in (("A", 2000, -2000), ("B", -2000, 2000), ("Mid", 0, 0))
    ]
    + [{"superRegionName": "A", "regionName": "Main", "location": {"x": 1000, "y": -3000}}],
}


def fake_fetch(path):
    return [FAKE_MAP] if path == "maps" else None


class SampleAndAssetTests(unittest.TestCase):
    def test_projection_swaps_game_axes(self):
        x, y = valorant_assets.project(FAKE_MAP, 1000, 2000)
        self.assertAlmostEqual(x, 0.7)
        self.assertAlmostEqual(y, 0.4)

    def test_casts_are_placed_on_callouts_when_map_art_is_available(self):
        with mock.patch.object(valorant_assets, "_fetch", side_effect=fake_fetch):
            result = get_utility_map(team="Bluehaven", map_name="Ascent", skill="Trapwire")

        self.assertEqual(result["map_image"], FAKE_MAP["displayIcon"])
        expected = [(0.3, 0.3), (0.7, 0.7), (0.5, 0.5), (0.2, 0.4)]
        for cast in result["casts"]:
            self.assertTrue(any(abs(cast["x"] - x) < 0.02 and abs(cast["y"] - y) < 0.02 for x, y in expected))

    def test_offline_still_returns_results_without_map_art(self):
        with mock.patch.object(valorant_assets, "_fetch", return_value=None):
            result = get_utility_map(team="Bluehaven", map_name="Ascent", second=10)
            art = get_utility_map_filters()["agent_art"]

        self.assertIsNone(result["map_image"])
        self.assertTrue(result["casts"])
        self.assertTrue(all(cast["second"] <= 10 for cast in result["casts"]))
        self.assertGreater(len(result["timeline"]), len(result["casts"]))
        self.assertIn("117ed9e3", art["Cypher"]["icon"])


if __name__ == "__main__":
    unittest.main()
