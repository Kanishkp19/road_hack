"""Request bodies, validated at the API boundary."""
from typing import Annotated, Literal

from pydantic import BaseModel, Field, model_validator

Coordinate = tuple[float, float]


class NewSite(BaseModel):
    """A road location."""

    name: str = Field(min_length=2, max_length=120)
    district: str = Field(default="", max_length=80)
    lat: float | None = Field(default=None, ge=-90, le=90)
    lon: float | None = Field(default=None, ge=-180, le=180)
    road_type: Literal["village", "SH", "NH"]
    place_type: Literal["school", "market", "habitation", "other"]
    limit_kmh: int = Field(ge=10, le=120)


class Location(BaseModel):
    """A map pin for an existing site."""

    lat: float = Field(ge=-90, le=90)
    lon: float = Field(ge=-180, le=180)


class Calibration(BaseModel):
    """Two lines in image pixels and the measured distance between them."""

    line_a: tuple[Coordinate, Coordinate]
    line_b: tuple[Coordinate, Coordinate]
    distance_m: float = Field(ge=5, le=100)

    @model_validator(mode="after")
    def lines_have_length(self) -> "Calibration":
        """Reject a line whose two ends are the same point."""
        if self.line_a[0] == self.line_a[1] or self.line_b[0] == self.line_b[1]:
            raise ValueError("each line needs two different points")
        return self


LatLon = tuple[Annotated[float, Field(ge=-90, le=90)], Annotated[float, Field(ge=-180, le=180)]]


class Feature(BaseModel):
    """A point of interest on a planned road."""

    kind: Literal["uturn", "merge", "crossing", "school"]
    at: LatLon


class RoadPlan(BaseModel):
    """A hand-traced road layout to be screened."""

    name: str = Field(min_length=2, max_length=120)
    design_speed_kmh: Literal[20, 25, 30, 40, 50, 60, 65, 80, 100]
    terrain: Literal["plain_rolling", "hilly"]
    lanes: Literal["single", "two"]
    road: list[LatLon] = Field(min_length=2, max_length=2000)
    features: list[Feature] = Field(default_factory=list, max_length=200)
