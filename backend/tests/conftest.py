import pytest

from app import sample_utility, scouting, tells, utility_map

# Synthetic rounds with the fields the Tells and Operator menus need.
ROUNDS = [
    {**r, "plant_site": "A" if r["round_number"] % 3 else "B", "spike_plant_second": 40 + r["round_number"],
     "buys": {team: "Full" for team in sample_utility.ROSTERS}, "traders": {team: [] for team in sample_utility.ROSTERS},
     "operators": {"Bluehaven": {"player": "Zed"}} if r["round_number"] % 2 else {}}
    for r in sample_utility.ROUNDS
]


@pytest.fixture
def sample_data(monkeypatch):
    """Tests must not depend on which match data happens to be on this machine."""
    for module in (utility_map, tells, scouting):
        for name in ("GAMES", "POSITIONS", "ABILITY_CASTS"):
            if hasattr(module, name):
                monkeypatch.setattr(module, name, getattr(sample_utility, name))
        monkeypatch.setattr(module, "ROUNDS", ROUNDS)
