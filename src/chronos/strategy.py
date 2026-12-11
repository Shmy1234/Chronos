from collections.abc import Sequence

from chronos.model import Action, ActionKind, Tick
from chronos.types import Side


class PassiveQuoter:
    def __init__(self, lot_size: int = 2, position_limit: int = 20) -> None:
        self._lot_size = lot_size
        self._position_limit = position_limit

    def on_tick(self, tick: Tick) -> Sequence[Action]:
        actions = [Action(ActionKind.CANCEL_ALL)]
        if not tick.best_bid_px or not tick.best_ask_px:
            return actions
        if tick.position < self._position_limit:
            actions.append(Action(ActionKind.LIMIT, Side.BUY, tick.best_bid_px, self._lot_size))
        if tick.position > -self._position_limit:
            actions.append(Action(ActionKind.LIMIT, Side.SELL, tick.best_ask_px, self._lot_size))
        return actions
