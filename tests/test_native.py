import pytest

from chronos.generator import GeneratorConfig, generate
from chronos.model import FILL_MODELS, ReplayConfig
from chronos.reference_replay import replay
from chronos.strategy import PassiveQuoter
from chronos.types import BookConfig

pytest.importorskip(
    "chronos._chronos_native", reason="Native binding not built; requires C++20, CMake and pybind11"
)


@pytest.mark.parametrize("seed", [1, 7, 23])
def test_native_matches_reference_for_each_fill_model(seed: int) -> None:
    events = generate(GeneratorConfig(seed=seed, events=2_000))
    for model in FILL_MODELS:
        reference = replay(
            events, ReplayConfig(BookConfig(), engine="reference"), model, PassiveQuoter()
        )
        native = replay(events, ReplayConfig(BookConfig(), engine="native"), model, PassiveQuoter())
        assert native == reference
