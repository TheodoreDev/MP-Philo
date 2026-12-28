"""Modèles Pydantic validant les fichiers JSON de data/content/."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

WorkId = Literal["platon", "zola", "woolf"]


class _ContentBase(BaseModel):
    """Ignore la clé documentaire _doc présente dans les fichiers JSON."""

    model_config = ConfigDict(extra="ignore")


# ---------------------------------------------------------------------------
# 1. mindmap.json (Architecture en 5 pôles)
# ---------------------------------------------------------------------------
class MindmapCentralNode(_ContentBase):
    kicker: str = Field(min_length=1)
    title: str = Field(min_length=1)


class MindmapFilters(_ContentBase):
    label: str = Field(min_length=1)


class MindmapColor(_ContentBase):
    main: str = Field(min_length=1)
    bg: str = Field(min_length=1)
    text: str = Field(min_length=1)


class MindmapCard(_ContentBase):
    title: str = Field(min_length=1)
    bullets: list[str] = Field(min_length=1)
    reperes: str = ""
    works: list[WorkId] = Field(default_factory=list)


class MindmapBranch(_ContentBase):
    id: str = Field(min_length=1)
    title: str = Field(min_length=1)
    subtitle: str = ""
    color: MindmapColor
    cards: list[MindmapCard] = Field(min_length=1)


class MindmapContent(_ContentBase):
    title: str = Field(min_length=1)
    centralNode: MindmapCentralNode
    filters: MindmapFilters
    branches: list[MindmapBranch] = Field(min_length=1)

    @model_validator(mode="after")
    def check_unique_branch_ids(self) -> MindmapContent:
        seen: set[str] = set()
        for branch in self.branches:
            if branch.id in seen:
                raise ValueError(f"Identifiant de branche dupliqué : {branch.id!r}")
            seen.add(branch.id)
        return self


# ---------------------------------------------------------------------------
# 2. timeline.json (Frise chronologique)
# ---------------------------------------------------------------------------
class TimelineLegendItem(_ContentBase):
    label: str = Field(min_length=1)
    colors: list[str] = Field(min_length=1)


class TimelineAccent(_ContentBase):
    text: str = Field(min_length=1)
    tone: Literal["blue", "orange"]


class TimelineStep(_ContentBase):
    id: str = Field(min_length=1)
    era: str = Field(min_length=1)
    eraSub: str = ""
    category: Literal["avant", "sacralisation", "deconstruction"]
    color: str = Field(min_length=1)
    pillBg: str = Field(min_length=1)
    pillText: str = Field(min_length=1)
    nodeSymbol: str | None = None
    title: str = Field(min_length=1)
    accent: TimelineAccent | None = None
    tags: list[str] = Field(default_factory=list)
    thinkers: list[str] = Field(default_factory=list)


class TimelineContent(_ContentBase):
    title: str = Field(min_length=1)
    caption: str = ""
    legend: list[TimelineLegendItem] = Field(default_factory=list)
    steps: list[TimelineStep] = Field(min_length=1)

    @model_validator(mode="after")
    def check_unique_step_ids(self) -> TimelineContent:
        seen: set[str] = set()
        for step in self.steps:
            if step.id in seen:
                raise ValueError(f"Identifiant d'étape dupliqué : {step.id!r}")
            seen.add(step.id)
        return self


# ---------------------------------------------------------------------------
# 3. matrix.json (Matrice analytique 2×2)
# ---------------------------------------------------------------------------
class MatrixAxisLabel(_ContentBase):
    kicker: str = Field(min_length=1)
    title: str = Field(min_length=1)


class MatrixOriginAxis(_ContentBase):
    exterieure: MatrixAxisLabel
    immanente: MatrixAxisLabel


class MatrixSubjectAxis(_ContentBase):
    efface: MatrixAxisLabel
    souverain: MatrixAxisLabel


class MatrixAxes(_ContentBase):
    origin: MatrixOriginAxis
    subject: MatrixSubjectAxis


class MatrixQuadrant(_ContentBase):
    id: str = Field(min_length=1)
    origin: Literal["exterieure", "immanente"]
    subject: Literal["efface", "souverain"]
    title: str = Field(min_length=1)
    desc: str = ""
    color: str = Field(min_length=1)
    bg: str = Field(min_length=1)
    text: str = Field(min_length=1)


class MatrixThinker(_ContentBase):
    id: str = Field(min_length=1)
    quad: str = Field(min_length=1)
    name: str = Field(min_length=1)
    sub: str = ""
    programme: bool = False
    charniere: bool = False
    detail: str = Field(min_length=1)
    opposeId: str = Field(min_length=1)
    opposeLabel: str = Field(min_length=1)
    opposeReason: str = ""


class MatrixContent(_ContentBase):
    title: str = Field(min_length=1)
    legend: list[str] = Field(default_factory=list)
    axes: MatrixAxes
    quadrants: list[MatrixQuadrant] = Field(min_length=1)
    thinkers: list[MatrixThinker] = Field(min_length=1)
    defaultSelected: str = Field(min_length=1)
    nuance: str = ""

    @model_validator(mode="after")
    def check_references(self) -> MatrixContent:
        quad_ids = [q.id for q in self.quadrants]
        if len(quad_ids) != len(set(quad_ids)):
            raise ValueError("Identifiants de quadrants dupliqués dans matrix.json.")
        quad_set = set(quad_ids)

        thinker_ids = [t.id for t in self.thinkers]
        if len(thinker_ids) != len(set(thinker_ids)):
            raise ValueError("Identifiants de penseurs dupliqués dans matrix.json.")
        thinker_set = set(thinker_ids)

        for t in self.thinkers:
            if t.quad not in quad_set:
                raise ValueError(f"Le penseur {t.id!r} référence un quadrant inconnu : {t.quad!r}.")
            if t.opposeId not in thinker_set:
                raise ValueError(
                    f"Le penseur {t.id!r} référence un opposeId inconnu : {t.opposeId!r}."
                )

        if self.defaultSelected not in thinker_set:
            raise ValueError(
                f"defaultSelected ({self.defaultSelected!r}) ne correspond à aucun penseur."
            )
        return self


# ---------------------------------------------------------------------------
# 4. seed_quotes.json
# ---------------------------------------------------------------------------
class SeedQuoteItem(_ContentBase):
    text: str = Field(min_length=1, max_length=5000)
    analysis: str = Field(default="", max_length=5000)
    speaker: str = Field(default="", max_length=200)
    page: str = Field(default="", max_length=50)
    work: WorkId


class SeedQuotesContent(_ContentBase):
    quotes: list[SeedQuoteItem] = Field(default_factory=list)


CONTENT_MODELS: dict[str, type[_ContentBase]] = {
    "mindmap": MindmapContent,
    "timeline": TimelineContent,
    "matrix": MatrixContent,
}
