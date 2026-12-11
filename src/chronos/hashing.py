FNV_OFFSET = 0xCBF29CE484222325
FNV_PRIME = 0x100000001B3
WORD_MASK = 0xFFFFFFFFFFFFFFFF
BYTES_PER_WORD = 8


class StateHasher:
    def __init__(self) -> None:
        self._state = FNV_OFFSET

    def add(self, value: int) -> None:
        word = value & WORD_MASK
        for index in range(BYTES_PER_WORD):
            byte = (word >> (8 * index)) & 0xFF
            self._state = ((self._state ^ byte) * FNV_PRIME) & WORD_MASK

    @property
    def digest(self) -> int:
        return self._state
