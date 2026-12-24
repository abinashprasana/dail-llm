"""Versioned request and response contracts."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


class GenerateRequest(BaseModel):
    prompt: str = Field(min_length=1, max_length=256)
    max_new_tokens: int = Field(default=200, ge=50, le=500)
    temperature: float = Field(default=0.8, ge=0.5, le=1.5)


class GenerateResponse(BaseModel):
    text: str
    prompt: str
    generated_characters: int
    elapsed_ms: int
    filtered_characters: list[str]


class AttentionRequest(BaseModel):
    prompt: str = Field(min_length=1, max_length=256)
    layer: int = Field(default=0, ge=0)
    head: int | None = Field(default=0, ge=0)


class AttentionResponse(BaseModel):
    prompt: str
    labels: list[str]
    layer: int
    head: int | None
    matrices: list[list[list[float]]]
    filtered_characters: list[str]


class PredictRequest(BaseModel):
    prompt: str = Field(min_length=1, max_length=256)


class NextCharacter(BaseModel):
    character: str
    label: str
    probability: float


class PredictResponse(BaseModel):
    prompt: str
    predictions: list[NextCharacter]
    filtered_characters: list[str]


class HealthResponse(BaseModel):
    status: str
    version: str
    model_loaded: bool
    device: str
    error: str | None = None


class ResearchInspectRequest(BaseModel):
    release_id: str = Field(min_length=1, max_length=80)
    prefix: str = Field(min_length=1, max_length=256)
    policy: Literal["uniform", "speech_balanced", "context_diverse"] = "uniform"
    excluded_speech: str | None = Field(default=None, min_length=1, max_length=80)


class QARequest(BaseModel):
    question: str = Field(min_length=5, max_length=500)
    start_date: str | None = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")
    end_date: str | None = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")
