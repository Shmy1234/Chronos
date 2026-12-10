from collections.abc import Iterable, Iterator

from chronos.types import MAX_INTEGER, Event, Kind, Side

SIDE_CODES = {Side.BUY: "B", Side.SELL: "S"}
CODE_SIDES = {code: side for side, code in SIDE_CODES.items()}
FIELD_COUNTS = {Kind.ADD: 6, Kind.IOC: 6, Kind.MARKET: 5, Kind.CANCEL: 3, Kind.MODIFY: 5}


class LogError(ValueError):
    pass


def format_event(event: Event) -> str:
    head = f"{event.ts_ns},{event.kind.value},{event.order_id}"
    side = SIDE_CODES[event.side]
    match event.kind:
        case Kind.ADD | Kind.IOC:
            return f"{head},{side},{event.price},{event.qty}"
        case Kind.MARKET:
            return f"{head},{side},{event.qty}"
        case Kind.CANCEL:
            return head
        case Kind.MODIFY:
            return f"{head},{event.price},{event.qty}"


def write_log(events: Iterable[Event]) -> str:
    return "".join(f"{format_event(event)}\n" for event in events)


def parse_event(line: str) -> Event:
    fields = line.split(",")
    try:
        ts_ns, kind, order_id = int(fields[0]), Kind(fields[1]), int(fields[2])
        if len(fields) != FIELD_COUNTS[kind] or not 0 <= ts_ns <= MAX_INTEGER:
            raise ValueError("invalid timestamp or field count")
        rest = fields[3:]
        match kind:
            case Kind.ADD | Kind.IOC:
                side, price, qty = CODE_SIDES[rest[0]], int(rest[1]), int(rest[2])
                return Event(ts_ns, kind, order_id, side, price, qty)
            case Kind.MARKET:
                return Event(ts_ns, kind, order_id, CODE_SIDES[rest[0]], 0, int(rest[1]))
            case Kind.CANCEL:
                return Event(ts_ns, kind, order_id)
            case Kind.MODIFY:
                return Event(ts_ns, kind, order_id, Side.BUY, int(rest[0]), int(rest[1]))
    except (ValueError, KeyError, IndexError) as error:
        raise LogError(f"bad event line: {line!r}") from error


def read_log(text: str) -> list[Event]:
    events = list(_parse_lines(text))
    for previous, current in zip(events, events[1:], strict=False):
        if current.ts_ns < previous.ts_ns:
            raise LogError(f"timestamp goes backwards at {current.ts_ns}")
    return events


def _parse_lines(text: str) -> Iterator[Event]:
    for line in text.splitlines():
        if line:
            yield parse_event(line)


def required_capacity(events: Iterable[Event]) -> int:
    return max((event.order_id for event in events), default=0) + 1
