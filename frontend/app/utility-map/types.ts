export interface UtilityMapFilters {
  teams: string[];
  data: { demo: boolean; maps: number; from: string | null; to: string | null };
  /** Utility that stays on the map, most important first. */
  setup_skills: string[];
  skill_order: string[];
  maps: string[];
  sides: string[];
  agents: string[];
  players: string[];
  skills: string[];
  patches: string[];
  team_maps: Record<string, string[]>;
  /** Team, then map. */
  roster: Record<string, Record<string, RosterEntry[]>>;
  agent_art: Record<string, AgentArt>;
}

export interface RosterEntry {
  player: string;
  agent: string;
  patch: string;
  skills: string[];
}

export interface AgentArt {
  icon: string | null;
  /** Keyed by lower-cased ability name. */
  abilities: Record<string, string | null>;
}

export interface UtilityMapCell {
  cell_id: string;
  cell_x: number;
  cell_y: number;
  x: number;
  y: number;
  cast_count: number;
  rounds_with_cast: number;
  total_rounds: number;
}

export interface UtilityMapCast {
  cast_id: string;
  game_id: string;
  match_id: string;
  series_id: string;
  round_number: number;
  second: number;
  team: string;
  team_side: string;
  player: string;
  agent: string;
  skill: string;
  x: number;
  y: number;
  direction: number;
  cell_id: string;
  cell_x: number;
  cell_y: number;
}

export interface UtilityMapEvidence {
  cast_id: string;
  match_id: string;
  series_id: string;
  round_number: number;
  player: string;
  agent: string;
  skill: string;
  second: number;
  team_side: string;
  x: number;
  y: number;
  direction: number;
  cell_id: string;
}

export interface UtilityMapEvidenceRound {
  match_id: string;
  round_number: number;
}

export interface UtilityMapResult {
  filters: {
    team: string;
    map: string;
    side: string | null;
    agent: string | null;
    player: string | null;
    skill: string | null;
    patch: string | null;
    second: number;
  };
  total_rounds: number;
  max_second: number;
  map_image: string | null;
  timeline: number[];
  cells: UtilityMapCell[];
  casts: UtilityMapCast[];
  evidence: UtilityMapEvidence[];
}

export interface UtilityMapPlanItem {
  id: string;
  saved_at: string;
  filters: UtilityMapResult["filters"];
  point: {
    cell_id: string;
    x: number;
    y: number;
  };
  cast_count: number;
  rounds_with_cast: number;
  total_rounds: number;
  evidence_round_ids: UtilityMapEvidenceRound[];
}