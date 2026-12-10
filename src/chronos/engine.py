from importlib.util import find_spec

from chronos.book_port import BookPort
from chronos.native_book import NativeBook
from chronos.reference_book import OrderBook
from chronos.types import BookConfig


def resolve_engine(requested: str) -> str:
    if requested not in ("auto", "native", "reference"):
        raise ValueError("engine must be auto, native or reference")
    available = find_spec("chronos._chronos_native") is not None
    if requested == "native" and not available:
        raise ValueError(
            "native binding unavailable; build with pybind11 or use --engine reference"
        )
    return "native" if requested != "reference" and available else "reference"


def create_book(config: BookConfig, requested: str) -> BookPort:
    if resolve_engine(requested) == "native":
        return NativeBook(config)
    return OrderBook(config)
