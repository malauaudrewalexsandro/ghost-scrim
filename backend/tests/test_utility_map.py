import unittest
from unittest import mock

from app import utility_map, valorant_assets
from app.utility_map import get_utility_map, get_utility_map_filters
from tests.fixtures import small_utility

PATCHERS = [
    mock.patch.object(utility_map, name, getattr(small_utility, name))
    for name in ("GAMES", "ROUNDS", "POSITIONS", "ABILITY_CASTS")
] + [mock.patch.object(valorant_assets, "_fetch", return_value=None)]


def setUpModule():
    for patcher in PATCHERS:
        patcher.start()


def tearDownModule():
    mock.patch.stopall()


class UtilityMapTests(unittest.TestCase):
    def test_filter_options_come_from_synthetic_fixture(self):
        filters = get_utility_map_filters()

        self.assertIn("Redwood", filters["teams"])
        self.assertEqual(filters["maps"], ["Ascent", "Bind"])
        self.assertIn("Astra", filters["agents"])
        self.assertIn("Nebula", filters["skills"])

    def test_roster_keeps_abilities_with_their_agent_and_map(self):
        positions = small_utility.POSITIONS + [
            {**position, "agent": "Omen"}
            for position in small_utility.POSITIONS
            if position["player"] == "Aria" and position["game_id"] == "sample-match-002"
        ]
        casts = [
            {**cast, "agent": "Omen", "skill": "Paranoia"} if cast["cast_id"] == "cast-006" else cast
            for cast in small_utility.ABILITY_CASTS
        ]
        positions = [p for p in positions if not (
            p["player"] == "Aria" and p["game_id"] == "sample-match-002" and p["agent"] == "Astra")]

        with mock.patch.object(utility_map, "POSITIONS", positions), \
                mock.patch.object(utility_map, "ABILITY_CASTS", casts):
            roster = get_utility_map_filters()["roster"]["Redwood"]

        aria = {name: [(e["agent"], e["skills"]) for e in entries if e["player"] == "Aria"]
                for name, entries in roster.items()}
        self.assertEqual(aria["Ascent"], [("Astra", ["Gravity Well", "Nebula"])])
        self.assertEqual(aria["Bind"], [("Omen", ["Paranoia"])])

    def test_denominator_includes_rounds_without_casts(self):
        result = get_utility_map(team="Redwood", map_name="Ascent")

        self.assertEqual(result["total_rounds"], 4)
        self.assertEqual(
            {cast["round_number"] for cast in result["casts"]},
            {1, 4},
        )

    def test_duplicate_casts_in_same_cell_count_as_one_round(self):
        result = get_utility_map(
            team="Redwood",
            map_name="Ascent",
            agent="Astra",
        )
        cell = next(cell for cell in result["cells"] if cell["cell_id"] == "2-2")

        self.assertEqual(cell["cast_count"], 2)
        self.assertEqual(cell["rounds_with_cast"], 1)
        self.assertEqual(cell["total_rounds"], 4)
        self.assertEqual(len(result["evidence"]), 2)

    def test_second_limit_is_inclusive(self):
        at_limit = get_utility_map(
            team="Redwood",
            map_name="Ascent",
            agent="Astra",
            skill="Nebula",
            second=12,
        )
        before_limit = get_utility_map(
            team="Redwood",
            map_name="Ascent",
            agent="Astra",
            skill="Nebula",
            second=11,
        )

        self.assertEqual([cast["second"] for cast in at_limit["casts"]], [12])
        self.assertEqual(at_limit["total_rounds"], 4)
        self.assertEqual(before_limit["casts"], [])
        self.assertEqual(before_limit["cells"], [])
        self.assertEqual(before_limit["total_rounds"], 4)

    def test_participant_filters_keep_rounds_without_matching_cast(self):
        result = get_utility_map(
            team="Redwood",
            map_name="Ascent",
            player="Aria",
            agent="Astra",
            skill="not present",
        )

        self.assertEqual(result["total_rounds"], 4)
        self.assertEqual(result["casts"], [])
        self.assertEqual(result["cells"], [])

    def test_team_side_and_patch_filters_apply_to_selected_team(self):
        result = get_utility_map(
            team="Redwood",
            map_name="Ascent",
            side="Defense",
            patch="10.01",
        )

        self.assertEqual(result["total_rounds"], 2)
        self.assertEqual({cast["team_side"] for cast in result["casts"]}, {"Defense"})
        self.assertEqual({cast["match_id"] for cast in result["casts"]}, {"sample-match-001"})

    def test_unknown_team_or_map_returns_empty_result(self):
        result = get_utility_map(team="Unknown", map_name="Unknown")

        self.assertEqual(result["total_rounds"], 0)
        self.assertEqual(result["cells"], [])
        self.assertEqual(result["casts"], [])
        self.assertEqual(result["evidence"], [])

    def test_cell_round_count_matches_unique_evidence_rounds(self):
        result = get_utility_map(team="Redwood", map_name="Ascent")

        for cell in result["cells"]:
            cell_rounds = {
                (cast["match_id"], cast["round_number"])
                for cast in result["evidence"]
                if cast["cell_id"] == cell["cell_id"]
            }
            self.assertEqual(cell["rounds_with_cast"], len(cell_rounds))


if __name__ == "__main__":
    unittest.main()