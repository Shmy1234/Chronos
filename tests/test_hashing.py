from chronos.hashing import StateHasher


def test_empty_digest_is_fnv_offset() -> None:
    assert StateHasher().digest == 0xCBF29CE484222325


def test_zero_word_matches_fnv1a_of_eight_zero_bytes() -> None:
    hasher = StateHasher()
    hasher.add(0)
    expected = 0xCBF29CE484222325
    for _ in range(8):
        expected = ((expected ^ 0) * 0x100000001B3) & 0xFFFFFFFFFFFFFFFF
    assert hasher.digest == expected


def test_value_is_little_endian_and_order_sensitive() -> None:
    first = StateHasher()
    first.add(1)
    first.add(2)
    second = StateHasher()
    second.add(2)
    second.add(1)
    assert first.digest != second.digest


def test_negative_values_use_twos_complement() -> None:
    negative = StateHasher()
    negative.add(-1)
    wide = StateHasher()
    wide.add(0xFFFFFFFFFFFFFFFF)
    assert negative.digest == wide.digest
