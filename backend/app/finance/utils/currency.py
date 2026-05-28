from decimal import Decimal, ROUND_HALF_UP

from app.config.currency import CURRENCY_SYMBOL, DEFAULT_CURRENCY, DEFAULT_DATE_FORMAT


def money_decimal(value) -> Decimal:
    return Decimal(str(value or 0)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def format_indian_number(value, decimals: int = 0) -> str:
    amount = money_decimal(value)
    if decimals == 0:
        amount = amount.quantize(Decimal("1"), rounding=ROUND_HALF_UP)
    sign = "-" if amount < 0 else ""
    text = f"{abs(amount):.{decimals}f}"
    whole, _, fraction = text.partition(".")
    if len(whole) <= 3:
        grouped = whole
    else:
        grouped = whole[-3:]
        remaining = whole[:-3]
        while remaining:
            grouped = f"{remaining[-2:]},{grouped}"
            remaining = remaining[:-2]
    return f"{sign}{grouped}{('.' + fraction) if decimals and fraction else ''}"


def format_currency(value, currency: str = DEFAULT_CURRENCY, decimals: int = 0) -> str:
    symbol = CURRENCY_SYMBOL if currency == "INR" else f"{currency} "
    return f"{symbol}{format_indian_number(value, decimals)}"


def format_compact_currency(value, currency: str = DEFAULT_CURRENCY) -> str:
    amount = float(value or 0)
    abs_amount = abs(amount)
    symbol = CURRENCY_SYMBOL if currency == "INR" else f"{currency} "
    if abs_amount >= 10000000:
        return f"{symbol}{format_indian_number(amount / 10000000, 1)}Cr"
    if abs_amount >= 100000:
        return f"{symbol}{format_indian_number(amount / 100000, 1)}L"
    if abs_amount >= 1000:
        return f"{symbol}{format_indian_number(amount / 1000, 1)}K"
    return format_currency(amount, currency, 0)


def format_indian_date(value) -> str:
    if not value:
        return ""
    return value.strftime(DEFAULT_DATE_FORMAT)
