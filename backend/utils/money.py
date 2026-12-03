from decimal import Decimal, ROUND_HALF_UP
from typing import Iterable

CENT = Decimal("0.01")


def money_decimal(value) -> Decimal:
    return Decimal(str(value or 0)).quantize(CENT, rounding=ROUND_HALF_UP)


def money_float(value) -> float:
    return float(money_decimal(value))


def sum_money(values: Iterable) -> Decimal:
    return sum((Decimal(str(value or 0)) for value in values), Decimal("0")).quantize(
        CENT, rounding=ROUND_HALF_UP
    )


def percentage(part, total) -> float:
    denominator = Decimal(str(total or 0))
    if denominator == 0:
        return 0.0
    result = Decimal(str(part or 0)) / denominator * Decimal("100")
    return float(result.quantize(CENT, rounding=ROUND_HALF_UP))
