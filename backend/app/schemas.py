"""Schémas Pydantic des requêtes et réponses de l'API."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field, field_validator

WorkId = Literal["platon", "zola", "woolf"]


class LoginRequest(BaseModel):
    password: str = Field(min_length=1, max_length=1024)


class AuthMeResponse(BaseModel):
    authenticated: bool = True


class QuoteBase(BaseModel):
    text: str = Field(min_length=1, max_length=5000)
    analysis: str = Field(default="", max_length=5000)
    speaker: str = Field(default="", max_length=200)
    page: str = Field(default="", max_length=50)
    work: WorkId

    @field_validator("text")
    @classmethod
    def strip_required_text(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Le texte de la citation ne peut pas être vide.")
        return cleaned

    @field_validator("analysis", "speaker", "page")
    @classmethod
    def strip_optional_text(cls, v: str) -> str:
        return v.strip()


class QuoteCreate(QuoteBase):
    pass


class QuoteUpdate(QuoteBase):
    pass


class QuoteOut(QuoteBase):
    id: int
    created_at: str
    updated_at: str


class CourseUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    category: str | None = Field(default=None, max_length=60)

    @field_validator("title")
    @classmethod
    def clean_title(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Le titre ne peut pas être vide.")
        return cleaned

    @field_validator("category")
    @classmethod
    def clean_category(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = " ".join(v.strip().split())
        return cleaned or "Cours général"


class CourseOut(BaseModel):
    id: int
    title: str
    original_name: str
    mime_type: str
    extension: str
    size_bytes: int
    category: str
    created_at: str
    updated_at: str
    previewable: bool
