"""Matches search words against stored names despite a missing, extra or swapped letter."""
import re
from difflib import SequenceMatcher

MIN_RATIO = 0.8
# Short words differ by one letter too easily ("kopi", "topi"), so they must match as typed.
MIN_FUZZY_LENGTH = 4


def words_of(text: str) -> list[str]:
    # "(Struk MANDIRI)" names the receipt source, so a near "mandiri" should not pull in every receipt.
    return re.findall(r"[a-z0-9]+", re.sub(r"\(struk[^)]*\)?", " ", text.lower()))


def word_close(typed: str, stored: str) -> bool:
    if typed == stored or stored.startswith(typed):
        return True
    if len(typed) < MIN_FUZZY_LENGTH or abs(len(typed) - len(stored)) > 2:
        return False
    return SequenceMatcher(None, typed, stored).ratio() >= MIN_RATIO


def close_values(values, query: str) -> set[str]:
    """Values where every typed word is close to one of the value's words."""
    typed = words_of(query)
    if not any(len(word) >= MIN_FUZZY_LENGTH for word in typed):
        return set()
    return {
        value for value in values
        if value and (stored := words_of(value)) and all(any(word_close(word, other) for other in stored) for word in typed)
    }
