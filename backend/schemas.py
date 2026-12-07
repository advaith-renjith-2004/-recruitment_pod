"""Pydantic request and response schemas for Pod-Match AI."""

from __future__ import annotations

from typing import Optional

from pydantic import BaseModel, Field


class ProjectItem(BaseModel):
    title: str
    domain: str
    description: str


class InternshipItem(BaseModel):
    role: str
    company_type: str
    duration_months: int
    summary: str


class PublicationItem(BaseModel):
    title: str
    venue: str
    year: int


class MatchRequest(BaseModel):
    job_description: str = Field(..., min_length=3, description="Recruiter natural-language prompt or JD.")
    min_cgpa: float = Field(default=6.5, ge=0.0, le=10.0)
    max_live_backlogs: int = Field(default=0, ge=0, le=10)
    allowed_branches: list[str] = Field(default_factory=list, description="Empty list allows all branches.")
    top_k: int = Field(default=20, ge=1, le=50)


class CandidateMatch(BaseModel):
    rank: int
    student_id: str
    branch: str
    honors_or_minor: Optional[str] = None
    cgpa: float
    semester_cgpa: list[float]
    live_backlogs: int
    closed_backlogs: int
    skills: list[str]
    projects: list[ProjectItem]
    internships: list[InternshipItem]
    publications: list[PublicationItem]
    certifications_and_workshops: list[str]
    placement_status: str
    already_placed: bool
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
    candidates: list[CandidateMatch]
