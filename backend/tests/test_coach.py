import io
import json

import pytest

from app import coach

GAMES = [{"game_id": "M001", "team_a": "Alpha", "team_b": "Beta", "map": "Ascent", "patch": "10.01",
          "started_at": "2025-01-02T00:00:00Z"}]
ROUNDS = [
    {"game_id": "M001", "round_number": n, "team_a_side": "Attack", "team_b_side": "Defense",
     "plant_site": site, "buys": {"Alpha": buy}, "operators": {}, "traders": {"Alpha": ["Ann"]}}
    for n, site, buy in ((1, "A", "Pistol"), (2, "B", "Eco"), (3, None, "Eco"))
]
CASTS = [{"game_id": "M001", "round_number": 1, "team": "Alpha", "player": "Ann", "agent": "Sova",
          "skill": "Recon Bolt", "area": ["A", "Main"]}]


@pytest.fixture(autouse=True)
def data(monkeypatch):
    monkeypatch.setattr(coach, "GAMES", GAMES)
    monkeypatch.setattr(coach, "ROUNDS", ROUNDS)
    monkeypatch.setattr(coach, "ABILITY_CASTS", CASTS)
    monkeypatch.setattr(coach, "get_tells", lambda **_: {"tells": []})


def ask():
    return coach.ask(menu="/tells", messages=[{"role": "user", "content": str(i)} for i in range(10)],
                     team="Alpha", map_name="Ascent", patch=None, screen=[], lang="id")


def test_summary_counts_what_if_by_buy():
    summary = coach.summarize("Alpha", "Ascent")
    assert summary["attack"]["what_if_buy"]["Eco"] == {"rounds": 2, "plants_by_site": {"B": 1, "no plant": 1}}
    assert summary["utility_habits"]["Attack"]["rounds_seen"] == {"Ann (Sova): Recon Bolt at A Main": 1}
    assert summary["players"][0]["trade_rounds"] == 3


def test_unknown_team_has_no_stats():
    assert "note" in coach.summarize("Nobody", "Ascent")


def test_missing_key(monkeypatch):
    monkeypatch.delenv("OPENROUTER_API_KEY", raising=False)
    with pytest.raises(coach.CoachError) as error:
        ask()
    assert error.value.status == 503


def test_request_is_private_and_trimmed(monkeypatch):
    sent = {}

    def fake_urlopen(request, timeout):
        sent.update(json.loads(request.data))
        return io.BytesIO(json.dumps({"choices": [{"message": {"content": "[serius] Jaga A."}}]}).encode())

    monkeypatch.setenv("OPENROUTER_API_KEY", "test")
    monkeypatch.setattr(coach.urllib.request, "urlopen", fake_urlopen)
    assert ask() == {"mood": "serius", "reply": "Jaga A."}
    assert sent["provider"] == {"zdr": True, "data_collection": "deny"}
    assert len(sent["messages"]) == coach.HISTORY_LIMIT + 1
    assert sent["messages"][-1]["content"] == "9"
