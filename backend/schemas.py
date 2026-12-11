"""Pydantic request and response models for Podex."""

from __future__ import annotations

from pydantic import BaseModel, Field


class MatchRequest(BaseModel):
    job_description: str = Field(
        ...,
        min_length=2,
        max_length=4000,
        description="Role, skills, projects, or domain prompt to match against eligible student profiles.",
    )
    min_cgpa: float = Field(0.0, ge=0.0, le=10.0)
    max_live_backlogs: int = Field(0, ge=0, le=20)
    allowed_branches: list[str] = Field(default_factory=list)
    top_k: int = Field(20, ge=0, le=1000)


class ProjectItem(BaseModel):
    title: str = ""
    domain: str = ""
    description: str = ""


class InternshipItem(BaseModel):
    role: str = ""
    company_type: str = ""
    duration_months: int = 0
    summary: str = ""


class PublicationItem(BaseModel):
    title: str = ""
    venue: str = ""
    year: int | str = ""


class CandidateMatch(BaseModel):
    rank: int
    student_id: str
    college_id: str = ""
    email: str = ""
    college_email: str = ""
    branch: str
    honors_or_minor: str | None = None
    cgpa: float
    live_backlogs: int
    closed_backlogs: int
    semester_cgpa: list[float] = Field(default_factory=list)
    skills: list[str] = Field(default_factory=list)
    projects: list[ProjectItem] = Field(default_factory=list)
    internships: list[InternshipItem] = Field(default_factory=list)
    publications: list[PublicationItem] = Field(default_factory=list)
    certifications_and_workshops: list[str] = Field(default_factory=list)
    placement_status: str = "Unplaced - Eligible"
    already_placed: bool = False
    semantic_score: float
    tabular_score: float
    match_score: float
    explanation_bullets: list[str] = Field(default_factory=list)
    explanation_source: str = "not-top-5"


class MatchResponse(BaseModel):
    total_students: int
    unplaced_students: int
    eligible_students: int
    returned_count: int
    ollama_used: bool
    candidates: list[CandidateMatch] = Field(default_factory=list)